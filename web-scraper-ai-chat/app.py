"""
app.py - Web Scraper AI Chat (Streamlit)

Flow:
  1. Enter a URL → click [開始]
  2. App scrapes the page and (optionally) takes a full-page screenshot.
  3. A Gemini chat session is initialised with the page content as context.
  4. Left panel shows page info / screenshot / links.
     Right panel shows a resizable chat area + input box.
  5. A second URL bar at the bottom lets you switch to a new page at any time.
"""

from __future__ import annotations

import time
import io

import streamlit as st
import streamlit.components.v1 as components

import os
from dotenv import load_dotenv

from scraper import get_page_content, take_screenshot
from ai_chat import create_chat_session, send_message

# ── Gemini configuration ─────────────────────────────────────────────────────
load_dotenv()
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL = "gemini-1.5-pro"

if not GEMINI_API_KEY:
    st.error("⚠ GEMINI_API_KEY が設定されていません。.env ファイルを確認してください。")
    st.stop()

# ── Page setup ───────────────────────────────────────────────────────────────
st.set_page_config(
    page_title="Web Scraper AI Chat",
    page_icon="🌐",
    layout="wide",
    initial_sidebar_state="collapsed",
)

# ── Global CSS ────────────────────────────────────────────────────────────────
st.markdown(
    """
<style>
/* ---- header ---- */
.app-header {
    background: linear-gradient(135deg, #1a73e8 0%, #6a3de8 100%);
    padding: 22px 28px;
    border-radius: 12px;
    color: white;
    margin-bottom: 24px;
}
.app-header h1 { margin: 0 0 6px 0; font-size: 1.8rem; }
.app-header p  { margin: 0; opacity: 0.88; font-size: 0.95rem; }

/* ---- card ---- */
.card {
    background: #ffffff;
    border: 1px solid #e0e0e0;
    border-radius: 10px;
    padding: 16px;
    margin-bottom: 14px;
}

/* ---- resizable chat display ---- */
.chat-display {
    resize: vertical;
    overflow-y: auto;
    min-height: 220px;
    border: 1px solid #d0d0d0;
    border-radius: 10px;
    padding: 14px;
    background: #fafafa;
    font-family: "Segoe UI", sans-serif;
    font-size: 14px;
    line-height: 1.6;
}

/* ---- user / assistant bubbles ---- */
.bubble-user {
    display: flex;
    justify-content: flex-end;
    margin-bottom: 12px;
}
.bubble-user .bubble-body {
    background: #d6e4ff;
    color: #002080;
    border-radius: 16px 16px 4px 16px;
    padding: 10px 14px;
    max-width: 78%;
    word-wrap: break-word;
    white-space: pre-wrap;
}
.bubble-assistant {
    display: flex;
    justify-content: flex-start;
    margin-bottom: 12px;
}
.bubble-assistant .bubble-body {
    background: #e8f5e9;
    color: #1b5e20;
    border-radius: 16px 16px 16px 4px;
    padding: 10px 14px;
    max-width: 78%;
    word-wrap: break-word;
    white-space: pre-wrap;
}
.bubble-label {
    font-size: 11px;
    color: #888;
    margin-bottom: 3px;
}

/* ---- section divider ---- */
.section-divider {
    border: none;
    border-top: 2px solid #eeeeee;
    margin: 28px 0;
}
</style>
""",
    unsafe_allow_html=True,
)


# ── Session-state initialisation ─────────────────────────────────────────────
def _init_state() -> None:
    defaults = {
        "scraped_data": None,
        "screenshot_bytes": None,
        "chat_session": None,
        "chat_history": [],   # [{role: 'user'|'assistant', content: str}]
        "is_ready": False,
        "current_url": "",
    }
    for k, v in defaults.items():
        if k not in st.session_state:
            st.session_state[k] = v


_init_state()


