import Item from '../models/Item.js';
import asyncHandler from '../utils/asyncHandler.js';
import { rankMatches, inferCategory, aiEngineInfo } from '../services/aiMatcher.js';
import { generateListingDraft, aiProviderInfo } from '../services/ai.js';

const CANDIDATE_STATUS = { $in: ['OPEN', 'CLAIM_PENDING'] };
const CANDIDATE_LIMIT = 250;

function cleanItem(item) {
  const plain = item?.toObject ? item.toObject() : { ...item };
  delete plain.verificationQuestion;
  delete plain.verificationAnswer;
  return plain;
}

function shapeMatches(matches) {
  return matches.map((match) => ({ ...match, item: cleanItem(match.item) }));
}

/**
 * GET /api/items/:id/ai-matches
 * Pull the item and candidate listings from MongoDB, then rank them with the
 * CampusFind NLP engine.
 */
export const matchesForItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id).select('-verificationQuestion -verificationAnswer');
  if (!item) return res.status(404).json({ message: 'Item not found' });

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
    .limit(CANDIDATE_LIMIT);

  const matches = rankMatches(item, candidates, { limit: 5, minimumScore: 18 });

  res.json({
    matches: shapeMatches(matches),
    ai: { ...aiProviderInfo(), ...aiEngineInfo() },
    scanned: candidates.length,
  });
});

/**
 * POST /api/ai/match
 * Natural-language "I lost a blue bottle near the library" search.
 */
export const smartMatch = asyncHandler(async (req, res) => {
  const description = String(req.body.description || '').trim();
  const type = req.body.type === 'FOUND' ? 'FOUND' : 'LOST';

  if (description.length < 4) {
    return res.status(400).json({ message: 'Describe the item in a few words so the AI can search.' });
  }
  if (description.length > 1000) {
    return res.status(400).json({ message: 'Please keep the description under 1000 characters.' });
  }

  const candidateType = type === 'LOST' ? 'FOUND' : 'LOST';
  const inferredCategory = inferCategory(description);

  const candidates = await Item.find({
    type: candidateType,
    status: CANDIDATE_STATUS,
    ...(req.user?._id && { owner: { $ne: req.user._id } }),
  })
    .select('-verificationQuestion -verificationAnswer')
    .populate('owner', 'name')
    .sort({ createdAt: -1 })
    .limit(CANDIDATE_LIMIT);

  const query = {
    title: description,
    description,
    type,
    category: inferredCategory === 'Others' ? '' : inferredCategory,
    date: new Date(),
  };

  const matches = rankMatches(query, candidates, { limit: 6, minimumScore: 15 });

  res.json({
    matches: shapeMatches(matches),
    inferredCategory,
    scanned: candidates.length,
    ai: { ...aiProviderInfo(), ...aiEngineInfo() },
  });
});

/**
 * POST /api/ai/draft
 * AI-assisted listing draft. Uses an LLM when configured, local NLP otherwise.
 */
export const draftListing = asyncHandler(async (req, res) => {
  const type = req.body.type === 'LOST' ? 'LOST' : 'FOUND';
  const category = String(req.body.category || 'Others');
  const result = await generateListingDraft({ notes: req.body.notes, type, category });
  res.json(result);
});

/**
 * GET /api/ai/status
 */
export const aiStatus = asyncHandler(async (_req, res) => {
  res.json({ ai: { ...aiProviderInfo(), ...aiEngineInfo() } });
});
