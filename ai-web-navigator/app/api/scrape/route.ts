import { NextRequest, NextResponse } from 'next/server';
import { scrapeUrl } from '@/lib/scraper';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url } = body;

    if (!url || typeof url !== 'string') {
      return NextResponse.json(
        { error: 'URLが指定されていません' },
        { status: 400 }
      );
    }

    // Validate URL format
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      // Try adding https:// if no protocol given
      try {
        parsedUrl = new URL(`https://${url}`);
      } catch {
        return NextResponse.json(
          { error: '無効なURLです' },
          { status: 400 }
        );
      }
    }

    const result = await scrapeUrl(parsedUrl.toString());

    return NextResponse.json(result);
  } catch (error) {
    console.error('Scrape error:', error);
    return NextResponse.json(
      { error: `スクレイピングエラー: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
