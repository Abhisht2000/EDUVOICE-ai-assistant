import React from 'react';
import CallingAgent from '@/components/CallingAgent';
import { readDb } from '@/lib/db';
import { Bot, Sparkles } from 'lucide-react';

export const revalidate = 0;

export default function StandaloneCallPage() {
  const db = readDb();
  const { schoolName, receptionistName, greetingMessage, officeHours, phone } = db.settings;

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-950 text-slate-100 selection:bg-sky-500 selection:text-white">
      {/* Clean Minimal Caller Header (No Admin buttons for public callers) */}
      <header className="w-full border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-600 via-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-sky-500/20">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-base tracking-tight text-white">
                  {schoolName} Front Desk
                </h1>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-800/40">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse mr-1" />
                  Live AI Receptionist
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Official Voice Assistant • 24/7 Available
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
            <span>📞 {phone}</span>
          </div>
        </div>
      </header>

      {/* Pure Calling Agent Experience */}
      <main className="flex-1 flex flex-col items-center justify-center p-4">
        <CallingAgent
          schoolName={schoolName}
          receptionistName={receptionistName}
          initialGreeting={greetingMessage}
          officeHours={officeHours}
          phone={phone}
        />
      </main>

      {/* Minimal Footer */}
      <footer className="w-full py-4 border-t border-slate-800/80 text-center text-xs text-slate-500">
        <div className="max-w-4xl mx-auto px-4 flex items-center justify-between">
          <p>© {new Date().getFullYear()} {schoolName} • Virtual Front Desk</p>
          <span className="text-slate-400 font-medium">Powered by EduVoice AI</span>
        </div>
      </footer>
    </div>
  );
}
