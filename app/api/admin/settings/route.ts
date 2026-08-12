import { NextRequest, NextResponse } from 'next/server';
import { fetchDbAsync, saveSettingsAsync, SchoolSettings, readDb } from '@/lib/db';

export async function GET() {
  try {
    const db = await fetchDbAsync();
    // Mask API key for security when returning
    const safeSettings = {
      ...db.settings,
      hasGeminiApiKey: Boolean(db.settings.geminiApiKey || process.env.GEMINI_API_KEY),
      geminiApiKey: db.settings.geminiApiKey ? `${db.settings.geminiApiKey.substring(0, 4)}...${db.settings.geminiApiKey.slice(-4)}` : '',
    };
    return NextResponse.json({ settings: safeSettings });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body: Partial<SchoolSettings> = await req.json();
    const db = readDb();

    const updatedSettings: Partial<SchoolSettings> = {
      ...body,
      // If user supplied a non-empty new valid API key (not masked), update it; otherwise preserve existing
      geminiApiKey:
        body.geminiApiKey &&
        !body.geminiApiKey.includes('...') &&
        !body.geminiApiKey.includes('*') &&
        body.geminiApiKey.trim().length > 10
          ? body.geminiApiKey.trim()
          : (db.settings.geminiApiKey && !db.settings.geminiApiKey.includes('*') ? db.settings.geminiApiKey : undefined),
    };

    await saveSettingsAsync(updatedSettings);
    const latestDb = readDb();

    return NextResponse.json({
      success: true,
      settings: {
        ...latestDb.settings,
        hasGeminiApiKey: Boolean(latestDb.settings.geminiApiKey || process.env.GEMINI_API_KEY),
        geminiApiKey: latestDb.settings.geminiApiKey ? '********' : '',
      }
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

