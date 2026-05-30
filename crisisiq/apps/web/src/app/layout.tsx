/**
 * CrisisIQ Frontend Application
 * 
 * Next.js 14 frontend with React 18, TypeScript, TailwindCSS,
 * Zustand state management, and TanStack Query.
 */

import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CrisisIQ - Real-World Decision Intelligence',
  description: 'AI-powered crisis intelligence platform for governments, enterprises, and citizens',
  icons: {
    icon: '/favicon.ico',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
