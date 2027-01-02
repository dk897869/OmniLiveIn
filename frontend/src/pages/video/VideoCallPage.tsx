import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Camera,
  CameraOff,
  Flag,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  PhoneOff,
  PictureInPicture2,
  RefreshCw,
  Send,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useWebRTC } from '../../hooks/useWebRTC';
import { useSocket } from '../../context/SocketContext';
import { useAppDispatch, useAppSelector } from '../../redux/store';
import { resetMatch, setUpgradeModalOpen } from '../../redux/chatSlice';
import { ReportModal } from '../../components/ReportModal';
import { formatDuration } from '../../utils/format';

const VIDEO_FILTERS = [
  { id: 'normal', label: 'Natural', css: 'none' },
  { id: 'vibrant', label: 'Vibrant', css: 'saturate(1.35) contrast(1.06)' },
  { id: 'warm', label: 'Golden', css: 'sepia(0.18) saturate(1.25) brightness(1.05)' },
  { id: 'cyber', label: 'Neon', css: 'contrast(1.12) saturate(1.4) hue-rotate(-12deg)' },
  { id: 'mono', label: 'Noir', css: 'grayscale(1) contrast(1.15)' },
] as const;

const ICEBREAKERS = [
  'What is the best place you have ever visited?',
  'If you could master any skill overnight, what would it be?',
  'Favorite movie or series you can rewatch anytime?',
  'What song is stuck in your head right now?',
  'Coffee, chai, or something cold?',
];

