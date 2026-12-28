import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Crown,
  Gift,
  MessageCircle,
  Settings,
  Shuffle,
  User,
  Video,
  Zap,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../redux/store';
import { setMatchConfig, setUpgradeModalOpen } from '../../redux/chatSlice';
import { useGetDashboardQuery } from '../../redux/api';
import { SkeletonCard } from '../../components/LoadingState';
import { formatDuration } from '../../utils/format';
import type { ChatMode, MatchPreference } from '../../types';

export default function DashboardPage() {
  const user = useAppSelector((s) => s.auth.user);
  const storeEntitlements = useAppSelector((s) => s.auth.entitlements);
  const liveOnline = useAppSelector((s) => s.chat.onlineUsers);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { data, isLoading } = useGetDashboardQuery();

  const [mode, setMode] = useState<ChatMode>(user?.preferredMode ?? 'video');

  const entitlements = data?.data.entitlements ?? storeEntitlements;
  const onlineUsers = liveOnline || data?.data.onlineUsers || 0;
  const used = entitlements?.trial.used ?? 0;
  const limit = entitlements?.trial.limit ?? 2;
  const remaining = entitlements?.trial.remaining ?? 2;
  const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;

  const startChat = (preference: MatchPreference, chosenMode: ChatMode = mode) => {
    if (preference !== 'random' && !entitlements?.canUseGenderFilter) {
      dispatch(setUpgradeModalOpen(true));
      return;
    }
    dispatch(setMatchConfig({ mode: chosenMode, preference }));
    navigate(`/searching?mode=${chosenMode}&preference=${preference}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Welcome & status banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-brand-gradient p-[2px] shrink-0">
            <div className="w-full h-full rounded-[14px] bg-surface flex items-center justify-center overflow-hidden font-bold text-lg">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
              ) : (
                user?.fullName?.slice(0, 1).toUpperCase() || 'O'
              )}
            </div>
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">
              Hi {user?.fullName?.split(' ')[0] || 'there'} 👋
            </h1>
            <p className="text-xs sm:text-sm text-muted">Ready to meet new people?</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-surface/90 border border-success/30 text-xs font-semibold text-success">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
            {onlineUsers} Online
          </span>
          <Link
            to={entitlements?.isPremium ? '/subscription' : '/pricing'}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition ${
              entitlements?.isPremium
                ? 'bg-amber-500/15 border-amber-400/50 text-amber-300'
                : 'bg-primary/20 border-primary/50 text-purple-200 hover:bg-primary/30'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            {entitlements?.isPremium ? entitlements.planName : 'Upgrade to Pro'}
          </Link>
        </div>
      </div>

      {/* Mode toggle bar */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-surface/80 border border-white/10 w-fit">
        <button
          onClick={() => setMode('video')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
            mode === 'video'
              ? 'bg-blue-gradient text-white shadow-neon-blue'
              : 'text-muted hover:text-white'
          }`}
        >
          <Video className="w-4 h-4" /> Video Chat
        </button>
        <button
          onClick={() => setMode('text')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
            mode === 'text'
              ? 'bg-cta-gradient text-white shadow-neon-purple'
              : 'text-muted hover:text-white'
          }`}
        >
          <MessageCircle className="w-4 h-4" /> Text Chat
        </button>
      </div>

      {/* Primary Matchmaking Cards (matches reference #2!) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Random Chat (FREE) */}
        <button
          onClick={() => startChat('random')}
          className="lg:col-span-6 text-left rounded-3xl p-6 bg-random-card border border-purple-400/50 shadow-neon-purple hover:brightness-110 active:scale-[0.99] transition flex items-center justify-between gap-4 group"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[11px] font-bold text-cyan">
              <Zap className="w-3.5 h-3.5" /> 100% Free • Unlimited
            </div>
            <h2 className="text-2xl font-extrabold text-white">Random Chat (Free)</h2>
            <p className="text-sm text-white/80">
              Chat with any eligible available adult instantly in {mode} mode.
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0 group-hover:translate-x-1 transition">
            <ArrowRight className="w-6 h-6 text-white" />
          </div>
        </button>

        {/* Only Girls */}
        <button
          onClick={() => startChat('only_girls')}
          className="lg:col-span-3 text-left rounded-3xl p-5 bg-girl-card border border-pink-400/55 shadow-neon-pink hover:brightness-110 active:scale-[0.99] transition flex flex-col justify-between min-h-[155px]"
        >
          <div className="flex items-center justify-between">
            <span className="text-lg font-extrabold text-white">Only Girls</span>
            <span className="text-2xl font-bold text-pink-200">♀</span>
          </div>
          <div>
            <p className="text-xs text-white/85 font-medium">
              {entitlements?.isPremium
                ? 'Unlimited with Premium'
                : `${remaining} of ${limit} free matches left`}
            </p>
            <p className="text-[11px] text-white/65 mt-0.5">
              Match with verified adult women
            </p>
          </div>
        </button>

        {/* Only Boys */}
        <button
          onClick={() => startChat('only_boys')}
          className="lg:col-span-3 text-left rounded-3xl p-5 bg-boy-card border border-cyan/55 shadow-neon-blue hover:brightness-110 active:scale-[0.99] transition flex flex-col justify-between min-h-[155px]"
        >
          <div className="flex items-center justify-between">
            <span className="text-lg font-extrabold text-white">Only Boys</span>
            <span className="text-2xl font-bold text-cyan">♂</span>
          </div>
          <div>
            <p className="text-xs text-white/85 font-medium">
              {entitlements?.isPremium
                ? 'Unlimited with Premium'
                : `${remaining} of ${limit} free matches left`}
            </p>
            <p className="text-[11px] text-white/65 mt-0.5">
              Match with verified adult men
            </p>
          </div>
        </button>
      </div>

      {/* Free Gender-Filter Trial Usage Card (matches reference #1) */}
      <div className="glass-card-blue rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2.5 mb-2">
            <Gift className="w-5 h-5 text-cyan" />
            <span className="font-bold text-sm text-white">
              {entitlements?.isPremium
                ? `${entitlements.planName} Active`
                : 'Free Gender-Filter Trial Usage'}
            </span>
          </div>
          <p className="text-xs text-muted mb-2.5">
            {entitlements?.trial.message ?? '2 of 2 free matches remaining'}
          </p>
          {!entitlements?.isPremium && (
            <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan to-primary transition-all duration-500"
                style={{ width: `${Math.max(pct, remaining === 0 ? 100 : 12)}%` }}
              />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {!entitlements?.isPremium && (
            <Link to="/pricing" className="btn-primary-gradient py-2.5 px-4 text-xs">
              <Crown className="w-4 h-4" /> Unlock Unlimited
            </Link>
          )}
          <button onClick={() => startChat('random')} className="btn-glass py-2.5 px-4 text-xs">
            <Shuffle className="w-4 h-4 text-cyan" /> Free Random
          </button>
        </div>
      </div>

      {/* Quick Action Tiles (matches reference #2) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          onClick={() => startChat('random', 'video')}
          className="glass-panel rounded-2xl p-4 flex items-center gap-3 hover:border-primary/50 transition text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-primary/20 text-purple-300 flex items-center justify-center">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold">Video Chat</p>
            <p className="text-[11px] text-muted">Face-to-face P2P</p>
          </div>
        </button>
        <button
          onClick={() => startChat('random', 'text')}
          className="glass-panel rounded-2xl p-4 flex items-center gap-3 hover:border-cyan/50 transition text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-cyan/15 text-cyan flex items-center justify-center">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold">Text Chat</p>
            <p className="text-[11px] text-muted">Fast & ephemeral</p>
          </div>
        </button>
        <Link
          to="/history"
          className="glass-panel rounded-2xl p-4 flex items-center gap-3 hover:border-white/25 transition"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold">Chat History</p>
            <p className="text-[11px] text-muted">Session metadata</p>
          </div>
        </Link>
        <Link
          to="/settings"
          className="glass-panel rounded-2xl p-4 flex items-center gap-3 hover:border-white/25 transition"
        >
          <div className="w-10 h-10 rounded-xl bg-accent/15 text-pink-300 flex items-center justify-center">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold">Quick Settings</p>
            <p className="text-[11px] text-muted">Privacy & safety</p>
          </div>
        </Link>
      </div>

      {/* Recent Session Activity */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-white">Recent Activity</h3>
          <Link to="/history" className="text-xs text-cyan hover:underline font-medium">
            View all →
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : data?.data.recentSessions.length ? (
          <div className="divide-y divide-white/5">
            {data.data.recentSessions.map((s) => (
              <div key={s.sessionId} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center text-cyan">
                    {s.mode === 'video' ? (
                      <Video className="w-4 h-4" />
                    ) : (
                      <MessageCircle className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {s.mode === 'video' ? 'Video Chat' : 'Text Chat'} •{' '}
                      <span className="capitalize text-muted font-normal">
                        {s.preference.replace('_', ' ')}
                      </span>
                    </p>
                    <p className="text-xs text-muted">
                      {new Date(s.startedAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-cyan font-mono">
                  {formatDuration(s.durationSeconds)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-6 text-sm text-muted flex flex-col items-center gap-2">
            <User className="w-8 h-8 text-muted/60" />
            No sessions yet. Start a free random chat above!
          </div>
        )}
      </div>
    </div>
  );
}
