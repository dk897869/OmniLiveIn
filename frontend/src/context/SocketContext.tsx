import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { connectSocket, disconnectSocket, getSocket } from '../services/socket';
import { useAppDispatch, useAppSelector } from '../redux/store';
import {
  addMessage,
  incrementUnreadNotifications,
  markDelivered,
  setIncomingVideoRequest,
  setMatched,
  setMatchEnded,
  setMatchError,
  setMatchInitiator,
  setMatchMode,
  setOnlineUsers,
  setPartnerTyping,
  setReconnecting,
  setSearching,
  setSocketConnected,
  setUpgradeModalOpen,
} from '../redux/chatSlice';
import { updateTrialCounter } from '../redux/authSlice';
import { omniApi } from '../redux/api';
import type { ActiveMatchState } from '../types';

interface SocketContextValue {
  joinMatch: (payload: {
    mode: 'text' | 'video';
    preference: 'random' | 'only_girls' | 'only_boys';
    language?: string;
    country?: string;
  }) => void;
  cancelMatch: () => void;
  leaveMatch: (sessionId?: string) => void;
  nextMatch: (payload: {
    sessionId?: string;
    mode: 'text' | 'video';
    preference: 'random' | 'only_girls' | 'only_boys';
  }) => void;
  sendMessage: (sessionId: string, content: string) => void;
  emitTyping: (sessionId: string) => void;
  emitStopTyping: (sessionId: string) => void;
  requestVideoCall: (sessionId: string) => void;
  acceptVideoCall: (sessionId: string) => void;
  rejectVideoCall: (sessionId: string) => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const token = useAppSelector((s) => s.auth.accessToken);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) {
      disconnectSocket();
      dispatch(setSocketConnected(false));
      return;
    }

    const socket = connectSocket(token);

    const onConnect = () => {
      dispatch(setSocketConnected(true));
      socket.emit('presence:get', (res?: { onlineUsers?: number }) => {
        if (typeof res?.onlineUsers === 'number') {
          dispatch(setOnlineUsers(res.onlineUsers));
        }
      });
    };

    const onDisconnect = () => {
      dispatch(setSocketConnected(false));
      dispatch(setReconnecting(true));
    };

    const onPresence = (payload: { onlineUsers?: number }) => {
      if (typeof payload?.onlineUsers === 'number') {
        dispatch(setOnlineUsers(payload.onlineUsers));
      }
    };

    const onSearching = () => {
      dispatch(setSearching());
    };

    const onFound = (
      payload: ActiveMatchState & {
        trial?: {
          used: number;
          limit: number;
          remaining: number;
          deducted: boolean;
          passTimeLimitSeconds?: number;
        };
      }
    ) => {
      dispatch(
        setMatched({
          sessionId: payload.sessionId,
          mode: payload.mode,
          preference: payload.preference,
          partner: payload.partner,
          isInitiator: payload.isInitiator,
          ...(payload.trial?.passTimeLimitSeconds
            ? { passTimeLimitSeconds: payload.trial.passTimeLimitSeconds }
            : {}),
        })
      );
      if (payload.trial) {
        dispatch(updateTrialCounter(payload.trial));
        dispatch(omniApi.util.invalidateTags(['Dashboard', 'Subscription', 'Referrals']));
      }
      navigate(payload.mode === 'video' ? `/video/${payload.sessionId}` : `/chat/${payload.sessionId}`);
    };

    const onMatchError = (payload: { code?: string; message?: string }) => {
      dispatch(setMatchError({ code: payload.code, message: payload.message || 'Matchmaking error' }));
      if (payload.code === 'TRIAL_EXHAUSTED') {
        dispatch(setUpgradeModalOpen(true));
      } else if (payload.message) {
        toast.error(payload.message);
      }
    };

    const onMatchEnded = (payload: { reason?: string }) => {
      dispatch(setMatchEnded(payload.reason || 'ended'));
      dispatch(omniApi.util.invalidateTags(['History', 'Dashboard']));
    };

    const onMessage = (payload: {
      sessionId: string;
      clientMessageId: string;
      content: string;
      timestamp: string;
    }) => {
      dispatch(
        addMessage({
          clientMessageId: payload.clientMessageId,
          content: payload.content,
          sender: 'stranger',
          timestamp: payload.timestamp,
        })
      );
      socket.emit('chat:delivered', {
        sessionId: payload.sessionId,
        clientMessageId: payload.clientMessageId,
      });
    };

    const onDelivered = (payload: { clientMessageId: string }) => {
      dispatch(markDelivered(payload.clientMessageId));
    };

    const onTyping = () => dispatch(setPartnerTyping(true));
    const onStopTyping = () => dispatch(setPartnerTyping(false));

    const onVideoRequest = () => {
      dispatch(setIncomingVideoRequest(true));
      toast('Stranger invited you to a video call', { icon: '🎥' });
    };

    const onVideoAccept = (payload: { sessionId: string; isInitiator: boolean }) => {
      dispatch(setIncomingVideoRequest(false));
      dispatch(setMatchMode('video'));
      dispatch(setMatchInitiator(payload.isInitiator));
      navigate(`/video/${payload.sessionId}`);
    };

    const onVideoReject = () => {
      toast('Stranger declined the video call request');
    };

    const onNotification = (payload: { title?: string }) => {
      dispatch(incrementUnreadNotifications());
      dispatch(omniApi.util.invalidateTags(['Notifications']));
      if (payload?.title) toast(payload.title, { icon: '🔔' });
    };

    const onSubscriptionUpdated = () => {
      dispatch(omniApi.util.invalidateTags(['Subscription', 'Dashboard', 'Profile']));
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('presence:count', onPresence);
    socket.on('user:online', onPresence);
    socket.on('match:searching', onSearching);
    socket.on('match:found', onFound);
    socket.on('match:error', onMatchError);
    socket.on('match:ended', onMatchEnded);
    socket.on('chat:message', onMessage);
    socket.on('chat:delivered', onDelivered);
    socket.on('chat:typing', onTyping);
    socket.on('chat:stop-typing', onStopTyping);
    socket.on('video:request', onVideoRequest);
    socket.on('video:accept', onVideoAccept);
    socket.on('video:reject', onVideoReject);
    socket.on('notification:new', onNotification);
    socket.on('subscription:updated', onSubscriptionUpdated);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('presence:count', onPresence);
      socket.off('user:online', onPresence);
      socket.off('match:searching', onSearching);
      socket.off('match:found', onFound);
      socket.off('match:error', onMatchError);
      socket.off('match:ended', onMatchEnded);
      socket.off('chat:message', onMessage);
      socket.off('chat:delivered', onDelivered);
      socket.off('chat:typing', onTyping);
      socket.off('chat:stop-typing', onStopTyping);
      socket.off('video:request', onVideoRequest);
      socket.off('video:accept', onVideoAccept);
      socket.off('video:reject', onVideoReject);
      socket.off('notification:new', onNotification);
      socket.off('subscription:updated', onSubscriptionUpdated);
    };
  }, [token, dispatch, navigate]);

  const value: SocketContextValue = {
    joinMatch: (payload) => {
      const s = getSocket();
      if (!s?.connected) {
        toast.error('Reconnecting to server. Please try again in a moment.');
        return;
      }
      dispatch(setSearching());
      s.emit('match:join', payload);
    },
    cancelMatch: () => {
      getSocket()?.emit('match:cancel');
    },
    leaveMatch: (sessionId) => {
      getSocket()?.emit('match:leave', { sessionId });
    },
    nextMatch: (payload) => {
      const s = getSocket();
      if (!s?.connected) {
        toast.error('Disconnected from server.');
        return;
      }
      dispatch(setSearching());
      s.emit('match:next', payload);
    },
    sendMessage: (sessionId, content) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const clientMessageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const nowIso = new Date().toISOString();
      dispatch(
        addMessage({
          clientMessageId,
          content: trimmed,
          sender: 'me',
          timestamp: nowIso,
          delivered: false,
        })
      );
      getSocket()?.emit(
        'chat:message',
        { sessionId, clientMessageId, content: trimmed },
        (ack?: { ok?: boolean; message?: string }) => {
          if (ack?.ok === false && ack.message) toast.error(ack.message);
        }
      );
    },
    emitTyping: (sessionId) => getSocket()?.emit('chat:typing', { sessionId }),
    emitStopTyping: (sessionId) => getSocket()?.emit('chat:stop-typing', { sessionId }),
    requestVideoCall: (sessionId) => {
      getSocket()?.emit('video:request', { sessionId });
      toast('Video call request sent...', { icon: '🎥' });
    },
    acceptVideoCall: (sessionId) => getSocket()?.emit('video:accept', { sessionId }),
    rejectVideoCall: (sessionId) => {
      dispatch(setIncomingVideoRequest(false));
      getSocket()?.emit('video:reject', { sessionId });
    },
  };

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
