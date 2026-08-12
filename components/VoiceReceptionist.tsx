'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
  PhoneCall,
  Bot,
  User,
  GraduationCap,
  BookOpen,
  PhoneForwarded,
  Languages,
  CheckCircle,
  HelpCircle,
  Clock,
  Bus,
  FileText,
  HeartHandshake,
} from 'lucide-react';
import AudioWaveform, { VoiceState } from './AudioWaveform';
import CallbackModal from './CallbackModal';

interface MessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  language?: 'en' | 'hi' | 'hinglish';
  sources?: { title: string; header: string; category: string }[];
  isFallback?: boolean;
}

interface VoiceReceptionistProps {
  initialGreeting?: string;
  schoolName?: string;
  receptionistName?: string;
}

export default function VoiceReceptionist({
  initialGreeting = 'Good day! Thank you for contacting Tulsi Academy. I am Ananya from the front desk. How may I assist you today?',
  schoolName = 'Tulsi Academy',
  receptionistName = 'Ananya',
}: VoiceReceptionistProps) {
  const [conversationId, setConversationId] = useState<string>('');
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [inputText, setInputText] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isRecognitionActive, setIsRecognitionActive] = useState(false);
  const [detectedLanguage, setDetectedLanguage] = useState<'en' | 'hi' | 'hinglish'>('en');
  const [memoryState, setMemoryState] = useState<{ studentName?: string; targetClass?: string }>({});
  const [isCallbackModalOpen, setIsCallbackModalOpen] = useState(false);
  const [callbackInitialData, setCallbackInitialData] = useState<{
    studentName?: string;
    targetClass?: string;
    inquiry?: string;
  }>({});

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Initialize Conversation & Speech Recognition
  useEffect(() => {
    const newId = `conv-${Date.now()}`;
    setConversationId(newId);

    // Initial receptionist greeting
    setMessages([
      {
        id: 'msg-init',
        role: 'assistant',
        content: initialGreeting,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        language: 'en',
      },
    ]);

    // Check Speech Recognition capability
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        setSpeechSupported(true);
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-IN'; // default to Indian English / Multilingual recognition

        recognition.onstart = () => {
          setIsRecognitionActive(true);
          setVoiceState('listening');
        };

        recognition.onresult = (event: any) => {
          let transcript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            transcript += event.results[i][0].transcript;
          }
          setInputText(transcript);
        };

        recognition.onerror = (event: any) => {
          console.warn('Speech recognition error:', event.error);
          setIsRecognitionActive(false);
          setVoiceState('idle');
        };

        recognition.onend = () => {
          setIsRecognitionActive(false);
          // If we have transcribed text, send it automatically
          if (inputText && inputText.trim().length > 0) {
            handleSendMessage(inputText);
          } else {
            setVoiceState('idle');
          }
        };

        recognitionRef.current = recognition;
      }
    }
  }, []);

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, voiceState]);

  // Speech Synthesis for natural voice output
  const speakText = (text: string, lang: 'en' | 'hi' | 'hinglish' = 'en') => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceState('idle');
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95; // slightly relaxed natural pace
    utterance.pitch = 1.05; // pleasant warm tone

    // Select suitable voice if available
    const voices = window.speechSynthesis.getVoices();
    let preferredVoice = null;

    if (lang === 'hi') {
      utterance.lang = 'hi-IN';
      preferredVoice = voices.find((v) => v.lang.includes('hi') || v.name.toLowerCase().includes('hindi') || v.name.toLowerCase().includes('lekha'));
    } else {
      utterance.lang = 'en-IN';
      preferredVoice = voices.find((v) => v.lang.includes('en-IN') || v.name.toLowerCase().includes('india') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('samantha'));
    }

    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onstart = () => {
      setVoiceState('speaking');
    };

    utterance.onend = () => {
      setVoiceState('idle');
    };

    utterance.onerror = () => {
      setVoiceState('idle');
    };

    window.speechSynthesis.speak(utterance);
  };

  const toggleListening = () => {
    if (voiceState === 'speaking') {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setVoiceState('idle');
      return;
    }

    if (!speechSupported || !recognitionRef.current) {
      alert('Speech recognition is not supported in this browser. You can type your message in the chat box.');
      return;
    }

    if (isRecognitionActive) {
      recognitionRef.current.stop();
      setIsRecognitionActive(false);
      setVoiceState('idle');
    } else {
      try {
        setInputText('');
        recognitionRef.current.start();
      } catch (err) {
        console.warn('Recognition start error:', err);
      }
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text) return;

    // Stop speaking if currently speaking
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    const userMsg: MessageItem = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setVoiceState('thinking');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId,
          message: text,
          history: messages.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            timestamp: m.timestamp,
          })),
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to reach receptionist service');
      }

      const data = await res.json();

      if (data.language) setDetectedLanguage(data.language);
      if (data.detectedMemory) {
        setMemoryState((prev) => ({
          studentName: data.detectedMemory.studentName || prev.studentName,
          targetClass: data.detectedMemory.targetClass || prev.targetClass,
        }));
      }

      const assistantMsg: MessageItem = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        language: data.language,
        sources: data.sources,
        isFallback: data.isFallback,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      // Speak response aloud
      speakText(data.reply, data.language);

      // Trigger callback modal offer if fallback occurred
      if (data.suggestCallback || data.isFallback) {
        setCallbackInitialData({
          studentName: data.detectedMemory?.studentName || memoryState.studentName,
          targetClass: data.detectedMemory?.targetClass || memoryState.targetClass,
          inquiry: text,
        });
      }
    } catch (err: unknown) {
      console.error(err);
      const fallbackReply = `I'm sorry, I'm having a brief connection issue reaching our school database. How else may I assist you, or would you like a callback?`;
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-err`,
          role: 'assistant',
          content: fallbackReply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isFallback: true,
        },
      ]);
      speakText(fallbackReply);
    }
  };

  const handleQuickPrompt = (promptText: string) => {
    setInputText(promptText);
    handleSendMessage(promptText);
  };

  const resetConversation = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    const newId = `conv-${Date.now()}`;
    setConversationId(newId);
    setMemoryState({});
    setVoiceState('idle');
    setMessages([
      {
        id: 'msg-reset',
        role: 'assistant',
        content: initialGreeting,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        language: 'en',
      },
    ]);
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Top Banner: School Welcome & Active Memory Indicator */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl glass-card">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-sky-500/25">
              <Bot className="w-6 h-6" />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-white dark:border-slate-900" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {receptionistName} • Front Desk Receptionist
              </h1>
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300/40">
                24/7 Available
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {schoolName} • Multilingual Grounded Conversational AI
            </p>
          </div>
        </div>

        {/* Memory & Language Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Active Memory Chip */}
          {(memoryState.studentName || memoryState.targetClass) && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>
                {memoryState.studentName ? `Student: ${memoryState.studentName}` : ''}
                {memoryState.studentName && memoryState.targetClass ? ' • ' : ''}
                {memoryState.targetClass ? `Class: ${memoryState.targetClass}` : ''}
              </span>
            </div>
          )}

          {/* Detected Language Tag */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <Languages className="w-3.5 h-3.5 text-sky-500" />
            <span>
              {detectedLanguage === 'hi' ? '🇮🇳 Hindi' : detectedLanguage === 'hinglish' ? '🌐 Hinglish' : '🇬🇧 English'}
            </span>
          </div>

          {/* Voice Toggle */}
          <button
            onClick={() => setVoiceEnabled(!voiceEnabled)}
            className={`p-2 rounded-xl text-xs font-medium border transition-colors ${
              voiceEnabled
                ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800 text-sky-600 dark:text-sky-400'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
            }`}
            title={voiceEnabled ? 'Mute AI Voice' : 'Enable AI Voice'}
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* New Call / Reset */}
          <button
            onClick={resetConversation}
            className="p-2 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
            title="Start New Call Session"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hero Voice & Visualizer Section */}
      <div className="relative overflow-hidden rounded-3xl glass-panel p-6 sm:p-10 border border-slate-200/80 dark:border-slate-800/80 shadow-xl bg-gradient-to-b from-white/90 via-sky-50/20 to-indigo-50/20 dark:from-slate-900/90 dark:via-sky-950/10 dark:to-indigo-950/10">
        <div className="flex flex-col items-center justify-center text-center space-y-6">
          {/* Status Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 shadow-sm">
            {voiceState === 'idle' && (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-slate-700 dark:text-slate-300">Ready • Click Mic to Speak with Ananya</span>
              </>
            )}
            {voiceState === 'listening' && (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">Listening to you... Speak naturally</span>
              </>
            )}
            {voiceState === 'thinking' && (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-spin" />
                <span className="text-amber-600 dark:text-amber-400 font-bold">Consulting Tulsi Academy records...</span>
              </>
            )}
            {voiceState === 'speaking' && (
              <>
                <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
                <span className="text-sky-600 dark:text-sky-400 font-bold">Ananya is speaking...</span>
              </>
            )}
          </div>

          {/* Voice Waveform Animation */}
          <div className="w-full max-w-md">
            <AudioWaveform state={voiceState} barCount={32} />
          </div>

          {/* Interactive Hero Microphone Button */}
          <div className="relative group">
            {/* Pulsing Ripple rings when active */}
            {(voiceState === 'listening' || voiceState === 'speaking') && (
              <>
                <span className="absolute -inset-4 rounded-full bg-sky-500/20 dark:bg-sky-400/20 animate-ping" />
                <span className="absolute -inset-8 rounded-full bg-sky-500/10 dark:bg-sky-400/10 animate-pulse" />
              </>
            )}

            <button
              onClick={toggleListening}
              aria-label="Voice conversation microphone"
              className={`relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center transition-all duration-300 transform group-hover:scale-105 active:scale-95 shadow-2xl ${
                voiceState === 'listening'
                  ? 'bg-gradient-to-tr from-emerald-600 to-teal-500 text-white ring-8 ring-emerald-500/30 shadow-emerald-500/50 glow-active'
                  : voiceState === 'speaking'
                  ? 'bg-gradient-to-tr from-sky-600 to-indigo-600 text-white ring-8 ring-sky-500/30 shadow-sky-500/50'
                  : voiceState === 'thinking'
                  ? 'bg-gradient-to-tr from-amber-500 to-orange-500 text-white ring-8 ring-amber-500/30 shadow-amber-500/50'
                  : 'bg-gradient-to-tr from-sky-600 via-sky-500 to-indigo-600 text-white hover:from-sky-500 hover:to-indigo-500 shadow-sky-500/40'
              }`}
            >
              {voiceState === 'listening' ? (
                <Mic className="w-10 h-10 sm:w-12 sm:h-12 animate-pulse" />
              ) : voiceState === 'speaking' ? (
                <Volume2 className="w-10 h-10 sm:w-12 sm:h-12 animate-bounce" />
              ) : (
                <Mic className="w-10 h-10 sm:w-12 sm:h-12" />
              )}
            </button>
          </div>

          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md">
            {voiceState === 'speaking'
              ? 'Click the button to pause or interrupt receptionist'
              : voiceState === 'listening'
              ? 'Speak in English, Hindi (हिंदी), or Hinglish'
              : 'Tap the microphone or use the quick questions below'}
          </p>

          {/* Quick Scenario Starters */}
          <div className="w-full pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
              Try Common Scenarios
            </p>
            <div className="flex flex-wrap justify-center gap-2 max-w-3xl mx-auto">
              {[
                { label: '🎒 Class 5 Admission', query: 'I want admission for my daughter in Class 5' },
                { label: '📅 Exam Dates (Son in Class 7)', query: 'My son studies in Class 7. When are his exams?' },
                { label: '💰 Fee Structure & Sibling Discount', query: 'What is the quarterly fee structure and sibling discount?' },
                { label: '🤒 Sick Leave Policy', query: 'My child is sick today and cannot attend school' },
                { label: '🚌 Bus Routes & Timings', query: 'What are the bus routes and school morning timings?' },
                { label: '🇮🇳 हिंदी में बातचीत', query: 'नमस्ते! मुझे नए सत्र 2026-27 के एडमिशन फॉर्म के बारे में जानना है' },
                { label: '⚠️ Unanswered Callback Test', query: 'What is the menu for next Wednesday cafeteria lunch?' },
              ].map((btn, idx) => (
                <button
                  key={idx}
                  onClick={() => handleQuickPrompt(btn.query)}
                  className="px-3 py-1.5 text-xs font-medium rounded-full bg-white/70 dark:bg-slate-800/70 hover:bg-sky-50 dark:hover:bg-sky-950/60 text-slate-700 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 border border-slate-200 dark:border-slate-700/80 hover:border-sky-300 dark:hover:border-sky-700 transition-all duration-150 shadow-sm"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Conversation Transcript & Chat Input */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Live Transcript */}
        <div className="lg:col-span-2 rounded-2xl glass-card border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col h-[520px]">
          {/* Transcript Header */}
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-sky-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Call Transcript & Dialogue
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {messages.length} exchanges
              </span>
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex-shrink-0 flex items-center justify-center text-white text-xs shadow-md">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-1.5 shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white rounded-br-none'
                      : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 rounded-bl-none'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 text-[11px] opacity-75">
                    <span className="font-semibold">
                      {msg.role === 'user' ? 'Caller' : `${receptionistName} (Receptionist)`}
                    </span>
                    <span>{msg.timestamp}</span>
                  </div>

                  <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>

                  {/* Sources attribution if assistant message */}
                  {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                    <div className="pt-2 mt-2 border-t border-slate-100 dark:border-slate-700/60 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                        Grounded In:
                      </span>
                      {msg.sources.map((src, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800"
                        >
                          <BookOpen className="w-2.5 h-2.5" />
                          {src.header}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Replay audio button */}
                  {msg.role === 'assistant' && (
                    <div className="pt-1 flex items-center justify-end">
                      <button
                        onClick={() => speakText(msg.content, msg.language)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-sky-500 transition-colors"
                        title="Replay Voice"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>Replay</span>
                      </button>
                    </div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-700 flex-shrink-0 flex items-center justify-center text-slate-700 dark:text-slate-200 text-xs">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}
            <div ref={transcriptEndRef} />
          </div>

          {/* Chat Text Input Area */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Type or speak a question to the receptionist..."
                className="flex-1 px-4 py-2.5 text-sm rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || voiceState === 'thinking'}
                className="p-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white disabled:opacity-40 transition-all shadow-md shadow-sky-500/20"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Right 1 Col: School Info Card & Callback Assistance */}
        <div className="space-y-6">
          {/* Front Desk Info Card */}
          <div className="rounded-2xl glass-card p-5 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <BookOpen className="w-4 h-4 text-sky-500" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                Tulsi Academy Info Desk
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">School Timings</span>
                  <p className="text-slate-500 dark:text-slate-400">7:45 AM - 2:00 PM (Mon - Sat)</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <GraduationCap className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Admissions 2026-27</span>
                  <p className="text-slate-500 dark:text-slate-400">Nursery to Class 9 & Class 11 Open</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Bus className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">GPS Transport</span>
                  <p className="text-slate-500 dark:text-slate-400">24 Routes covering all major city sectors</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">CBSE Affiliation</span>
                  <p className="text-slate-500 dark:text-slate-400">Affiliation No. 2130987</p>
                </div>
              </div>
            </div>
          </div>

          {/* Need Human Coordinator / Callback Desk */}
          <div className="rounded-2xl bg-gradient-to-br from-indigo-500/10 via-sky-500/10 to-transparent p-5 border border-indigo-200/60 dark:border-indigo-900/60 space-y-3">
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                Need Human Assistance?
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Would you like our front office team to call you back regarding admissions, fee concessions, or specific queries?
            </p>
            <button
              onClick={() => {
                setCallbackInitialData({
                  studentName: memoryState.studentName,
                  targetClass: memoryState.targetClass,
                  inquiry: messages[messages.length - 1]?.content || 'General school inquiry',
                });
                setIsCallbackModalOpen(true);
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-md shadow-indigo-500/20 transition-all duration-150"
            >
              <PhoneForwarded className="w-4 h-4" />
              <span>Request Staff Callback</span>
            </button>
          </div>
        </div>
      </div>

      {/* Callback Modal */}
      <CallbackModal
        isOpen={isCallbackModalOpen}
        onClose={() => setIsCallbackModalOpen(false)}
        initialData={{
          ...callbackInitialData,
          conversationId,
        }}
      />
    </div>
  );
}
