'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  PhoneCall,
  MessageSquare,
  BarChart3,
  Settings,
  Plus,
  Trash2,
  Eye,
  Edit3,
  UploadCloud,
  FileText,
  FileCheck,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  Key,
  ShieldCheck,
  Languages,
  X,
  FileCode,
  Loader2,
} from 'lucide-react';
import { SchoolDocument } from '@/lib/default-knowledge';
import { CallbackRequest, Conversation, SchoolSettings, AnalyticsData } from '@/lib/db';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<
    'knowledge' | 'callbacks' | 'conversations' | 'analytics' | 'settings'
  >('knowledge');

  // State
  const [documents, setDocuments] = useState<SchoolDocument[]>([]);
  const [totalChunks, setTotalChunks] = useState(0);
  const [callbacks, setCallbacks] = useState<CallbackRequest[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [settings, setSettings] = useState<SchoolSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareableUrl, setShareableUrl] = useState('');

  // Modals
  const [previewDoc, setPreviewDoc] = useState<SchoolDocument | null>(null);
  const [editingDoc, setEditingDoc] = useState<SchoolDocument | null>(null);
  const [isAddDocOpen, setIsAddDocOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState<'pdf' | 'text'>('pdf');

  // Add Document Form State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocCategory, setNewDocCategory] = useState<SchoolDocument['category']>('Admissions');
  const [newDocContent, setNewDocContent] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Edit Document Form State
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<SchoolDocument['category']>('Admissions');
  const [editContent, setEditContent] = useState('');
  const [editReplacementFile, setEditReplacementFile] = useState<File | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // Search & Filter
  const [searchFilter, setSearchFilter] = useState('');
  const [callbackFilter, setCallbackFilter] = useState<'All' | 'Pending' | 'Contacted' | 'Resolved'>('All');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<Partial<SchoolSettings>>({});

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setShareableUrl(`${window.location.origin}/call`);
    }
  }, []);

  const handleCopyLink = () => {
    if (typeof navigator !== 'undefined' && shareableUrl) {
      navigator.clipboard.writeText(shareableUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  // Fetch initial data
  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [docRes, cbRes, anaRes, setRes] = await Promise.all([
        fetch('/api/admin/documents'),
        fetch('/api/admin/callbacks'),
        fetch('/api/admin/analytics'),
        fetch('/api/admin/settings'),
      ]);

      const docData = await docRes.json();
      const cbData = await cbRes.json();
      const anaData = await anaRes.json();
      const setData = await setRes.json();

      setDocuments(docData.documents || []);
      setTotalChunks(docData.totalChunks || 0);
      setCallbacks(cbData.callbacks || []);
      setConversations(anaData.recentConversations || []);
      setAnalytics(anaData.analytics || null);
      setSettings(setData.settings || null);
      setSettingsForm(setData.settings || {});
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handle File Selection for Upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      if (!newDocTitle) {
        setNewDocTitle(
          file.name
            .replace(/\.[^/.]+$/, '')
            .replace(/[-_]/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase())
        );
      }
    }
  };

  // Handle Document Upload (PDF or Text)
  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUploading(true);
    setUploadError('');

    try {
      if (uploadMode === 'pdf') {
        if (!selectedFile) {
          setUploadError('Please select a PDF or text document to upload.');
          setIsUploading(false);
          return;
        }

        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('title', newDocTitle);
        formData.append('category', newDocCategory);

        const res = await fetch('/api/admin/documents', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || 'Failed to upload PDF');
        }
      } else {
        // Manual Text Mode
        if (!newDocTitle.trim() || !newDocContent.trim()) {
          setUploadError('Title and content are required.');
          setIsUploading(false);
          return;
        }

        const res = await fetch('/api/admin/documents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: newDocTitle,
            category: newDocCategory,
            content: newDocContent,
          }),
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || 'Failed to save document');
        }
      }

      setIsAddDocOpen(false);
      setSelectedFile(null);
      setNewDocTitle('');
      setNewDocContent('');
      fetchData();
    } catch (err: unknown) {
      setUploadError((err as Error).message || 'Something went wrong during upload.');
    } finally {
      setIsUploading(false);
    }
  };

  // Open Edit Modal
  const openEditModal = (doc: SchoolDocument) => {
    setEditingDoc(doc);
    setEditTitle(doc.title);
    setEditCategory(doc.category);
    setEditContent(doc.content);
    setEditReplacementFile(null);
  };

  // Handle Update Document
  const handleUpdateDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc) return;
    setIsUpdating(true);

    try {
      if (editReplacementFile) {
        const formData = new FormData();
        formData.append('id', editingDoc.id);
        formData.append('file', editReplacementFile);
        formData.append('title', editTitle);
        formData.append('category', editCategory);

        const res = await fetch('/api/admin/documents', {
          method: 'PUT',
          body: formData,
        });
        if (!res.ok) throw new Error('Failed to update document with new PDF');
      } else {
        const res = await fetch('/api/admin/documents', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingDoc.id,
            title: editTitle,
            category: editCategory,
            content: editContent,
          }),
        });
        if (!res.ok) throw new Error('Failed to update document');
      }

      setEditingDoc(null);
      fetchData();
    } catch (err) {
      console.error(err);
      alert('Failed to update document');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    if (!confirm('Are you sure you want to delete this document from the knowledge base?')) return;
    try {
      const res = await fetch(`/api/admin/documents?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateCallbackStatus = async (id: string, status: CallbackRequest['status']) => {
    try {
      const res = await fetch('/api/admin/callbacks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        setCallbacks((prev) =>
          prev.map((c) => (c.id === id ? { ...c, status } : c))
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settingsForm),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
        setSaveSuccessMsg('School settings saved successfully!');
        setTimeout(() => setSaveSuccessMsg(''), 3000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredDocs = documents.filter(
    (d) =>
      d.title.toLowerCase().includes(searchFilter.toLowerCase()) ||
      d.category.toLowerCase().includes(searchFilter.toLowerCase()) ||
      d.content.toLowerCase().includes(searchFilter.toLowerCase())
  );

  const filteredCallbacks = callbacks.filter((c) =>
    callbackFilter === 'All' ? true : c.status === callbackFilter
  );

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            Front Desk Administration Portal
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage school PDF knowledge base, parent callbacks, transcripts, and AI receptionist parameters.
          </p>
        </div>
        <button
          onClick={fetchData}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shadow-sm"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Shareable Calling Agent Link Card */}
      <div className="rounded-2xl p-5 bg-gradient-to-r from-sky-600 via-indigo-600 to-sky-700 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/20 text-white backdrop-blur-sm">
              Live & Published
            </span>
            <h2 className="font-bold text-base sm:text-lg">
              Public Calling Agent Shareable Link
            </h2>
          </div>
          <p className="text-xs text-sky-100 max-w-xl">
            Share this dedicated link with parents, on circulars, or your school website. Callers will connect directly to Ananya with no admin options.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="flex-1 md:w-64 px-3 py-2 rounded-xl bg-black/20 border border-white/20 text-xs font-mono text-white/90 truncate">
            {shareableUrl || '/call'}
          </div>
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-sky-50 text-slate-900 text-xs font-bold shadow-md transition-all active:scale-95 flex-shrink-0"
          >
            {copiedLink ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-sky-600" />
                <span>Copy Link</span>
              </>
            )}
          </button>
          <a
            href="/call"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold border border-white/20 transition-colors flex-shrink-0"
          >
            <PhoneCall className="w-4 h-4" />
            <span>Open Link</span>
          </a>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        {[
          { id: 'knowledge', label: 'Knowledge Base (PDFs & Guides)', icon: BookOpen, count: documents.length },
          { id: 'callbacks', label: 'Parent Callbacks', icon: PhoneCall, count: callbacks.filter((c) => c.status === 'Pending').length, alert: true },
          { id: 'conversations', label: 'Conversation Logs', icon: MessageSquare, count: conversations.length },
          { id: 'analytics', label: 'Analytics & Missing Gaps', icon: BarChart3 },
          { id: 'settings', label: 'School & AI Settings', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 ${
                isActive
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-500/20'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : tab.alert && tab.count > 0
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Knowledge Base */}
      {activeTab === 'knowledge' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search indexed documents or keywords..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Indexed Chunks: <strong className="text-sky-600 dark:text-sky-400">{totalChunks}</strong>
              </span>
              <button
                onClick={() => {
                  setIsAddDocOpen(true);
                  setUploadMode('pdf');
                  setSelectedFile(null);
                  setUploadError('');
                }}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-sky-600 hover:bg-sky-500 text-white shadow-md shadow-sky-500/20 transition-colors"
              >
                <UploadCloud className="w-4 h-4" />
                <span>Upload PDF / Document</span>
              </button>
            </div>
          </div>

          {/* Documents Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDocs.map((doc) => {
              const isPdf = doc.fileName?.toLowerCase().endsWith('.pdf');
              return (
                <div
                  key={doc.id}
                  className="rounded-2xl glass-card p-5 border border-slate-200 dark:border-slate-800 flex flex-col justify-between hover:shadow-lg transition-shadow"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-100 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                          {doc.category}
                        </span>
                        {isPdf && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            PDF
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(doc.updatedAt).toLocaleDateString()}
                      </span>
                    </div>

                    <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 line-clamp-1">
                      {doc.title}
                    </h3>

                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-3 font-mono leading-relaxed bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-100 dark:border-slate-900">
                      {doc.content.substring(0, 180)}...
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setPreviewDoc(doc)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                      <button
                        onClick={() => openEditModal(doc)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-sky-600"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Update</span>
                      </button>
                    </div>

                    <button
                      onClick={() => handleDeleteDocument(doc.id)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
                      title="Delete document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Parent Callbacks Desk */}
      {activeTab === 'callbacks' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {(['All', 'Pending', 'Contacted', 'Resolved'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setCallbackFilter(filter)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    callbackFilter === filter
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {filteredCallbacks.length} records found
            </span>
          </div>

          <div className="space-y-4">
            {filteredCallbacks.length === 0 ? (
              <div className="p-8 text-center glass-card rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-500">
                No callback records matching this filter.
              </div>
            ) : (
              filteredCallbacks.map((cb) => (
                <div
                  key={cb.id}
                  className="rounded-2xl glass-card p-5 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-3">
                      <h4 className="font-bold text-slate-900 dark:text-slate-100">
                        {cb.parentName}
                      </h4>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          cb.status === 'Pending'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                            : cb.status === 'Contacted'
                            ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                        }`}
                      >
                        {cb.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>📞 {cb.phone}</span>
                      {cb.studentName && <span>Student: <strong>{cb.studentName}</strong></span>}
                      {cb.targetClass && <span>Class: <strong>{cb.targetClass}</strong></span>}
                      <span>Logged: {new Date(cb.createdAt).toLocaleString()}</span>
                    </div>

                    <p className="text-sm text-slate-700 dark:text-slate-300 mt-2 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-100 dark:border-slate-900">
                      &ldquo;{cb.inquiry}&rdquo;
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-end md:self-center">
                    {cb.status !== 'Pending' && (
                      <button
                        onClick={() => handleUpdateCallbackStatus(cb.id, 'Pending')}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                      >
                        Mark Pending
                      </button>
                    )}
                    {cb.status !== 'Contacted' && (
                      <button
                        onClick={() => handleUpdateCallbackStatus(cb.id, 'Contacted')}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300 hover:bg-sky-200"
                      >
                        Mark Contacted
                      </button>
                    )}
                    {cb.status !== 'Resolved' && (
                      <button
                        onClick={() => handleUpdateCallbackStatus(cb.id, 'Resolved')}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 hover:bg-emerald-200"
                      >
                        Mark Resolved
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Conversation Logs */}
      {activeTab === 'conversations' && (
        <div className="space-y-6">
          <div className="space-y-4">
            {conversations.length === 0 ? (
              <div className="p-8 text-center glass-card rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-500">
                No conversations logged yet. Start speaking with the receptionist on the calling page!
              </div>
            ) : (
              conversations.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl glass-card p-5 border border-slate-200 dark:border-slate-800 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                        {c.topicSummary || 'School Front Desk Call'}
                      </span>
                      <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                        {c.detectedLanguage === 'hi' ? '🇮🇳 Hindi' : c.detectedLanguage === 'hinglish' ? '🌐 Hinglish' : '🇬🇧 English'}
                      </span>
                      {c.status === 'escalated' && (
                        <span className="px-2 py-0.5 text-xs rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-medium">
                          Escalated
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(c.startedAt).toLocaleString()}
                    </span>
                  </div>

                  {/* Transcript Bubbles Preview */}
                  <div className="space-y-2 max-h-48 overflow-y-auto p-2 bg-slate-50 dark:bg-slate-950 rounded-xl">
                    {c.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`text-xs p-2 rounded-lg ${
                          m.role === 'user'
                            ? 'bg-sky-100/70 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 ml-4'
                            : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 mr-4 border border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <strong className="block mb-0.5 text-[10px] uppercase text-slate-400">
                          {m.role === 'user' ? 'Caller' : 'Ananya (Receptionist)'}
                        </strong>
                        {m.content}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Analytics & Missing Gaps */}
      {activeTab === 'analytics' && analytics && (
        <div className="space-y-8">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="p-5 rounded-2xl glass-card border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Conversations</span>
              <p className="text-3xl font-extrabold text-sky-600 dark:text-sky-400">{analytics.totalConversations}</p>
              <p className="text-[11px] text-slate-400">Receptionist exchanges</p>
            </div>

            <div className="p-5 rounded-2xl glass-card border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Messages</span>
              <p className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">{analytics.totalMessages}</p>
              <p className="text-[11px] text-slate-400">Spoken & typed queries</p>
            </div>

            <div className="p-5 rounded-2xl glass-card border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Avg Call Duration</span>
              <p className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">{analytics.avgDurationSeconds}s</p>
              <p className="text-[11px] text-slate-400">Quick concise interactions</p>
            </div>

            <div className="p-5 rounded-2xl glass-card border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Human Escalations</span>
              <p className="text-3xl font-extrabold text-amber-500">{analytics.escalationCount}</p>
              <p className="text-[11px] text-slate-400">Callbacks / Staff transfers</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Inquiries */}
            <div className="rounded-2xl glass-card p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-500" />
                Frequently Asked Topics
              </h3>
              <div className="space-y-3">
                {analytics.topInquiries && analytics.topInquiries.length > 0 ? (
                  analytics.topInquiries.map((inq, i) => (
                    <div key={i} className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-slate-700 dark:text-slate-300 flex-1 truncate">{inq.query}</span>
                      <span className="px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-bold">
                        {inq.count} queries
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 dark:text-slate-500 italic py-2">
                    No inquiries logged yet. Incoming caller questions will automatically be analyzed and ranked here.
                  </p>
                )}
              </div>
            </div>

            {/* Language Breakdown */}
            <div className="rounded-2xl glass-card p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Languages className="w-4 h-4 text-indigo-500" />
                Caller Language Distribution
              </h3>
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>🇬🇧 English</span>
                    <span>{analytics.languageCounts.en} callers</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-sky-500 h-full"
                      style={{
                        width: `${
                          (analytics.languageCounts.en /
                            Math.max(1, analytics.languageCounts.en + analytics.languageCounts.hi + analytics.languageCounts.hinglish)) *
                          100
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>🇮🇳 Hindi</span>
                    <span>{analytics.languageCounts.hi} callers</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-500 h-full"
                      style={{
                        width: `${
                          (analytics.languageCounts.hi /
                            Math.max(1, analytics.languageCounts.en + analytics.languageCounts.hi + analytics.languageCounts.hinglish)) *
                          100
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>🌐 Hinglish (Code-mixed)</span>
                    <span>{analytics.languageCounts.hinglish} callers</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-teal-500 h-full"
                      style={{
                        width: `${
                          (analytics.languageCounts.hinglish /
                            Math.max(1, analytics.languageCounts.en + analytics.languageCounts.hi + analytics.languageCounts.hinglish)) *
                          100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Missing Information Gap Log */}
          <div className="rounded-2xl glass-card p-6 border border-amber-200/80 dark:border-amber-900/60 space-y-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  Knowledge Gaps & Unanswered Questions
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Queries where the AI could not find official school records. Upload new PDF documents to fill these gaps!
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {analytics.unansweredQueries.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No knowledge gaps detected.</p>
              ) : (
                analytics.unansweredQueries.map((uq, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/50 dark:border-amber-900/40 text-xs"
                  >
                    <div className="space-y-0.5">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        &ldquo;{uq.query}&rdquo;
                      </span>
                      {uq.reason && <p className="text-[11px] text-amber-700 dark:text-amber-400">{uq.reason}</p>}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(uq.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Settings */}
      {activeTab === 'settings' && (
        <div className="max-w-3xl rounded-2xl glass-card p-6 sm:p-8 border border-slate-200 dark:border-slate-800 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-slate-100">
                School & AI Receptionist Configuration
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Customize institution branding, receptionist persona, and AI model parameters
              </p>
            </div>
          </div>

          {saveSuccessMsg && (
            <div className="p-3 text-xs rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{saveSuccessMsg}</span>
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  School Name
                </label>
                <input
                  type="text"
                  value={settingsForm.schoolName || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, schoolName: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Receptionist Persona Name
                </label>
                <input
                  type="text"
                  value={settingsForm.receptionistName || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, receptionistName: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Default English Greeting
              </label>
              <textarea
                rows={2}
                value={settingsForm.greetingMessage || ''}
                onChange={(e) => setSettingsForm({ ...settingsForm, greetingMessage: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Office Phone Number
                </label>
                <input
                  type="text"
                  value={settingsForm.phone || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Office Hours
                </label>
                <input
                  type="text"
                  value={settingsForm.officeHours || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, officeHours: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center gap-2">
                <Key className="w-4 h-4 text-sky-500" />
                <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  Gemini API Configuration (Optional)
                </h4>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                The virtual receptionist functions out-of-the-box with built-in intelligent hybrid RAG dialogues. Provide a Gemini API Key to enable live cloud LLM reasoning.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Gemini API Key
                </label>
                <input
                  type="password"
                  placeholder="Enter AIzaSy... or leave blank to use configured environment key"
                  value={settingsForm.geminiApiKey || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, geminiApiKey: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  AI Model for Knowledge Base Reasoning
                </label>
                <select
                  value={settingsForm.modelName || 'gemini-3.5-flash'}
                  onChange={(e) => setSettingsForm({ ...settingsForm, modelName: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                >
                  <option value="gemini-3.5-flash">Gemini 3.5 Flash (Recommended - Fastest & High Reasoning)</option>
                  <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite (Ultra Low-Latency)</option>
                  <option value="gemini-3.6-flash">Gemini 3.6 Flash</option>
                  <option value="gemini-3-flash-preview">Gemini 3 Flash Preview</option>
                  <option value="gemini-flash-latest">Gemini Flash Latest</option>
                </select>
                <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                  Grounded AI reasoning over official school documents active
                </p>
              </div>
            </div>

            <div className="pt-4 flex items-center justify-between">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-sky-500/40 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950 text-xs font-bold transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>{copiedLink ? 'Copied Public Link!' : 'Copy Calling Agent Link'}</span>
              </button>

              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold shadow-md shadow-sky-500/20 transition-all"
              >
                Save Settings
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Upload PDF / Document Modal */}
      {isAddDocOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-slate-900 dark:text-slate-100">
                    Upload PDF or School Document
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    PDFs are automatically parsed, sectioned into chunks, and indexed for instant AI voice recall
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAddDocOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {uploadError && (
              <div className="p-3 text-xs rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
                {uploadError}
              </div>
            )}

            {/* Mode Switcher: PDF Upload vs Manual Text */}
            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setUploadMode('pdf')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  uploadMode === 'pdf'
                    ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                📄 Upload PDF / TXT File
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('text')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  uploadMode === 'text'
                    ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                ✍️ Write / Paste Markdown Text
              </button>
            </div>

            <form onSubmit={handleAddDocument} className="space-y-4">
              {uploadMode === 'pdf' ? (
                <div className="space-y-4">
                  {/* Drag & Drop File Zone */}
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-sky-500 dark:hover:border-sky-400 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-950/50"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.txt,.md"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    {selectedFile ? (
                      <div className="flex flex-col items-center gap-2">
                        <FileCheck className="w-10 h-10 text-emerald-500" />
                        <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                          {selectedFile.name}
                        </span>
                        <span className="text-xs text-slate-500">
                          {(selectedFile.size / 1024).toFixed(1)} KB • Ready for indexing
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <UploadCloud className="w-10 h-10 text-sky-500" />
                        <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">
                          Click to browse or drop your PDF document here
                        </p>
                        <p className="text-xs text-slate-400">
                          Supports PDF, Markdown, and TXT files (Admissions, Fee guidelines, Bus routes)
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Document Content (Markdown / Plain Text) *
                  </label>
                  <textarea
                    rows={6}
                    required
                    placeholder="Paste official school guidelines, criteria, dates, or FAQs with ## Section Headers..."
                    value={newDocContent}
                    onChange={(e) => setNewDocContent(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Document Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Nursery & Primary Admission Guide 2026-27"
                    value={newDocTitle}
                    onChange={(e) => setNewDocTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={newDocCategory}
                    onChange={(e) => setNewDocCategory(e.target.value as any)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="Admissions">Admissions</option>
                    <option value="Fees">Fees</option>
                    <option value="Timings">Timings</option>
                    <option value="Transport">Transport</option>
                    <option value="Academics">Academics</option>
                    <option value="Holidays">Holidays</option>
                    <option value="Rules">Rules</option>
                    <option value="Staff">Staff</option>
                    <option value="General">General</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddDocOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white shadow-md shadow-sky-500/20 disabled:opacity-50"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Parsing & Indexing PDF...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Upload & Index in Knowledge Base
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit / Update Document Modal */}
      {editingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-slate-900 dark:text-slate-100">
                    Update Knowledge Document
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Update text or upload a replacement PDF to re-index immediately
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateDocument} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Document Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as any)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="Admissions">Admissions</option>
                    <option value="Fees">Fees</option>
                    <option value="Timings">Timings</option>
                    <option value="Transport">Transport</option>
                    <option value="Academics">Academics</option>
                    <option value="Holidays">Holidays</option>
                    <option value="Rules">Rules</option>
                    <option value="Staff">Staff</option>
                    <option value="General">General</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Replace with New PDF (Optional)
                </label>
                <input
                  type="file"
                  accept=".pdf,.txt,.md"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setEditReplacementFile(e.target.files[0]);
                    }
                  }}
                  className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-sky-50 file:text-sky-700 dark:file:bg-sky-950 dark:file:text-sky-300 hover:file:bg-sky-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Extracted Document Text
                </label>
                <textarea
                  rows={8}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingDoc(null)}
                  className="px-4 py-2 text-xs font-medium rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-500/20 disabled:opacity-50"
                >
                  {isUpdating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving Changes...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Save & Re-Index
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Document Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="relative w-full max-w-3xl max-h-[85vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300">
                  {previewDoc.category}
                </span>
                <h3 className="font-bold text-lg text-slate-900 dark:text-slate-100 mt-1">
                  {previewDoc.title}
                </h3>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-900 text-xs font-mono whitespace-pre-wrap leading-relaxed">
              {previewDoc.content}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
