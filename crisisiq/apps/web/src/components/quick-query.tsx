/**
 * Quick Query Component
 * Allows users to submit AI queries
 */
'use client';

import { useState } from 'react';
import { useAuthStore } from '@/stores/auth';

interface QuickQueryProps {
  onSubmit: (query: string) => void;
}

export function QuickQuery({ onSubmit }: QuickQueryProps) {
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { isAuthenticated } = useAuthStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isLoading) return;

    setIsLoading(true);
    try {
      onSubmit(query);
      setQuery('');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="relative">
      <textarea
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={isAuthenticated 
          ? "Ask about any crisis, risk, or situation worldwide..."
          : "Sign in to ask CrisisIQ"}
        disabled={!isAuthenticated || isLoading}
        className="w-full h-32 px-4 py-3 pr-24 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none disabled:bg-slate-50 disabled:text-slate-400"
      />
      <button
        type="submit"
        disabled={!query.trim() || isLoading}
        className="absolute right-3 bottom-3 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium text-sm hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
      >
        {isLoading ? (
          <span className="flex items-center gap-2">
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Analyzing...
          </span>
        ) : (
          'Ask CrisisIQ'
        )}
      </button>
    </form>
  );
}
