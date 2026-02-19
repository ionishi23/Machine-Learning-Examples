'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { ResizableBox } from 'react-resizable';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import ConfirmModal from '@/components/ConfirmModal';
import NotificationOverlay from '@/components/NotificationOverlay';
import LoadingOverlay from '@/components/LoadingOverlay';
import Link from 'next/link';

interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

interface PageData {
  url: string;
  title: string;
  text: string;
  screenshotBase64: string | null;
  error?: string;
}

export default function HomePage() {
  const [urlInput, setUrlInput] = useState('');
  const [pageData, setPageData] = useState<PageData | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isScraping, setIsScraping] = useState(false);
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Navigation confirmation modal
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    url: string;
  }>({ isOpen: false, url: '' });

  // Page-switch loading
  const [isPageSwitching, setIsPageSwitching] = useState(false);

  // Success notification
  const [notification, setNotification] = useState<{
    isVisible: boolean;
    message: string;
  }>({ isVisible: false, message: '' });

  // Chat panel width state
  const [chatWidth, setChatWidth] = useState(420);

  // Screenshot zoom
  const [screenshotZoom, setScreenshotZoom] = useState(1);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);

  // Scroll chat to bottom when messages change
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const scrapeAndLoad = useCallback(async (url: string) => {
    setIsScraping(true);
    try {
      const res = await fetch('/api/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'スクレイピングに失敗しました');
      }
      setPageData(data);
      return data;
    } finally {
      setIsScraping(false);
    }
  }, []);

  const handleStart = async () => {
    if (!urlInput.trim()) return;
    try {
      await scrapeAndLoad(urlInput.trim());
      setMessages([]);
    } catch (err) {
      alert(`エラー: ${(err as Error).message}`);
    }
  };

  const handleUrlKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleStart();
  };

  const handleSendMessage = async () => {
    const msg = chatInput.trim();
    if (!msg || isChatLoading) return;

    const userMessage: ChatMessage = { role: 'user', content: msg };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setChatInput('');
    setIsChatLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: msg,
          history: messages, // history before current message
          pageText: pageData?.text ?? '',
          pageScreenshotBase64: pageData?.screenshotBase64 ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AIレスポンスエラー');
      }

      const modelMessage: ChatMessage = { role: 'model', content: data.response };
      setMessages((prev) => [...prev, modelMessage]);
    } catch (err) {
      const errorMessage: ChatMessage = {
        role: 'model',
        content: `エラーが発生しました: ${(err as Error).message}`,
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleChatKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Intercept link clicks in chat
  const handleLinkClick = useCallback((href: string) => {
    setConfirmModal({ isOpen: true, url: href });
  }, []);

  const handleConfirmNavigation = async () => {
    const url = confirmModal.url;
    setConfirmModal({ isOpen: false, url: '' });
    setIsPageSwitching(true);

    try {
      const data = await scrapeAndLoad(url);
      setUrlInput(url);
      // Append a system note to messages (not sent to AI, just visual)
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          content: `_[ページを切り替えました: **${data.title || url}**]_`,
        },
      ]);
      setNotification({
        isVisible: true,
        message: '案内するページを切り替えました。',
      });
    } catch (err) {
      alert(`ページ切り替えエラー: ${(err as Error).message}`);
    } finally {
      setIsPageSwitching(false);
    }
  };

  const handleCancelNavigation = () => {
    setConfirmModal({ isOpen: false, url: '' });
  };

  const dismissNotification = useCallback(() => {
    setNotification((prev) => ({ ...prev, isVisible: false }));
  }, []);

  // Custom link renderer for react-markdown
  const MarkdownLink = useCallback(
    ({ href, children }: { href?: string; children?: React.ReactNode }) => {
      if (!href) return <span>{children}</span>;
      return (
        <a
          href={href}
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick(href);
          }}
          className="text-blue-400 underline hover:text-blue-300 cursor-pointer"
          title={href}
        >
          {children}
        </a>
      );
    },
    [handleLinkClick]
  );

  return (
    <div className="flex flex-col h-screen bg-gray-950 overflow-hidden">
      {/* Header / URL Bar */}
      <header className="flex-shrink-0 bg-gray-900 border-b border-gray-700 px-4 py-3">
        <div className="flex items-center gap-3">
          {/* Logo */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
              </svg>
            </div>
            <span className="text-sm font-bold text-white hidden sm:block">AI Navigator</span>
          </div>

          {/* URL Input */}
          <div className="flex-1 flex items-center gap-2 bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 focus-within:border-blue-500 transition-colors">
            <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={handleUrlKeyDown}
              placeholder="https://example.com を入力してください..."
              className="flex-1 bg-transparent text-sm text-white placeholder-gray-500 outline-none"
            />
            {pageData && (
              <span className="text-xs text-gray-500 truncate max-w-40 hidden md:block">
                {pageData.title}
              </span>
            )}
          </div>

          {/* Start Button */}
          <button
            onClick={handleStart}
            disabled={isScraping || !urlInput.trim()}
            className="flex-shrink-0 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
          >
            {isScraping ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span className="hidden sm:block">解析中...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="hidden sm:block">開始</span>
              </>
            )}
          </button>

          {/* Admin Link */}
          <Link
            href="/admin"
            className="flex-shrink-0 px-3 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 hover:text-white text-sm rounded-lg transition-colors flex items-center gap-2"
            title="管理画面"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="hidden sm:block">管理</span>
          </Link>
        </div>

        {/* Error banner */}
        {pageData?.error && (
          <div className="mt-2 px-3 py-1.5 bg-yellow-900/50 border border-yellow-700/50 rounded-lg text-xs text-yellow-300">
            {pageData.error}
          </div>
        )}
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Screenshot Panel (left/center) */}
        <div className="flex-1 flex flex-col overflow-hidden bg-gray-950">
          {pageData ? (
            <>
              {/* Screenshot toolbar */}
              <div className="flex-shrink-0 flex items-center gap-2 px-3 py-2 bg-gray-900 border-b border-gray-800">
                <span className="text-xs text-gray-400 truncate flex-1">{pageData.url}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setScreenshotZoom((z) => Math.max(0.25, z - 0.25))}
                    className="p-1 rounded hover:bg-gray-700 text-gray-400 text-xs"
                    title="縮小"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                    </svg>
                  </button>
                  <span className="text-xs text-gray-500 w-10 text-center">
                    {Math.round(screenshotZoom * 100)}%
                  </span>
                  <button
                    onClick={() => setScreenshotZoom((z) => Math.min(2, z + 0.25))}
                    className="p-1 rounded hover:bg-gray-700 text-gray-400 text-xs"
                    title="拡大"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </button>
                  <button
                    onClick={() => setScreenshotZoom(1)}
                    className="p-1 rounded hover:bg-gray-700 text-gray-500 text-xs"
                    title="リセット"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Screenshot display */}
              <div className="flex-1 overflow-auto custom-scrollbar bg-gray-900">
                {pageData.screenshotBase64 ? (
                  <div className="p-2" style={{ minHeight: '100%' }}>
                    <img
                      src={`data:image/png;base64,${pageData.screenshotBase64}`}
                      alt={`Screenshot of ${pageData.url}`}
                      style={{ transform: `scale(${screenshotZoom})`, transformOrigin: 'top left' }}
                      className="shadow-lg rounded"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full gap-4 text-gray-500">
                    <svg className="w-16 h-16 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <div className="text-center">
                      <p className="text-sm">スクリーンショットを取得できませんでした</p>
                      <p className="text-xs text-gray-600 mt-1">テキストデータのみ使用されます</p>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Welcome screen */
            <div className="flex-1 flex flex-col items-center justify-center gap-6 text-center px-8">
              <div className="w-20 h-20 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
                <svg className="w-10 h-10 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                </svg>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white mb-2">AI Web Navigator</h1>
                <p className="text-gray-400 text-sm max-w-sm">
                  URLを入力して「開始」を押すと、AIがページを解析してナビゲーションをサポートします。
                </p>
              </div>
              <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 text-left max-w-sm w-full">
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">使い方</h3>
                <ul className="text-xs text-gray-500 space-y-1.5">
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">1.</span>
                    上部のURL欄にWebページのURLを入力
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">2.</span>
                    「開始」ボタンでページを解析
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">3.</span>
                    右のチャット欄でAIに質問
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">4.</span>
                    リンクをクリックで別ページへ移動
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Resizable Chat Panel (right) */}
        <ResizableBox
          width={chatWidth}
          height={Infinity}
          axis="x"
          resizeHandles={['w']}
          minConstraints={[280, Infinity]}
          maxConstraints={[800, Infinity]}
          onResizeStop={(_, data) => setChatWidth(data.size.width)}
          className="flex-shrink-0"
        >
          <div
            className="flex flex-col h-full bg-gray-900 border-l border-gray-700"
            style={{ width: chatWidth }}
          >
            {/* Chat Header */}
            <div className="flex-shrink-0 px-4 py-3 border-b border-gray-700 flex items-center gap-3">
              <div className="w-7 h-7 rounded-full bg-blue-600/30 border border-blue-500/50 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-sm font-semibold text-white">AIアシスタント</h2>
                <p className="text-xs text-gray-500 truncate">
                  {pageData ? pageData.title || pageData.url : 'ページ未選択'}
                </p>
              </div>
              {pageData && (
                <div className="w-2 h-2 rounded-full bg-green-400 flex-shrink-0" title="ページ解析済み" />
              )}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-3 space-y-3">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
                  <div className="w-12 h-12 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center">
                    <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">
                      {pageData
                        ? '何でも質問してください'
                        : 'まずURLを入力して開始してください'}
                    </p>
                  </div>
                </div>
              ) : (
                messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                        msg.role === 'user'
                          ? 'bg-blue-600 text-white rounded-br-sm'
                          : 'bg-gray-800 text-gray-100 rounded-bl-sm border border-gray-700'
                      }`}
                    >
                      {msg.role === 'model' ? (
                        <div className="chat-prose">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              a: ({ href, children }) => (
                                <MarkdownLink href={href}>{children}</MarkdownLink>
                              ),
                            }}
                          >
                            {msg.content}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      )}
                    </div>
                  </div>
                ))
              )}

              {/* Loading indicator */}
              {isChatLoading && (
                <div className="flex justify-start">
                  <div className="bg-gray-800 border border-gray-700 rounded-xl rounded-bl-sm px-4 py-3">
                    <div className="flex gap-1">
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className="w-2 h-2 rounded-full bg-gray-400 animate-bounce"
                          style={{ animationDelay: `${i * 0.15}s` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Chat Input */}
            <div className="flex-shrink-0 p-3 border-t border-gray-700">
              <div className="flex items-end gap-2 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 focus-within:border-blue-500 transition-colors">
                <textarea
                  ref={chatInputRef}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={handleChatKeyDown}
                  disabled={!pageData || isChatLoading}
                  placeholder={pageData ? 'メッセージを入力... (Shift+Enterで改行)' : 'URLを入力して開始してください'}
                  rows={1}
                  className="flex-1 bg-transparent text-sm text-white placeholder-gray-500 outline-none resize-none max-h-32"
                  style={{ minHeight: '1.5rem' }}
                  onInput={(e) => {
                    const target = e.target as HTMLTextAreaElement;
                    target.style.height = 'auto';
                    target.style.height = `${Math.min(target.scrollHeight, 128)}px`;
                  }}
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!chatInput.trim() || !pageData || isChatLoading}
                  className="flex-shrink-0 w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                </button>
              </div>
              <p className="text-xs text-gray-600 mt-1 px-1">
                Enter で送信 · Shift+Enter で改行
              </p>
            </div>
          </div>
        </ResizableBox>
      </div>

      {/* Modals & Overlays */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        url={confirmModal.url}
        onConfirm={handleConfirmNavigation}
        onCancel={handleCancelNavigation}
      />

      <LoadingOverlay
        isLoading={isPageSwitching}
        message="新しいページを解析中です..."
      />

      <NotificationOverlay
        isVisible={notification.isVisible}
        message={notification.message}
        onDismiss={dismissNotification}
      />
    </div>
  );
}
