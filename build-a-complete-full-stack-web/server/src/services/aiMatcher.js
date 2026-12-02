/**
 * CampusFind AI matcher.
 *
 * A lightweight NLP engine that ranks lost/found listings by how likely they
 * describe the same physical item. It uses token normalisation, synonym
 * folding, TF-IDF weighted cosine similarity, category/location/date signals,
 * and colour detection. This runs entirely on the server so the demo works
 * without any paid API key. An optional LLM layer (see services/ai.js) is used
 * only for generating post drafts.
 */

const STOPWORDS = new Set(
  `a an the and or but if then than that this these those i you he she it we they my your his her its our their
   is are was were be been being have has had do does did can could should would will just very really about near
   around at in on of to for from with without by as into over under again more most some any all both each few other
   such no nor not only own same so too don now s t please help need find found lost searching looking someone
   something item items thing things campus college near around today yesterday morning evening afternoon`
    .split(/\s+/)
    .filter(Boolean)
);

const SYNONYMS = {
  earbud: 'earphone',
  earbuds: 'earphone',
  earphone: 'earphone',
  earphones: 'earphone',
  headphone: 'headphone',
  headphones: 'headphone',
  airpods: 'earphone',
  buds: 'earphone',
  bottle: 'bottle',
  flask: 'bottle',
  waterbottle: 'bottle',
  sipper: 'bottle',
  bag: 'bag',
  bags: 'bag',
  backpack: 'bag',
  rucksack: 'bag',
  handbag: 'bag',
  purse: 'wallet',
  wallet: 'wallet',
  books: 'book',
  book: 'book',
  notebook: 'notebook',
  notebooks: 'notebook',
  notes: 'notebook',
  laptop: 'laptop',
  macbook: 'laptop',
  phone: 'phone',
  mobile: 'phone',
  cellphone: 'phone',
  smartphone: 'phone',
  charger: 'charger',
  adaptor: 'charger',
  adapter: 'charger',
  id: 'id',
  card: 'card',
  identity: 'id',
  keys: 'key',
  key: 'key',
  keychain: 'key',
  umbrella: 'umbrella',
  glasses: 'glasses',
  spectacles: 'glasses',
  watch: 'watch',
  wristwatch: 'watch',
  calculator: 'calculator',
  cycle: 'cycle',
  bicycle: 'cycle',
  bike: 'cycle',
  pen: 'pen',
  pens: 'pen',
  pencil: 'pencil',
  pencils: 'pencil',
  eraser: 'eraser',
  file: 'file',
  folder: 'folder',
  shoes: 'shoe',
  shoe: 'shoe',
  sandals: 'sandal',
  sandal: 'sandal',
  jacket: 'jacket',
  hoodie: 'hoodie',
  sweater: 'sweater',
  cap: 'cap',
  hat: 'cap',
  ring: 'ring',
  bracelet: 'bracelet',
  chain: 'chain',
  pendant: 'pendant',
  earring: 'earring',
  glassescase: 'case',
  case: 'case',
  cover: 'cover',
  pouch: 'pouch',
  cable: 'cable',
  wire: 'cable',
  mouse: 'mouse',
  keyboard: 'keyboard',
  pendrive: 'pendrive',
  drive: 'pendrive',
  usb: 'pendrive',
  powerbank: 'powerbank',
  speaker: 'speaker',
  camera: 'camera',
};

const COLORS = new Set([
  'black', 'white', 'blue', 'red', 'green', 'yellow', 'grey', 'gray', 'brown',
  'pink', 'purple', 'orange', 'silver', 'gold', 'navy', 'maroon', 'beige',
  'transparent', 'multicolour', 'multicolor',
]);

