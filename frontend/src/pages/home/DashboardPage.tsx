import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Crown,
  Gift,
  Headphones,
  Heart,
  Lock,
  MessageCircle,
  ShieldCheck,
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

const TRUST_FEATURES = [
  { label: '18+ Adult Flow', icon: ShieldCheck, color: 'text-emerald-400 bg-emerald-500/15 border-emerald-400/35' },
  { label: 'Instant Match', icon: Zap, color: 'text-amber-300 bg-amber-500/15 border-amber-400/35' },
  { label: 'HD Video Chat', icon: Video, color: 'text-purple-300 bg-primary/20 border-purple-400/35' },
  { label: 'Real Conversations', icon: MessageCircle, color: 'text-sky-300 bg-sky-500/15 border-sky-400/35' },
  { label: 'Privacy & Safe', icon: Lock, color: 'text-pink-300 bg-accent/15 border-pink-400/35' },
  { label: 'Help & Support', icon: Headphones, color: 'text-cyan bg-cyan/15 border-cyan/35' },
];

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
  const progressPct = limit > 0 ? Math.max(remaining === 0 ? 100 : (used / limit) * 100, remaining === limit ? 18 : 0) : 100;

  const startChat = (preference: MatchPreference, chosenMode: ChatMode = mode) => {
    if (preference !== 'random' && !entitlements?.canUseGenderFilter) {
      dispatch(setUpgradeModalOpen(true));
      return;
    }
    dispatch(setMatchConfig({ mode: chosenMode, preference }));
    navigate(`/searching?mode=${chosenMode}&preference=${preference}`);
  };

  return (
    <div className="relative overflow-hidden">
      {/* Subtle decorative bottom ambient glow waves (matching reference aesthetic) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-56 opacity-40 -z-10">
        <svg viewBox="0 0 1440 220" preserveAspectRatio="none" className="w-full h-full">
          <defs>
            <linearGradient id="omniWaveA" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#7C3AED" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#EC4899" stopOpacity="0.45" />
            </linearGradient>
          </defs>
          <path
            d="M0,160 C240,90 480,210 720,130 C960,50 1200,175 1440,105 L1440,220 L0,220 Z"
            fill="url(#omniWaveA)"
          />
        </svg>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5 sm:space-y-6">
        {/* Welcome Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-purple-500 to-accent p-[2px] shadow-[0_0_22px_rgba(124,58,237,0.45)] shrink-0">
              <div className="w-full h-full rounded-full bg-[#181c3a] flex items-center justify-center overflow-hidden font-bold text-lg text-white">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                ) : (
                  user?.fullName?.slice(0, 1).toUpperCase() || 'O'
                )}
              </div>
            </div>
            <div>
              <h1 className="text-2xl sm:text-[28px] font-extrabold text-white tracking-tight leading-tight">
                Hi {user?.fullName?.split(' ')[0] || 'there'} 👋
              </h1>
              <p className="text-xs sm:text-sm text-muted mt-0.5">
                Ready to meet new people today?
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0c1328]/90 border border-success/35 text-xs font-semibold text-success shadow-[0_0_16px_rgba(34,197,94,0.12)]">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
              {onlineUsers} Online
            </span>
            <Link
              to={entitlements?.isPremium ? '/subscription' : '/pricing'}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold border transition ${
                entitlements?.isPremium
                  ? 'bg-amber-500/15 border-amber-400/50 text-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.2)]'
                  : 'bg-[#1a1338]/90 border-purple-400/55 text-white hover:bg-primary/30 shadow-[0_0_22px_rgba(124,58,237,0.3)]'
              }`}
            >
              <Crown className="w-3.5 h-3.5 text-amber-300" />
              {entitlements?.isPremium ? entitlements.planName : 'Upgrade to Pro'}
            </Link>
          </div>
        </div>

        {/* Sleek Segmented Mode Toggle */}
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#0f132c]/95 border border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
          <button
            type="button"
            onClick={() => setMode('video')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition ${
              mode === 'video'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-[0_0_22px_rgba(168,85,247,0.5)]'
                : 'text-muted hover:text-white'
            }`}
          >
            <Video className="w-4 h-4" /> Video Chat
          </button>
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition ${
              mode === 'text'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-[0_0_22px_rgba(168,85,247,0.5)]'
                : 'text-muted hover:text-white'
            }`}
          >
            <MessageCircle className="w-4 h-4" /> Text Chat
          </button>
        </div>

        {/* Hero 3-Card Bento Grid (matches reference design!) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* Random Chat (Free) — Wide Hero Banner */}
          <div className="lg:col-span-6 relative rounded-[28px] overflow-hidden card-random-premium min-h-[235px] sm:min-h-[255px] flex items-stretch group">
            {/* Decorative floating heart */}
            <Heart className="pointer-events-none hidden sm:block absolute top-6 right-[42%] w-6 h-6 text-pink-300/80 -rotate-12 z-10 drop-shadow-[0_0_12px_rgba(244,114,182,0.8)]" />

            <div className="relative z-10 flex-1 p-6 sm:p-7 flex flex-col justify-between max-w-[66%] sm:max-w-[62%]">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold text-cyan backdrop-blur">
                  <Zap className="w-3.5 h-3.5 text-cyan" /> 100% Free • Unlimited
                </span>
                <h2 className="text-2xl sm:text-[30px] font-extrabold text-white leading-[1.15] tracking-tight">
                  Random Chat (Free)
                </h2>
                <p className="text-xs sm:text-sm text-purple-100/90 leading-relaxed">
                  Chat with any eligible available adult instantly in{' '}
                  <span className="font-semibold text-white">{mode}</span> mode.
                </p>
              </div>

              <button
                type="button"
                onClick={() => startChat('random')}
                className="mt-5 w-fit inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white bg-gradient-to-r from-[#FF75B5] via-[#EC4899] to-[#7C3AED] shadow-[0_0_26px_rgba(236,72,153,0.5)] hover:brightness-110 active:scale-[0.98] transition"
              >
                Start Chat Now <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition" />
              </button>
            </div>

            {/* Blended portrait on right */}
            <div className="absolute right-0 inset-y-0 w-[48%] sm:w-[46%] overflow-hidden pointer-events-none">
              <img
                src="/images/hero-random-chat.jpg"
                alt="Friendly video chat"
                className="w-full h-full object-cover object-top scale-105 group-hover:scale-110 transition-transform duration-700"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(90deg, #5b21b6 0%, rgba(91,33,182,0.55) 28%, rgba(91,33,182,0) 68%)',
                }}
              />
            </div>
          </div>

          {/* Only Girls Card */}
          <button
            type="button"
            onClick={() => startChat('only_girls')}
            className="lg:col-span-3 relative rounded-[28px] p-5 sm:p-6 text-left card-girls-premium hover:brightness-110 active:scale-[0.99] transition flex flex-col justify-between min-h-[225px] sm:min-h-[255px] group overflow-hidden"
          >
            <div className="flex items-start justify-between">
              <h3 className="text-[22px] font-extrabold text-white tracking-tight">Only Girls</h3>
              <span className="text-2xl font-bold text-pink-200 drop-shadow-[0_0_12px_rgba(244,114,182,0.85)]">
                ♀
              </span>
            </div>

            {/* Overlapping studio avatars */}
            <div className="flex items-center -space-x-3.5 my-4 justify-center">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className={`rounded-full overflow-hidden border-2 border-pink-200/80 shadow-[0_6px_18px_rgba(0,0,0,0.4)] ${
                    i === 1 ? 'w-16 h-16 z-10 scale-105' : 'w-12 h-12 opacity-90'
                  }`}
                >
                  <img
                    src="/images/avatar-girl.jpg"
                    alt="Adult women filter"
                    className={`w-full h-full object-cover object-top ${
                      i === 0 ? '-hue-rotate-15 saturate-95' : i === 2 ? 'hue-rotate-15 brightness-95' : ''
                    }`}
                  />
                </div>
              ))}
            </div>

            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-white">
                  {entitlements?.isPremium
                    ? 'Unlimited with Premium'
                    : `${remaining} of ${limit} free matches left`}
                </p>
                <p className="text-[11px] text-pink-100/75 mt-0.5 leading-snug">
                  Match with eligible adult women
                </p>
              </div>
              <span className="w-9 h-9 rounded-full bg-white text-[#7e22ce] flex items-center justify-center shrink-0 shadow-lg group-hover:translate-x-0.5 transition">
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </button>

          {/* Only Boys Card */}
          <button
            type="button"
            onClick={() => startChat('only_boys')}
            className="lg:col-span-3 relative rounded-[28px] p-5 sm:p-6 text-left card-boys-premium hover:brightness-110 active:scale-[0.99] transition flex flex-col justify-between min-h-[225px] sm:min-h-[255px] group overflow-hidden"
          >
            <div className="flex items-start justify-between">
              <h3 className="text-[22px] font-extrabold text-white tracking-tight">Only Boys</h3>
              <span className="text-2xl font-bold text-cyan drop-shadow-[0_0_12px_rgba(0,212,255,0.85)]">
                ♂
              </span>
            </div>

            {/* Overlapping studio avatars */}
            <div className="flex items-center -space-x-3.5 my-4 justify-center">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className={`rounded-full overflow-hidden border-2 border-cyan/80 shadow-[0_6px_18px_rgba(0,0,0,0.4)] ${
                    i === 1 ? 'w-16 h-16 z-10 scale-105' : 'w-12 h-12 opacity-90'
                  }`}
                >
                  <img
                    src="/images/avatar-boy.jpg"
                    alt="Adult men filter"
                    className={`w-full h-full object-cover object-top ${
                      i === 0 ? '-hue-rotate-15 saturate-95' : i === 2 ? 'hue-rotate-15 brightness-95' : ''
                    }`}
                  />
                </div>
              ))}
            </div>

            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-white">
                  {entitlements?.isPremium
                    ? 'Unlimited with Premium'
                    : `${remaining} of ${limit} free matches left`}
                </p>
                <p className="text-[11px] text-sky-100/75 mt-0.5 leading-snug">
                  Match with eligible adult men
                </p>
              </div>
              <span className="w-9 h-9 rounded-full bg-white text-[#1d4ed8] flex items-center justify-center shrink-0 shadow-lg group-hover:translate-x-0.5 transition">
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </button>
        </div>

        {/* Sleek Horizontal Feature Strip Bar (matches reference!) */}
        <div className="rounded-2xl bg-[#0c1129]/80 border border-white/10 backdrop-blur-xl px-4 py-3.5 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 lg:gap-2 lg:divide-x lg:divide-white/10">
            {TRUST_FEATURES.map((item) => (
              <div key={item.label} className="flex items-center justify-center gap-2 lg:px-2">
                <span className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 ${item.color}`}>
                  <item.icon className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-semibold text-white/90 whitespace-nowrap">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Free Gender-Filter Trial Usage Card (matches reference!) */}
        <div className="rounded-[24px] bg-gradient-to-r from-[#0e1533]/95 via-[#13193b]/95 to-[#0e1533]/95 border border-cyan/25 p-5 sm:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.45)] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex-1 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-cyan/15 border border-cyan/30 flex items-center justify-center text-cyan">
                <Gift className="w-4 h-4" />
              </span>
              <span className="text-sm sm:text-base font-bold text-white">
                {entitlements?.isPremium
                  ? `${entitlements.planName} Active — Unlimited Gender Filters`
                  : 'Free Gender-Filter Trial Usage'}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-muted">
              {entitlements?.trial.message ?? '2 of 2 free matches remaining'}
            </p>

            {!entitlements?.isPremium && (
              <div className="w-full h-2.5 rounded-full bg-white/[0.08] overflow-hidden border border-white/5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan via-[#7C3AED] to-[#EC4899] shadow-[0_0_16px_rgba(124,58,237,0.6)] transition-all duration-500"
                  style={{ width: `${Math.min(100, progressPct)}%` }}
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!entitlements?.isPremium && (
              <Link
                to="/pricing"
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-[#EC4899] to-[#7C3AED] shadow-[0_0_22px_rgba(236,72,153,0.4)] hover:brightness-110 active:scale-[0.98] transition"
              >
                <Crown className="w-4 h-4" /> Unlock Unlimited
              </Link>
            )}
            <Link
              to="/referrals"
              className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs sm:text-sm font-semibold text-pink-200 bg-accent/15 border border-accent/35 hover:bg-accent/25 transition"
            >
              <Gift className="w-4 h-4" /> Free Passes
            </Link>
            <button
              type="button"
              onClick={() => startChat('random')}
              className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-white/[0.06] border border-white/15 hover:bg-white/[0.12] transition"
            >
              <Shuffle className="w-4 h-4 text-cyan" /> Free Random
            </button>
          </div>
        </div>

        {/* Recent Session Activity */}
        <div className="glass-panel rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan" /> Recent Activity
            </h3>
            <Link to="/history" className="text-xs text-cyan hover:underline font-semibold">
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
    </div>
  );
}
