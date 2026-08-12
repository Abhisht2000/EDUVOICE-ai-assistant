'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Bot,
  User,
  GraduationCap,
  Sparkles,
  PhoneForwarded,
  Languages,
  ChevronDown,
  ChevronUp,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
  Building2,
  Clock,
  Send,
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

interface CallingAgentProps {
  schoolName?: string;
  receptionistName?: string;
  initialGreeting?: string;
  officeHours?: string;
  phone?: string;
}

type CallStatus = 'idle' | 'calling' | 'connected' | 'ended';

// Web Audio API Synthesizer for Phone Call Sound Effects
function playPhoneSound(type: 'ring' | 'connect' | 'disconnect') {
  if (typeof window === 'undefined') return;
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    if (type === 'ring') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(440, ctx.currentTime);
      osc2.frequency.setValueAtTime(480, ctx.currentTime);

      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(ctx.currentTime);
      osc2.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 0.8);
      osc2.stop(ctx.currentTime + 0.8);
    } else if (type === 'connect') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2); // G5

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.4);
    } else if (type === 'disconnect') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, ctx.currentTime);
      osc.frequency.setValueAtTime(300, ctx.currentTime + 0.15);

      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.35);
    }
  } catch (e) {
    console.warn('Audio tone synthesis error:', e);
  }
}