const CATEGORY_HINTS = [
  { category: 'Electronics', words: ['laptop', 'phone', 'earphone', 'charger', 'cable', 'mouse', 'keyboard', 'pendrive', 'powerbank', 'speaker', 'camera', 'calculator', 'tablet', 'watch'] },
  { category: 'ID/Cards', words: ['id', 'card', 'identity', 'license', 'licence', 'pass', 'badge'] },
  { category: 'Books', words: ['book', 'notebook', 'notes', 'textbook', 'novel', 'lab', 'manual'] },
  { category: 'Accessories', words: ['watch', 'ring', 'bracelet', 'chain', 'pendant', 'earring', 'glasses', 'umbrella', 'cap', 'belt'] },
  { category: 'Bags', words: ['bag', 'backpack', 'rucksack', 'handbag', 'pouch', 'wallet'] },
  { category: 'Keys', words: ['key', 'keychain', 'remote'] },
];

function stem(word) {
  let value = word;
  if (value.length > 4 && value.endsWith('ies')) value = `${value.slice(0, -3)}y`;
  else if (value.length > 5 && value.endsWith('ing')) value = value.slice(0, -3);
  else if (value.length > 4 && value.endsWith('ed')) value = value.slice(0, -2);
  else if (value.length > 3 && value.endsWith('es')) value = value.slice(0, -2);
  else if (value.length > 3 && value.endsWith('s') && !value.endsWith('ss') && !value.endsWith('us')) value = value.slice(0, -1);
  return value;
}

function normaliseWord(word) {
  const clean = String(word || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!clean) return '';
  return SYNONYMS[clean] || stem(clean);
}

export function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 1 && !STOPWORDS.has(word))
    .map(normaliseWord)
    .filter((word) => word.length > 1);
}

function termCounts(tokens) {
  const counts = new Map();
  for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);
  return counts;
}

function buildIdf(documents) {
  const total = documents.length;
  const frequency = new Map();
  for (const document of documents) {
    for (const token of new Set(document)) frequency.set(token, (frequency.get(token) || 0) + 1);
  }
  return (token) => Math.log((total + 1) / ((frequency.get(token) || 0) + 1)) + 1;
}

