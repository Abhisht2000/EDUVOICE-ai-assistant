import { NextRequest, NextResponse } from 'next/server';
import { processReceptionistDialogue } from '@/lib/ai-service';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { conversationId, message, history } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    const cid = conversationId || `conv-${Date.now()}`;
    const result = await processReceptionistDialogue(cid, message, history || []);

    return NextResponse.json({
      conversationId: cid,
      ...result,
    });
  } catch (err: unknown) {
    console.error('Error in /api/chat:', err);
    return NextResponse.json(
      { error: (err as Error).message || 'Failed to process message' },
      { status: 500 }
    );
  }
}
