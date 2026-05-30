/**
 * Crisis Feed Component
 * Displays list of crisis events with severity indicators
 */
'use client';

import { formatDistanceToNow } from 'date-fns';
import type { CrisisEvent } from '@/types';

interface CrisisFeedProps {
  crises: CrisisEvent[];
}

const severityColors = {
  LOW: 'bg-green-100 text-green-800 border-green-200',
  MEDIUM: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  HIGH: 'bg-orange-100 text-orange-800 border-orange-200',
  CRITICAL: 'bg-red-100 text-red-800 border-red-200',
};

const severityPulse = {
  CRITICAL: 'animate-pulse',
};

export function CrisisFeed({ crises }: CrisisFeedProps) {
  return (
    <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
      {crises.length === 0 ? (
        <div className="p-6 text-center text-slate-500">
          <p>No active crises</p>
        </div>
      ) : (
        crises.map((crisis) => (
          <div
            key={crisis.id}
            className={`p-4 hover:bg-slate-50 transition-colors cursor-pointer ${severityPulse[crisis.severity] || ''}`}
          >
            <div className="flex items-start gap-3">
              {/* Severity indicator */}
              <div className={`mt-1 px-2 py-0.5 rounded text-xs font-medium border ${severityColors[crisis.severity]}`}>
                {crisis.severity}
              </div>
              
              {/* Content */}
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-slate-900 truncate">
                  {crisis.title}
                </h3>
                <p className="text-sm text-slate-500 mt-1 line-clamp-2">
                  {crisis.description}
                </p>
                
                {/* Metadata */}
                <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                  <span>{crisis.event_type.replace('_', ' ')}</span>
                  <span>•</span>
                  <span>{crisis.affected_countries.join(', ')}</span>
                  <span>•</span>
                  <span>{formatDistanceToNow(new Date(crisis.created_at), { addSuffix: true })}</span>
                </div>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
