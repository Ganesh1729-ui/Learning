/**
 * Authentication Store
 * 
 * Global state management for authentication using Zustand.
 * Handles user session, tokens, and authentication status.
 * 
 * @module stores/auth
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { UserProfile } from '@/types';

interface AuthState {
  /** Current user profile */
  user: UserProfile | null;
  
  /** Authentication token */
  accessToken: string | null;
  
  /** Whether user is authenticated */
  isAuthenticated: boolean;
  
  /** User permissions */
  permissions: string[];
  
  /** User tier */
  tier: 'FREE' | 'PROFESSIONAL' | 'ENTERPRISE';
  
  /** Organization ID */
  organizationId: string | null;
}

interface AuthActions {
  /** Set authentication data */
  login: (data: {
    user: UserProfile;
    accessToken: string;
    permissions: string[];
  }) => void;
  
  /** Clear authentication data */
  logout: () => void;
  
  /** Refresh the access token */
  refreshToken: (token: string) => void;
  
  /** Update user profile */
  updateProfile: (updates: Partial<UserProfile>) => void;
  
  /** Check if user has specific permission */
  hasPermission: (permission: string) => boolean;
}

type AuthStore = AuthState & AuthActions;

/**
 * Initial auth state
 */
const initialState: AuthState = {
  user: null,
  accessToken: null,
  isAuthenticated: false,
  permissions: [],
  tier: 'FREE',
  organizationId: null,
};

/**
 * Create the auth store with persistence
 */
export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      login: (data) => {
        set({
          user: data.user,
          accessToken: data.accessToken,
          permissions: data.permissions,
          isAuthenticated: true,
          tier: data.user.tier,
          organizationId: data.user.organization_id,
        });
      },

      logout: () => {
        set(initialState);
      },

      refreshToken: (token) => {
        set({ accessToken: token });
      },

      updateProfile: (updates) => {
        const currentUser = get().user;
        if (currentUser) {
          set({
            user: { ...currentUser, ...updates },
          });
        }
      },

      hasPermission: (permission) => {
        const permissions = get().permissions;
        return permissions.includes(permission) || permissions.includes('*');
      },
    }),
    {
      name: 'crisisiq-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        permissions: state.permissions,
        isAuthenticated: state.isAuthenticated,
        tier: state.tier,
        organizationId: state.organizationId,
      }),
    }
  )
);

/**
 * Selector hooks for specific auth state slices
 */
export const useUser = () => useAuthStore((state) => state.user);
export const useIsAuthenticated = () => useAuthStore((state) => state.isAuthenticated);
export const useAccessToken = () => useAuthStore((state) => state.accessToken);
export const useUserTier = () => useAuthStore((state) => state.tier);