# ── Helper: render resizable chat history via HTML component ─────────────────
def _render_chat_html(messages: list[dict], height: int = 460) -> None:
    """Render chat bubbles inside a resizable HTML div."""
    bubbles_html = ""
    for msg in messages:
        # Escape HTML special chars
        content = (
            msg["content"]
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace('"', "&quot;")
            .replace("\n", "<br>")
        )
        if msg["role"] == "user":
            bubbles_html += f"""
            <div class="bubble-user">
              <div>
                <div class="bubble-label" style="text-align:right">👤 あなた</div>
                <div class="bubble-body">{content}</div>
              </div>
            </div>"""
        else:
            bubbles_html += f"""
            <div class="bubble-assistant">
              <div>
                <div class="bubble-label">🤖 AI</div>
                <div class="bubble-body">{content}</div>
              </div>
            </div>"""

    if not bubbles_html:
        bubbles_html = (
            '<p style="color:#aaa;text-align:center;margin-top:40px">'
            "チャットを開始してください。ページについて何でも質問できます。</p>"
        )

    html = f"""
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body {{ margin:0; padding:0; font-family:"Segoe UI",sans-serif; background:#fafafa; }}
  .chat-display {{
    resize: vertical;
    overflow-y: auto;
    height: {height}px;
    min-height: 200px;
    max-height: 900px;
    padding: 14px;
    box-sizing: border-box;
    background: #fafafa;
    border: 1px solid #d0d0d0;
    border-radius: 10px;
  }}
  .bubble-user {{ display:flex; justify-content:flex-end; margin-bottom:12px; }}
  .bubble-user .bubble-body {{
    background:#d6e4ff; color:#002080;
    border-radius:16px 16px 4px 16px;
    padding:10px 14px; max-width:78%;
    word-wrap:break-word; white-space:pre-wrap;
    font-size:14px; line-height:1.6;
  }}
  .bubble-assistant {{ display:flex; justify-content:flex-start; margin-bottom:12px; }}
  .bubble-assistant .bubble-body {{
    background:#e8f5e9; color:#1b5e20;
    border-radius:16px 16px 16px 4px;
    padding:10px 14px; max-width:78%;
    word-wrap:break-word; white-space:pre-wrap;
    font-size:14px; line-height:1.6;
  }}
  .bubble-label {{ font-size:11px; color:#888; margin-bottom:3px; }}
  #anchor {{ height:1px; }}
</style>
</head>
<body>
<div class="chat-display" id="chatDiv">
  {bubbles_html}
  <div id="anchor"></div>
</div>
<script>
  // Auto-scroll to bottom on load
  document.getElementById("chatDiv").scrollTop =
    document.getElementById("chatDiv").scrollHeight;
</script>
</body>
</html>
"""
    components.html(html, height=height + 40, scrolling=False)


# ── Helper: perform scraping workflow ────────────────────────────────────────
def _do_scrape(url: str) -> bool:
    """
    Scrape URL, take screenshot, init Gemini chat.
    Returns True on success, False on error (error shown inside function).
    """
    if not url.startswith(("http://", "https://")):
        url = "https://" + url

    progress = st.progress(0, text="ページコンテンツを取得中...")

    # 1. Scrape text
    scraped = get_page_content(url)
    progress.progress(35, text="テキスト取得完了")

    if scraped["status"] == "error":
        progress.empty()
        st.error(f"スクレイピングエラー: {scraped['error']}")
        return False

    # 2. Screenshot
    progress.progress(40, text="スクリーンショットを取得中... (数秒かかることがあります)")
    screenshot = take_screenshot(url)
    progress.progress(75, text="スクリーンショット取得完了")

    # 3. Create Gemini chat session
    progress.progress(80, text="AIチャットセッションを初期化中...")
    try:
        chat_session = create_chat_session(
            api_key=GEMINI_API_KEY,
            scraped_data=scraped,
            screenshot_bytes=screenshot,
            model_name=GEMINI_MODEL,
        )
    except Exception as exc:
        progress.empty()
        st.error(f"AIセッション初期化エラー: {exc}")
        return False

    progress.progress(100, text="完了!")
    time.sleep(0.4)
    progress.empty()

    # Store in session state
    st.session_state.scraped_data = scraped
    st.session_state.screenshot_bytes = screenshot
    st.session_state.chat_session = chat_session
    st.session_state.chat_history = []
    st.session_state.is_ready = True
    st.session_state.current_url = url
    return True


# ════════════════════════════════════════════════════════════════════════════
# HEADER
# ════════════════════════════════════════════════════════════════════════════
st.markdown(
    """
<div class="app-header">
  <h1>🌐 Web Scraper AI Chat</h1>
  <p>URLを入力してページ情報をリアルタイム取得 → AIがページをナビゲート</p>
</div>
""",
    unsafe_allow_html=True,
)

# ════════════════════════════════════════════════════════════════════════════
# URL INPUT SECTION (always visible at the top)
# ════════════════════════════════════════════════════════════════════════════
st.markdown("#### 🔍 URLを入力して開始")
col_url, col_btn = st.columns([5, 1])

