import React from 'react';
import Navbar from '@/components/Navbar';
import CallingAgent from '@/components/CallingAgent';
import { readDb } from '@/lib/db';

export const revalidate = 0;

export default function HomePage() {
  const db = readDb();
  const { schoolName, receptionistName, greetingMessage, officeHours, phone } = db.settings;

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Navbar schoolName={schoolName} receptionistName={receptionistName} />
      
      <main className="flex-1 flex flex-col items-center justify-center">
        <CallingAgent
          schoolName={schoolName}
          receptionistName={receptionistName}
          initialGreeting={greetingMessage}
          officeHours={officeHours}
          phone={phone}
        />
      </main>

      <footer className="w-full py-4 border-t border-slate-200/80 dark:border-slate-800/80 text-center text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>© {new Date().getFullYear()} {schoolName} • AI Virtual Calling Agent</p>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Front Desk Voice Active
            </span>
            <span>CBSE Affiliation No. 2130987</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