function weightedCosine(leftTokens, rightTokens, idf) {
  if (!leftTokens.length || !rightTokens.length) return 0;
  const left = termCounts(leftTokens);
  const right = termCounts(rightTokens);
  let dot = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;
  for (const [token, count] of left) {
    const weight = idf(token);
    leftMagnitude += (count * weight) ** 2;
    const other = right.get(token) || 0;
    if (other) dot += count * other * weight ** 2;
  }
  for (const [token, count] of right) {
    const weight = idf(token);
    rightMagnitude += (count * weight) ** 2;
  }
  if (!leftMagnitude || !rightMagnitude) return 0;
  return dot / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

function tokenSet(tokens) {
  return new Set(tokens);
}

function fractionPresent(source, targetSet) {
  if (!source.length) return 0;
  let hits = 0;
  for (const token of new Set(source)) if (targetSet.has(token)) hits += 1;
  return hits / new Set(source).size;
}

function dateSimilarity(left, right) {
  if (!left || !right) return 0.5;
  const leftDate = new Date(left);
  const rightDate = new Date(right);
  if (Number.isNaN(leftDate.getTime()) || Number.isNaN(rightDate.getTime())) return 0.5;
  const days = Math.abs(leftDate.getTime() - rightDate.getTime()) / 86400000;
  return Math.max(0, 1 - days / 45);
}

function colourOverlap(leftTokens, rightTokens) {
  const left = new Set(leftTokens.filter((token) => COLORS.has(token)));
  const right = new Set(rightTokens.filter((token) => COLORS.has(token)));
  if (!left.size || !right.size) return [];
  return [...left].filter((colour) => right.has(colour));
}

function toPlain(document) {
  return document?.toObject ? document.toObject() : document;
}

/**
 * Rank candidate listings against a query listing.
 *
 * @param {object} query - { title, description, category, location, date, type }
 * @param {object[]} candidates - item documents from MongoDB
 * @param {{ limit?: number, minimumScore?: number }} options
 * @returns {{ item: object, score: number, confidence: string, reasons: string[] }[]}
 */
export function rankMatches(query, candidates = [], options = {}) {
  const limit = options.limit ?? 5;
  const minimumScore = options.minimumScore ?? 20;

  const plainQuery = toPlain(query) || {};
  const plainCandidates = candidates.map(toPlain).filter(Boolean);
  if (!plainCandidates.length) return [];

  const queryTitle = tokenize(plainQuery.title);
  const queryDescription = tokenize(plainQuery.description);
  const queryText = tokenize(
    [plainQuery.title, plainQuery.description, plainQuery.category, plainQuery.location].filter(Boolean).join(' ')
  );
  if (!queryText.length) return [];

  const candidateTokens = plainCandidates.map((candidate) =>
    tokenize(
      [candidate.title, candidate.description, candidate.category, candidate.location].filter(Boolean).join(' ')
    )
  );
  const candidateTitleTokens = plainCandidates.map((candidate) => tokenize(candidate.title));
  const candidateLocationTokens = plainCandidates.map((candidate) => tokenize(candidate.location));
  const queryLocationTokens = tokenize(plainQuery.location);

  // TF-IDF is calculated over the whole candidate pool plus the query so that
  // distinctive words (e.g. "hydroflask") matter more than common ones.
  const idf = buildIdf([...candidateTokens, queryText]);

  const results = plainCandidates.map((candidate, index) => {
    const docTokens = candidateTokens[index];
    const docSet = tokenSet(docTokens);

    const textSimilarity = weightedCosine(queryText, docTokens, idf);
    const titleSimilarity = weightedCosine(queryTitle.length ? queryTitle : queryDescription, candidateTitleTokens[index], idf);
    const coverage = fractionPresent(queryText, docSet);
    const descriptionCoverage = fractionPresent([...queryTitle, ...queryDescription], docSet);
    const categoryMatch = plainQuery.category && candidate.category && plainQuery.category === candidate.category ? 1 : 0;
    const locationSimilarity = weightedCosine(queryLocationTokens, candidateLocationTokens[index], idf);
    const dateScore = dateSimilarity(plainQuery.date, candidate.date);
    const sharedColours = colourOverlap(queryText, docTokens);

    let score =
      textSimilarity * 0.42 +
      titleSimilarity * 0.15 +
      descriptionCoverage * 0.13 +
      coverage * 0.08 +
      categoryMatch * 0.10 +
      locationSimilarity * 0.07 +
      dateScore * 0.05;

    if (sharedColours.length) score += 0.04;
    score = Math.max(0, Math.min(1, score));
    const percentage = Math.round(score * 100);

    const sharedTokens = [...new Set(queryText)]
      .filter((token) => docSet.has(token))
      .sort((left, right) => idf(right) - idf(left))
      .slice(0, 4);

    const reasons = [];
    if (sharedTokens.length) reasons.push(`Shared keywords: ${sharedTokens.join(', ')}`);
    if (sharedColours.length) reasons.push(`Same colour: ${sharedColours.join(', ')}`);
    if (categoryMatch) reasons.push(`Same category: ${candidate.category}`);
    if (locationSimilarity >= 0.45) reasons.push(`Similar location: ${candidate.location}`);
    if (dateScore >= 0.8) reasons.push('Posted around the same date');
    if (!reasons.length && coverage > 0) reasons.push('Some words overlap');

    const confidence = percentage >= 70 ? 'High' : percentage >= 45 ? 'Medium' : 'Low';

    return { item: candidate, score: percentage, confidence, reasons };
  });

  return results
    .filter((result) => result.score >= minimumScore)
    .sort((left, right) => right.score - left.score || new Date(right.item.date) - new Date(left.item.date))
    .slice(0, limit);
}

export function inferCategory(text) {
  const tokens = tokenize(text);
  let best = { category: 'Others', hits: 0 };
  for (const entry of CATEGORY_HINTS) {
    const hits = tokens.filter((token) => entry.words.includes(token)).length;
    if (hits > best.hits) best = { category: entry.category, hits };
  }
  return best.category;
}

export function aiEngineInfo() {
  return {
    engine: 'CampusFind NLP',
    version: 'tfidf-v1',
    capabilities: ['smart-match', 'draft-assist', 'category-inference'],
  };
}