export default function VideoCallPage() {
  const { sessionId: routeSessionId } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { leaveMatch, nextMatch, sendMessage } = useSocket();

  const { activeMatch, messages, status, selectedPreference } = useAppSelector((s) => s.chat);
  const sessionId = activeMatch?.sessionId || routeSessionId;

  const {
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
    retry,
  } = useWebRTC({
    sessionId,
    isInitiator: Boolean(activeMatch?.isInitiator),
    enabled: Boolean(sessionId && status === 'matched'),
  });

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [seconds, setSeconds] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [filterIdx, setFilterIdx] = useState(0);
  const activeFilter = VIDEO_FILTERS[filterIdx];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
      if (e.key === 'Escape' && !reportOpen && status === 'matched') {
        cleanup();
        const pref = activeMatch?.preference || selectedPreference;
        nextMatch({ sessionId, mode: 'video', preference: pref });
        navigate(`/searching?mode=video&preference=${pref}`);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportOpen, status, cleanup, activeMatch, selectedPreference, nextMatch, sessionId, navigate]);

  useEffect(() => {
    const el = localVideoRef.current;
    if (el && localStream) {
      el.srcObject = localStream;
      void el.play().catch(() => undefined);
    }
  }, [localStream]);

  useEffect(() => {
    const el = remoteVideoRef.current;
    if (el && remoteStream) {
      el.srcObject = remoteStream;
      void el.play().catch(() => undefined);
    }
  }, [remoteStream, hasRemoteVideo]);

  const passLimit = activeMatch?.passTimeLimitSeconds;
  const passEndedRef = useRef(false);

  useEffect(() => {
    if (status !== 'matched') return;
    setSeconds(0);
    passEndedRef.current = false;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [status, sessionId]);

  useEffect(() => {
    if (!passLimit || status !== 'matched' || passEndedRef.current) return;
    if (seconds >= passLimit) {
      passEndedRef.current = true;
      cleanup();
      leaveMatch(sessionId);
      dispatch(resetMatch());
      dispatch(setUpgradeModalOpen(true));
      toast('Free referral video pass ended — upgrade or refer more friends!');
      navigate('/dashboard');
    }
  }, [passLimit, status, seconds, cleanup, leaveMatch, sessionId, dispatch, navigate]);

  const handleEnd = () => {
    cleanup();
    leaveMatch(sessionId);
    dispatch(resetMatch());
    navigate('/dashboard');
  };

  const handleNext = () => {
    cleanup();
    const pref = activeMatch?.preference || selectedPreference;
    nextMatch({ sessionId, mode: 'video', preference: pref });
    navigate(`/searching?mode=video&preference=${pref}`);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await containerRef.current?.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      // Unsupported
    }
  };

  const togglePip = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (remoteVideoRef.current && document.pictureInPictureEnabled) {
        await remoteVideoRef.current.requestPictureInPicture();
      }
    } catch {
      toast('Picture-in-picture is unavailable on this browser.');
    }
  };

  const sendInCallMsg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionId || !chatInput.trim()) return;
    sendMessage(sessionId, chatInput);
    setChatInput('');
  };

  const qualityColor = {
    excellent: 'bg-success',
    good: 'bg-cyan',
    poor: 'bg-orange',
    connecting: 'bg-amber-400 animate-pulse',
    disconnected: 'bg-danger',
  }[quality];

  return (
    <div
      ref={containerRef}
      className="min-h-[calc(100dvh-3.5rem)] sm:min-h-[calc(100dvh-4rem)] nebula-bg px-3 sm:px-6 py-3 sm:py-4 pb-safe flex flex-col gap-3 sm:gap-4"
    >
      {/* Top Status Pills matching reference #5 */}
      <div className="flex flex-wrap items-center justify-between gap-2 max-w-6xl mx-auto w-full">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-full bg-surface/90 border border-cyan/35 text-[11px] sm:text-xs font-semibold text-white">
            {activeMatch?.preference === 'random'
              ? 'Random Chat — Free'
              : `${(activeMatch?.preference || 'random').replace('_', ' ')}`}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface/80 border border-white/15 text-xs text-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan" /> Safe &amp; Private (P2P)
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-surface/80 border border-white/15 text-[11px] sm:text-xs capitalize">
            <span className={`w-2 h-2 rounded-full ${qualityColor}`} />
            {quality}
          </span>
          <button
            onClick={togglePip}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-muted hover:text-white"
            aria-label="Picture in Picture"
          >
            <PictureInPicture2 className="w-4 h-4" />
          </button>
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-muted hover:text-white"
            aria-label="Fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Video Grid (Desktop: 2 side-by-side panels; Mobile: Remote main + floating local) */}
      <div className="flex-1 max-w-6xl mx-auto w-full flex gap-4 min-h-0">
        <div className="flex-1 relative grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 items-stretch">
          {/* Local video panel ("You") */}
          <div className="hidden md:flex relative rounded-3xl overflow-hidden border-2 border-cyan/60 shadow-neon-blue bg-[#080d22] min-h-[340px]">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              onLoadedMetadata={(e) => void e.currentTarget.play().catch(() => undefined)}
              style={{ filter: activeFilter.css }}
              className={`w-full h-full object-cover scale-x-[-1] transition-all duration-300 ${cameraOff || !localStream?.getVideoTracks().length ? 'opacity-0' : ''}`}
            />
            {(cameraOff || !localStream?.getVideoTracks().length) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 text-muted text-sm gap-2">
                <CameraOff className="w-8 h-8 text-muted/70" />
                <p>
                  {cameraOff
                    ? 'Camera is turned off'
                    : mediaError || 'Starting your camera...'}
                </p>
                {mediaError && (
                  <button
                    type="button"
                    onClick={() => void retry()}
                    className="mt-1 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white border border-white/15"
                  >
                    Retry Camera
                  </button>
                )}
              </div>
            )}
            <span className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/55 backdrop-blur text-xs font-semibold text-white">
              <span className={`w-2 h-2 rounded-full ${localStream?.getVideoTracks().length ? 'bg-success' : 'bg-amber-400'}`} /> You
            </span>
            {activeFilter.id !== 'normal' && (
              <span className="absolute top-3.5 right-3.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur border border-cyan/40 text-[11px] font-semibold text-cyan">
                {activeFilter.label}
              </span>
            )}
          </div>

          {/* Remote video panel ("Stranger") */}
          <div className="relative rounded-3xl overflow-hidden border-2 border-cyan/60 shadow-neon-blue bg-[#080d22] h-[50dvh] min-h-[290px] sm:h-auto md:min-h-[340px]">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              onLoadedMetadata={(e) => void e.currentTarget.play().catch(() => undefined)}
              className="w-full h-full object-cover"
            />
            {!hasRemoteVideo && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-gradient-to-br from-primary/15 to-[#060818]">
                <RefreshCw className="w-8 h-8 text-cyan animate-spin mb-3" />
                <p className="text-sm font-semibold text-white">
                  {status === 'ended' ? 'Stranger disconnected' : 'Connecting video stream...'}
                </p>
                <p className="text-xs text-muted mt-1">
                  Peer-to-peer WebRTC connection with STUN/TURN fallback
                </p>
              </div>
            )}
            <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/55 backdrop-blur text-xs font-semibold text-white">
              <span className={`w-2 h-2 rounded-full ${hasRemoteVideo ? 'bg-success' : 'bg-amber-400 animate-pulse'}`} /> Stranger
            </span>

            {/* Floating mobile local preview with live filter */}
            {localStream && (
              <div className="md:hidden absolute top-3 right-3 w-20 h-28 sm:w-24 sm:h-32 rounded-2xl overflow-hidden border-2 border-white/50 shadow-lg bg-black">
                <video
                  autoPlay
                  playsInline
                  muted
                  onLoadedMetadata={(e) => void e.currentTarget.play().catch(() => undefined)}
                  style={{ filter: activeFilter.css }}
                  ref={(el) => {
                    if (el && localStream && el.srcObject !== localStream) {
                      el.srcObject = localStream;
                      void el.play().catch(() => undefined);
                    }
                  }}
                  className={`w-full h-full object-cover scale-x-[-1] transition-all ${cameraOff ? 'opacity-0' : ''}`}
                />
                {cameraOff && (
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] text-muted">
                    Off
                  </div>
                )}
              </div>
            )}
          </div>

          {mediaError && (
            <div className="md:col-span-2 rounded-2xl bg-danger/15 border border-danger/45 p-3.5 text-xs sm:text-sm text-red-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <span>{mediaError}</span>
              <button onClick={retry} className="btn-glass py-1.5 px-4 text-xs shrink-0">
                Retry Media
              </button>
            </div>
          )}
        </div>

        {/* Desktop Collapsible in-call text chat panel */}
        {chatOpen && (
          <div className="hidden lg:flex w-80 flex-col rounded-3xl glass-panel border border-white/15 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-sm font-bold">In-Call Chat</span>
              <button onClick={() => setChatOpen(false)} className="text-muted hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {messages.map((m) => (
                <div
                  key={m.clientMessageId}
                  className={`text-xs rounded-xl px-3 py-2 max-w-[85%] break-words ${
                    m.sender === 'me'
                      ? 'ml-auto bg-secondary text-white'
                      : m.sender === 'system'
                        ? 'mx-auto text-muted text-center bg-transparent'
                        : 'bg-white/10 text-white'
                  }`}
                >
                  {m.content}
                </div>
              ))}
            </div>
            <form onSubmit={sendInCallMsg} className="p-2.5 border-t border-white/10 flex gap-2">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Send message..."
                className="omni-input py-2 text-xs"
              />
              <button type="submit" className="p-2.5 rounded-xl bg-blue-gradient text-white">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Mobile Slide-Up In-Call Chat Drawer */}
      {chatOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end"
          onClick={() => setChatOpen(false)}
        >
          <div
            className="w-full h-[65dvh] rounded-t-3xl bg-[#0c1129] border-t border-cyan/35 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-sm font-bold text-white">In-Call Chat</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!sessionId) return;
                    const prompt = ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)];
                    sendMessage(sessionId, prompt);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent/20 border border-accent/40 text-[11px] font-semibold text-pink-200"
                >
                  <Sparkles className="w-3 h-3" /> Icebreaker
                </button>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  className="p-1.5 rounded-lg bg-white/5 text-muted hover:text-white"
                  aria-label="Close chat drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
              {messages.map((m) => (
                <div
                  key={m.clientMessageId}
                  className={`text-sm rounded-2xl px-3.5 py-2 max-w-[85%] break-words ${
                    m.sender === 'me'
                      ? 'ml-auto bg-secondary text-white'
                      : m.sender === 'system'
                        ? 'mx-auto text-xs text-muted text-center bg-transparent'
                        : 'bg-white/10 text-white'
                  }`}
                >
                  {m.content}
                </div>
              ))}
            </div>
            <form
              onSubmit={sendInCallMsg}
              className="p-3 pb-safe border-t border-white/10 bg-surface flex items-center gap-2"
            >
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 omni-input py-2.5 rounded-full"
              />
              <button
                type="submit"
                className="w-11 h-11 rounded-full bg-blue-gradient text-white flex items-center justify-center shrink-0"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Call Timer Pill (matches reference #5) */}
      <div className="flex justify-center">
        {passLimit ? (
          <span
            className={`inline-flex items-center gap-2 px-5 py-1.5 rounded-full border font-mono text-sm font-semibold ${
              passLimit - seconds <= 15
                ? 'bg-danger/20 border-danger/50 text-red-200'
                : 'bg-accent/15 border-accent/40 text-pink-100'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full animate-pulse ${
                passLimit - seconds <= 15 ? 'bg-danger' : 'bg-accent'
              }`}
            />
            Free Pass • {formatDuration(Math.max(0, passLimit - seconds))} left
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-surface/90 border border-white/15 font-mono text-sm font-semibold text-white">
            <span className="w-2.5 h-2.5 rounded-full bg-success" />
            {formatDuration(seconds)}
          </span>
        )}
      </div>

      {/* Circular Controls Row (matches reference #5) */}
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5">
        <button onClick={toggleMic} className="flex flex-col items-center gap-1.5 group">
          <div
            className={`w-13 h-13 sm:w-14 sm:h-14 w-12 h-12 rounded-full border flex items-center justify-center transition ${
              micMuted
                ? 'bg-danger/25 border-danger text-red-200'
                : 'bg-surface border-white/25 text-white group-hover:border-cyan'
            }`}
          >
            {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </div>
          <span className="text-[11px] text-muted">{micMuted ? 'Unmute' : 'Mute'}</span>
        </button>

        <button onClick={toggleCamera} className="flex flex-col items-center gap-1.5 group">
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full border flex items-center justify-center transition ${
              cameraOff
                ? 'bg-danger/25 border-danger text-red-200'
                : 'bg-surface border-white/25 text-white group-hover:border-cyan'
            }`}
          >
            {cameraOff ? <CameraOff className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
          </div>
          <span className="text-[11px] text-muted">Camera</span>
        </button>

        <button
          onClick={() => setChatOpen((v) => !v)}
          className="flex flex-col items-center gap-1.5 group"
        >
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-surface border border-white/25 text-white flex items-center justify-center group-hover:border-cyan transition">
            <MessageCircle className="w-5 h-5" />
          </div>
          <span className="text-[11px] text-muted">Chat</span>
        </button>

        <button
          onClick={() => toast('Audio output uses your system default speaker/headphones.')}
          className="hidden sm:flex flex-col items-center gap-1.5 group"
        >
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-surface border border-white/25 text-white flex items-center justify-center group-hover:border-cyan transition">
            <Volume2 className="w-5 h-5" />
          </div>
          <span className="text-[11px] text-muted">Speaker</span>
        </button>

        <button
          onClick={() => {
            const next = (filterIdx + 1) % VIDEO_FILTERS.length;
            setFilterIdx(next);
            toast(`Filter: ${VIDEO_FILTERS[next].label}`, { icon: '✨', duration: 1500 });
          }}
          className="flex flex-col items-center gap-1.5 group"
        >
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-surface border border-white/25 text-white flex items-center justify-center group-hover:border-cyan transition">
            <Wand2 className="w-5 h-5" />
          </div>
          <span className="text-[11px] text-muted">{activeFilter.label}</span>
        </button>

        <button
          onClick={() => {
            if (!sessionId) return;
            const prompt = ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)];
            setChatOpen(true);
            sendMessage(sessionId, prompt);
            toast('Icebreaker sent!', { icon: '💬', duration: 1500 });
          }}
          className="hidden sm:flex flex-col items-center gap-1.5 group"
        >
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-surface border border-white/25 text-white flex items-center justify-center group-hover:border-accent transition">
            <Sparkles className="w-5 h-5 text-pink-300" />
          </div>
          <span className="text-[11px] text-muted">Icebreaker</span>
        </button>

        <button onClick={flipCamera} className="flex flex-col items-center gap-1.5 group">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-surface border border-white/25 text-white flex items-center justify-center group-hover:border-cyan transition">
            <RefreshCw className="w-5 h-5" />
          </div>
          <span className="text-[11px] text-muted">Flip</span>
        </button>

        <button onClick={handleEnd} className="flex flex-col items-center gap-1.5 group">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-danger text-white flex items-center justify-center shadow-lg hover:brightness-110 transition">
            <PhoneOff className="w-5 h-5" />
          </div>
          <span className="text-[11px] text-red-300">End Call</span>
        </button>
      </div>

      {/* Bottom Report & Next Chat Buttons (matches reference #5) */}
      <div className="max-w-2xl mx-auto w-full grid grid-cols-2 gap-3 pb-2">
        <button onClick={() => setReportOpen(true)} className="btn-glass rounded-full py-3">
          <Flag className="w-4 h-4 text-danger" /> Report
        </button>
        <button onClick={handleNext} className="btn-blue-gradient rounded-full py-3">
          <Shuffle className="w-4 h-4" /> Next Chat <span className="hidden sm:inline text-[11px] opacity-80">(Esc)</span>
        </button>
      </div>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        sessionId={sessionId}
        onBlocked={handleEnd}
      />
    </div>
  );
}
