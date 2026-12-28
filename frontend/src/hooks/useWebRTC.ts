import { useCallback, useEffect, useRef, useState } from 'react';
import { getSocket } from '../services/socket';
import { useLazyGetIceServersQuery } from '../redux/api';

export type ConnectionQuality = 'excellent' | 'good' | 'poor' | 'connecting' | 'disconnected';

interface UseWebRTCOptions {
  sessionId: string | undefined;
  isInitiator: boolean;
  enabled: boolean;
}

export function useWebRTC({ sessionId, isInitiator, enabled }: UseWebRTCOptions) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [quality, setQuality] = useState<ConnectionQuality>('connecting');
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [fetchIceServers] = useLazyGetIceServersQuery();

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const iceCandidateQueue = useRef<RTCIceCandidateInit[]>([]);

  const cleanup = useCallback(() => {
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
    setLocalStream(null);
    setRemoteStream(null);
    setQuality('disconnected');
    iceCandidateQueue.current = [];
  }, []);

  const flushIceQueue = async (pc: RTCPeerConnection) => {
    while (iceCandidateQueue.current.length > 0) {
      const candidate = iceCandidateQueue.current.shift();
      if (candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // ignore stale candidate
        }
      }
    }
  };

  const startCall = useCallback(async () => {
    if (!sessionId || !enabled) return;
    setMediaError(null);
    setQuality('connecting');

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280, max: 1280 },
          height: { ideal: 720, max: 720 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const e = err as DOMException;
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
        setMediaError('Camera or microphone permission was denied. Allow access in your browser settings.');
      } else if (e.name === 'NotFoundError' || e.name === 'DevicesNotFoundError') {
        setMediaError('No camera or microphone device was found on this device.');
      } else {
        setMediaError('Could not access camera/microphone. Please check if another app is using it.');
      }
      setQuality('disconnected');
      return;
    }

    localStreamRef.current = stream;
    setLocalStream(stream);

    // Fetch short-lived TURN/STUN credentials from backend (never permanent secrets in frontend)
    let iceServers: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
    try {
      const res = await fetchIceServers().unwrap();
      if (res.data.iceServers.length > 0) iceServers = res.data.iceServers;
    } catch {
      // Fallback to public STUN
    }

    const pc = new RTCPeerConnection({ iceServers });
    pcRef.current = pc;

    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    const remote = new MediaStream();
    setRemoteStream(remote);

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((t) => {
        if (!remote.getTracks().some((existing) => existing.id === t.id)) {
          remote.addTrack(t);
        }
      });
      setRemoteStream(new MediaStream(remote.getTracks()));
    };

    const socket = getSocket();

    pc.onicecandidate = (event) => {
      if (event.candidate && socket?.connected) {
        socket.emit('webrtc:ice-candidate', {
          sessionId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.oniceconnectionstatechange = () => {
      const st = pc.iceConnectionState;
      if (st === 'connected' || st === 'completed') setQuality('excellent');
      else if (st === 'checking' || st === 'new') setQuality('connecting');
      else if (st === 'disconnected') {
        setQuality('poor');
        // Attempt ICE restart when initiator
        if (isInitiator) {
          pc.createOffer({ iceRestart: true })
            .then((offer) => pc.setLocalDescription(offer).then(() => offer))
            .then((offer) => {
              socket?.emit('webrtc:offer', { sessionId, sdp: offer });
            })
            .catch(() => undefined);
        }
      } else {
        setQuality('disconnected');
      }
    };

    if (isInitiator && socket) {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('webrtc:offer', { sessionId, sdp: offer });
    }
  }, [sessionId, enabled, facingMode, isInitiator, fetchIceServers]);

  useEffect(() => {
    if (!enabled || !sessionId) return;
    const socket = getSocket();
    if (!socket) return;

    void startCall();

    const onOffer = async (payload: { sessionId: string; sdp: RTCSessionDescriptionInit }) => {
      if (payload.sessionId !== sessionId || !pcRef.current) return;
      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushIceQueue(pcRef.current);
        const answer = await pcRef.current.createAnswer();
        await pcRef.current.setLocalDescription(answer);
        socket.emit('webrtc:answer', { sessionId, sdp: answer });
      } catch {
        setQuality('poor');
      }
    };

    const onAnswer = async (payload: { sessionId: string; sdp: RTCSessionDescriptionInit }) => {
      if (payload.sessionId !== sessionId || !pcRef.current) return;
      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushIceQueue(pcRef.current);
      } catch {
        setQuality('poor');
      }
    };

    const onCandidate = async (payload: { sessionId: string; candidate: RTCIceCandidateInit }) => {
      if (payload.sessionId !== sessionId) return;
      if (pcRef.current?.remoteDescription) {
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch {
          // ignore
        }
      } else {
        iceCandidateQueue.current.push(payload.candidate);
      }
    };

    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice-candidate', onCandidate);

    return () => {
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
