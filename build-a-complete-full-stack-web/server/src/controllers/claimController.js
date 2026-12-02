import Item from '../models/Item.js';
import Claim from '../models/Claim.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { imageUrls } from '../middleware/upload.js';
import { notify } from '../utils/notify.js';
import asyncHandler from '../utils/asyncHandler.js';

const adminIds = async () => (await User.find({ role: 'admin', active: true })).map((user) => user._id);

export const getClaimQuestion = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.itemId).select('+verificationQuestion');
  if (!item) return res.status(404).json({ message: 'Item not found' });
  if (item.type !== 'FOUND' || String(item.owner) === String(req.user._id)) {
    return res.status(403).json({ message: 'This verification question is not available to you' });
  }
  if (!['OPEN', 'CLAIM_PENDING'].includes(item.status)) {
    return res.status(400).json({ message: 'This item is no longer available' });
  }
  res.json({ question: item.verificationQuestion });
});

export const createClaim = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.itemId).select('+verificationQuestion +verificationAnswer');
  if (!item) return res.status(404).json({ message: 'Item not found' });
  if (String(item.owner) === String(req.user._id)) {
    return res.status(400).json({ message: 'You cannot claim your own item' });
  }
  if (item.status !== 'OPEN') return res.status(400).json({ message: 'This item is no longer available for new claims' });

  const existing = await Claim.findOne({ item: item._id, claimer: req.user._id, status: 'PENDING' });
  if (existing) return res.status(409).json({ message: 'You already have a pending claim for this item' });

  const max = Number(process.env.MAX_FAILED_CLAIMS || 3);
  const failed = await Claim.countDocuments({ item: item._id, claimer: req.user._id, status: 'REJECTED' });
  if (failed >= max) return res.status(429).json({ message: `Claim attempt limit reached (${max})` });

  if (!req.body.description?.trim() || !req.body.answer?.trim()) {
    return res.status(400).json({ message: 'Describe the item and answer the verification question' });
  }

  // Atomically lock the item so two simultaneous claims cannot both pass the
  // "OPEN" check. This is the race-safe version of the old read-then-write.
  const lockedItem = await Item.findOneAndUpdate(
    { _id: item._id, status: 'OPEN' },
    { $set: { status: 'CLAIM_PENDING' } },
    { new: true }
  ).select('+verificationQuestion +verificationAnswer');

  if (!lockedItem) return res.status(409).json({ message: 'Another claim was just submitted. Please try again shortly.' });

  const answer = req.body.answer.trim().toLowerCase();
  let claim;
  try {
    claim = await Claim.create({
      item: item._id,
      claimer: req.user._id,
      description: req.body.description,
      answer,
      answerMatch: lockedItem.type === 'FOUND' && answer === lockedItem.verificationAnswer,
      proof: imageUrls(req.files),
    });
  } catch (error) {
    // Release the item if the claim could not be stored.
    await Item.updateOne({ _id: item._id, status: 'CLAIM_PENDING' }, { $set: { status: 'OPEN' } });
    throw error;
  }

  await AuditLog.create({
    actor: req.user._id,
    action: 'CLAIM_CREATED',
    entityType: 'Claim',
    entityId: claim._id,
    details: { item: item._id },
    ip: req.ip,
  });

  const owner = await User.findById(item.owner);
  await Promise.allSettled([
    notify(owner, 'New item claim', `${req.user.name} has submitted a claim for “${item.title}”.`, '/dashboard'),
    ...(await adminIds()).map((id) => notify({ _id: id }, 'New item claim', `A claim was submitted for “${item.title}”.`, '/admin')),
  ]);

  res.status(201).json({
    claim: { ...claim.toObject(), answerMatch: claim.answerMatch },
    message: item.highValue
      ? `High-value handover must take place at ${process.env.DROPOFF_LOCATION || 'the security desk'}.`
      : 'Claim submitted for review.',
  });
});

export const listClaims = asyncHandler(async (req, res) => {
  const filter =
    req.user.role === 'admin'
      ? {}
      : { $or: [{ claimer: req.user._id }, { item: { $in: await Item.find({ owner: req.user._id }).distinct('_id') } }] };
  if (req.query.mine === 'true') filter.claimer = req.user._id;

  const claims = await Claim.find(filter)
    .select('+answer')
    .populate('claimer', 'name email usn')
    .populate({
      path: 'item',
      select: '+verificationQuestion title type category location highValue owner',
      populate: { path: 'owner', select: 'name email' },
    })
    .sort({ createdAt: -1 });

  res.json({ claims });
});

