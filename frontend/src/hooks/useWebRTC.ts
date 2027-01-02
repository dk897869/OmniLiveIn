import { useCallback, useEffect, useRef, useState } from 'react';
import { getSocket } from '../services/socket';
import { useLazyGetIceServersQuery } from '../redux/api';

export type ConnectionQuality = 'excellent' | 'good' | 'poor' | 'connecting' | 'disconnected';

interface UseWebRTCOptions {
  sessionId: string | undefined;
  isInitiator: boolean;
  enabled: boolean;
}

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  {
    urls: [
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
      'stun:stun2.l.google.com:19302',
      'stun:stun.cloudflare.com:3478',
    ],
  },
];

export function useWebRTC({ sessionId, isInitiator, enabled }: UseWebRTCOptions) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [quality, setQuality] = useState<ConnectionQuality>('connecting');
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [fetchIceServers] = useLazyGetIceServersQuery();

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const iceCandidateQueue = useRef<RTCIceCandidateInit[]>([]);
  const pendingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const offerSentRef = useRef(false);
  const cancelledRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const makingOfferRef = useRef(false);

  const clearRetryTimer = () => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  };

  const cleanup = useCallback(() => {
    cancelledRef.current = true;
    clearRetryTimer();
    offerSentRef.current = false;
    pendingOfferRef.current = null;
    makingOfferRef.current = false;

    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setHasRemoteVideo(false);
    setQuality('disconnected');
    iceCandidateQueue.current = [];
  }, []);

  const flushIceQueue = useCallback(async (pc: RTCPeerConnection) => {
    while (iceCandidateQueue.current.length > 0) {
      const candidate = iceCandidateQueue.current.shift();
      if (candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // Ignore stale ICE candidate
        }
      }
    }
  }, []);

  const sendOffer = useCallback(
    async (pc: RTCPeerConnection, iceRestart = false) => {
      const socket = getSocket();
      if (!socket?.connected || !sessionId || cancelledRef.current) return;
      if (makingOfferRef.current) return;
      try {
        makingOfferRef.current = true;
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
          iceRestart,
        });
        if (cancelledRef.current || pc.signalingState === 'closed') return;
        await pc.setLocalDescription(offer);
        offerSentRef.current = true;
        socket.emit('webrtc:offer', {
          sessionId,
          sdp: { type: offer.type, sdp: offer.sdp },
        });
      } catch {
        // Retry on next ready/iceRestart
      } finally {
        makingOfferRef.current = false;
      }
    },
    [sessionId]
  );

  const handleIncomingOffer = useCallback(
    async (pc: RTCPeerConnection, sdp: RTCSessionDescriptionInit) => {
      const socket = getSocket();
      if (!socket?.connected || !sessionId || pc.signalingState === 'closed') return;

      // Polite peer glare handling: if both peers created offers simultaneously,
      // the non-initiator accepts the incoming offer and rolls back its own.
      const offerCollision = makingOfferRef.current || pc.signalingState !== 'stable';
      if (offerCollision && isInitiator) {
        return; // Initiator wins glare; responder will accept initiator's offer
      }

      try {
        if (offerCollision) {
          await Promise.all([
            pc.setLocalDescription({ type: 'rollback' } as RTCLocalSessionDescriptionInit),
            pc.setRemoteDescription(new RTCSessionDescription(sdp)),
          ]);
        } else {
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        }
        await flushIceQueue(pc);
        const answer = await pc.createAnswer();
        if (cancelledRef.current || pcRef.current !== pc) return;
        await pc.setLocalDescription(answer);
        socket.emit('webrtc:answer', {
          sessionId,
          sdp: { type: answer.type, sdp: answer.sdp },
        });
        clearRetryTimer();
      } catch {
        setQuality('poor');
      }
    },
    [sessionId, isInitiator, flushIceQueue]
  );

  const acquireLocalMedia = useCallback(async (): Promise<MediaStream | null> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Camera/microphone is not supported in this browser or requires HTTPS.');
      return null;
    }

    // Try video + audio first (fast 640x480 ideal, scales cleanly up to 720p)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 640, max: 1280 },
          height: { ideal: 480, max: 720 },
          frameRate: { ideal: 24, max: 30 },
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      setMediaError(null);
      return stream;
    } catch {
      // Fallback 1: video-only (e.g., mic missing or denied)
      try {
        const videoOnly = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        setMediaError('Microphone unavailable — connected with camera only.');
        return videoOnly;
      } catch {
        // Fallback 2: audio-only (e.g., webcam busy in another tab)
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: { echoCancellation: true, noiseSuppression: true },
          });
          setMediaError('Camera busy or denied — you can still see & hear the stranger.');
          return audioOnly;
        } catch (err) {
          const e = err as DOMException;
          if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
            setMediaError('Camera/mic permission denied — receive-only mode active.');
          } else if (e.name === 'NotReadableError') {
            setMediaError('Camera is in use by another app/tab — receive-only mode active.');
          } else {
            setMediaError('No camera/mic available — receive-only mode active.');
          }
          return null;
        }
      }
    }
  }, [facingMode]);

  const startCall = useCallback(async () => {
    if (!sessionId || !enabled) return;
    cancelledRef.current = false;
    setQuality('connecting');
    setHasRemoteVideo(false);

    // Fetch ICE servers and local media IN PARALLEL for instant call setup
    const icePromise = (async (): Promise<RTCIceServer[]> => {
      try {
        const res = await Promise.race([
          fetchIceServers().unwrap(),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 2000)),
        ]);
        if (res.data.iceServers?.length > 0) return res.data.iceServers;
      } catch {
        // Instant fallback to multi-STUN pool
      }
      return DEFAULT_ICE_SERVERS;
    })();

    const [stream, iceServers] = await Promise.all([acquireLocalMedia(), icePromise]);
    if (cancelledRef.current) {
      stream?.getTracks().forEach((t) => t.stop());
      return;
    }

    if (stream) {
      localStreamRef.current = stream;
      setLocalStream(stream);
    }

    const pc = new RTCPeerConnection({
      iceServers,
      iceCandidatePoolSize: 4,
    });
    pcRef.current = pc;

    // Always ensure both audio and video m-lines exist so stranger video connects
    // even if local camera is busy or denied (receive-only fallback).
    if (stream) {
      const hasVideo = stream.getVideoTracks().length > 0;
      const hasAudio = stream.getAudioTracks().length > 0;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      if (!hasVideo) pc.addTransceiver('video', { direction: 'recvonly' });
      if (!hasAudio) pc.addTransceiver('audio', { direction: 'recvonly' });
    } else {
      pc.addTransceiver('video', { direction: 'recvonly' });
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }

    const remote = new MediaStream();
    remoteStreamRef.current = remote;
    setRemoteStream(remote);

    pc.ontrack = (event) => {
      const targetStream = remoteStreamRef.current ?? remote;
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach((t) => {
          if (!targetStream.getTracks().some((existing) => existing.id === t.id)) {
            targetStream.addTrack(t);
          }
        });
      } else if (event.track) {
        if (!targetStream.getTracks().some((existing) => existing.id === event.track.id)) {
          targetStream.addTrack(event.track);
        }
      }

      const fresh = new MediaStream(targetStream.getTracks());
      remoteStreamRef.current = fresh;
      setRemoteStream(fresh);
      if (fresh.getVideoTracks().some((t) => t.readyState !== 'ended')) {
        setHasRemoteVideo(true);
        setQuality((q) => (q === 'connecting' || q === 'disconnected' ? 'good' : q));
      }
      event.track.onunmute = () => {
        const updated = new MediaStream(targetStream.getTracks());
        remoteStreamRef.current = updated;
        setRemoteStream(updated);
        if (event.track.kind === 'video') {
          setHasRemoteVideo(true);
        }
      };
    };

    const socket = getSocket();

    pc.onicecandidate = (event) => {
      if (event.candidate && socket?.connected) {
        const c = event.candidate.toJSON();
        socket.emit('webrtc:ice-candidate', {
          sessionId,
          candidate: {
            candidate: c.candidate,
            sdpMid: c.sdpMid ?? null,
            sdpMLineIndex: c.sdpMLineIndex ?? null,
            usernameFragment: c.usernameFragment ?? null,
          },
        });
      }
    };

    const updateState = () => {
      const ice = pc.iceConnectionState;
      const conn = pc.connectionState;
      if (ice === 'connected' || ice === 'completed' || conn === 'connected') {
        setQuality('excellent');
        clearRetryTimer();
      } else if (ice === 'checking' || ice === 'new' || conn === 'connecting') {
        setQuality('connecting');
      } else if (ice === 'disconnected' || conn === 'disconnected') {
        setQuality('poor');
        if (isInitiator) {
          void sendOffer(pc, true);
        }
      } else if (ice === 'failed' || conn === 'failed') {
        setQuality('poor');
        if (isInitiator) {
          void sendOffer(pc, true);
        }
      } else {
        setQuality('disconnected');
      }
    };

    pc.oniceconnectionstatechange = updateState;
    pc.onconnectionstatechange = updateState;

    // If an offer arrived BEFORE our peer connection finished setup, answer it immediately!
    if (pendingOfferRef.current) {
      const queuedOffer = pendingOfferRef.current;
      pendingOfferRef.current = null;
      await handleIncomingOffer(pc, queuedOffer);
    }

    // Tell partner we're ready so there's zero offer-before-mount race condition
    socket?.emit('webrtc:ready', { sessionId });

    if (isInitiator) {
      // Send initial offer immediately, and retry once if no remote answer yet
      await sendOffer(pc, false);
      clearRetryTimer();
      retryTimerRef.current = setTimeout(() => {
        if (!cancelledRef.current && pc.signalingState !== 'closed' && !pc.remoteDescription) {
          void sendOffer(pc, false);
        }
      }, 2500);
    }
  }, [sessionId, enabled, isInitiator, fetchIceServers, acquireLocalMedia, handleIncomingOffer, sendOffer]);

  useEffect(() => {
    if (!enabled || !sessionId) return;
    const socket = getSocket();
    if (!socket) return;

    // Attach ALL signaling listeners BEFORE starting camera/ICE so zero events are ever lost!
    const onReady = (payload: { sessionId: string }) => {
      if (payload.sessionId !== sessionId) return;
      if (isInitiator && pcRef.current && pcRef.current.signalingState === 'stable' && !pcRef.current.remoteDescription) {
        void sendOffer(pcRef.current, false);
      }
    };

    const onOffer = async (payload: { sessionId: string; sdp: RTCSessionDescriptionInit }) => {
      if (payload.sessionId !== sessionId || !payload.sdp) return;
      if (!pcRef.current) {
        // Queue the offer until startCall() creates pcRef.current!
        pendingOfferRef.current = payload.sdp;
        return;
      }
      await handleIncomingOffer(pcRef.current, payload.sdp);
    };

    const onAnswer = async (payload: { sessionId: string; sdp: RTCSessionDescriptionInit }) => {
      if (payload.sessionId !== sessionId || !payload.sdp || !pcRef.current) return;
      const pc = pcRef.current;
      if (pc.signalingState !== 'have-local-offer') return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushIceQueue(pc);
        clearRetryTimer();
      } catch {
        setQuality('poor');
      }
    };

    const onCandidate = async (payload: { sessionId: string; candidate: RTCIceCandidateInit }) => {
      if (payload.sessionId !== sessionId || !payload.candidate) return;
      if (pcRef.current?.remoteDescription) {
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch {
          // Ignore stale candidate
        }
      } else {
        iceCandidateQueue.current.push(payload.candidate);
      }
    };

    socket.on('webrtc:ready', onReady);
    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice-candidate', onCandidate);

    void startCall();

    return () => {
      socket.off('webrtc:ready', onReady);
      socket.off('webrtc:offer', onOffer);
      socket.off('webrtc:answer', onAnswer);
      socket.off('webrtc:ice-candidate', onCandidate);
      cleanup();
    };
  }, [enabled, sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !t.enabled;
    });
    setMicMuted((m) => !m);
  };

  const toggleCamera = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !t.enabled;
    });
    setCameraOff((c) => !c);
  };

  const flipCamera = async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    const stream = localStreamRef.current;
    if (!stream || !pcRef.current) return;
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing },
        audio: false,
      });
      const newTrack = nextStream.getVideoTracks()[0];
      const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && newTrack) {
        await sender.replaceTrack(newTrack);
      }
      stream.getVideoTracks().forEach((t) => t.stop());
      const updated = new MediaStream([newTrack, ...stream.getAudioTracks()]);
      localStreamRef.current = updated;
      setLocalStream(updated);
    } catch {
      // Single camera device
    }
  };

  return {
    localStream,
    remoteStream,
    hasRemoteVideo,
    micMuted,
    cameraOff,
    quality,
    mediaError,
    toggleMic,
    toggleCamera,
    flipCamera,
    cleanup,
    retry: startCall,
  };
}
