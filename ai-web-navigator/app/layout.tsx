import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AI Web Navigator',
  description: 'AI-powered web navigation assistant',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body className="bg-gray-950 text-gray-100 antialiased">
        {children}
      </body>
    </html>
  );
}