export const decideClaim = asyncHandler(async (req, res) => {
  const claim = await Claim.findById(req.params.id).select('+answer').populate('item');
  if (!claim) return res.status(404).json({ message: 'Claim not found' });
  if (claim.status !== 'PENDING') return res.status(400).json({ message: 'This claim has already been decided' });
  if (req.user.role !== 'admin' && String(claim.item.owner) !== String(req.user._id)) {
    return res.status(403).json({ message: 'Only the finder or admin can decide this claim' });
  }
  if (!['APPROVED', 'REJECTED'].includes(req.body.status)) {
    return res.status(400).json({ message: 'Status must be APPROVED or REJECTED' });
  }

  claim.status = req.body.status;
  claim.decisionNote = String(req.body.note || '').slice(0, 500);
  claim.decidedBy = req.user._id;
  claim.decidedAt = new Date();
  await claim.save();

  const item = await Item.findById(claim.item._id);
  item.status = req.body.status === 'APPROVED' ? 'CLAIM_PENDING' : 'OPEN';
  await item.save();

  // If one claim wins, close the remaining pending claims for the same item so
  // they cannot be approved later by mistake.
  if (req.body.status === 'APPROVED') {
    const otherPending = await Claim.find({ item: item._id, _id: { $ne: claim._id }, status: 'PENDING' }).populate('claimer', 'name email');
    await Claim.updateMany(
      { item: item._id, _id: { $ne: claim._id }, status: 'PENDING' },
      {
        $set: {
          status: 'REJECTED',
          decisionNote: 'Another claim for this item was approved.',
          decidedBy: req.user._id,
          decidedAt: new Date(),
        },
      }
    );
    await Promise.allSettled(
      otherPending.map((other) =>
        notify(other.claimer, 'Claim closed', `Your claim for “${item.title}” was closed because another claim was approved.`, '/dashboard')
      )
    );
  }

  await AuditLog.create({
    actor: req.user._id,
    action: `CLAIM_${req.body.status}`,
    entityType: 'Claim',
    entityId: claim._id,
    details: { note: claim.decisionNote, answerMatch: claim.answerMatch },
    ip: req.ip,
  });

  const claimer = await User.findById(claim.claimer);
  await notify(
    claimer,
    `Claim ${req.body.status.toLowerCase()}`,
    `Your claim for “${item.title}” was ${req.body.status.toLowerCase()}.${claim.decisionNote ? ` Note: ${claim.decisionNote}` : ''}`,
    '/dashboard'
  );

  res.json({
    claim,
    message:
      item.highValue && req.body.status === 'APPROVED'
        ? `Approved. Complete handover at ${process.env.DROPOFF_LOCATION || 'the security desk'}; admin must verify the college ID.`
        : 'Claim decision saved.',
  });
});

export const confirmHandover = asyncHandler(async (req, res) => {
  const claim = await Claim.findById(req.params.id).populate('item');
  if (!claim) return res.status(404).json({ message: 'Claim not found' });
  if (claim.status !== 'APPROVED') return res.status(400).json({ message: 'Only approved claims can be handed over' });

  claim.status = 'RETURNED';
  claim.handoverAt = new Date();
  await claim.save();

  const item = await Item.findById(claim.item._id);
  item.status = 'RETURNED';
  item.returnedAt = new Date();
  await item.save();

  await AuditLog.create({
    actor: req.user._id,
    action: 'HANDOVER_CONFIRMED',
    entityType: 'Claim',
    entityId: claim._id,
    details: { item: item._id },
    ip: req.ip,
  });

  await notify(await User.findById(claim.claimer), 'Handover complete', `The handover for “${item.title}” was confirmed by campus staff.`, '/dashboard');
  res.json({ claim, item });
});

export const myClaims = asyncHandler(async (req, res) => {
  const claims = await Claim.find({ claimer: req.user._id })
    .populate('item', 'title type category status highValue images location')
    .sort({ createdAt: -1 });
  res.json({ claims });
});
