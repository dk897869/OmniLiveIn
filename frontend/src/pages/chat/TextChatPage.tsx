import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  CheckCheck,
  Flag,
  Globe,
  Send,
  ShieldBan,
  Shuffle,
  SkipForward,
  Smile,
  Video,
  XCircle,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useSocket } from '../../context/SocketContext';
import { useAppDispatch, useAppSelector } from '../../redux/store';
import { resetMatch } from '../../redux/chatSlice';
import { ReportModal } from '../../components/ReportModal';
import { EMOJI_QUICK_PICK } from '../../constants';
import { formatTime } from '../../utils/format';

export default function TextChatPage() {
  const { sessionId: routeSessionId } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const {
    sendMessage,
    emitTyping,
    emitStopTyping,
    nextMatch,
    leaveMatch,
    requestVideoCall,
    acceptVideoCall,
    rejectVideoCall,
  } = useSocket();

  const {
    activeMatch,
    messages,
    partnerTyping,
    status,
    endReason,
    selectedPreference,
    incomingVideoRequest,
    reconnecting,
  } = useAppSelector((s) => s.chat);

  const sessionId = activeMatch?.sessionId || routeSessionId;
  const [input, setInput] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [showNewMsgPill, setShowNewMsgPill] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
    if (isNearBottom) {
      el.scrollTop = el.scrollHeight;
      setShowNewMsgPill(false);
    } else if (messages.length > 0) {
      setShowNewMsgPill(true);
    }
  }, [messages, partnerTyping]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionId || status !== 'matched' || !input.trim()) return;
    sendMessage(sessionId, input);
    setInput('');
    setShowEmoji(false);
    emitStopTyping(sessionId);
  };

  const handleInputChange = (val: string) => {
    setInput(val);
    if (!sessionId || status !== 'matched') return;
    emitTyping(sessionId);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => emitStopTyping(sessionId), 1500);
  };

  const handleNext = () => {
    nextMatch({
      sessionId,
      mode: 'text',
      preference: activeMatch?.preference || selectedPreference,
    });
    navigate(`/searching?mode=text&preference=${activeMatch?.preference || selectedPreference}`);
  };

  const handleEnd = () => {
    leaveMatch(sessionId);
    dispatch(resetMatch());
    navigate('/dashboard');
  };

  if (!activeMatch && status === 'idle') {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="glass-card-purple rounded-3xl p-8 text-center max-w-md w-full space-y-4">
          <Shuffle className="w-10 h-10 text-cyan mx-auto" />
          <h1 className="text-xl font-bold">No active text chat</h1>
          <p className="text-sm text-muted">
            Start a free random chat to connect with someone right now.
          </p>
          <button
            onClick={() => navigate('/searching?mode=text&preference=random')}
            className="btn-blue-gradient w-full"
          >
            Start Random Chat
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100dvh-3.5rem)] sm:h-[calc(100dvh-4rem)] flex">
      {/* Main Central Conversation Column */}
      <div className="flex-1 flex flex-col min-w-0 max-w-5xl mx-auto w-full px-0 sm:px-4 sm:py-4">
        <div className="flex-1 flex flex-col sm:rounded-3xl sm:border sm:border-white/10 bg-[#080d22]/85 backdrop-blur-xl overflow-hidden shadow-glass-card">
          {/* Random Chat Header Banner (matches reference #4!) */}
          <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-white/10 bg-surface/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-primary to-cyan p-[2px] shrink-0">
                <div className="w-full h-full rounded-full bg-[#0a0f25] flex items-center justify-center text-sm font-bold text-white">
                  S
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {activeMatch?.partner.alias || 'Stranger'}
                </p>
                <p className="text-[11px] flex items-center gap-1.5 text-muted truncate">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      status === 'matched' ? 'bg-success' : 'bg-danger'
                    }`}
                  />
                  {reconnecting
                    ? 'Reconnecting...'
                    : status === 'matched'
                      ? `Online • ${activeMatch?.partner.country || 'Global'}`
                      : `Ended (${endReason || 'left'})`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={handleEnd}
                aria-label="End chat"
                className="xl:hidden inline-flex items-center justify-center rounded-xl border border-danger/35 bg-danger/10 p-2 text-red-300 hover:bg-danger/20 transition"
              >
                <XCircle className="w-4 h-4" />
              </button>
              <button
                onClick={() => setReportOpen(true)}
                aria-label="Report user"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 sm:px-3 py-2 text-xs font-semibold text-white hover:bg-danger/20 hover:border-danger/50 transition"
              >
                <Flag className="w-3.5 h-3.5 text-danger" />
                <span className="hidden sm:inline">Report</span>
              </button>
              <button onClick={handleNext} className="btn-blue-gradient py-2 px-3 sm:px-3.5 text-xs">
                <SkipForward className="w-3.5 h-3.5" /> Next
              </button>
            </div>
          </div>

          {/* Incoming Video Call Prompt */}
          {incomingVideoRequest && sessionId && (
            <div className="px-4 py-3 bg-primary/25 border-b border-primary/40 flex items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-semibold text-white flex items-center gap-2">
                <Video className="w-4 h-4 text-cyan" /> Stranger wants to start a video call
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => rejectVideoCall(sessionId)}
                  className="btn-glass py-1.5 px-3 text-xs"
                >
                  Decline
                </button>
                <button
                  onClick={() => acceptVideoCall(sessionId)}
                  className="btn-blue-gradient py-1.5 px-3 text-xs"
                >
                  Accept
                </button>
              </div>
            </div>
          )}

          {/* Messages area */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3 relative"
          >
            {messages.map((m) => {
              if (m.sender === 'system') {
                return (
                  <div key={m.clientMessageId} className="text-center my-2">
                    <span className="inline-block px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] text-muted">
                      {m.content}
                    </span>
                  </div>
                );
              }
              const isMe = m.sender === 'me';
              return (
                <div
                  key={m.clientMessageId}
                  className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[78%] sm:max-w-[68%] rounded-2xl px-4 py-2.5 text-sm shadow ${
                      isMe
                        ? 'bg-gradient-to-r from-secondary to-blue-500 text-white rounded-br-sm'
                        : 'bg-[#1a2242] text-white/95 border border-white/10 rounded-bl-sm'
                    }`}
                  >
                    <p className="break-words whitespace-pre-wrap">{m.content}</p>
                    <div
                      className={`mt-1 flex items-center gap-1 text-[10px] ${
                        isMe ? 'justify-end text-white/75' : 'text-muted'
                      }`}
                    >
                      <span>{formatTime(m.timestamp)}</span>
                      {isMe &&
                        (m.delivered ? (
                          <CheckCheck className="w-3.5 h-3.5 text-cyan" />
                        ) : (
                          <Check className="w-3 h-3" />
                        ))}
                    </div>
                  </div>
                </div>
              );
            })}

            {partnerTyping && (
              <div className="flex items-center gap-2 text-xs text-muted">
                <div className="inline-flex gap-1 px-3 py-2 rounded-2xl bg-[#1a2242] border border-white/10">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan animate-bounce" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-cyan animate-bounce"
                    style={{ animationDelay: '0.15s' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-cyan animate-bounce"
                    style={{ animationDelay: '0.3s' }}
                  />
                </div>
                <span>Typing...</span>
              </div>
            )}

            {status === 'ended' && (
              <div className="glass-card-purple rounded-2xl p-5 text-center space-y-3 my-4">
                <p className="text-sm font-semibold text-white">Chat session ended</p>
                <div className="flex justify-center gap-3">
                  <button onClick={handleNext} className="btn-blue-gradient py-2 px-5 text-xs">
                    <SkipForward className="w-4 h-4" /> Find Next Stranger
                  </button>
                  <button onClick={handleEnd} className="btn-glass py-2 px-4 text-xs">
                    Back Home
                  </button>
                </div>
              </div>
            )}
          </div>

          {showNewMsgPill && (
            <button
              onClick={() => {
                if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
                setShowNewMsgPill(false);
              }}
              className="mx-auto mb-2 px-3 py-1 rounded-full bg-cyan text-[#060818] text-xs font-bold shadow"
            >
              ↓ New message
            </button>
          )}

          {/* Start Video Call CTA & Free badge (matches reference #4!) */}
          {status === 'matched' && sessionId && (
            <div className="px-4 pt-2 pb-1 flex flex-col items-center gap-1.5 border-t border-white/5">
              <button
                onClick={() => requestVideoCall(sessionId)}
                className="w-full max-w-sm btn-blue-gradient py-2.5 rounded-full text-sm shadow-neon-blue"
              >
                <Video className="w-4.5 h-4.5" /> Start Video Call
              </button>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-cyan/90">
                <Zap className="w-3 h-3" />
                {activeMatch?.preference === 'random'
                  ? 'Random chat is 100% Free • No Charges'
                  : 'Private P2P WebRTC video • No recording'}
              </span>
            </div>
          )}

          {/* Quick Emoji Bar */}
          {showEmoji && (
            <div className="px-4 py-2 border-t border-white/10 bg-surface flex flex-wrap gap-1.5">
              {EMOJI_QUICK_PICK.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setInput((prev) => prev + emoji)}
                  className="text-lg hover:scale-125 transition p-1"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {/* Message Composer */}
          <form
            onSubmit={handleSend}
            className="p-2.5 sm:p-3 pb-safe border-t border-white/10 bg-surface/90 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => setShowEmoji((v) => !v)}
              className="p-2.5 rounded-xl bg-white/5 text-muted hover:text-cyan transition"
              aria-label="Emoji picker"
            >
              <Smile className="w-5 h-5" />
            </button>
            <input
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              disabled={status !== 'matched'}
              maxLength={800}
              placeholder={status === 'matched' ? 'Type a message...' : 'Session ended'}
              className="flex-1 omni-input rounded-full py-2.5"
            />
            <button
              type="submit"
              disabled={status !== 'matched' || !input.trim()}
              className="w-11 h-11 rounded-full bg-blue-gradient flex items-center justify-center text-white shadow-neon-blue disabled:opacity-40 transition shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4.5 h-4.5" />
            </button>
          </form>
        </div>
      </div>

      {/* Right Session Info Panel (desktop only) */}
      <aside className="hidden xl:flex w-72 flex-col gap-4 py-4 pr-4">
        <div className="glass-card-blue rounded-3xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-white">Session Info</h3>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted">Mode</span>
              <span className="font-semibold text-cyan capitalize">{activeMatch?.mode || 'text'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Filter</span>
              <span className="font-semibold capitalize">
                {(activeMatch?.preference || 'random').replace('_', ' ')}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted inline-flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" /> Region
              </span>
              <span className="font-semibold">{activeMatch?.partner.country || '—'}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2">
            <p className="text-[11px] text-muted">
              Messages are ephemeral and not stored permanently by default.
            </p>
            <button onClick={handleEnd} className="btn-glass w-full py-2 text-xs text-red-300 border-danger/30">
              <XCircle className="w-4 h-4" /> End Chat
            </button>
            <button
              onClick={() => setReportOpen(true)}
              className="btn-glass w-full py-2 text-xs text-muted"
            >
              <ShieldBan className="w-4 h-4" /> Report / Block
            </button>
          </div>
        </div>
      </aside>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        sessionId={sessionId}
        onBlocked={() => {
          toast.success('User blocked and session ended');
          dispatch(resetMatch());
          navigate('/dashboard');
        }}
      />
    </div>
  );
}
