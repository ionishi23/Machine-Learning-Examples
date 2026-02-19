import { NextRequest, NextResponse } from 'next/server';
import { getKnowledgeBase, setKnowledgeBase } from '@/lib/db';

export async function GET() {
  try {
    const content = getKnowledgeBase();
    return NextResponse.json({ content });
  } catch (error) {
    console.error('Admin GET error:', error);
    return NextResponse.json(
      { error: `データ取得エラー: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { content } = body;

    if (typeof content !== 'string') {
      return NextResponse.json(
        { error: 'コンテンツが無効です' },
        { status: 400 }
      );
    }

    setKnowledgeBase(content);
    return NextResponse.json({ success: true, content });
  } catch (error) {
    console.error('Admin POST error:', error);
    return NextResponse.json(
      { error: `保存エラー: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
