"""
ai_chat.py - Gemini AI chat integration module

Creates a chat session pre-loaded with scraped page context and an optional
full-page screenshot, then exposes a simple send_message() interface.
"""

from __future__ import annotations

import io
from typing import Optional

import google.generativeai as genai
from PIL import Image


# Default model – can be overridden when calling create_chat_session()
DEFAULT_MODEL = "gemini-1.5-pro"


def create_chat_session(
    api_key: str,
    scraped_data: dict,
    screenshot_bytes: Optional[bytes] = None,
    model_name: str = DEFAULT_MODEL,
) -> genai.ChatSession:
    """
    Build a Gemini chat session seeded with the scraped page content.

    The system instruction embeds the page title, URL, meta description,
    headings, body text, and same-hierarchy links so the AI has full context
    for every subsequent user turn.

    If a screenshot is provided it is injected as the very first user message
    (with a silent model acknowledgement) so vision context is available in
    the conversation history.

    Args:
        api_key:         Google AI Studio / Gemini API key.
        scraped_data:    Dict returned by scraper.get_page_content().
        screenshot_bytes: PNG bytes from scraper.take_screenshot(), or None.
        model_name:      Gemini model name (default: gemini-1.5-pro).

    Returns:
        A live genai.ChatSession ready to receive user messages.
    """
    genai.configure(api_key=api_key)

    # ── Build system instruction ─────────────────────────────────────────────
    links_text = "\n".join(
        f"  - {lnk['text']}: {lnk['url']}"
        for lnk in scraped_data.get("same_hierarchy_links", [])
    ) or "  (なし)"

    headings_text = "\n".join(
        f"  {h}" for h in scraped_data.get("headings", [])
    ) or "  (なし)"

    system_instruction = f"""あなたは指定されたWebページの専門ナビゲーターAIアシスタントです。
ユーザーが以下のページを訪れており、そのページに関するあらゆる質問に答えることがあなたの役割です。

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
【対象ページ情報】
URL        : {scraped_data.get('url', '')}
タイトル    : {scraped_data.get('title', '')}
メタ説明    : {scraped_data.get('description', '(なし)')}

【見出し構造】
{headings_text}

【ページ本文】
{scraped_data.get('content', '(コンテンツなし)')}

【同階層のリンク一覧】
{links_text}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

【回答ガイドライン】
- 上記のページ情報とスクリーンショット（提供されている場合）を根拠に回答してください。
- 情報がページに記載されていない場合は正直にその旨を伝えてください。
- 関連するリンクがある場合は積極的に紹介してください。
- ユーザーが日本語で質問した場合は日本語で、英語なら英語で回答してください。
- Markdown形式で見やすく回答してください。
"""

    model = genai.GenerativeModel(
        model_name=model_name,
        system_instruction=system_instruction,
    )

    # ── Seed conversation with screenshot (if available) ─────────────────────
    initial_history: list[dict] = []

    if screenshot_bytes:
        try:
            pil_image = Image.open(io.BytesIO(screenshot_bytes))
            initial_history = [
                {
                    "role": "user",
                    "parts": [
                        pil_image,
                        (
                            "このWebページのフルスクリーンショットです。"
                            "以降のユーザーの質問に答える際の参考にしてください。"
                        ),
                    ],
                },
                {
                    "role": "model",
                    "parts": [
                        (
                            "スクリーンショットを確認しました。"
                            "ページのレイアウトとコンテンツを把握しました。"
                            "ご質問をどうぞ。"
                        )
                    ],
                },
            ]
        except Exception as exc:
            print(f"[ai_chat] Could not load screenshot into history: {exc}")

    chat = model.start_chat(history=initial_history)
    return chat


def send_message(chat: genai.ChatSession, user_message: str) -> str:
    """
    Send a plain-text message to the chat session and return the response text.

    Args:
        chat:         Active ChatSession from create_chat_session().
        user_message: The user's text input.

    Returns:
        Model response as a string.
    """
    response = chat.send_message(user_message)
    return response.text
