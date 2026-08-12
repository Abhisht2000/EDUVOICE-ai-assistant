import fs from 'fs';
import path from 'path';
import { DEFAULT_SCHOOL_DOCUMENTS, SchoolDocument } from './default-knowledge';

export interface DocumentChunk {
  id: string;
  docId: string;
  docTitle: string;
  category: string;
  header: string;
  content: string;
  keywords: string[];
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  language?: 'en' | 'hi' | 'hinglish';
  timestamp: string;
  retrievedDocs?: string[];
  intent?: string;
}

export interface Conversation {
  id: string;
  startedAt: string;
  updatedAt: string;
  messageCount: number;
  detectedLanguage: 'en' | 'hi' | 'hinglish';
  studentName?: string;
  targetClass?: string;
  topicSummary?: string;
  status: 'active' | 'completed' | 'escalated';
  messages: ConversationMessage[];
}

export interface CallbackRequest {
  id: string;
  conversationId?: string;
  parentName: string;
  phone: string;
  studentName?: string;
  targetClass?: string;
  inquiry: string;
  status: 'Pending' | 'Contacted' | 'Resolved';
  createdAt: string;
  notes?: string;
}

export interface SchoolSettings {
  schoolName: string;
  receptionistName: string;
  greetingMessage: string;
  hindiGreetingMessage: string;
  officeHours: string;
  phone: string;
  email: string;
  address: string;
  geminiApiKey?: string;
  modelName: string;
  enableVoiceResponse: boolean;
  strictMode: boolean;
}

export interface AnalyticsData {
  totalConversations: number;
  totalMessages: number;
  avgDurationSeconds: number;
  languageCounts: {
    en: number;
    hi: number;
    hinglish: number;
  };
  topInquiries: { query: string; count: number }[];
  unansweredQueries: { query: string; timestamp: string; reason?: string }[];
  escalationCount: number;
}

export interface DatabaseSchema {
  documents: SchoolDocument[];
  chunks: DocumentChunk[];
  conversations: Conversation[];
  callbacks: CallbackRequest[];
  settings: SchoolSettings;
  analytics: AnalyticsData;
}

const DB_PATH = path.join(process.cwd(), 'data', 'eduvoice_db.json');

function ensureDirectoryExists(filePath: string) {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch {
    // Ignore directory creation failure on read-only serverless environments
  }
}

export function chunkDocument(doc: SchoolDocument): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  const sections = doc.content.split(/\n(?=## )/g);

  sections.forEach((section, index) => {
    const trimmed = section.trim();
    if (!trimmed) return;

    let header = doc.title;
    const headerMatch = trimmed.match(/^## (.+)$/m);
    if (headerMatch) {
      header = headerMatch[1].trim();
    }

    // Extract significant keywords
    const words = trimmed
      .toLowerCase()
      .replace(/[^\w\s\u0900-\u097F]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2);

    const uniqueKeywords = Array.from(new Set(words));

    chunks.push({
      id: `${doc.id}-chk-${index + 1}`,
      docId: doc.id,
      docTitle: doc.title,
      category: doc.category,
      header,
      content: trimmed,
      keywords: uniqueKeywords,
    });
  });

  return chunks;
}

function getInitialDatabase(): DatabaseSchema {
  const allChunks: DocumentChunk[] = [];
  DEFAULT_SCHOOL_DOCUMENTS.forEach((doc) => {
    allChunks.push(...chunkDocument(doc));
  });

  return {
    documents: DEFAULT_SCHOOL_DOCUMENTS,
    chunks: allChunks,
    conversations: [],
    callbacks: [],
    settings: {
      schoolName: 'Tulsi Academy',
      receptionistName: 'Ananya',
      greetingMessage: 'Good day! Thank you for contacting Tulsi Academy, Pratapgarh. I am Ananya, the virtual receptionist. How may I assist you today?',
      hindiGreetingMessage: 'नमस्ते! तुलसी एकेडमी, प्रतापगढ़ में आपका स्वागत है। मैं अनन्या बोल रही हूँ। बताइए मैं आज आपकी क्या सहायता कर सकती हूँ?',
      officeHours: 'Monday–Saturday, 7:30 AM – 3:00 PM',
      phone: '9451047718',
      email: 'tulsiacademy2015@gmail.com',
      address: 'Paschim Gaon, Kithawar Bazar, Pratapgarh, Uttar Pradesh, 230503 (Behind SBI Bank, Saibari Road)',
      geminiApiKey: process.env.GEMINI_API_KEY || '',
      modelName: 'gemini-3.5-flash',
      enableVoiceResponse: true,
      strictMode: true,
    },
    analytics: {
      totalConversations: 0,
      totalMessages: 0,
      avgDurationSeconds: 0,
      languageCounts: {
        en: 0,
        hi: 0,
        hinglish: 0,
      },
      topInquiries: [],
      unansweredQueries: [],
      escalationCount: 0,
    },
  };
}

let memoryDbCache: DatabaseSchema | null = null;

export function readDb(): DatabaseSchema {
  if (memoryDbCache) {
    return memoryDbCache;
  }

  try {
    ensureDirectoryExists(DB_PATH);
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      memoryDbCache = JSON.parse(raw);
      return memoryDbCache!;
    }
  } catch {
    // Fallback if filesystem is read-only
  }

  const initial = getInitialDatabase();
  memoryDbCache = initial;
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
  } catch {
    // Ignore write failure on read-only serverless environments (Vercel)
  }
  return memoryDbCache;
}

