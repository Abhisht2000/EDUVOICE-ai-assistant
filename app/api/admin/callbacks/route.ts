import { NextRequest, NextResponse } from 'next/server';
import { fetchDbAsync, saveCallbackAsync, updateCallbackStatusAsync, CallbackRequest } from '@/lib/db';

export async function GET() {
  try {
    const db = await fetchDbAsync();
    return NextResponse.json({
      callbacks: db.callbacks,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { parentName, phone, studentName, targetClass, inquiry, conversationId } = body;

    if (!parentName || !phone || !inquiry) {
      return NextResponse.json(
        { error: 'Parent name, phone number, and inquiry details are required' },
        { status: 400 }
      );
    }

    const newCallback: CallbackRequest = {
      id: `cb-${Date.now()}`,
      conversationId,
      parentName: parentName.trim(),
      phone: phone.trim(),
      studentName: studentName?.trim(),
      targetClass: targetClass?.trim(),
      inquiry: inquiry.trim(),
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };

    await saveCallbackAsync(newCallback);

    return NextResponse.json({ success: true, callback: newCallback });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, status } = body;

    if (!id || !status) {
      return NextResponse.json({ error: 'Callback ID and status are required' }, { status: 400 });
    }

    await updateCallbackStatusAsync(id, status);

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

