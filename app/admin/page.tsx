import React from 'react';
import Navbar from '@/components/Navbar';
import AdminDashboard from '@/components/AdminDashboard';
import { readDb } from '@/lib/db';

export const revalidate = 0;

export default function AdminPage() {
  const db = readDb();
  const { schoolName, receptionistName } = db.settings;

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-slate-950">
      <Navbar schoolName={schoolName} receptionistName={receptionistName} />
      
      <main className="flex-1">
        <AdminDashboard />
      </main>

      <footer className="w-full py-6 border-t border-slate-200/80 dark:border-slate-800/80 text-center text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between">
          <p>© {new Date().getFullYear()} {schoolName} • Administrator Control Center</p>
          <span className="text-slate-400 font-mono text-[11px]">EduVoice v1.0.0</span>
        </div>
      </footer>
    </div>
  );
}
