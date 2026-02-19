import { NextRequest, NextResponse } from 'next/server';
import { sendChatMessage, ChatMessage } from '@/lib/gemini';
import { getKnowledgeBase } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      message,
      history,
      pageText,
      pageScreenshotBase64,
    }: {
      message: string;
      history: ChatMessage[];
      pageText: string;
      pageScreenshotBase64: string | null;
    } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'メッセージが指定されていません' },
        { status: 400 }
      );
    }

    // Get the admin knowledge base from DB
    const adminKnowledge = getKnowledgeBase();

    const result = await sendChatMessage({
      userMessage: message,
      pageText: pageText ?? '',
      pageScreenshotBase64: pageScreenshotBase64 ?? null,
      adminKnowledge,
      history: history ?? [],
    });

    return NextResponse.json({ response: result.text });
  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json(
      { error: `AIレスポンスエラー: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