export default function CallingAgent({
  schoolName = 'Tulsi Academy',
  receptionistName = 'Ananya',
  initialGreeting = 'Good day! Thank you for calling Tulsi Academy. I am Ananya from the front desk. How may I help you today?',
  officeHours = '8:00 AM - 3:30 PM (Mon - Sat)',
  phone = '+91 98765 43210',
}: CallingAgentProps) {
  const [callStatus, setCallStatus] = useState<CallStatus>('idle');
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [conversationId, setConversationId] = useState<string>('');
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [speakerEnabled, setSpeakerEnabled] = useState(true);
  const [showCaptions, setShowCaptions] = useState(true);
  const [detectedLanguage, setDetectedLanguage] = useState<'en' | 'hi' | 'hinglish'>('en');
  const [memoryState, setMemoryState] = useState<{ studentName?: string; targetClass?: string }>({});
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [currentLiveSpeech, setCurrentLiveSpeech] = useState('');
  const [isCallbackModalOpen, setIsCallbackModalOpen] = useState(false);
  const [callbackData, setCallbackData] = useState<{ studentName?: string; targetClass?: string; inquiry?: string }>({});

  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isListeningRef = useRef<boolean>(false);
  const isSpeakingRef = useRef<boolean>(false);
  const callStatusRef = useRef<CallStatus>('idle');
  const isMutedRef = useRef<boolean>(false);

  // Keep refs in sync
  useEffect(() => {
    callStatusRef.current = callStatus;
  }, [callStatus]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  // Call Duration Timer
  useEffect(() => {
    if (callStatus === 'connected') {
      timerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callStatus]);

  // Auto-scroll captions
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, currentLiveSpeech]);

  // Format timer mm:ss
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Call Speech Recognition Language Mode ('hi-IN' for Hindi/Hinglish, 'en-IN' for English)
  const [callLanguageMode, setCallLanguageMode] = useState<'hi-IN' | 'en-IN'>('hi-IN');
  const [inCallTextInput, setInCallTextInput] = useState('');
  const [micPermissionError, setMicPermissionError] = useState(false);
  const liveSpeechRef = useRef<string>('');

  // Initialize Speech Recognition once or on language switch
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        try {
          if (recognitionRef.current) {
            recognitionRef.current.abort();
          }
        } catch (e) {}

        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = callLanguageMode;

        recognition.onstart = () => {
          isListeningRef.current = true;
          setVoiceState('listening');
          setMicPermissionError(false);
        };

        recognition.onresult = (event: any) => {
          let transcript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            transcript += event.results[i][0].transcript;
          }
          liveSpeechRef.current = transcript;
          setCurrentLiveSpeech(transcript);
        };

        recognition.onerror = (event: any) => {
          console.warn('Speech recognition status:', event.error);
          isListeningRef.current = false;
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setMicPermissionError(true);
          }
          if (callStatusRef.current === 'connected' && !isSpeakingRef.current && !isMutedRef.current && event.error !== 'not-allowed') {
            setTimeout(() => {
              startListening();
            }, 600);
          }
        };

        recognition.onend = () => {
          isListeningRef.current = false;
          const captured = liveSpeechRef.current.trim();
          liveSpeechRef.current = '';
          setCurrentLiveSpeech('');

          if (captured && captured.length > 0) {
            processUserSpeech(captured);
          } else if (callStatusRef.current === 'connected' && !isSpeakingRef.current && !isMutedRef.current && !micPermissionError) {
            setTimeout(() => {
              startListening();
            }, 300);
          } else {
            setVoiceState('idle');
          }
        };

        recognitionRef.current = recognition;
      }
    }
  }, [callLanguageMode, micPermissionError]);

  const startListening = () => {
    if (
      callStatusRef.current !== 'connected' ||
      isSpeakingRef.current ||
      isMutedRef.current ||
      isListeningRef.current ||
      !recognitionRef.current
    ) {
      return;
    }

    try {
      recognitionRef.current.start();
      isListeningRef.current = true;
      setVoiceState('listening');
    } catch (e) {
      // recognition may already be running
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    isListeningRef.current = false;
  };

  // Preload and cache female voices on mount and onvoiceschanged
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const loadVoices = () => {
      const allVoices = window.speechSynthesis.getVoices();
      if (!allVoices || allVoices.length === 0) return;

      // Strictly filter for female voices and explicitly exclude known male names
      const MALE_NAMES = ['alex', 'fred', 'daniel', 'david', 'george', 'rishi', 'prabhat', 'ravi', 'mark', 'guy', 'male', 'tom', 'oliver', 'thomas', 'nathan', 'bruce', 'junior', 'ralph'];
      
      const femaleVoices = allVoices.filter((v) => {
        const name = v.name.toLowerCase();
        return !MALE_NAMES.some((m) => name.includes(m));
      });

      setAvailableVoices(femaleVoices.length > 0 ? femaleVoices : allVoices);

      // Preferred Indian Female Voices first, then other smooth female voices
      const preferred = femaleVoices.find((v) => {
        const name = v.name.toLowerCase();
        const lang = v.lang.toLowerCase();
        return (
          (lang.includes('en-in') || lang.includes('hi')) &&
          (name.includes('female') || name.includes('neerja') || name.includes('swara') || name.includes('heera') || name.includes('lekha') || name.includes('veena') || name.includes('sangeeta') || name.includes('india') || name.includes('google'))
        ) || femaleVoices.find((v) => {
          const name = v.name.toLowerCase();
          return name.includes('samantha') || name.includes('karen') || name.includes('moira') || name.includes('tessa') || name.includes('zira') || name.includes('female') || name.includes('victoria');
        });
      });

      if (preferred) {
        setSelectedVoiceName(preferred.name);
      } else if (femaleVoices.length > 0) {
        setSelectedVoiceName(femaleVoices[0].name);
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, []);

  // Speech Synthesis Output strictly with Confident Lady Voice
  const speakDialogue = (text: string, lang: 'en' | 'hi' | 'hinglish' = 'en') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceState('idle');
      startListening();
      return;
    }

    stopListening();
    isSpeakingRef.current = true;
    setVoiceState('speaking');
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0; // Confident crisp speed
    utterance.pitch = 1.3; // Distinctly confident feminine pitch

    const allVoices = window.speechSynthesis.getVoices();
    const MALE_NAMES = ['alex', 'fred', 'daniel', 'david', 'george', 'rishi', 'prabhat', 'ravi', 'mark', 'guy', 'male', 'tom', 'oliver', 'thomas', 'nathan', 'bruce', 'junior', 'ralph', 'albert'];

    // 1. Try selected voice if not male
    let voiceToUse: SpeechSynthesisVoice | null = null;
    if (selectedVoiceName) {
      voiceToUse = allVoices.find((v) => v.name === selectedVoiceName) || null;
    }

    // 2. Strict Indian Female Voice Search
    if (!voiceToUse || MALE_NAMES.some((m) => voiceToUse!.name.toLowerCase().includes(m))) {
      const indianFemale = allVoices.find((v) => {
        const name = v.name.toLowerCase();
        const langCode = v.lang.toLowerCase();
        return (
          (langCode.includes('en-in') || langCode.includes('hi') || name.includes('india')) &&
          !MALE_NAMES.some((m) => name.includes(m)) &&
          (name.includes('female') || name.includes('neerja') || name.includes('swara') || name.includes('heera') || name.includes('lekha') || name.includes('veena') || name.includes('sangeeta') || name.includes('google'))
        );
      });

      // 3. Global Female Voice Fallbacks
      const generalFemale = allVoices.find((v) => {
        const name = v.name.toLowerCase();
        return (
          !MALE_NAMES.some((m) => name.includes(m)) &&
          (name.includes('samantha') ||
            name.includes('karen') ||
            name.includes('victoria') ||
            name.includes('zira') ||
            name.includes('tessa') ||
            name.includes('moira') ||
            name.includes('female'))
        );
      });

      voiceToUse = indianFemale || generalFemale || allVoices.find((v) => !MALE_NAMES.some((m) => v.name.toLowerCase().includes(m))) || null;
    }

    if (voiceToUse) {
      utterance.voice = voiceToUse;
      utterance.lang = voiceToUse.lang || (lang === 'hi' ? 'hi-IN' : 'en-IN');
      // If voice name might be generic, raise pitch to ensure female tone
      if (MALE_NAMES.some((m) => voiceToUse!.name.toLowerCase().includes(m))) {
        utterance.pitch = 1.4;
      }
    } else {
      utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.pitch = 1.35;
    }

    utterance.onend = () => {
      isSpeakingRef.current = false;
      setVoiceState('idle');
      if (callStatusRef.current === 'connected' && !isMutedRef.current) {
        setTimeout(() => {
          startListening();
        }, 400);
      }
    };

    utterance.onerror = () => {
      isSpeakingRef.current = false;
      setVoiceState('idle');
      if (callStatusRef.current === 'connected') {
        startListening();
      }
    };

    window.speechSynthesis.speak(utterance);
  };

  // Process Caller Spoken Input
  const processUserSpeech = async (speechText: string) => {
    if (!speechText.trim() || callStatusRef.current !== 'connected') return;

    const userMsg: MessageItem = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: speechText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setVoiceState('thinking');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId,
          message: speechText,
          history: messages.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            timestamp: m.timestamp,
          })),
        }),
      });

      if (!res.ok) throw new Error('Receptionist service connection error');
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

      // Speak response out loud
      speakDialogue(data.reply, data.language);

      // Trigger callback option if needed
      if (data.suggestCallback || data.isFallback) {
        setCallbackData({
          studentName: data.detectedMemory?.studentName || memoryState.studentName,
          targetClass: data.detectedMemory?.targetClass || memoryState.targetClass,
          inquiry: speechText,
        });
      }
    } catch (err) {
      console.error(err);
      const fallbackReply = "I'm having a brief issue reaching our school database. How else may I assist you?";
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-err`,
          role: 'assistant',
          content: fallbackReply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakDialogue(fallbackReply);
    }
  };

  // Start Real Call
  const handleStartCall = () => {
    const newId = `conv-${Date.now()}`;
    setConversationId(newId);
    setCallStatus('calling');
    playPhoneSound('ring');

    setTimeout(() => {
      playPhoneSound('connect');
      setCallStatus('connected');
      setCallDuration(0);

      const initMsg: MessageItem = {
        id: 'msg-init-call',
        role: 'assistant',
        content: initialGreeting,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        language: 'en',
      };
      setMessages([initMsg]);

      // Receptionist answers and speaks initial greeting
      speakDialogue(initialGreeting, 'en');
    }, 1400);
  };

  // End Call
  const handleEndCall = () => {
    playPhoneSound('disconnect');
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    stopListening();
    isSpeakingRef.current = false;
    setVoiceState('idle');
    setCallStatus('ended');
  };

  // Reset to Idle
  const handleReset = () => {
    setCallStatus('idle');
    setCallDuration(0);
    setMessages([]);
    setMemoryState({});
    setCurrentLiveSpeech('');
  };

  const toggleMute = () => {
    if (isMuted) {
      setIsMuted(false);
      if (callStatus === 'connected' && !isSpeakingRef.current) {
        startListening();
      }
    } else {
      setIsMuted(true);
      stopListening();
      setVoiceState('idle');
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-8 flex flex-col items-center justify-center min-h-[calc(100vh-8rem)]">
      {/* Real Phone Calling Screen Container */}
      <div className="w-full max-w-xl rounded-3xl glass-panel border border-slate-200/80 dark:border-slate-800/80 shadow-2xl overflow-hidden bg-gradient-to-b from-white/95 via-slate-50/90 to-slate-100/90 dark:from-slate-900/95 dark:via-slate-950/90 dark:to-slate-950/90 flex flex-col">
        
        {/* Call Screen Top Bar */}
        <div className="px-6 py-4 border-b border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-sky-500" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {schoolName} Front Desk
            </span>
          </div>

          <div className="flex items-center gap-2">
            {callStatus === 'connected' && (
              <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                {formatTime(callDuration)}
              </span>
            )}
            <span className="text-xs text-slate-400 font-medium">
              {callStatus === 'idle' ? 'Receptionist Available' : callStatus === 'calling' ? 'Calling...' : callStatus === 'connected' ? 'Live Call' : 'Call Ended'}
            </span>
          </div>
        </div>

        {/* Center Calling Avatar & Status Visualizer */}
        <div className="p-8 sm:p-12 flex flex-col items-center justify-center text-center space-y-6 flex-1">
          
          {/* Virtual Receptionist Avatar with Calling Ripple Animation */}
          <div className="relative">
            {/* Animated Acoustic Calling Rings */}
            {(callStatus === 'calling' || voiceState === 'listening' || voiceState === 'speaking') && (
              <>
                <span className="absolute -inset-4 rounded-full bg-sky-500/20 dark:bg-sky-400/20 animate-ping" />
                <span className="absolute -inset-8 rounded-full bg-sky-500/10 dark:bg-sky-400/10 animate-pulse" />
                <span className="absolute -inset-12 rounded-full bg-indigo-500/5 dark:bg-indigo-400/5 animate-pulse" />
              </>
            )}

            <div
              className={`relative z-10 w-28 h-28 sm:w-32 sm:h-32 rounded-full flex items-center justify-center transition-all duration-500 shadow-2xl ${
                callStatus === 'connected'
                  ? voiceState === 'speaking'
                    ? 'bg-gradient-to-tr from-sky-500 via-indigo-500 to-sky-400 text-white ring-8 ring-sky-500/30'
                    : voiceState === 'listening'
                    ? 'bg-gradient-to-tr from-emerald-600 via-teal-500 to-emerald-400 text-white ring-8 ring-emerald-500/30 glow-active'
                    : 'bg-gradient-to-tr from-sky-600 to-indigo-600 text-white ring-4 ring-sky-500/20'
                  : callStatus === 'calling'
                  ? 'bg-gradient-to-tr from-amber-500 to-orange-500 text-white ring-8 ring-amber-500/30 animate-pulse'
                  : 'bg-gradient-to-tr from-sky-600 via-sky-500 to-indigo-600 text-white hover:scale-105'
              }`}
            >
              <Bot className="w-14 h-14 sm:w-16 sm:h-16" />
            </div>

            {/* Online Status Dot */}
            <span className="absolute bottom-1 right-1 z-20 w-5 h-5 rounded-full bg-emerald-500 border-4 border-white dark:border-slate-900 shadow-md" />
          </div>

          {/* Caller Details & Information */}
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              {receptionistName}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
              Virtual School Receptionist • {schoolName}
            </p>

            {/* Lady Voice & Speech Language Selector */}
            <div className="pt-1 flex flex-col items-center gap-2">
              {/* Language Mode Selector Pills */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 shadow-inner">
                <button
                  type="button"
                  onClick={() => setCallLanguageMode('hi-IN')}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                    callLanguageMode === 'hi-IN'
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <span>🇮🇳 हिन्दी / Hinglish</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCallLanguageMode('en-IN')}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                    callLanguageMode === 'en-IN'
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <span>🇬🇧 English</span>
                </button>
              </div>

              {availableVoices.length > 1 && callStatus === 'idle' && (
                <div className="flex items-center gap-2 pt-1">
                  <select
                    value={selectedVoiceName}
                    onChange={(e) => {
                      setSelectedVoiceName(e.target.value);
                      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                        window.speechSynthesis.cancel();
                        const utt = new SpeechSynthesisUtterance("Good day! I am Ananya from Tulsi Academy.");
                        const v = availableVoices.find((voice) => voice.name === e.target.value);
                        if (v) utt.voice = v;
                        utt.pitch = 1.2;
                        utt.rate = 1.0;
                        window.speechSynthesis.speak(utt);
                      }
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-sky-500 max-w-[200px] truncate"
                  >
                    {availableVoices.map((v) => (
                      <option key={v.name} value={v.name}>
                        👩 {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                        window.speechSynthesis.cancel();
                        const isHi = callLanguageMode === 'hi-IN';
                        const utt = new SpeechSynthesisUtterance(
                          isHi
                            ? "नमस्ते! मैं तुलसी एकेडमी से अनन्या बोल रही हूँ।"
                            : "Good day! I am Ananya from Tulsi Academy front desk."
                        );
                        if (isHi) utt.lang = 'hi-IN';
                        const v = availableVoices.find((voice) => voice.name === selectedVoiceName);
                        if (v) utt.voice = v;
                        utt.pitch = 1.2;
                        utt.rate = 1.0;
                        window.speechSynthesis.speak(utt);
                      }
                    }}
                    className="p-1 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-950 text-xs font-semibold"
                    title="Test Voice Audio"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Active Call Dynamic State Banner */}
          {callStatus === 'connected' && (
            <div className="w-full max-w-sm space-y-3">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 shadow-sm">
                {voiceState === 'listening' && (
                  <>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">Listening to you... Speak naturally</span>
                  </>
                )}
                {voiceState === 'speaking' && (
                  <>
                    <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
                    <span className="text-sky-600 dark:text-sky-400 font-bold">Ananya is speaking...</span>
                  </>
                )}
                {voiceState === 'thinking' && (
                  <>
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-spin" />
                    <span className="text-amber-600 dark:text-amber-400 font-bold">Checking school records...</span>
                  </>
                )}
                {voiceState === 'idle' && (
                  <>
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="text-slate-600 dark:text-slate-400">Call Connected • Hands-free active</span>
                  </>
                )}
              </div>

              {/* Real-time Dynamic Audio Visualizer */}
              <div className="h-14 flex items-center justify-center">
                <AudioWaveform state={voiceState} barCount={26} />
              </div>
            </div>
          )}

          {/* If Call is IDLE: Prominent Call Activation & Quick Ask Pills */}
          {callStatus === 'idle' && (
            <div className="space-y-6 pt-2 w-full">
              <button
                onClick={handleStartCall}
                className="group relative inline-flex items-center justify-center gap-3 px-8 py-4 rounded-full bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-lg shadow-xl shadow-emerald-500/30 hover:scale-105 active:scale-95 transition-all duration-200"
              >
                <div className="p-2 rounded-full bg-white/20 group-hover:rotate-12 transition-transform">
                  <Phone className="w-6 h-6" />
                </div>
                <span>Start Call with Receptionist</span>
              </button>

              {/* Quick Inquiry Pills to test with 1-click */}
              <div className="space-y-2.5 max-w-md mx-auto">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Or tap a question to ask immediately:
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {[
                    { label: '💰 Class 5 Fees?', q: 'Namaste, Class 5 ki monthly fees kitni hai?' },
                    { label: '📝 Admissions 2026?', q: 'Session 2026-27 ke admission dates aur process kya hain?' },
                    { label: '⏰ School Timings?', q: 'School aur front office ke timings kya hain?' },
                    { label: '🚌 Bus Transport?', q: 'Do you offer school bus transport in Pratapgarh?' },
                    { label: '👨‍💼 Principal Samar Sir?', q: 'Principal Samar Sir se meeting kab kar sakte hain aur unka contact kya hai?' },
                  ].map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        handleStartCall();
                        setTimeout(() => {
                          processUserSpeech(item.q);
                        }, 1600);
                      }}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950 hover:border-sky-400 dark:hover:border-sky-600 hover:text-sky-600 dark:hover:text-sky-400 transition-all shadow-sm active:scale-95"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-1">
                <span className="flex items-center gap-1">
                  <Languages className="w-3.5 h-3.5 text-sky-500" />
                  Auto-detects Hindi, English & Hinglish
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-emerald-500" />
                  Available 24/7
                </span>
              </div>
            </div>
          )}

          {/* Calling / Connecting Ringing State */}
          {callStatus === 'calling' && (
            <div className="space-y-4 pt-2">
              <p className="text-sm font-semibold text-amber-600 dark:text-amber-400 animate-pulse">
                Ringing Tulsi Academy Reception Desk...
              </p>
              <button
                onClick={handleEndCall}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-lg shadow-rose-600/30 transition-all"
              >
                <PhoneOff className="w-4 h-4" />
                <span>Cancel</span>
              </button>
            </div>
          )}

          {/* Call Ended State */}
          {callStatus === 'ended' && (
            <div className="space-y-4 pt-2">
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                Call Ended ({formatTime(callDuration)})
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={handleStartCall}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-lg shadow-emerald-600/30 transition-all"
                >
                  <Phone className="w-4 h-4" />
                  <span>Call Again</span>
                </button>
                <button
                  onClick={handleReset}
                  className="p-2.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  title="Reset"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Live Call Captions / Transcript Drawer during active call */}
        {callStatus === 'connected' && (
          <div className="border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 flex flex-col">
            <button
              onClick={() => setShowCaptions(!showCaptions)}
              className="px-6 py-2 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            >
              <div className="flex items-center gap-1.5">
                <MessageSquareText className="w-3.5 h-3.5 text-sky-500" />
                <span>Live Call Captions ({messages.length})</span>
                {(memoryState.studentName || memoryState.targetClass) && (
                  <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                    {memoryState.targetClass || memoryState.studentName}
                  </span>
                )}
              </div>
              {showCaptions ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>

            {showCaptions && (
              <div className="px-6 py-3 max-h-48 overflow-y-auto space-y-2.5 text-xs">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-2.5 rounded-xl ${
                      msg.role === 'user'
                        ? 'bg-sky-100 dark:bg-sky-950/80 text-sky-900 dark:text-sky-200 ml-6'
                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 mr-6 border border-slate-200/60 dark:border-slate-700/60'
                    }`}
                  >
                    <span className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                      {msg.role === 'user' ? 'You (Caller)' : `${receptionistName} (Receptionist)`}
                    </span>
                    <p className="leading-relaxed">{msg.content}</p>
                  </div>
                ))}
                {currentLiveSpeech && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 ml-6 border border-emerald-300/40 animate-pulse">
                    <span className="block text-[10px] font-bold uppercase text-emerald-500 mb-0.5">
                      Transcribing live...
                    </span>
                    <p>{currentLiveSpeech}</p>
                  </div>
                )}
                <div ref={transcriptEndRef} />
              </div>
            )}
          </div>
        )}

        {/* In-Call Spoken & Text Dual Input Bar */}
        {callStatus === 'connected' && (
          <div className="px-6 py-3 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 space-y-2">
            {micPermissionError && (
              <div className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 flex items-center justify-between">
                <span>🎙️ Mic blocked by browser. You can type below or allow mic in browser address bar.</span>
                <button
                  type="button"
                  onClick={() => {
                    setMicPermissionError(false);
                    startListening();
                  }}
                  className="ml-2 font-bold underline hover:text-amber-950 dark:hover:text-amber-100"
                >
                  Retry Mic
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (inCallTextInput.trim()) {
                  const text = inCallTextInput.trim();
                  setInCallTextInput('');
                  processUserSpeech(text);
                }
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={inCallTextInput}
                onChange={(e) => setInCallTextInput(e.target.value)}
                placeholder={
                  callLanguageMode === 'hi-IN'
                    ? "बोलें या यहाँ टाइप करें (e.g. फीस कितनी है?)..."
                    : "Speak or type your question here..."
                }
                className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-sm"
              />
              <button
                type="submit"
                disabled={!inCallTextInput.trim()}
                className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-1"
              >
                <span>Ask</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}

        {/* Real Phone Call Bottom Control Deck */}
        {callStatus === 'connected' && (
          <div className="p-6 bg-slate-100/90 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-around">
            {/* Mute / Tap to Speak */}
            <button
              onClick={() => {
                if (isMuted) {
                  toggleMute();
                } else if (!isListeningRef.current && !isSpeakingRef.current) {
                  startListening();
                } else {
                  toggleMute();
                }
              }}
              className={`p-4 rounded-full transition-all shadow-md flex items-center gap-1.5 ${
                isMuted
                  ? 'bg-amber-500 text-white ring-4 ring-amber-500/30'
                  : isListeningRef.current
                  ? 'bg-emerald-500 text-white ring-4 ring-emerald-500/40 animate-pulse'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
              title={isMuted ? 'Unmute Microphone' : 'Microphone Active (Tap to re-listen)'}
            >
              {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>

            {/* Hang Up (Red Phone Button) */}
            <button
              onClick={handleEndCall}
              className="p-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-xl shadow-rose-600/40 hover:scale-105 active:scale-95 transition-all"
              title="End Call"
            >
              <PhoneOff className="w-7 h-7" />
            </button>

            {/* Request Staff Callback if needed */}
            <button
              onClick={() => {
                setCallbackData({
                  studentName: memoryState.studentName,
                  targetClass: memoryState.targetClass,
                  inquiry: messages[messages.length - 1]?.content || 'General call inquiry',
                });
                setIsCallbackModalOpen(true);
              }}
              className="p-4 rounded-full bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950 transition-all shadow-md"
              title="Request Staff Callback"
            >
              <PhoneForwarded className="w-6 h-6" />
            </button>
          </div>
        )}
      </div>

      {/* Callback Modal */}
      <CallbackModal
        isOpen={isCallbackModalOpen}
        onClose={() => setIsCallbackModalOpen(false)}
        initialData={{
          ...callbackData,
          conversationId,
        }}
      />
    </div>
  );
}