with col_url:
    main_url = st.text_input(
        label="メインURL",
        placeholder="https://example.com",
        label_visibility="collapsed",
        key="input_main_url",
    )
with col_btn:
    start_btn = st.button("▶ 開始", type="primary", use_container_width=True, key="btn_main_start")

if start_btn:
    if not main_url.strip():
        st.warning("URLを入力してください。")
    else:
        with st.spinner(""):
            success = _do_scrape(main_url.strip())
        if success:
            st.rerun()

# ════════════════════════════════════════════════════════════════════════════
# MAIN INTERFACE  (only after a successful scrape)
# ════════════════════════════════════════════════════════════════════════════
if st.session_state.is_ready:
    sd = st.session_state.scraped_data  # shorthand

    st.success(f"✅ スクレイピング完了: **{sd.get('title', '(タイトルなし)')}**")

    # ── Two-column layout: [info panel] [chat panel] ─────────────────────────
    left, right = st.columns([1, 2], gap="large")

    # ── LEFT: Page information ────────────────────────────────────────────────
    with left:
        st.markdown("### 📄 ページ情報")

        with st.expander("詳細情報", expanded=True):
            st.write(f"**タイトル:** {sd.get('title', '-')}")
            st.write(f"**URL:** {sd.get('url', '-')}")
            if sd.get("description"):
                st.write(f"**説明:** {sd['description']}")

        # Screenshot
        if st.session_state.screenshot_bytes:
            st.markdown("#### 📸 スクリーンショット")
            st.image(
                st.session_state.screenshot_bytes,
                caption="取得したフルページ画像",
                use_container_width=True,
            )
        else:
            st.info("スクリーンショットは取得できませんでした。")

        # Same-hierarchy links
        links = sd.get("same_hierarchy_links", [])
        if links:
            st.markdown("#### 🔗 同階層リンク")
            for lnk in links[:20]:
                label = lnk["text"] or lnk["url"]
                if len(label) > 50:
                    label = label[:50] + "…"
                st.markdown(f"- [{label}]({lnk['url']})")

        # Heading structure
        headings = sd.get("headings", [])
        if headings:
            st.markdown("#### 📑 見出し構造")
            for h in headings[:12]:
                st.write(f"- {h}")

    # ── RIGHT: Chat interface ─────────────────────────────────────────────────
    with right:
        st.markdown("### 💬 AIチャット")

        # Height slider (acts as a "resize" control)
        chat_height = st.slider(
            "チャットエリアの高さ（ドラッグで手動リサイズも可）",
            min_value=200,
            max_value=800,
            value=460,
            step=20,
            key="slider_chat_height",
        )

        # Render chat history (resizable HTML component)
        _render_chat_html(st.session_state.chat_history, height=chat_height)

        # Chat input
        user_input = st.chat_input("ページについて質問してください...")

        if user_input:
            st.session_state.chat_history.append(
                {"role": "user", "content": user_input}
            )

            with st.spinner("🤖 AI が回答を生成中..."):
                try:
                    reply = send_message(st.session_state.chat_session, user_input)
                except Exception as exc:
                    reply = f"⚠ エラーが発生しました: {exc}"

            st.session_state.chat_history.append(
                {"role": "assistant", "content": reply}
            )
            st.rerun()

    # ════════════════════════════════════════════════════════════════════════
    # ADDITIONAL URL SECTION
    # ════════════════════════════════════════════════════════════════════════
    st.markdown('<hr class="section-divider">', unsafe_allow_html=True)
    st.markdown("### 🔄 別のURLを追加")
    st.markdown(
        "新しいURLを入力して [▶ 開始] を押すと、そのページに切り替わります。"
        "チャット履歴はリセットされます。"
    )

    col_new_url, col_new_btn = st.columns([5, 1])
    with col_new_url:
        new_url = st.text_input(
            label="新しいURL",
            placeholder="https://example.com/new-page",
            label_visibility="collapsed",
            key="input_new_url",
        )
    with col_new_btn:
        new_start_btn = st.button(
            "▶ 開始",
            type="secondary",
            use_container_width=True,
            key="btn_new_start",
        )

    if new_start_btn:
        if not new_url.strip():
            st.warning("新しいURLを入力してください。")
        else:
            with st.spinner(""):
                success = _do_scrape(new_url.strip())
            if success:
                st.rerun()
