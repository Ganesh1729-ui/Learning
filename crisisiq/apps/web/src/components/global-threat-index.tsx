/**
 * Global Threat Index Component
 * Displays real-time threat score (0-100)
 */
'use client';

interface GlobalThreatIndexProps {
  score?: number;
}

export function GlobalThreatIndex({ score = 45 }: GlobalThreatIndexProps) {
  const getScoreColor = (score: number) => {
    if (score < 30) return { bg: 'bg-green-100', text: 'text-green-700', ring: 'ring-green-500' };
    if (score < 60) return { bg: 'bg-yellow-100', text: 'text-yellow-700', ring: 'ring-yellow-500' };
    if (score < 80) return { bg: 'bg-orange-100', text: 'text-orange-700', ring: 'ring-orange-500' };
    return { bg: 'bg-red-100', text: 'text-red-700', ring: 'ring-red-500' };
  };

  const colors = getScoreColor(score);

  return (
    <div className="flex items-center gap-2">
      <div className="relative w-10 h-10">
        {/* Background ring */}
        <svg className="w-10 h-10 transform -rotate-90">
          <circle
            cx="20"
            cy="20"
            r="16"
            stroke="currentColor"
            strokeWidth="4"
            fill="none"
            className="text-slate-200"
          />
          <circle
            cx="20"
            cy="20"
            r="16"
            stroke="currentColor"
            strokeWidth="4"
            fill="none"
            strokeDasharray={`${(score / 100) * 100.5} 100.5`}
            className={`${colors.text}`}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-slate-700">
          {score}
        </span>
      </div>
      <div className="hidden sm:block">
        <span className={`text-xs font-medium ${colors.text}`}>Global Threat</span>
        <p className="text-[10px] text-slate-500">{score < 30 ? 'Low' : score < 60 ? 'Moderate' : score < 80 ? 'Elevated' : 'Severe'}</p>
      </div>
    </div>
  );
}
