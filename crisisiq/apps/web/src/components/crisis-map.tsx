/**
 * Crisis Map Component
 * Interactive world map showing crisis events
 */
'use client';

import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import type { CrisisEvent } from '@/types';

interface CrisisMapProps {
  crises: CrisisEvent[];
}

export function CrisisMap({ crises }: CrisisMapProps) {
  // Placeholder - in production, this would use Mapbox GL JS
  return (
    <div className="w-full h-full bg-slate-100 flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 mx-auto mb-4 bg-slate-300 rounded-full flex items-center justify-center">
          <svg className="w-8 h-8 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
          </svg>
        </div>
        <p className="text-slate-600">Interactive map loading...</p>
        <p className="text-sm text-slate-400 mt-1">{crises.length} active events</p>
      </div>
    </div>
  );
}
