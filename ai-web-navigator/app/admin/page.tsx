'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function AdminPage() {
  const [content, setContent] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    loadKnowledgeBase();
  }, []);

  const loadKnowledgeBase = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setContent(data.content);
      setSavedContent(data.content);
    } catch (err) {
      setNotification({
        type: 'error',
        message: `読み込みエラー: ${(err as Error).message}`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setNotification(null);
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSavedContent(content);
      setNotification({ type: 'success', message: '基本知識を保存しました' });
    } catch (err) {
      setNotification({
        type: 'error',
        message: `保存エラー: ${(err as Error).message}`,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const isDirty = content !== savedContent;
  const charCount = content.length;

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="bg-gray-900 border-b border-gray-700 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <Link
            href="/"
            className="p-2 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition-colors"
            title="メイン画面へ戻る"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>

          <div className="flex items-center gap-3 flex-1">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/50 flex items-center justify-center">
              <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-base font-bold text-white">管理画面</h1>
              <p className="text-xs text-gray-500">基本知識・ルール・人格の設定</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isDirty && (
              <span className="text-xs text-yellow-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" />
                未保存の変更があります
              </span>
            )}
            <button
              onClick={handleSave}
              disabled={isSaving || isLoading || !isDirty}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              {isSaving ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  保存中...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                  </svg>
                  保存
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-4xl mx-auto px-6 py-8">
        {/* Notification */}
        {notification && (
          <div
            className={`mb-6 px-4 py-3 rounded-lg border flex items-center gap-3 text-sm ${
              notification.type === 'success'
                ? 'bg-green-900/40 border-green-700/50 text-green-300'
                : 'bg-red-900/40 border-red-700/50 text-red-300'
            }`}
          >
            {notification.type === 'success' ? (
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            {notification.message}
            <button onClick={() => setNotification(null)} className="ml-auto text-current opacity-60 hover:opacity-100">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* Info card */}
        <div className="mb-6 bg-indigo-900/20 border border-indigo-700/40 rounded-xl p-5">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h3 className="text-sm font-semibold text-indigo-300 mb-1">システムプロンプト（基本知識）について</h3>
              <p className="text-xs text-indigo-400/80 leading-relaxed">
                ここに設定した内容は、すべての会話セッションでAIの基盤知識として送信されます。
                プロダクトのルール、AIの人格・口調、特定の情報への対応方法などを記述してください。
              </p>
              <ul className="mt-2 text-xs text-indigo-400/60 space-y-1">
                <li>• 例: 「あなたは○○サービスのカスタマーサポートです。丁寧な敬語で回答してください。」</li>
                <li>• 例: 「価格に関する質問は答えず、営業担当へ誘導してください。」</li>
                <li>• 例: 「常に日本語で回答してください。」</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Editor */}
        <div className="bg-gray-900 border border-gray-700 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-700 bg-gray-800/50">
            <span className="text-xs font-medium text-gray-400">システムプロンプト（基本知識・ルール・人格）</span>
            <span className="text-xs text-gray-600">{charCount.toLocaleString()} 文字</span>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs text-gray-500">読み込み中...</p>
              </div>
            </div>
          ) : (
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="AIへの基本指示をここに入力してください...

例:
あなたは○○株式会社のWebサイトナビゲーターです。
ユーザーが当社のサービスや製品について質問した際に、
親切かつ正確な情報を提供してください。

- 常に丁寧な敬語を使用してください
- 競合他社の情報については言及しないでください
- 価格・契約に関する詳細な質問は、営業担当者への問い合わせを促してください
- 回答は簡潔に、箇条書きを活用してわかりやすく"
              className="w-full bg-transparent text-sm text-gray-200 placeholder-gray-600 outline-none resize-none p-4 font-mono leading-relaxed custom-scrollbar"
              style={{ minHeight: '400px' }}
            />
          )}
        </div>

        {/* Footer actions */}
        <div className="mt-4 flex items-center justify-between">
          <button
            onClick={() => setContent(savedContent)}
            disabled={!isDirty || isSaving}
            className="px-4 py-2 text-sm text-gray-400 hover:text-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            変更を元に戻す
          </button>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm rounded-lg transition-colors"
            >
              メイン画面へ戻る
            </Link>
            <button
              onClick={handleSave}
              disabled={isSaving || isLoading || !isDirty}
              className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              {isSaving ? '保存中...' : '保存する'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
