'use client';

interface LoadingOverlayProps {
  isLoading: boolean;
  message: string;
}

export default function LoadingOverlay({ isLoading, message }: LoadingOverlayProps) {
  if (!isLoading) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div className="relative z-10 bg-gray-800 border border-gray-600 rounded-xl shadow-2xl px-8 py-6 flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-3 border-blue-500 border-t-transparent rounded-full animate-spin"
             style={{ borderWidth: '3px' }} />
        <p className="text-sm text-gray-300 font-medium">{message}</p>
      </div>
    </div>
  );
}
