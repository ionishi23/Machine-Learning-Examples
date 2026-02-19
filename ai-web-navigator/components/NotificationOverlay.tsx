'use client';

import { useEffect } from 'react';

interface NotificationOverlayProps {
  isVisible: boolean;
  message: string;
  onDismiss: () => void;
  duration?: number;
}

export default function NotificationOverlay({
  isVisible,
  message,
  onDismiss,
  duration = 3000,
}: NotificationOverlayProps) {
  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(onDismiss, duration);
      return () => clearTimeout(timer);
    }
  }, [isVisible, duration, onDismiss]);

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
      <div className="bg-green-600/90 backdrop-blur-sm border border-green-400/50 text-white rounded-xl px-6 py-3 shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
        <svg
          className="w-5 h-5 text-green-200 flex-shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <span className="text-sm font-medium">{message}</span>
      </div>
    </div>
  );
}
