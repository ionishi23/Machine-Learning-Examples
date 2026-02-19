"""
scraper.py - Web scraping and screenshot module
Extracts content from a given URL (same hierarchy only) and takes a full-page screenshot.
"""

import requests
from bs4 import BeautifulSoup
from urllib.parse import urlparse, urljoin
import re


def get_page_content(url: str) -> dict:
    """
    Scrape text content, headings, and same-hierarchy links from the given URL.

    Args:
        url: Target URL to scrape.

    Returns:
        dict with keys:
            status       - 'success' or 'error'
            url          - original URL
            title        - page <title>
            description  - meta description
            content      - visible text (truncated to 15 000 chars)
            headings     - list of h1/h2/h3 strings
            same_hierarchy_links - list of {text, url} dicts on same path hierarchy
            error        - error message if status == 'error'
    """
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/120.0.0.0 Safari/537.36"
        ),
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "ja,en-US;q=0.7,en;q=0.3",
    }

    try:
        response = requests.get(url, headers=headers, timeout=30, verify=True)
        response.raise_for_status()
        response.encoding = response.apparent_encoding

        soup = BeautifulSoup(response.content, "lxml")

        # ── Parse URL hierarchy ──────────────────────────────────────────────
        parsed_url = urlparse(url)
        # base_path = directory part (e.g. /blog/ for /blog/post-1)
        path_parts = parsed_url.path.rstrip("/").rsplit("/", 1)
        base_path = (path_parts[0] + "/") if len(path_parts) > 1 else "/"

        # ── Remove noise elements ────────────────────────────────────────────
        for tag in soup(["script", "style", "noscript", "iframe", "svg"]):
            tag.decompose()

        # ── Title ────────────────────────────────────────────────────────────
        title_tag = soup.find("title")
        title_text = title_tag.get_text(strip=True) if title_tag else "タイトルなし"

        # ── Meta description ─────────────────────────────────────────────────
        meta_desc = soup.find("meta", attrs={"name": re.compile("description", re.I)})
        description = meta_desc.get("content", "").strip() if meta_desc else ""

        # ── Main text content ────────────────────────────────────────────────
        main_el = None
        for selector in ["main", "article", '[role="main"]', "#content", ".content", "#main", ".main"]:
            main_el = soup.select_one(selector)
            if main_el:
                break

        source_el = main_el if main_el else soup.find("body")
        raw_text = source_el.get_text(separator="\n", strip=True) if source_el else ""

        # Collapse excessive blank lines
        lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
        text_content = "\n".join(lines)

        # ── Headings structure ───────────────────────────────────────────────
        headings = []
        for tag in soup.find_all(["h1", "h2", "h3"]):
            text = tag.get_text(strip=True)
            if text:
                headings.append(f"{tag.name.upper()}: {text}")

        # ── Links (same hierarchy) ───────────────────────────────────────────
        seen_urls: set = set()
        same_hierarchy_links = []

        for a_tag in soup.find_all("a", href=True):
            href = a_tag.get("href", "").strip()
            if not href or href.startswith(("#", "javascript:", "mailto:", "tel:")):
                continue

            full_url = urljoin(url, href)
            parsed_href = urlparse(full_url)

            # Same domain only
            if parsed_href.netloc != parsed_url.netloc:
                continue

            # Same hierarchy only
            if not parsed_href.path.startswith(base_path):
                continue

            # De-duplicate
            canonical = full_url.split("#")[0]
            if canonical in seen_urls:
                continue
            seen_urls.add(canonical)

            link_text = a_tag.get_text(strip=True)
            same_hierarchy_links.append(
                {
                    "text": link_text[:120] if link_text else full_url,
                    "url": full_url,
                }
            )

        return {
            "status": "success",
            "url": url,
            "title": title_text,
            "description": description,
            "content": text_content[:15_000],
            "headings": headings[:25],
            "same_hierarchy_links": same_hierarchy_links[:30],
            "error": None,
        }

    except requests.exceptions.ConnectionError:
        return _error_result(url, "接続エラー: URLに接続できません。URLが正しいか確認してください。")
    except requests.exceptions.Timeout:
        return _error_result(url, "タイムアウト: ページの読み込みに時間がかかりすぎました。")
    except requests.exceptions.HTTPError as exc:
        return _error_result(url, f"HTTPエラー: {exc}")
    except Exception as exc:
        return _error_result(url, f"予期しないエラー: {exc}")


def _error_result(url: str, message: str) -> dict:
    return {
        "status": "error",
        "url": url,
        "title": "",
        "description": "",
        "content": "",
        "headings": [],
        "same_hierarchy_links": [],
        "error": message,
    }


# ── Screenshot ───────────────────────────────────────────────────────────────

def take_screenshot(url: str) -> bytes | None:
    """
    Capture a full-page screenshot of the URL.

    Tries Playwright first; if unavailable falls back to Selenium.
    Returns PNG bytes, or None if all methods fail.
    """
    try:
        return _screenshot_playwright(url)
    except ImportError:
        pass
    except Exception as exc:
        print(f"[scraper] Playwright screenshot failed: {exc}")

    try:
        return _screenshot_selenium(url)
    except ImportError:
        pass
    except Exception as exc:
        print(f"[scraper] Selenium screenshot failed: {exc}")

    return None


def _screenshot_playwright(url: str) -> bytes:
    from playwright.sync_api import sync_playwright  # noqa: PLC0415

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        ctx = browser.new_context(
            viewport={"width": 1280, "height": 800},
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/120.0.0.0 Safari/537.36"
            ),
        )
        page = ctx.new_page()
        try:
            page.goto(url, wait_until="domcontentloaded", timeout=30_000)
            page.wait_for_timeout(2_000)  # let dynamic content render
            screenshot = page.screenshot(full_page=True, type="png")
        finally:
            browser.close()
    return screenshot


def _screenshot_selenium(url: str) -> bytes:
    from selenium import webdriver  # noqa: PLC0415
    from selenium.webdriver.chrome.options import Options  # noqa: PLC0415
    import time  # noqa: PLC0415

    opts = Options()
    for arg in ["--headless", "--no-sandbox", "--disable-dev-shm-usage", "--window-size=1280,800"]:
        opts.add_argument(arg)

    driver = webdriver.Chrome(options=opts)
    try:
        driver.get(url)
        time.sleep(2)
        total_h = driver.execute_script("return document.body.scrollHeight")
        driver.set_window_size(1280, min(total_h, 10_000))
        return driver.get_screenshot_as_png()
    finally:
        driver.quit()
