/**
 * CrisisIQ Dashboard Home Page
 * 
 * Main entry point for authenticated users showing:
 * - Global threat index
 * - Active crisis feed
 * - World crisis map
 * - Quick query interface
 */

'use client';

import { useState } from 'react';
import { useAuthStore } from '@/stores/auth';
import { useCrisisStore } from '@/stores/crisis';
import { CrisisMap } from '@/components/crisis-map';
import { CrisisFeed } from '@/components/crisis-feed';
import { GlobalThreatIndex } from '@/components/global-threat-index';
import { QuickQuery } from '@/components/quick-query';
import { AlertBadge } from '@/components/alert-badge';

export default function Dashboard() {
  const { user } = useAuthStore();
  const { activeCrises } = useCrisisStore();
  const [queryText, setQueryText] = useState('');

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">CI</span>
              </div>
              <span className="font-semibold text-lg text-slate-900">CrisisIQ</span>
            </div>
            
            <div className="flex items-center gap-4">
              {/* Global Threat Index */}
              <GlobalThreatIndex />
              
              {/* Alerts */}
              <AlertBadge count={3} />
              
              {/* User menu */}
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-slate-200 rounded-full flex items-center justify-center">
                  <span className="text-slate-600 text-sm font-medium">
                    {user?.display_name?.charAt(0) || 'U'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column - Map and Quick Query */}
          <div className="lg:col-span-2 space-y-6">
            {/* Crisis Map */}
            <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-100">
                <h2 className="text-lg font-semibold text-slate-900">World Crisis Map</h2>
                <p className="text-sm text-slate-500">Real-time view of global crisis events</p>
              </div>
              <div className="h-[500px]">
                <CrisisMap crises={activeCrises} />
              </div>
            </section>

            {/* Quick Query */}
            <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">Ask CrisisIQ</h2>
              <QuickQuery 
                onSubmit={(query) => {
                  setQueryText(query);
                  // Navigate to intelligence page with query
                }}
              />
            </section>
          </div>

          {/* Right column - Feed and Stats */}
          <div className="space-y-6">
            {/* Active Crises Feed */}
            <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Active Crises</h2>
                  <p className="text-sm text-slate-500">{activeCrises.length} ongoing</p>
                </div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                  {activeCrises.filter(c => c.severity === 'CRITICAL').length} Critical
                </span>
              </div>
              <CrisisFeed crises={activeCrises} />
            </section>

            {/* Quick Stats */}
            <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">Today's Summary</h2>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">New Events</span>
                  <span className="font-semibold text-slate-900">12</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">Escalated</span>
                  <span className="font-semibold text-orange-600">3</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">Resolved</span>
                  <span className="font-semibold text-green-600">5</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">AI Analyses</span>
                  <span className="font-semibold text-blue-600">47</span>
                </div>
              </div>
            </section>

            {/* My Alerts */}
            <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-slate-900">My Alerts</h2>
                <button className="text-sm text-blue-600 hover:text-blue-700 font-medium">
                  Manage
                </button>
              </div>
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                  <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900">Cyclones in Asia</p>
                    <p className="text-xs text-slate-500">Email, SMS, Push</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                  <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900">Flooding - India</p>
                    <p className="text-xs text-slate-500">Email, Push</p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
