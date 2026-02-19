export interface ScrapeResult {
  url: string;
  title: string;
  text: string;
  screenshotBase64: string | null;
  error?: string;
}

// Possible Chrome/Chromium binary locations
const CHROME_PATHS = [
  process.env.CHROME_EXECUTABLE_PATH,
  '/root/.cache/ms-playwright/chromium-1194/chrome-linux/chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
].filter(Boolean) as string[];

async function findChrome(): Promise<string | null> {
  const { existsSync } = await import('fs');
  for (const p of CHROME_PATHS) {
    if (existsSync(p)) return p;
  }
  return null;
}

export async function scrapeUrl(url: string): Promise<ScrapeResult> {
  let browser = null;

  const chromePath = await findChrome();

  if (chromePath) {
    try {
      // Use puppeteer-core with an existing Chrome/Chromium binary
      const puppeteer = await import('puppeteer-core');

      browser = await puppeteer.default.launch({
        executablePath: chromePath,
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--disable-gpu',
          '--no-first-run',
          '--no-zygote',
          '--single-process',
        ],
      });

      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 800 });

      await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: 30000,
      });

      const title = await page.title();

      // Extract visible text content
      const text = await page.evaluate(() => {
        // Remove non-content elements
        const removed = document.querySelectorAll(
          'script, style, noscript, svg, iframe, canvas, video, audio'
        );
        removed.forEach((el) => el.remove());

        function getVisibleText(element: Element): string {
          const style = window.getComputedStyle(element);
          if (style.display === 'none' || style.visibility === 'hidden') return '';
          let text = '';
          for (const child of Array.from(element.childNodes)) {
            if (child.nodeType === Node.TEXT_NODE) {
              text += child.textContent + ' ';
            } else if (child.nodeType === Node.ELEMENT_NODE) {
              text += getVisibleText(child as Element);
            }
          }
          return text;
        }

        return (document.body ? getVisibleText(document.body) : '')
          .replace(/\s+/g, ' ')
          .trim();
      });

      // Full-page screenshot
      const screenshotBuffer = await page.screenshot({
        fullPage: true,
        type: 'png',
      });

      await browser.close();

      return {
        url,
        title,
        text,
        screenshotBase64: Buffer.from(screenshotBuffer).toString('base64'),
      };
    } catch (err) {
      if (browser) {
        try { await browser.close(); } catch { /* ignore */ }
      }
      console.error('Puppeteer scrape failed, falling back to fetch:', err);
      // Fall through to fetch fallback
    }
  }

  // Fallback: text-only via fetch
  return await fetchFallback(url);
}

async function fetchFallback(url: string): Promise<ScrapeResult> {
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AIWebNavigator/1.0)' },
    });
    const html = await response.text();

    // Strip HTML tags and decode entities
    const text = html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();

    const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : url;

    return {
      url,
      title,
      text,
      screenshotBase64: null,
      error: 'スクリーンショットは取得できませんでした（テキストのみ使用中）',
    };
  } catch (fetchErr) {
    return {
      url,
      title: url,
      text: '',
      screenshotBase64: null,
      error: `ページ取得失敗: ${(fetchErr as Error).message}`,
    };
  }
}
