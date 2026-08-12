import { GoogleGenerativeAI } from '@google/generative-ai';
import { readDb, writeDb, ConversationMessage, Conversation } from './db';
import { searchSchoolKnowledge, getFullKnowledgeBaseContext, RetrievalResult } from './rag';
import { generateReceptionistSystemPrompt } from './receptionist-prompt';

export interface ChatResponsePayload {
  reply: string;
  language: 'en' | 'hi' | 'hinglish';
  detectedMemory: {
    studentName?: string;
    targetClass?: string;
    topic?: string;
  };
  sources: { title: string; header: string; category: string }[];
  isFallback: boolean;
  suggestCallback: boolean;
}

// Helper: detect language
export function detectLanguage(text: string): 'en' | 'hi' | 'hinglish' {
  if (/[\u0900-\u097F]/.test(text)) {
    return 'hi';
  }

  const hinglishWords = [
    'kya', 'hai', 'kaise', 'bataiye', 'bataye', 'chahiye', 'karna', 'kare', 'hoga', 'hogi',
    'kitna', 'kitni', 'kab', 'admission', 'fees', 'mera', 'meri', 'bachha', 'beta', 'beti',
    'namaste', 'shukriya', 'dhanyawad', 'school', 'kab', 'chhutti', 'pariksha', 'kahan', 'sir', 'bhi'
  ];

  const lower = text.toLowerCase();
  const words = lower.split(/\s+/);
  const matchedHinglish = words.filter((w) => hinglishWords.includes(w));

  if (matchedHinglish.length >= 2 || (words.length <= 4 && matchedHinglish.length >= 1)) {
    return 'hinglish';
  }

  return 'en';
}

// Helper: extract memory entities
export function extractEntities(
  text: string,
  currentMemory?: { studentName?: string; targetClass?: string }
): { studentName?: string; targetClass?: string } {
  const result = { ...currentMemory };

  // Class detection (Nursery, LKG, UKG, Class 1 to 10, etc.)
  const classMatch = text.match(/\b(play\s*kg|nursery|lkg|ukg|kg|class\s*([0-9]{1,2}|[ivxlcdm]+)|grade\s*([0-9]{1,2})|([0-9]{1,2})(?:st|nd|rd|th)?\s*(?:standard|class|grade)?)\b/i);
  if (classMatch) {
    let cls = classMatch[0].trim();
    if (/^[0-9]{1,2}$/.test(cls)) {
      cls = `Class ${cls}`;
    } else if (/^[0-9]{1,2}(?:st|nd|rd|th)$/i.test(cls)) {
      cls = `Class ${parseInt(cls, 10)}`;
    }
    result.targetClass = cls.toUpperCase();
  }

  const EXCLUDED_NAME_WORDS = new Set([
    'in', 'at', 'is', 'for', 'studies', 'study', 'studying', 'class', 'grade', 'school',
    'admission', 'to', 'the', 'ka', 'ki', 'ke', 'mein', 'padhta', 'padhti', 'hai'
  ]);

  const nameMatch = text.match(/(?:son|daughter|child|name is|naam hai|beta|beti)\s+([A-Za-z]+)/i);
  if (nameMatch && nameMatch[1]) {
    const candidate = nameMatch[1].trim();
    if (!EXCLUDED_NAME_WORDS.has(candidate.toLowerCase()) && candidate.length > 1) {
      result.studentName = candidate.charAt(0).toUpperCase() + candidate.slice(1);
    }
  }

  return result;
}

