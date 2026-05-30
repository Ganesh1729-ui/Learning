/**
 * Crisis Store
 * 
 * Global state management for crisis events.
 * Handles active crises, subscriptions, and real-time updates via WebSocket.
 * 
 * @module stores/crisis
 */

import { create } from 'zustand';
import type { CrisisEvent } from '@/types';

interface CrisisState {
  /** Active crisis events */
  activeCrises: CrisisEvent[];
  
  /** Subscribed crisis IDs for real-time updates */
  subscribedCrisisIds: Set<string>;
  
  /** Last update timestamp */
  lastUpdated: Date | null;
}

interface CrisisActions {
  /** Add a new crisis event */
  addCrisis: (crisis: CrisisEvent) => void;
  
  /** Update an existing crisis event */
  updateCrisis: (id: string, updates: Partial<CrisisEvent>) => void;
  
  /** Subscribe to real-time updates for a crisis */
  subscribeToCrisis: (crisisId: string) => void;
  
  /** Unsubscribe from real-time updates */
  unsubscribeFromCrisis: (crisisId: string) => void;
  
  /** Set all active crises */
  setActiveCrises: (crises: CrisisEvent[]) => void;
  
  /** Remove a crisis from active list */
  removeCrisis: (id: string) => void;
  
  /** Get crisis by ID */
  getCrisisById: (id: string) => CrisisEvent | undefined;
}

type CrisisStore = CrisisState & CrisisActions;

/**
 * Create the crisis store
 */
export const useCrisisStore = create<CrisisStore>()((set, get) => ({
  activeCrises: [],
  subscribedCrisisIds: new Set(),
  lastUpdated: null,

  addCrisis: (crisis) => {
    set((state) => {
      // Check if crisis already exists
      const exists = state.activeCrises.some(c => c.id === crisis.id);
      if (exists) {
        // Update existing
        return {
          activeCrises: state.activeCrises.map(c =>
            c.id === crisis.id ? crisis : c
          ),
          lastUpdated: new Date(),
        };
      }
      // Add new crisis
      return {
        activeCrises: [crisis, ...state.activeCrises],
        lastUpdated: new Date(),
      };
    });
  },

  updateCrisis: (id, updates) => {
    set((state) => ({
      activeCrises: state.activeCrises.map(c =>
        c.id === id ? { ...c, ...updates } : c
      ),
      lastUpdated: new Date(),
    }));
  },

  subscribeToCrisis: (crisisId) => {
    set((state) => {
      const newSubscribed = new Set(state.subscribedCrisisIds);
      newSubscribed.add(crisisId);
      return { subscribedCrisisIds: newSubscribed };
    });
  },

  unsubscribeFromCrisis: (crisisId) => {
    set((state) => {
      const newSubscribed = new Set(state.subscribedCrisisIds);
      newSubscribed.delete(crisisId);
      return { subscribedCrisisIds: newSubscribed };
    });
  },

  setActiveCrises: (crises) => {
    set({
      activeCrises: crises,
      lastUpdated: new Date(),
    });
  },

  removeCrisis: (id) => {
    set((state) => ({
      activeCrises: state.activeCrises.filter(c => c.id !== id),
      lastUpdated: new Date(),
    }));
  },

  getCrisisById: (id) => {
    return get().activeCrises.find(c => c.id === id);
  },
}));

/**
 * Selector hooks
 */
export const useActiveCrises = () => useCrisisStore((state) => state.activeCrises);
export const useCriticalCrises = () =>
  useCrisisStore((state) =>
    state.activeCrises.filter(c => c.severity === 'CRITICAL')
  );
