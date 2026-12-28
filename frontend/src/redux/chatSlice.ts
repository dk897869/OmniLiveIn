import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ActiveMatchState, ChatMessage, ChatMode, MatchPreference } from '../types';

export type MatchStatus = 'idle' | 'searching' | 'matched' | 'ended' | 'timeout' | 'error';

interface ChatState {
  status: MatchStatus;
  selectedMode: ChatMode;
  selectedPreference: MatchPreference;
  onlineUsers: number;
  socketConnected: boolean;
  reconnecting: boolean;
  activeMatch: ActiveMatchState | null;
  messages: ChatMessage[];
  partnerTyping: boolean;
  endReason: string | null;
  errorMessage: string | null;
  errorCode: string | null;
  incomingVideoRequest: boolean;
  upgradeModalOpen: boolean;
  unreadNotifications: number;
}

const initialState: ChatState = {
  status: 'idle',
  selectedMode: 'video',
  selectedPreference: 'random',
  onlineUsers: 0,
  socketConnected: false,
  reconnecting: false,
  activeMatch: null,
  messages: [],
  partnerTyping: false,
  endReason: null,
  errorMessage: null,
  errorCode: null,
  incomingVideoRequest: false,
  upgradeModalOpen: false,
  unreadNotifications: 0,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setMatchConfig(
      state,
      action: PayloadAction<{ mode?: ChatMode; preference?: MatchPreference }>
    ) {
      if (action.payload.mode) state.selectedMode = action.payload.mode;
      if (action.payload.preference) state.selectedPreference = action.payload.preference;
    },
    setOnlineUsers(state, action: PayloadAction<number>) {
      state.onlineUsers = action.payload;
    },
    setSocketConnected(state, action: PayloadAction<boolean>) {
      state.socketConnected = action.payload;
      if (action.payload) state.reconnecting = false;
    },
    setReconnecting(state, action: PayloadAction<boolean>) {
      state.reconnecting = action.payload;
    },
    setSearching(state) {
      state.status = 'searching';
      state.errorMessage = null;
      state.errorCode = null;
      state.endReason = null;
      state.incomingVideoRequest = false;
    },
    setMatched(state, action: PayloadAction<ActiveMatchState>) {
      state.status = 'matched';
      state.activeMatch = action.payload;
      state.selectedMode = action.payload.mode;
      state.messages = [
        {
          clientMessageId: `sys_${Date.now()}`,
          content: "You're now chatting with a stranger. Stay respectful and keep it friendly!",
          sender: 'system',
          timestamp: new Date().toISOString(),
        },
      ];
      state.partnerTyping = false;
      state.endReason = null;
      state.errorMessage = null;
      state.errorCode = null;
      state.incomingVideoRequest = false;
    },
    setMatchMode(state, action: PayloadAction<ChatMode>) {
      if (state.activeMatch) state.activeMatch.mode = action.payload;
    },
    setMatchInitiator(state, action: PayloadAction<boolean>) {
      if (state.activeMatch) state.activeMatch.isInitiator = action.payload;
    },
    addMessage(state, action: PayloadAction<ChatMessage>) {
      if (!state.messages.some((m) => m.clientMessageId === action.payload.clientMessageId)) {
        state.messages.push(action.payload);
      }
    },
    markDelivered(state, action: PayloadAction<string>) {
      const found = state.messages.find((m) => m.clientMessageId === action.payload);
      if (found) found.delivered = true;
    },
    setPartnerTyping(state, action: PayloadAction<boolean>) {
      state.partnerTyping = action.payload;
    },
    setMatchEnded(state, action: PayloadAction<string>) {
      state.status = 'ended';
      state.endReason = action.payload;
      state.partnerTyping = false;
      state.incomingVideoRequest = false;
    },
    setMatchTimeout(state) {
      state.status = 'timeout';
    },
    setMatchError(state, action: PayloadAction<{ message: string; code?: string }>) {
      state.status = 'error';
      state.errorMessage = action.payload.message;
      state.errorCode = action.payload.code ?? null;
    },
    resetMatch(state) {
      state.status = 'idle';
      state.activeMatch = null;
      state.messages = [];
      state.partnerTyping = false;
      state.endReason = null;
      state.errorMessage = null;
      state.errorCode = null;
      state.incomingVideoRequest = false;
    },
    setIncomingVideoRequest(state, action: PayloadAction<boolean>) {
      state.incomingVideoRequest = action.payload;
    },
    setUpgradeModalOpen(state, action: PayloadAction<boolean>) {
      state.upgradeModalOpen = action.payload;
    },
    setUnreadNotifications(state, action: PayloadAction<number>) {
      state.unreadNotifications = action.payload;
    },
    incrementUnreadNotifications(state) {
      state.unreadNotifications += 1;
    },
  },
});

export const {
  setMatchConfig,
  setOnlineUsers,
  setSocketConnected,
  setReconnecting,
  setSearching,
  setMatched,
  setMatchMode,
  setMatchInitiator,
  addMessage,
  markDelivered,
  setPartnerTyping,
  setMatchEnded,
  setMatchTimeout,
  setMatchError,
  resetMatch,
  setIncomingVideoRequest,
  setUpgradeModalOpen,
  setUnreadNotifications,
  incrementUnreadNotifications,
} = chatSlice.actions;

export default chatSlice.reducer;
