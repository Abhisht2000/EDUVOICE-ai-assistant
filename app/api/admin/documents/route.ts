import { NextRequest, NextResponse } from 'next/server';
import { fetchDbAsync, saveDocumentAsync, deleteDocumentAsync, readDb } from '@/lib/db';
import { SchoolDocument } from '@/lib/default-knowledge';

const pdfParse = require('pdf-parse');

export async function GET() {
  try {
    const db = await fetchDbAsync();
    return NextResponse.json({
      documents: db.documents,
      totalChunks: db.chunks.length,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';

    // Handle Multipart Form Data (PDF / Text file upload)
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      const titleOverride = formData.get('title') as string | null;
      const category = (formData.get('category') as SchoolDocument['category']) || 'General';

      if (!file) {
        return NextResponse.json({ error: 'No file was uploaded' }, { status: 400 });
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const fileName = file.name;
      let extractedContent = '';

      if (fileName.toLowerCase().endsWith('.pdf')) {
        try {
          const pdfData = await pdfParse(buffer);
          extractedContent = pdfData.text.trim();
          if (!extractedContent) {
            extractedContent = `# ${fileName}\n\n(Extracted PDF text empty or scanned)`;
          }
        } catch (pdfErr) {
          console.error('PDF parsing error:', pdfErr);
          return NextResponse.json(
            { error: 'Failed to extract text from PDF. Please make sure the PDF is not encrypted or corrupted.' },
            { status: 400 }
          );
        }
      } else {
        // Plain text / Markdown / CSV
        extractedContent = buffer.toString('utf-8').trim();
      }

      const cleanTitle =
        titleOverride?.trim() ||
        fileName
          .replace(/\.[^/.]+$/, '')
          .replace(/[-_]/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());

      const newDoc: SchoolDocument = {
        id: `doc-${Date.now()}`,
        title: cleanTitle,
        category: category || 'General',
        fileName: fileName,
        updatedAt: new Date().toISOString(),
        content: extractedContent,
      };

      await saveDocumentAsync(newDoc);
      const db = readDb();

      return NextResponse.json({
        success: true,
        document: newDoc,
        totalDocuments: db.documents.length,
        totalChunks: db.chunks.length,
      });
    }

    // Handle standard JSON payload (manual text creation)
    const body = await req.json();
    const { title, category, content, fileName } = body;

    if (!title || !content) {
      return NextResponse.json({ error: 'Title and content are required' }, { status: 400 });
    }

    const newDoc: SchoolDocument = {
      id: `doc-${Date.now()}`,
      title: title.trim(),
      category: category || 'General',
      fileName: fileName || `${title.toLowerCase().replace(/\s+/g, '_')}.md`,
      updatedAt: new Date().toISOString(),
      content: content.trim(),
    };

    await saveDocumentAsync(newDoc);
    const db = readDb();

    return NextResponse.json({
      success: true,
      document: newDoc,
      totalDocuments: db.documents.length,
      totalChunks: db.chunks.length,
    });
  } catch (err: unknown) {
    console.error('Error adding document:', err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    const db = readDb();

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const id = formData.get('id') as string | null;
      const file = formData.get('file') as File | null;
      const title = formData.get('title') as string | null;
      const category = formData.get('category') as SchoolDocument['category'] | null;

      if (!id) {
        return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
      }

      const existing = db.documents.find((d) => d.id === id);
      if (!existing) {
        return NextResponse.json({ error: 'Document not found' }, { status: 404 });
      }

      if (file) {
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        if (file.name.toLowerCase().endsWith('.pdf')) {
          const pdfData = await pdfParse(buffer);
          existing.content = pdfData.text.trim();
        } else {
          existing.content = buffer.toString('utf-8').trim();
        }
        existing.fileName = file.name;
      }

      if (title) existing.title = title.trim();
      if (category) existing.category = category;
      existing.updatedAt = new Date().toISOString();

      await saveDocumentAsync(existing);
      const updatedDb = readDb();
      return NextResponse.json({ success: true, document: existing, totalChunks: updatedDb.chunks.length });
    }

    const body = await req.json();
    const { id, title, category, content } = body;

    if (!id) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
    }

    const existing = db.documents.find((d) => d.id === id);
    if (!existing) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    if (title) existing.title = title.trim();
    if (category) existing.category = category;
    if (content) existing.content = content.trim();
    existing.updatedAt = new Date().toISOString();

    await saveDocumentAsync(existing);
    const updatedDb = readDb();

    return NextResponse.json({ success: true, document: existing, totalChunks: updatedDb.chunks.length });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
    }

    await deleteDocumentAsync(id);
    const db = readDb();

    return NextResponse.json({
      success: true,
      totalDocuments: db.documents.length,
      totalChunks: db.chunks.length,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