// Extract the most relevant sentences / bullet points from retrieved chunks based on user query
function extractBestMatchingSentences(content: string, query: string, targetClass?: string): string[] {
  const lines = content
    .split('\n')
    .map((l) => l.replace(/^[-*•#]+\s*/, '').trim())
    .filter((l) => l.length > 4);

  const queryTerms = query
    .toLowerCase()
    .replace(/[^\w\s\u0900-\u097F]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);

  // If a specific class is mentioned (e.g. Class 5), prioritize lines matching that class
  let classSpecificLines: string[] = [];
  if (targetClass) {
    const clsNum = targetClass.replace(/[^0-9]/g, '');
    classSpecificLines = lines.filter((l) => {
      const lLower = l.toLowerCase();
      return (
        lLower.includes(targetClass.toLowerCase()) ||
        (clsNum && (lLower.includes(`class ${clsNum}`) || lLower.includes(`class 1 to 5`) || lLower.includes(`class 1-5`) || lLower.includes(`class 6-8`) || lLower.includes(`class 9-10`)))
      );
    });
  }

  if (classSpecificLines.length > 0) {
    return classSpecificLines.slice(0, 3);
  }

  // Score lines by matching query keywords
  const scoredLines = lines.map((line) => {
    const lineLower = line.toLowerCase();
    let score = 0;
    queryTerms.forEach((term) => {
      if (lineLower.includes(term)) score += 2;
    });
    return { line, score };
  });

  scoredLines.sort((a, b) => b.score - a.score);
  const top = scoredLines.filter((sl) => sl.score > 0).map((sl) => sl.line);

  if (top.length > 0) {
    return top.slice(0, 3);
  }

  // Fallback to the first non-header lines
  return lines.filter((l) => !l.startsWith('##')).slice(0, 3);
}

// True Pure Grounded RAG Synthesis Engine
export function generateSmartLocalResponse(
  userText: string,
  retrieval: RetrievalResult,
  memory: { studentName?: string; targetClass?: string },
  lang: 'en' | 'hi' | 'hinglish',
  history: ConversationMessage[],
  schoolName = 'Tulsi Academy'
): { reply: string; isFallback: boolean; suggestCallback: boolean } {
  const lower = userText.toLowerCase().trim();

  // 1. Empathy / Frustration checks
  if (/(sick|ill|fever|vomit|hospital|doctor|tabiyat|bimar|kharab|तबीयत|बीमार)/i.test(lower)) {
    if (lang === 'hi') {
      return {
        reply: `यह सुनकर मुझे बहुत दुःख हुआ। मैं ईश्वर से आपके बच्चे के जल्द स्वस्थ होने की प्रार्थना करती हूँ। यदि आप छुट्टी दर्ज कराना चाहते हैं या स्कूल से कोई अन्य सहायता चाहिए, तो कृपया बताएं।`,
        isFallback: false,
        suggestCallback: false,
      };
    } else if (lang === 'hinglish') {
      return {
        reply: `I'm very sorry to hear that. I hope aapka bacha jaldi theek ho jaye. Aap school office mein leave application submit kar sakte hain. Main aapki aur kya help kar sakti hoon?`,
        isFallback: false,
        suggestCallback: false,
      };
    } else {
      return {
        reply: `I'm so sorry to hear that. I hope your child feels better very soon! In case of absence, you can submit a signed leave application at the school office. How may I assist you today?`,
        isFallback: false,
        suggestCallback: false,
      };
    }
  }

  if (/(called 3 times|called three times|nobody answered|frustrated|angry|waiting for so long|bad service|bar bar call|बार बार)/i.test(lower)) {
    if (lang === 'hi' || lang === 'hinglish') {
      return {
        reply: `असुविधा के लिए मुझे बेहद खेद है। मैं आपकी पूरी मदद करूँगी। कृपया मुझे अपनी समस्या बताएं, मैं अभी इसे प्राथमिकता पर हल करती हूँ।`,
        isFallback: false,
        suggestCallback: true,
      };
    }
    return {
      reply: `I truly apologize for the inconvenience and the delay in reaching us. I'm right here to assist you. Please let me know what you need, and I will ensure it is taken care of immediately.`,
      isFallback: false,
      suggestCallback: true,
    };
  }

  // 2. Pure Greetings
  if (/^(hello|hi|hey|good morning|good afternoon|good evening|namaste|pranam|hello receptionist|नमस्ते|प्रणाम)$/i.test(lower)) {
    if (lang === 'hi') {
      return {
        reply: `नमस्ते! ${schoolName} में आपका स्वागत है। मैं अनन्या बोल रही हूँ। बताइए मैं आज आपकी क्या सहायता कर सकती हूँ?`,
        isFallback: false,
        suggestCallback: false,
      };
    } else if (lang === 'hinglish') {
      return {
        reply: `Good day! ${schoolName} mein aapka swagat hai. Main Ananya bol rahi hoon. Main aapki kya help kar sakti hoon?`,
        isFallback: false,
        suggestCallback: false,
      };
    } else {
      return {
        reply: `Good day! Thank you for contacting ${schoolName}. I am Ananya from the front office. How may I assist you today?`,
        isFallback: false,
        suggestCallback: false,
      };
    }
  }

  // 3. Grounded RAG Knowledge Synthesis
  if (retrieval.isConfident && retrieval.results.length > 0) {
    const topResult = retrieval.results[0];
    const bestLines = extractBestMatchingSentences(
      topResult.chunk.content,
      userText,
      memory.targetClass
    );

    const factSummary = bestLines.join('; ').replace(/[*_#]/g, '');

    // Format grounded conversational response
    if (lang === 'hi') {
      return {
        reply: `${schoolName} के आधिकारिक रिकॉर्ड्स के अनुसार: ${factSummary}। क्या आप इस संबंध में कुछ और जानना चाहते हैं?`,
        isFallback: false,
        suggestCallback: false,
      };
    } else if (lang === 'hinglish') {
      return {
        reply: `${schoolName} ke official records ke mutabiq: ${factSummary}. Kya aapko iske baare mein koi aur details chahiye?`,
        isFallback: false,
        suggestCallback: false,
      };
    } else {
      return {
        reply: `According to our official ${topResult.chunk.header} records: ${factSummary}. Would you like any further details on this?`,
        isFallback: false,
        suggestCallback: false,
      };
    }
  }

  // 4. Strict RAG Anti-Hallucination Fallback (Query not found in school knowledge base)
  if (lang === 'hi') {
    return {
      reply: `माफ़ कीजियेगा, यह जानकारी हमारे स्कूल के आधिकारिक रिकॉर्ड्स में उपलब्ध नहीं है। यदि आप चाहें, तो मैं स्कूल कार्यालय से आपके लिए कॉलबैक का अनुरोध दर्ज कर सकती हूँ?`,
      isFallback: true,
      suggestCallback: true,
    };
  } else if (lang === 'hinglish') {
    return {
      reply: `I'm sorry, mujhe yeh information school records mein nahi mil paayi. Agar aap chahein toh main school office se aapke liye callback request register kar sakti hoon?`,
      isFallback: true,
      suggestCallback: true,
    };
  } else {
    return {
      reply: `I'm sorry, I couldn't find that specific information in the school's official documents. If you'd like, I can have our school office give you a callback or connect you with a staff member.`,
      isFallback: true,
      suggestCallback: true,
    };
  }
}

// Main Conversation Processing Function
export async function processReceptionistDialogue(
  conversationId: string,
  userMessageText: string,
  existingHistory: ConversationMessage[] = []
): Promise<ChatResponsePayload> {
  const db = readDb();
  const settings = db.settings;

  // 1. Language detection
  const detectedLang = detectLanguage(userMessageText);

  // 2. Conversation memory extraction
  let conv = db.conversations.find((c) => c.id === conversationId);
  const currentMemory = {
    studentName: conv?.studentName,
    targetClass: conv?.targetClass,
  };
  const updatedMemory = extractEntities(userMessageText, currentMemory);

  // 3. Retrieve focused chunks & compile complete knowledge base
  const retrieval = searchSchoolKnowledge(userMessageText, 5);
  const fullKnowledge = getFullKnowledgeBaseContext();

  let replyText = '';
  let isFallback = false;
  let suggestCallback = false;

  // Resolve API key safely: if settings key is masked (contains * or ...) or invalid, fallback to environment
  let rawKey = settings.geminiApiKey;
  if (!rawKey || rawKey.includes('*') || rawKey.includes('...') || rawKey.length < 10) {
    rawKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  }

  const apiKey = rawKey?.trim();

  if (apiKey && apiKey.length > 10) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const configuredModel = settings.modelName || 'gemini-3.5-flash';

      // Candidate models ordered with preferred model first, followed by proven fallback candidates
      const rawCandidates = [
        configuredModel,
        'gemini-3.5-flash',
        'gemini-3.5-flash-lite',
        'gemini-3.6-flash',
        'gemini-3-flash-preview',
        'gemini-flash-latest',
        'gemini-pro-latest',
      ];
      const modelCandidates = Array.from(new Set(rawCandidates));

      let generated = false;
      let lastErr = null;

      for (const modelId of modelCandidates) {
        try {
          const model = genAI.getGenerativeModel({ model: modelId });
          const systemPrompt = generateReceptionistSystemPrompt(
            settings,
            retrieval.contextText,
            {
              studentName: updatedMemory.studentName,
              targetClass: updatedMemory.targetClass,
              detectedLanguage: detectedLang,
              recentTopics: retrieval.sources.map((s) => s.header),
            },
            fullKnowledge
          );

          const promptParts = [
            systemPrompt,
            '\n--- PREVIOUS CALL TRANSCRIPT ---'
          ];

          existingHistory.slice(-8).forEach((msg) => {
            promptParts.push(`${msg.role === 'user' ? 'Caller' : 'Receptionist Ananya'}: ${msg.content}`);
          });

          promptParts.push(`Caller: "${userMessageText}"`);
          promptParts.push(`Receptionist Ananya (Direct spoken reply, thinking and answering strictly from the knowledge base in caller's language):`);

          const result = await model.generateContent(promptParts.join('\n'));
          const rawReply = result.response.text().trim();

          // Strip any accidental markdown formatting or quotes for spoken clarity
          replyText = rawReply
            .replace(/^["']|["']$/g, '')
            .replace(/^Receptionist(\s*Ananya)?:\s*/i, '')
            .replace(/[*_#]/g, '')
            .trim();

          generated = true;
          break;
        } catch (mErr: any) {
          lastErr = mErr;
          console.warn(`Attempt with ${modelId} failed:`, mErr?.message || mErr);
        }
      }

      if (!generated && lastErr) {
        throw lastErr;
      }

      if (
        /couldn't find|not found|not in our records|contact the school office|callback|क्षमा|रिकॉर्ड्स में उपलब्ध नहीं|रिकॉर्ड में नहीं/i.test(
          replyText
        ) &&
        !retrieval.isConfident
      ) {
        isFallback = true;
        suggestCallback = true;
      }
    } catch (err: any) {
      console.warn('Synthesizing via grounded dynamic RAG engine:', err?.message || err);
      const local = generateSmartLocalResponse(
        userMessageText,
        retrieval,
        updatedMemory,
        detectedLang,
        existingHistory,
        settings.schoolName
      );
      replyText = local.reply;
      isFallback = local.isFallback;
      suggestCallback = local.suggestCallback;
    }
  } else {
    const local = generateSmartLocalResponse(
      userMessageText,
      retrieval,
      updatedMemory,
      detectedLang,
      existingHistory,
      settings.schoolName
    );
    replyText = local.reply;
    isFallback = local.isFallback;
    suggestCallback = local.suggestCallback;
  }

  // 4. Update Database conversation logs and analytics
  const now = new Date().toISOString();

  const userMsg: ConversationMessage = {
    id: `msg-${Date.now()}-u`,
    conversationId,
    role: 'user',
    content: userMessageText,
    language: detectedLang,
    timestamp: now,
  };

  const assistantMsg: ConversationMessage = {
    id: `msg-${Date.now()}-a`,
    conversationId,
    role: 'assistant',
    content: replyText,
    language: detectedLang,
    timestamp: now,
    retrievedDocs: retrieval.sources.map((s) => `${s.title} > ${s.header}`),
  };

  if (!conv) {
    conv = {
      id: conversationId,
      startedAt: now,
      updatedAt: now,
      messageCount: 2,
      detectedLanguage: detectedLang,
      studentName: updatedMemory.studentName,
      targetClass: updatedMemory.targetClass,
      topicSummary: retrieval.sources[0]?.header || 'General School Enquiry',
      status: isFallback ? 'escalated' : 'active',
      messages: [userMsg, assistantMsg],
    };
    db.conversations.unshift(conv);
  } else {
    conv.updatedAt = now;
    conv.messageCount += 2;
    conv.messages.push(userMsg, assistantMsg);
    if (updatedMemory.studentName) conv.studentName = updatedMemory.studentName;
    if (updatedMemory.targetClass) conv.targetClass = updatedMemory.targetClass;
    if (isFallback) conv.status = 'escalated';
  }

  // Update Analytics
  db.analytics.totalMessages += 2;
  db.analytics.languageCounts[detectedLang] = (db.analytics.languageCounts[detectedLang] || 0) + 1;

  if (isFallback) {
    db.analytics.escalationCount += 1;
    db.analytics.unansweredQueries.unshift({
      query: userMessageText,
      timestamp: now,
      reason: 'Low grounded confidence in official knowledge base',
    });
  }

  const existingInq = db.analytics.topInquiries.find((t) => t.query.toLowerCase() === userMessageText.toLowerCase());
  if (existingInq) {
    existingInq.count += 1;
  } else if (db.analytics.topInquiries.length < 15) {
    db.analytics.topInquiries.push({ query: userMessageText, count: 1 });
  }

  writeDb(db);

  return {
    reply: replyText,
    language: detectedLang,
    detectedMemory: updatedMemory,
    sources: retrieval.sources,
    isFallback,
    suggestCallback,
  };
}
