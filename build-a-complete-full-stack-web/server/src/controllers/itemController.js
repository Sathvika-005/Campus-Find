import Item from '../models/Item.js';
import Claim from '../models/Claim.js';
import AuditLog from '../models/AuditLog.js';
import { imageUrls } from '../middleware/upload.js';
import { notify } from '../utils/notify.js';
import asyncHandler from '../utils/asyncHandler.js';
import { rankMatches } from '../services/aiMatcher.js';

const CANDIDATE_STATUS = { $in: ['OPEN', 'CLAIM_PENDING'] };

/** Strip private verification data and unnecessary PII from item payloads. */
export const publicItem = (item) => {
  const obj = item?.toObject ? item.toObject() : { ...item };
  delete obj.verificationQuestion;
  delete obj.verificationAnswer;
  if (obj.owner && typeof obj.owner === 'object') {
    delete obj.owner.usn;
    delete obj.owner.email;
  }
  if (obj.highValue && obj.type === 'FOUND') {
    obj.dropoffLocation = process.env.DROPOFF_LOCATION || 'Campus Security Desk, Main Gate';
  }
  return obj;
};

async function aiMatchesFor(item) {
  const oppositeType = item.type === 'LOST' ? 'FOUND' : 'LOST';
  const candidates = await Item.find({
    _id: { $ne: item._id },
    type: oppositeType,
    status: CANDIDATE_STATUS,
    ...(item.owner && { owner: { $ne: item.owner } }),
  })
    .select('-verificationQuestion -verificationAnswer')
    .populate('owner', 'name')
    .sort({ createdAt: -1 })
    .limit(250);

  return rankMatches(item, candidates, { limit: 5, minimumScore: 18 });
}

export const listItems = asyncHandler(async (req, res) => {
  const { search, category, type, status, location, from, to, page = 1, limit = 12 } = req.query;
  const filter = {};
  if (category) filter.category = category;
  if (type) filter.type = type;
  if (status) filter.status = status;
  else filter.status = { $in: ['OPEN', 'CLAIM_PENDING'] };
  if (location) filter.location = { $regex: location.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (from || to) filter.date = { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(`${to}T23:59:59`) }) };
  if (search) filter.$text = { $search: search };

  const p = Math.max(1, Number(page));
  const n = Math.min(50, Math.max(1, Number(limit)));
  const [items, total] = await Promise.all([
    Item.find(filter)
      .select('-verificationQuestion -verificationAnswer')
      .populate('owner', 'name')
      .sort({ createdAt: -1 })
      .skip((p - 1) * n)
      .limit(n),
    Item.countDocuments(filter),
  ]);

  res.json({ items: items.map(publicItem), pagination: { page: p, pages: Math.ceil(total / n), total, limit: n } });
});

export const getItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id)
    .select('-verificationQuestion -verificationAnswer')
    .populate('owner', 'name');
  if (!item) return res.status(404).json({ message: 'Item not found' });
  res.json({ item: publicItem(item) });
});

export const createItem = asyncHandler(async (req, res) => {
  const { type, title, category, description, location, date, highValue } = req.body;
  if (!type || !title || !category || !description || !location || !date) {
    return res.status(400).json({ message: 'Complete all required item fields' });
  }
  if (!['LOST', 'FOUND'].includes(type)) return res.status(400).json({ message: 'Type must be LOST or FOUND' });
  if (type === 'FOUND' && (!req.body.verificationQuestion?.trim() || !req.body.verificationAnswer?.trim())) {
    return res.status(400).json({ message: 'FOUND items require a private question and answer' });
  }

  const item = await Item.create({
    owner: req.user._id,
    type,
    title,
    category,
    description,
    location,
    date,
    highValue: highValue === 'true' || highValue === true,
    images: imageUrls(req.files),
    ...(type === 'FOUND' && {
      verificationQuestion: req.body.verificationQuestion,
      verificationAnswer: req.body.verificationAnswer.trim().toLowerCase(),
    }),
  });

  await AuditLog.create({ actor: req.user._id, action: 'ITEM_CREATED', entityType: 'Item', entityId: item._id, ip: req.ip });

  // AI-powered match suggestions. Only high-confidence matches trigger
  // notifications so users are not spammed by weak keyword overlaps.
  let aiMatches = [];
  try {
    aiMatches = await aiMatchesFor(item);
  } catch (error) {
    console.error('AI match generation failed:', error.message);
  }

  const strongMatches = aiMatches.filter((match) => match.score >= 35).slice(0, 3);
  await Promise.allSettled(
    strongMatches.flatMap((match) => [
      notify(match.item.owner, 'Possible item match', `A ${type.toLowerCase()} post may match “${match.item.title}” (${match.score}% AI confidence).`, `/items/${item._id}`),
      notify(req.user, 'Possible item match', `Your ${type.toLowerCase()} post may match “${match.item.title}” (${match.score}% AI confidence).`, `/items/${match.item._id}`),
    ])
  );

  res.status(201).json({
    item: publicItem(item),
    matches: aiMatches.map((match) => ({ ...match, item: publicItem(match.item) })),
    ai: { scanned: aiMatches.length, provider: 'CampusFind NLP' },
    dropoffLocation: item.highValue && item.type === 'FOUND' ? process.env.DROPOFF_LOCATION : undefined,
  });
});

export const myItems = asyncHandler(async (req, res) => {
  const items = await Item.find({ owner: req.user._id })
    .select('-verificationQuestion -verificationAnswer')
    .sort({ createdAt: -1 });
  res.json({ items: items.map(publicItem) });
});

export const returnItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ message: 'Item not found' });
  if (req.user.role !== 'admin' && String(item.owner) !== String(req.user._id)) {
    return res.status(403).json({ message: 'Only the owner or admin can mark this returned' });
  }
  if (item.highValue && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'High-value handovers must be confirmed by an admin after checking college ID' });
  }
  item.status = 'RETURNED';
  item.returnedAt = new Date();
  await item.save();
  await Claim.updateMany(
    { item: item._id, status: 'APPROVED' },
    { status: 'RETURNED', handoverAt: new Date() }
  );
  await AuditLog.create({ actor: req.user._id, action: 'ITEM_RETURNED', entityType: 'Item', entityId: item._id, ip: req.ip });
  res.json({ item: publicItem(item) });
});

export const suggestions = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id).select('-verificationQuestion -verificationAnswer');
  if (!item) return res.status(404).json({ message: 'Item not found' });
  const matches = await aiMatchesFor(item);
  res.json({ items: matches.map((match) => publicItem(match.item)), matches });
});
