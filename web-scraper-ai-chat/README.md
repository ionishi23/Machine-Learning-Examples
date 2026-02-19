# Web Scraper AI Chat

指定したURLのページをリアルタイムでスクレイピングし、Gemini AI とチャットでページをナビゲートするツールです。

## 機能

| 機能 | 説明 |
|------|------|
| スクレイピング | 指定URLの同階層コンテンツ（テキスト・リンク・見出し）を抽出 |
| スクリーンショット | ページのフルスクリーンキャプチャを自動取得（Playwright使用） |
| AIチャット | スクレイピング内容＋スクリーンショットをコンテキストにGemini AIと会話 |
| リサイズ可能チャットエリア | スライダーまたはドラッグでチャット表示高さを調整 |
| マルチURL | 別URLを追加入力することで新しいページに即切り替え |

## セットアップ

```bash
# 1. 依存パッケージのインストール
pip install -r requirements.txt

# 2. Playwright ブラウザのインストール（スクリーンショット用）
playwright install chromium

# 3. アプリ起動
streamlit run app.py
```

ブラウザが自動で開きます（デフォルト: http://localhost:8501）

## 使い方

1. 画面上部の URL 入力欄にスクレイピングしたい URL を入力
2. **▶ 開始** ボタンをクリック
3. スクレイピングとスクリーンショット取得が完了したらチャットエリアが表示される
4. テキストボックスに質問を入力してページについて AI に問い合わせ
5. 別の URL を調べたい場合は画面下部の **🔄 別のURLを追加** セクションから入力

## 設定

`app.py` の先頭で設定を変更できます：

```python
GEMINI_API_KEY = "your-api-key-here"   # Google AI Studio API キー
GEMINI_MODEL   = "gemini-1.5-pro"      # 使用モデル名
```

## ファイル構成

```
web-scraper-ai-chat/
├── app.py            # Streamlit メインアプリ
├── scraper.py        # スクレイピング & スクリーンショットモジュール
├── ai_chat.py        # Gemini AI チャットモジュール
├── requirements.txt  # 依存パッケージ
└── README.md
```
