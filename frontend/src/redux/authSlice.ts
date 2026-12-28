import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Entitlements, UserProfile } from '../types';

interface AuthState {
  // Access token is kept strictly in memory (never localStorage)
  accessToken: string | null;
  user: UserProfile | null;
  entitlements: Entitlements | null;
  initialized: boolean;
}

const initialState: AuthState = {
  accessToken: null,
  user: null,
  entitlements: null,
  initialized: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(
      state,
      action: PayloadAction<{
        accessToken: string;
        user: UserProfile;
        entitlements: Entitlements;
      }>
    ) {
      state.accessToken = action.payload.accessToken;
      state.user = action.payload.user;
      state.entitlements = action.payload.entitlements;
      state.initialized = true;
      try {
        localStorage.setItem('omni_has_session', '1');
      } catch {
        // Ignore storage errors (private browsing)
      }
    },
    setAccessToken(state, action: PayloadAction<string>) {
      state.accessToken = action.payload;
    },
    setUser(state, action: PayloadAction<UserProfile>) {
      state.user = action.payload;
    },
    setEntitlements(state, action: PayloadAction<Entitlements>) {
      state.entitlements = action.payload;
    },
    updateTrialCounter(
      state,
      action: PayloadAction<{ used: number; limit: number; remaining: number }>
    ) {
      if (state.entitlements) {
        const { used, limit, remaining } = action.payload;
        state.entitlements.trial = {
          used,
          limit,
          remaining,
          exhausted: remaining === 0,
          message: state.entitlements.isPremium
            ? 'Unlimited gender-filter matches active'
            : remaining === 0
              ? 'Free trial completed – Upgrade to Premium'
              : `${remaining} of ${limit} free matches remaining`,
        };
        state.entitlements.canUseGenderFilter = state.entitlements.isPremium || remaining > 0;
      }
    },
    clearAuth(state) {
      state.accessToken = null;
      state.user = null;
      state.entitlements = null;
      state.initialized = true;
      try {
        localStorage.removeItem('omni_has_session');
      } catch {
        // Ignore storage errors
      }
    },
    markInitialized(state) {
      state.initialized = true;
    },
  },
});

export const {
  setCredentials,
  setAccessToken,
  setUser,
  setEntitlements,
  updateTrialCounter,
  clearAuth,
  markInitialized,
} = authSlice.actions;

export default authSlice.reducer;