export function writeDb(data: DatabaseSchema): void {
  memoryDbCache = data;
  try {
    ensureDirectoryExists(DB_PATH);
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // Silently catch write failure on read-only serverless environments
  }
}

export function reindexAllDocuments(db: DatabaseSchema): DatabaseSchema {
  const newChunks: DocumentChunk[] = [];
  db.documents.forEach((doc) => {
    newChunks.push(...chunkDocument(doc));
  });
  db.chunks = newChunks;
  writeDb(db);
  return db;
}

// ---------------------------------------------------------------------------
// Supabase Async Cloud Database Adapters
// ---------------------------------------------------------------------------
import { getSupabaseAdmin, isSupabaseConfigured } from './supabase';

export async function fetchDbAsync(): Promise<DatabaseSchema> {
  const localDb = readDb();
  if (!isSupabaseConfigured()) {
    return localDb;
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return localDb;

  try {
    const [docsRes, chunksRes, setRes, cbRes, convRes] = await Promise.all([
      supabase.from('school_documents').select('*'),
      supabase.from('document_chunks').select('*'),
      supabase.from('school_settings').select('*').eq('id', 'primary_settings').single(),
      supabase.from('callbacks').select('*').order('created_at', { ascending: false }),
      supabase.from('conversations').select('*').order('started_at', { ascending: false }).limit(50),
    ]);

    const docs: SchoolDocument[] = (docsRes.data || []).map((d: any) => ({
      id: d.id,
      title: d.title,
      category: d.category,
      fileName: d.file_name,
      updatedAt: d.updated_at,
      content: d.content,
    }));

    const chunks: DocumentChunk[] = (chunksRes.data || []).map((c: any) => ({
      id: c.id,
      docId: c.doc_id,
      docTitle: c.doc_title,
      category: c.category,
      header: c.header,
      content: c.content,
      keywords: c.keywords || [],
    }));

    const callbacks: CallbackRequest[] = (cbRes.data || []).map((c: any) => ({
      id: c.id,
      conversationId: c.conversation_id,
      parentName: c.parent_name,
      phone: c.phone,
      studentName: c.student_name,
      targetClass: c.target_class,
      inquiry: c.inquiry,
      status: c.status,
      createdAt: c.created_at,
      notes: c.notes,
    }));

    const conversations: Conversation[] = (convRes.data || []).map((c: any) => ({
      id: c.id,
      startedAt: c.started_at,
      updatedAt: c.updated_at,
      messageCount: c.message_count,
      detectedLanguage: c.detected_language,
      studentName: c.student_name,
      targetClass: c.target_class,
      topicSummary: c.topic_summary,
      status: c.status,
      messages: c.messages || [],
    }));

    let settings = localDb.settings;
    if (setRes.data) {
      const s = setRes.data;
      settings = {
        schoolName: s.school_name,
        receptionistName: s.receptionist_name,
        greetingMessage: s.greeting_message,
        hindiGreetingMessage: s.hindi_greeting_message,
        officeHours: s.office_hours,
        phone: s.phone,
        email: s.email,
        address: s.address,
        geminiApiKey: s.gemini_api_key || localDb.settings.geminiApiKey,
        modelName: s.model_name || 'gemini-3.5-flash',
        enableVoiceResponse: s.enable_voice_response ?? true,
        strictMode: s.strict_mode ?? true,
      };
    }

    return {
      documents: docs.length > 0 ? docs : localDb.documents,
      chunks: chunks.length > 0 ? chunks : localDb.chunks,
      conversations,
      callbacks,
      settings,
      analytics: localDb.analytics,
    };
  } catch (err) {
    console.warn('Supabase fetch failed, using local database fallback:', err);
    return localDb;
  }
}

export async function saveDocumentAsync(doc: SchoolDocument): Promise<void> {
  const db = readDb();
  const existingIdx = db.documents.findIndex((d) => d.id === doc.id);
  if (existingIdx >= 0) {
    db.documents[existingIdx] = doc;
  } else {
    db.documents.unshift(doc);
  }
  reindexAllDocuments(db);

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        await supabase.from('school_documents').upsert({
          id: doc.id,
          title: doc.title,
          category: doc.category,
          file_name: doc.fileName,
          updated_at: doc.updatedAt,
          content: doc.content,
        });

        const newChunks = chunkDocument(doc);
        await supabase.from('document_chunks').delete().eq('doc_id', doc.id);
        if (newChunks.length > 0) {
          await supabase.from('document_chunks').insert(
            newChunks.map((c) => ({
              id: c.id,
              doc_id: c.docId,
              doc_title: c.docTitle,
              category: c.category,
              header: c.header,
              content: c.content,
              keywords: c.keywords,
            }))
          );
        }
      } catch (e) {
        console.warn('Supabase saveDocumentAsync error:', e);
      }
    }
  }
}

