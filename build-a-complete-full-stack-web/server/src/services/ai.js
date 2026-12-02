/**
 * AI service for CampusFind.
 *
 * Two layers:
 *  1. Optional LLM draft assistant (any OpenAI-compatible endpoint).
 *  2. A deterministic built-in NLP fallback so the app still works offline
 *     and during a demo with no API key configured.
 */

import { inferCategory } from './aiMatcher.js';

const CATEGORY_NAMES = ['Electronics', 'ID/Cards', 'Books', 'Accessories', 'Bags', 'Keys', 'Others'];

const VERIFICATION_QUESTIONS = {
  Electronics: 'What lock-screen image, sticker, or scratch makes this device uniquely yours?',
  'ID/Cards': 'What name and USN are printed on the card?',
  Books: 'What is written on the inside cover or a memorable page?',
  Accessories: 'What small mark, engraving, or detail is only visible up close?',
  Bags: 'What is inside the bag, or what is attached to the zip?',
  Keys: 'What keychain or key is attached to the ring?',
  Others: 'What identifying detail would only the true owner know?',
};

function aiConfig() {
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || '';
  return {
    apiKey,
    baseUrl: (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    enabled: Boolean(apiKey),
  };
}

export function aiProviderInfo() {
  const config = aiConfig();
  return {
    provider: config.enabled ? 'llm' : 'local-nlp',
    model: config.enabled ? config.model : 'campusfind-nlp-v1',
    llmEnabled: config.enabled,
    engine: config.enabled ? 'OpenAI-compatible LLM' : 'Built-in TF-IDF NLP',
  };
}

function titleCase(value) {
  return value
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
    .replace(/\bId\b/g, 'ID')
    .replace(/\bUsn\b/g, 'USN');
}

function cleanNotes(notes) {
  return String(notes || '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s"'“”]+|[\s"'“”]+$/g, '')
    .trim();
}

function localDraft(notes, type, category) {
  const clean = cleanNotes(notes);
  const inferred = category && category !== 'Others' ? category : inferCategory(clean);
  const finalCategory = CATEGORY_NAMES.includes(inferred) ? inferred : 'Others';

  let title = clean
    .split(/[.!?\n]/)[0]
    .replace(/^(i|we)\s+(lost|found|saw|spotted|picked up|have)\s+(a|an|the|my|our)?\s*/i, '')
    .replace(/^(found|lost|saw|spotted|picked up)\s+(a|an|the|my|our)?\s*/i, '')
    .replace(/^(a|an|the|my|our)\s+/i, '')
    .replace(/\s+(in|at|near|on|outside|inside|from|during|after|before|this|yesterday|today)\s+.*$/i, '')
    .replace(/[,;:].*$/, '')
    .replace(/\s+(found|lost|seen|spotted|picked)\s*$/i, '')
    .trim();

  title = title.split(/\s+/).slice(0, 8).join(' ');
  if (!title) title = `${finalCategory === 'Others' ? 'Campus' : finalCategory} item`;
  if (title.length > 78) title = `${title.slice(0, 75).trim()}…`;

  const sentence = clean ? `${clean.charAt(0).toUpperCase()}${clean.slice(1)}` : '';
  const description = clean
    ? `${sentence}${/[.!?]$/.test(sentence) ? '' : '.'} ${type === 'FOUND'
        ? 'I have kept it safe and will hand it over after verification.'
        : 'If you found it, please contact me through CampusFind.'}`
    : `${type === 'FOUND' ? 'Found' : 'Lost'} on campus. Please reach out through CampusFind so we can verify the details.`;

  return {
    title: titleCase(title),
    description,
    category: finalCategory,
    verificationQuestion: VERIFICATION_QUESTIONS[finalCategory] || VERIFICATION_QUESTIONS.Others,
  };
}

async function llmDraft(notes, type, category, config) {
  const prompt = `You are CampusFind, a helpful assistant for a college lost-and-found board.
A student wrote these notes about a ${type === 'FOUND' ? 'found' : 'lost'} item:
"${notes}"

Create a clear listing draft. Reply with ONLY valid JSON in this exact shape:
{
  "title": "short title, max 80 characters",
  "description": "2-3 friendly sentences with identifying details but no private secrets",
  "category": one of ${JSON.stringify(CATEGORY_NAMES)},
  "verificationQuestion": "one question only the true owner can answer"
}
Do not invent facts that are not implied by the notes. Keep it safe and concise.`;

  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You turn rough lost-and-found notes into clean structured listings. Always return JSON.' },
        { role: 'user', content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(Number(process.env.AI_TIMEOUT_MS || 12000)),
  });

  if (!response.ok) throw new Error(`AI provider returned ${response.status}`);
  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty AI response');

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('AI response was not JSON');
    parsed = JSON.parse(match[0]);
  }

  const finalCategory = CATEGORY_NAMES.includes(parsed.category) ? parsed.category : localDraft(notes, type, category).category;
  return {
    title: String(parsed.title || '').trim().slice(0, 100) || localDraft(notes, type, category).title,
    description: String(parsed.description || '').trim().slice(0, 1500) || localDraft(notes, type, category).description,
    category: finalCategory,
    verificationQuestion:
      String(parsed.verificationQuestion || '').trim().slice(0, 300) ||
      VERIFICATION_QUESTIONS[finalCategory] ||
      VERIFICATION_QUESTIONS.Others,
  };
}

/**
 * Generate a listing draft from rough student notes. Falls back to local NLP
 * whenever the LLM is missing, slow, or returns something unusable.
 */
export async function generateListingDraft({ notes, type = 'FOUND', category = 'Others' }) {
  const clean = cleanNotes(notes);
  if (!clean) {
    const error = new Error('Write a few words about the item first.');
    error.status = 400;
    throw error;
  }
  if (clean.length > 1200) {
    const error = new Error('Please keep the notes under 1200 characters.');
    error.status = 400;
    throw error;
  }

  const config = aiConfig();
  if (config.enabled) {
    try {
      const draft = await llmDraft(clean, type, category, config);
      return { draft, ai: { ...aiProviderInfo(), usedFallback: false } };
    } catch (error) {
      console.warn('AI draft fell back to local NLP:', error.message);
      return {
        draft: localDraft(clean, type, category),
        ai: {
          ...aiProviderInfo(),
          provider: 'local-nlp',
          model: 'campusfind-nlp-v1',
          llmEnabled: false,
          engine: 'Built-in TF-IDF NLP',
          usedFallback: true,
        },
      };
    }
  }

  return { draft: localDraft(clean, type, category), ai: { ...aiProviderInfo(), usedFallback: false } };
}
