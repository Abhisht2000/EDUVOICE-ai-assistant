import { NextResponse } from 'next/server';
import { fetchDbAsync } from '@/lib/db';

export async function GET() {
  try {
    const db = await fetchDbAsync();
    return NextResponse.json({
      analytics: db.analytics,
      recentConversations: db.conversations.slice(0, 15),
      totalDocuments: db.documents.length,
      totalChunks: db.chunks.length,
      pendingCallbacks: db.callbacks.filter((c) => c.status === 'Pending').length,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

