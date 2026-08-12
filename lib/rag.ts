import { DocumentChunk, readDb } from './db';

export interface SearchResult {
  chunk: DocumentChunk;
  score: number;
  matchedTerms: string[];
}

export interface RetrievalResult {
  results: SearchResult[];
  contextText: string;
  isConfident: boolean;
  topScore: number;
  sources: { title: string; header: string; category: string }[];
}

// Common multilingual stopwords to ignore during matching
const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'in', 'for', 'to', 'of', 'with', 'about',
  'what', 'when', 'where', 'how', 'who', 'why', 'can', 'you', 'please', 'tell', 'me', 'i', 'my', 'want',
  'know', 'hai', 'kya', 'hai', 'ka', 'ke', 'ki', 'ko', 'me', 'mein', 'se', 'bataiye', 'bataye', 'chahiye',
  'karna', 'kare', 'kaise', 'hoga', 'hogi', 'kitna', 'kitni', 'kab'
]);

// Semantic synonyms and school entity expansion map with Hindi & Hinglish support
const SYNONYMS_MAP: Record<string, string[]> = {
  admission: ['apply', 'enrollment', 'register', 'seat', 'nursery', 'lkg', 'ukg', 'dakhila', 'pravesh', 'eligibility', 'form', 'दाखिला', 'प्रवेश', 'एडमिशन', 'फॉर्म'],
  fees: ['fee', 'tuition', 'monthly', 'annual', 'concession', 'discount', 'paisa', 'kitna', 'kitni', 'shulk', 'फीस', 'शुल्क', 'पैसे', 'खर्चा', 'रुपये'],
  timing: ['time', 'hours', 'gate', 'schedule', 'samay', 'open', 'close', 'morning', 'afternoon', 'समय', 'टाइमिंग', 'टाइम', 'कब खुलता', 'छुट्टी', 'बजे'],
  bus: ['transport', 'van', 'route', 'pickup', 'drop', 'driver', 'gaadi', 'vahan', 'बस', 'गाड़ी', 'ट्रांसपोर्ट', 'वैन', 'आने जाने'],
  principal: ['samar', 'sir', 'headmaster', 'director', 'samar sir', 'meeting', 'appointment', '9005037440', 'समर', 'प्रिंसिपल', 'डायरेक्टर', 'सर'],
  contact: ['phone', 'mobile', 'call', 'number', 'email', 'office', 'address', 'location', 'where', 'kahan', 'pratapgarh', 'kithawar', 'sbi', 'saibari', '9451047718', 'फोन', 'मोबाइल', 'नंबर', 'पता', 'कहाँ', 'प्रतापगढ़', 'किथावर', 'एसबीआई'],
  classes: ['grade', 'standard', 'play', 'kg', 'lkg', 'ukg', 'sections', 'कक्षा', 'क्लास', 'वर्ग'],
  facilities: ['library', 'lab', 'sports', 'smart classroom', 'cctv', 'ground', 'robotics', 'stem', 'खेल', 'लैब', 'लाइब्रेरी', 'सुविधाएं'],
  policies: ['uniform', 'dress', 'attendance', 'leave', 'tc', 'transfer certificate', 'ड्रेस', 'यूनिफॉर्म', 'छुट्टी', 'हाजिरी']
};

export function tokenizeAndExpand(query: string): string[] {
  const clean = query
    .toLowerCase()
    .replace(/[^\w\s\u0900-\u097F]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));

  const expanded = new Set<string>(clean);

  clean.forEach((word) => {
    Object.entries(SYNONYMS_MAP).forEach(([key, syns]) => {
      if (word === key || syns.includes(word)) {
        expanded.add(key);
        syns.forEach((s) => expanded.add(s));
      }
    });
  });

  return Array.from(expanded);
}

export function searchSchoolKnowledge(query: string, maxResults = 4): RetrievalResult {
  const db = readDb();
  const queryTokens = tokenizeAndExpand(query);

  if (queryTokens.length === 0) {
    return {
      results: [],
      contextText: '',
      isConfident: false,
      topScore: 0,
      sources: [],
    };
  }

  const scoredChunks: SearchResult[] = [];

  db.chunks.forEach((chunk) => {
    let score = 0;
    const matchedTerms: string[] = [];
    const contentLower = chunk.content.toLowerCase();
    const headerLower = chunk.header.toLowerCase();
    const titleLower = chunk.docTitle.toLowerCase();

    queryTokens.forEach((token) => {
      let termMatched = false;

      // Header match (highest weight)
      if (headerLower.includes(token)) {
        score += 8;
        termMatched = true;
      }
      // Document title match
      if (titleLower.includes(token)) {
        score += 5;
        termMatched = true;
      }
      // Keyword array match
      if (chunk.keywords.includes(token)) {
        score += 3;
        termMatched = true;
      }
      // Content occurrence count
      const regex = new RegExp(`\\b${token}`, 'gi');
      const matches = contentLower.match(regex);
      if (matches) {
        score += Math.min(matches.length * 1.5, 6);
        termMatched = true;
      }

      if (termMatched) {
        matchedTerms.push(token);
      }
    });

    // Bonus for matching multiple query terms
    const uniqueMatches = new Set(matchedTerms).size;
    if (uniqueMatches > 1) {
      score += uniqueMatches * 3;
    }

    // Include chunks with matching terms
    if (score >= 3 && matchedTerms.length >= 1) {
      scoredChunks.push({
        chunk,
        score,
        matchedTerms: Array.from(new Set(matchedTerms)),
      });
    }
  });

  // Sort descending by score
  scoredChunks.sort((a, b) => b.score - a.score);

  const topResults = scoredChunks.slice(0, maxResults);
  const topScore = topResults.length > 0 ? topResults[0].score : 0;
  // Confident when score is sufficient
  const isConfident = topScore >= 6 && topResults.length > 0;

  const contextText = topResults
    .map((r) => `[Source: ${r.chunk.docTitle} > ${r.chunk.header}]\n${r.chunk.content}`)
    .join('\n\n---\n\n');

  const sources = topResults.map((r) => ({
    title: r.chunk.docTitle,
    header: r.chunk.header,
    category: r.chunk.category,
  }));

  return {
    results: topResults,
    contextText,
    isConfident,
    topScore,
    sources,
  };
}

export function getFullKnowledgeBaseContext(): string {
  const db = readDb();
  if (!db.documents || db.documents.length === 0) {
    return 'No documents in knowledge base.';
  }

  return db.documents
    .map(
      (doc) =>
        `### DOCUMENT: ${doc.title} (Category: ${doc.category})\n${doc.content.trim()}`
    )
    .join('\n\n====================\n\n');
}