export async function deleteDocumentAsync(docId: string): Promise<void> {
  const db = readDb();
  db.documents = db.documents.filter((d) => d.id !== docId);
  reindexAllDocuments(db);

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        await supabase.from('school_documents').delete().eq('id', docId);
      } catch (e) {
        console.warn('Supabase deleteDocumentAsync error:', e);
      }
    }
  }
}

export async function saveSettingsAsync(newSettings: Partial<SchoolSettings>): Promise<void> {
  const db = readDb();
  db.settings = { ...db.settings, ...newSettings };
  writeDb(db);

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        await supabase.from('school_settings').upsert({
          id: 'primary_settings',
          school_name: db.settings.schoolName,
          receptionist_name: db.settings.receptionistName,
          greeting_message: db.settings.greetingMessage,
          hindi_greeting_message: db.settings.hindiGreetingMessage,
          office_hours: db.settings.officeHours,
          phone: db.settings.phone,
          email: db.settings.email,
          address: db.settings.address,
          gemini_api_key: db.settings.geminiApiKey,
          model_name: db.settings.modelName,
          enable_voice_response: db.settings.enableVoiceResponse,
          strict_mode: db.settings.strictMode,
          updated_at: new Date().toISOString(),
        });
      } catch (e) {
        console.warn('Supabase saveSettingsAsync error:', e);
      }
    }
  }
}

export async function saveCallbackAsync(cb: CallbackRequest): Promise<void> {
  const db = readDb();
  db.callbacks.unshift(cb);
  writeDb(db);

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        await supabase.from('callbacks').insert({
          id: cb.id,
          conversation_id: cb.conversationId,
          parent_name: cb.parentName,
          phone: cb.phone,
          student_name: cb.studentName,
          target_class: cb.targetClass,
          inquiry: cb.inquiry,
          status: cb.status,
          created_at: cb.createdAt,
          notes: cb.notes,
        });
      } catch (e) {
        console.warn('Supabase saveCallbackAsync error:', e);
      }
    }
  }
}

export async function updateCallbackStatusAsync(id: string, status: 'Pending' | 'Contacted' | 'Resolved'): Promise<void> {
  const db = readDb();
  const item = db.callbacks.find((c) => c.id === id);
  if (item) {
    item.status = status;
    writeDb(db);
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        await supabase.from('callbacks').update({ status }).eq('id', id);
      } catch (e) {
        console.warn('Supabase updateCallbackStatusAsync error:', e);
      }
    }
  }
}

