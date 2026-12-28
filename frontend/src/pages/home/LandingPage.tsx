import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Camera,
  CameraOff,
  Check,
  ChevronDown,
  Crown,
  Film,
  Gamepad2,
  Globe,
  Hash,
  HeartHandshake,
  Lock,
  MessageCircle,
  Music,
  Plane,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Terminal,
  Video,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { OmniLiveInLogo } from '../../components/OmniLiveInLogo';
import { COUNTRIES } from '../../constants';
import {
  useCreateSupportTicketMutation,
  useGetOnlineCountQuery,
  useGetPlansQuery,
} from '../../redux/api';
import { useAppSelector } from '../../redux/store';
import { formatInr, getErrorMessage } from '../../utils/format';
import type { ChatMode, MatchPreference } from '../../types';

const VIDEO_FILTERS = [
  { id: 'normal', label: 'Natural', css: 'none' },
  { id: 'vibrant', label: 'Vibrant', css: 'saturate(1.35) contrast(1.06)' },
  { id: 'warm', label: 'Golden', css: 'sepia(0.18) saturate(1.25) brightness(1.05)' },
  { id: 'cyber', label: 'Neon', css: 'contrast(1.12) saturate(1.4) hue-rotate(-12deg)' },
  { id: 'mono', label: 'Noir', css: 'grayscale(1) contrast(1.15)' },
] as const;

const POPULAR_INTERESTS = [
  'music',
  'gaming',
  'travel',
  'movies',
  'coding',
  'fitness',
  'coffee',
  'languages',
];

const VIBE_CARDS = [
  // Col 1
  [
    {
      title: 'Late-Night Music',
      tag: 'music',
      region: 'IN • Global',
      icon: Music,
      gradient: 'from-violet-600/80 via-purple-800/70 to-[#0a0f25]',
      border: 'border-purple-400/40',
      height: 'h-48',
    },
    {
      title: 'Co-op & Gaming',
      tag: 'gaming',
      region: 'Global Room',
      icon: Gamepad2,
      gradient: 'from-cyan/60 via-blue-700/70 to-[#0a0f25]',
      border: 'border-cyan/45',
      height: 'h-64',
    },
  ],
  // Col 2 (offset upward for Azar masonry stagger)
  [
    {
      title: 'Travel & Culture',
      tag: 'travel',
      region: 'World Explorer',
      icon: Plane,
      gradient: 'from-pink-500/75 via-fuchsia-800/70 to-[#0a0f25]',
      border: 'border-accent/45',
      height: 'h-36',
    },
    {
      title: 'Random Chill Chat',
      tag: 'coffee',
      region: '100% Free • 18+',
      icon: HeartHandshake,
      gradient: 'from-amber-500/65 via-rose-700/65 to-[#0a0f25]',
      border: 'border-orange/45',
      height: 'h-72',
    },
  ],
  // Col 3
  [
    {
      title: 'Builders & Code',
      tag: 'coding',
      region: 'Tech Talk',
      icon: Terminal,
      gradient: 'from-emerald-500/60 via-teal-800/70 to-[#0a0f25]',
      border: 'border-emerald-400/40',
      height: 'h-44',
    },
    {
      title: 'Cinema & Series',
      tag: 'movies',
      region: 'Film Buffs',
      icon: Film,
      gradient: 'from-blue-500/70 via-indigo-800/75 to-[#0a0f25]',
      border: 'border-blue-400/45',
      height: 'h-64',
    },
  ],
];

const FAQS = [
  {
    q: 'Is random chat really free on OmniLiveIn?',
    a: 'Yes. Random text and video matching is 100% free and unlimited forever, even if you never purchase a subscription.',
  },
  {
    q: 'How do the Only Girls and Only Boys filters work?',
    a: 'Every eligible verified adult account receives 2 free gender-filter trial matches. A credit is only deducted when a match is actually established — never while searching. After 2 matches, you can upgrade to Premium or keep using free random chat anytime.',
  },
  {
    q: 'How do Omegle-style interest tags work?',
    a: 'Pick tags like music, gaming, or coding — or add your own custom interests before hitting Start. Your chosen interests and country filter travel with your session request.',
  },
  {
    q: 'Do Premium subscriptions auto-renew?',
    a: 'No. OmniLiveIn does not auto-renew or charge you again without explicit authorization. When your plan ends, you seamlessly keep unlimited free random chat.',
  },
  {
    q: 'Are my private conversations or video calls recorded?',
    a: 'No. Video and audio flow peer-to-peer between browsers using WebRTC (with TURN relay fallback when configured). Private text messages are ephemeral and not stored permanently by default.',
  },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);

  const { data: plansRes } = useGetPlansQuery();
  const { data: onlineRes } = useGetOnlineCountQuery(undefined, { pollingInterval: 20_000 });
  const [createTicket, { isLoading: sendingTicket }] = useCreateSupportTicketMutation();

  // Azar-style live stage state
  const [mode, setMode] = useState<ChatMode>('video');
  const [preference, setPreference] = useState<MatchPreference>('random');
  const [country, setCountry] = useState<string>('GLOBAL');
  const [interests, setInterests] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [showTagBar, setShowTagBar] = useState(false);

  const [openMenu, setOpenMenu] = useState<'gender' | 'country' | null>(null);
  const [camActive, setCamActive] = useState(false);
  const [filterIdx, setFilterIdx] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contact, setContact] = useState({ name: '', email: '', subject: '', message: '' });

  const onlineUsers = onlineRes?.data.onlineUsers ?? 0;
  const activeFilter = VIDEO_FILTERS[filterIdx];

  const stopPreview = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamActive(false);
  };

  useEffect(() => {
    return () => {
      stopPreview();
    };
  }, []);

  const toggleCameraPreview = async () => {
    if (camActive) {
      stopPreview();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCamActive(true);
      toast.success('Live camera preview enabled (local only — nothing is uploaded).');
    } catch {
      toast.error('Camera permission denied or no camera detected.');
    }
  };

  const cycleFilter = () => {
    const next = (filterIdx + 1) % VIDEO_FILTERS.length;
    setFilterIdx(next);
    toast(`Filter: ${VIDEO_FILTERS[next].label}`, { icon: '✨', duration: 1500 });
  };

  const toggleInterest = (tag: string) => {
    const clean = tag.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!clean) return;
    setInterests((prev) =>
      prev.includes(clean)
        ? prev.filter((t) => t !== clean)
        : prev.length < 5
          ? [...prev, clean]
          : prev
    );
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagInput.trim()) return;
    toggleInterest(tagInput);
    setTagInput('');
  };

  const handleStartMatch = (overrideMode?: ChatMode, overrideTag?: string) => {
    const targetMode = overrideMode ?? mode;
    const tagList = overrideTag
      ? Array.from(new Set([...interests, overrideTag]))
      : interests;
    const q = new URLSearchParams();
    q.set('mode', targetMode);
    q.set('preference', preference);
    if (country !== 'GLOBAL') q.set('country', country);
    if (tagList.length > 0) q.set('interests', tagList.join(','));
    stopPreview();
    navigate(`/searching?${q.toString()}`);
  };

  const plans = plansRes?.data.plans ?? [
    {
      id: 'free',
      slug: 'free',
      name: 'Free',
      description: 'Unlimited random text & video chat.',
      priceInr: 0,
      durationLabel: 'Unlimited random chat',
      recommended: false,
      features: [
        'Unlimited random text chat',
        'Unlimited random video chat',
        '2 free gender-filter trial matches',
        'Report, block & safety controls',
      ],
    },
    {
      id: 'weekly',
      slug: 'weekly',
      name: 'Weekly Premium',
      description: '7 days of unlimited gender filters.',
      priceInr: 200,
      durationLabel: '7 days',
      recommended: false,
      features: [
        'Unlimited Only Girls matching',
        'Unlimited Only Boys matching',
        'Gender-filtered text & video chat',
        'Unlimited random chat',
      ],
    },
    {
      id: 'monthly',
      slug: 'monthly',
      name: 'Monthly Premium',
      description: '1 calendar month of unlimited gender filters.',
      priceInr: 600,
      durationLabel: '1 calendar month',
      recommended: true,
      features: [
        'Unlimited Only Girls matching',
        'Unlimited Only Boys matching',
        'Gender-filtered text & video chat',
        'Unlimited random chat',
      ],
    },
    {
      id: 'quarterly',
      slug: 'quarterly',
      name: 'Quarterly Premium',
      description: '3 calendar months of unlimited gender filters.',
      priceInr: 1600,
      durationLabel: '3 calendar months',
      recommended: false,
      features: [
        'Unlimited Only Girls matching',
        'Unlimited Only Boys matching',
        'Gender-filtered text & video chat',
        'Unlimited random chat',
      ],
    },
  ];

  const handleContact = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createTicket({ ...contact, category: 'general' }).unwrap();
      toast.success('Message sent! Our support team will reply via email.');
      setContact({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not send message.'));
    }
  };

  const genderLabel =
    preference === 'only_girls'
      ? 'Only Girls'
      : preference === 'only_boys'
        ? 'Only Boys'
        : 'Gender';

  const countryLabel =
    country === 'GLOBAL'
      ? 'Country'
      : COUNTRIES.find((c) => c.code === country)?.name ?? country;

  return (
    <div
      className="min-h-screen bg-[#05060f] text-white selection:bg-cyan/30"
      onClick={() => openMenu && setOpenMenu(null)}
    >
      {/* Azar-style sleek top navbar */}
      <header className="sticky top-0 z-40 pt-safe border-b border-white/[0.07] bg-[#05060f]/90 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-7 lg:gap-9">
            <OmniLiveInLogo size="sm" linkTo="/" />

            <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
              <button
                onClick={() => setMode('video')}
                className={`relative py-5 transition ${
                  mode === 'video' ? 'text-white' : 'text-muted hover:text-white'
                }`}
              >
                Video Chat
                {mode === 'video' && (
                  <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-gradient-to-r from-cyan to-primary" />
                )}
              </button>
              <button
                onClick={() => setMode('text')}
                className={`relative py-5 transition ${
                  mode === 'text' ? 'text-white' : 'text-muted hover:text-white'
                }`}
              >
                Text Chat
                {mode === 'text' && (
                  <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-gradient-to-r from-accent to-primary" />
                )}
              </button>
              <Link
                to="/history"
                className="py-5 text-muted hover:text-white transition"
              >
                History
              </Link>
              <a href="#pricing" className="py-5 text-muted hover:text-white transition">
                Pricing
              </a>
              <a href="#safety" className="py-5 text-muted hover:text-white transition">
                Safety
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/pricing"
              className="hidden lg:inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-[#060818] text-xs font-extrabold border-2 border-purple-400/70 hover:brightness-95 transition"
            >
              <span>2 Free Gender-Filter Matches</span>
              <Sparkles className="w-3.5 h-3.5 text-primary" />
            </Link>
            <Link
              to="/pricing"
              aria-label="Premium Plans"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white transition"
            >
              <Crown className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Premium</span>
            </Link>
            {user ? (
              <Link
                to="/dashboard"
                className="px-3.5 sm:px-4 py-2 rounded-full bg-white text-[#060818] text-xs font-extrabold hover:bg-cyan transition whitespace-nowrap"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="px-3.5 sm:px-4 py-2 rounded-full bg-white text-[#060818] text-xs font-extrabold hover:bg-cyan transition whitespace-nowrap"
              >
                Log in
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Azar-meets-Omegle Split Stage Hero */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-6 pt-3 sm:pt-6 pb-10 sm:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          {/* LEFT: Interactive Matching Stage */}
          <div
            className="lg:col-span-6 relative rounded-[24px] sm:rounded-[28px] overflow-hidden min-h-[460px] sm:min-h-[560px] flex flex-col justify-between p-4 sm:p-6 border border-white/10 bg-[#0d1020] shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 65% 55% at 20% 15%, rgba(124,58,237,0.22), transparent 65%), radial-gradient(ellipse 60% 50% at 85% 85%, rgba(0,212,255,0.16), transparent 65%), linear-gradient(145deg, #13162b 0%, #090b17 100%)',
            }}
          >
            {/* Optional live local camera preview behind stage controls */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ filter: activeFilter.css }}
              className={`absolute inset-0 w-full h-full object-cover scale-x-[-1] transition-opacity duration-300 ${
                camActive ? 'opacity-90' : 'opacity-0 pointer-events-none'
              }`}
            />
            {camActive && (
              <div className="absolute inset-0 bg-gradient-to-t from-[#05060f]/90 via-transparent to-[#05060f]/45 pointer-events-none" />
            )}

            {/* Top Floating Action Circle Buttons (Camera preview + Filter effects + Interest tags toggle) */}
            <div className="relative z-20 flex items-start justify-between gap-3">
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={toggleCameraPreview}
                  title={camActive ? 'Turn off camera preview' : 'Preview your camera'}
                  className={`w-11 h-11 rounded-full border backdrop-blur-md flex items-center justify-center transition active:scale-95 ${
                    camActive
                      ? 'bg-cyan/25 border-cyan text-cyan shadow-neon-blue'
                      : 'bg-black/45 border-white/15 text-white hover:border-white/40'
                  }`}
                >
                  {camActive ? <Camera className="w-5 h-5" /> : <CameraOff className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={cycleFilter}
                  title={`Video filter: ${activeFilter.label}`}
                  className="w-11 h-11 rounded-full bg-black/45 border border-white/15 text-white hover:border-cyan hover:text-cyan backdrop-blur-md flex items-center justify-center transition active:scale-95"
                >
                  <Wand2 className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowTagBar((v) => !v)}
                  title="Add Omegle-style interests"
                  className={`w-11 h-11 rounded-full border backdrop-blur-md flex items-center justify-center transition active:scale-95 ${
                    showTagBar || interests.length > 0
                      ? 'bg-primary/30 border-purple-400 text-purple-200'
                      : 'bg-black/45 border-white/15 text-white hover:border-white/40'
                  }`}
                >
                  <Hash className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col items-end gap-2">
                {camActive && (
                  <span className="px-3 py-1 rounded-full bg-black/55 backdrop-blur border border-white/15 text-[11px] font-semibold text-cyan">
                    Filter: {activeFilter.label}
                  </span>
                )}
                <span className="px-3 py-1 rounded-full bg-black/45 backdrop-blur border border-white/15 text-[11px] font-medium text-white/85">
                  18+ Adults Only
                </span>
              </div>
            </div>

            {/* Center Emblem & Honest Headline / Live Online Status */}
            <div className="relative z-10 text-center my-auto py-8">
              {!camActive && (
                <>
                  <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-black tracking-tight leading-none text-white/95 drop-shadow-[0_4px_24px_rgba(0,0,0,0.6)]">
                    Omni
                    <span className="bg-gradient-to-r from-cyan via-purple-400 to-accent bg-clip-text text-transparent">
                      LiveIn
                    </span>
                  </h1>
                  <p className="mt-3 text-sm sm:text-base text-muted max-w-sm mx-auto">
                    Meet new people. Make real connections with instant video &amp; text chat.
                  </p>
                </>
              )}

              <div className="mt-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/45 border border-white/15 backdrop-blur-md text-xs sm:text-sm font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-success animate-pulse" />
                {onlineUsers > 0 ? (
                  <span>
                    <strong className="text-white">{onlineUsers}</strong>{' '}
                    <span className="text-white/80">
                      {onlineUsers === 1 ? 'user online now' : 'users online now'}
                    </span>
                  </span>
                ) : (
                  <span className="text-white/90">Ready to match • Random chat is 100% free</span>
                )}
              </div>

              {/* Omegle-style Interest Tags Drawer */}
              {(showTagBar || interests.length > 0) && (
                <div className="mt-5 max-w-md mx-auto rounded-2xl bg-black/60 backdrop-blur-xl border border-white/15 p-3.5 text-left space-y-2.5">
                  <form onSubmit={handleAddTag} className="flex gap-2">
                    <input
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      placeholder="Add interest (e.g. music, cricket, anime)..."
                      maxLength={24}
                      className="flex-1 bg-white/5 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-muted/70 outline-none focus:border-cyan"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl bg-primary/35 border border-purple-400/50 text-xs font-bold text-white hover:bg-primary/50"
                    >
                      Add
                    </button>
                  </form>

                  {interests.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {interests.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleInterest(tag)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan/20 border border-cyan/50 text-[11px] font-semibold text-cyan"
                        >
                          #{tag} <X className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {POPULAR_INTERESTS.filter((t) => !interests.includes(t)).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleInterest(tag)}
                        className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] text-muted hover:text-white transition"
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Floating Azar-Style Pill Control Dock (mobile-first responsive) */}
            <div
              className="relative z-30 space-y-2.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Mobile-only Video / Text toggle */}
              <div className="md:hidden grid grid-cols-2 gap-1 p-1 rounded-full bg-black/55 border border-white/15 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setMode('video')}
                  className={`py-2 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                    mode === 'video' ? 'bg-blue-gradient text-white shadow-neon-blue' : 'text-muted'
                  }`}
                >
                  <Video className="w-3.5 h-3.5" /> Video
                </button>
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`py-2 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                    mode === 'text' ? 'bg-cta-gradient text-white shadow-neon-purple' : 'text-muted'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Text
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2.5">
                {/* Gender Filter Pill */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(openMenu === 'gender' ? null : 'gender')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-3 rounded-full bg-black/60 hover:bg-black/75 border border-white/20 backdrop-blur-md text-xs sm:text-sm font-bold text-white transition"
                  >
                    <span className="text-pink-400">♀</span>
                    <span className="text-cyan -ml-1.5">♂</span>
                    <span className="truncate">{genderLabel}</span>
                    <ChevronDown className="w-4 h-4 text-muted shrink-0" />
                  </button>

                  {openMenu === 'gender' && (
                    <>
                      <div
                        className="sm:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
                        onClick={() => setOpenMenu(null)}
                      />
                      <div className="fixed sm:absolute bottom-0 sm:bottom-full inset-x-0 sm:inset-x-auto sm:left-0 sm:mb-2 z-50 w-full sm:w-60 rounded-t-3xl sm:rounded-2xl bg-[#10152D] border border-white/15 shadow-2xl p-4 sm:p-2 pb-safe sm:pb-2 space-y-1.5">
                        <p className="sm:hidden text-sm font-extrabold text-white mb-2 px-1">
                          Select Match Filter
                        </p>
                        {[
                          { id: 'random' as const, label: 'Random (Both)', note: '100% Free Forever' },
                          { id: 'only_girls' as const, label: '♀ Only Girls', note: '2 free trials, then Pro' },
                          { id: 'only_boys' as const, label: '♂ Only Boys', note: '2 free trials, then Pro' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setPreference(opt.id);
                              setOpenMenu(null);
                            }}
                            className={`w-full text-left px-3.5 py-3 sm:py-2.5 rounded-xl flex items-center justify-between transition ${
                              preference === opt.id
                                ? 'bg-primary/25 text-white border border-cyan/40'
                                : 'hover:bg-white/5 text-white/85'
                            }`}
                          >
                            <div>
                              <p className="text-sm sm:text-xs font-bold">{opt.label}</p>
                              <p className="text-[11px] sm:text-[10px] text-muted">{opt.note}</p>
                            </div>
                            {preference === opt.id && <Check className="w-4 h-4 text-cyan" />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Country Filter Pill */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(openMenu === 'country' ? null : 'country')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-3 rounded-full bg-black/60 hover:bg-black/75 border border-white/20 backdrop-blur-md text-xs sm:text-sm font-bold text-white transition"
                  >
                    <Globe className="w-4 h-4 text-success shrink-0" />
                    <span className="max-w-[92px] truncate">{countryLabel}</span>
                    <ChevronDown className="w-4 h-4 text-muted shrink-0" />
                  </button>

                  {openMenu === 'country' && (
                    <>
                      <div
                        className="sm:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
                        onClick={() => setOpenMenu(null)}
                      />
                      <div className="fixed sm:absolute bottom-0 sm:bottom-full inset-x-0 sm:inset-x-auto sm:left-0 sm:mb-2 z-50 w-full sm:w-56 max-h-[60dvh] sm:max-h-60 overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#10152D] border border-white/15 shadow-2xl p-4 sm:p-2 pb-safe sm:pb-2 space-y-1">
                        <p className="sm:hidden text-sm font-extrabold text-white mb-2 px-1">
                          Select Country
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setCountry('GLOBAL');
                            setOpenMenu(null);
                          }}
                          className={`w-full text-left px-3.5 py-2.5 sm:py-2 rounded-xl text-sm sm:text-xs font-semibold flex items-center justify-between ${
                            country === 'GLOBAL' ? 'bg-cyan/20 text-cyan' : 'hover:bg-white/5'
                          }`}
                        >
                          🌍 Global (Any)
                          {country === 'GLOBAL' && <Check className="w-3.5 h-3.5" />}
                        </button>
                        {COUNTRIES.map((c) => (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => {
                              setCountry(c.code);
                              setOpenMenu(null);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 sm:py-2 rounded-xl text-sm sm:text-xs font-medium flex items-center justify-between ${
                              country === c.code ? 'bg-cyan/20 text-cyan' : 'hover:bg-white/5 text-white/85'
                            }`}
                          >
                            {c.name}
                            {country === c.code && <Check className="w-3.5 h-3.5" />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Primary Azar White Pill CTA */}
              <button
                type="button"
                onClick={() => handleStartMatch()}
                className="w-full sm:w-auto sm:flex-1 sm:min-w-[180px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 sm:py-3 rounded-full bg-white text-[#060818] font-extrabold text-sm shadow-[0_0_28px_rgba(0,212,255,0.35)] hover:bg-gradient-to-r hover:from-cyan hover:to-white transition active:scale-[0.98]"
              >
                {mode === 'video' ? (
                  <Video className="w-4.5 h-4.5" />
                ) : (
                  <MessageCircle className="w-4.5 h-4.5" />
                )}
                Start {mode === 'video' ? 'Video' : 'Text'} Chat
              </button>
            </div>
          </div>

          {/* RIGHT: Azar-Style 3-Column Staggered Masonry Discovery Wall (Honest Illustrative Topic Cards) */}
          <div className="lg:col-span-6 relative overflow-hidden rounded-[28px] p-1">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 h-full">
              {VIBE_CARDS.map((col, colIdx) => (
                <div
                  key={colIdx}
                  className={`flex flex-col gap-3.5 ${
                    colIdx === 1 ? 'sm:-mt-4' : ''
                  } ${colIdx === 2 ? 'hidden sm:flex' : ''}`}
                >
                  {col.map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.title}
                        type="button"
                        onClick={() => handleStartMatch(mode, card.tag)}
                        className={`relative rounded-3xl ${card.height} p-4 flex flex-col justify-between text-left border ${card.border} bg-gradient-to-br ${card.gradient} overflow-hidden group hover:scale-[1.02] hover:shadow-neon-blue transition duration-300`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/50 backdrop-blur text-[10px] font-bold text-white/95 uppercase tracking-wide">
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan" />
                            #{card.tag}
                          </span>
                          <div className="w-8 h-8 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center text-white group-hover:bg-white group-hover:text-[#060818] transition">
                            <Icon className="w-4 h-4" />
                          </div>
                        </div>

                        <div className="relative z-10">
                          <p className="text-[11px] font-medium text-white/75">{card.region}</p>
                          <p className="text-base sm:text-lg font-extrabold text-white leading-snug">
                            {card.title}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan mt-1 opacity-0 group-hover:opacity-100 transition">
                            Join room →
                          </span>
                        </div>

                        <Icon className="w-28 h-28 text-white/[0.06] absolute -right-4 -bottom-4 pointer-events-none" />
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <p className="text-[10px] text-muted/70 text-right mt-2 pr-2">
              Topic discovery cards are illustrative — click any card to match with real adults (18+).
            </p>
          </div>
        </div>
      </section>

      {/* Omegle + Azar Superpowers */}
      <section id="features" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl sm:text-4xl font-extrabold">
            Azar Polish. <span className="text-cyan">Omegle Simplicity.</span>
          </h2>
          <p className="text-muted mt-2 text-sm sm:text-base">
            Fast, lightweight, and privacy-first — built for real spontaneous conversations.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: <Hash className="w-6 h-6 text-cyan" />,
              title: 'Interest Tag Matching',
              desc: 'Add tags like music, gaming, or coding — classic Omegle discovery with modern polish.',
            },
            {
              icon: <Wand2 className="w-6 h-6 text-pink-300" />,
              title: 'Live Camera Filter Studio',
              desc: 'Preview your camera locally and switch between Natural, Vibrant, Golden, Neon, and Noir filters.',
            },
            {
              icon: <Shuffle className="w-6 h-6 text-purple-300" />,
              title: 'Instant Skip (Esc)',
              desc: 'Jump to the next stranger seamlessly with a single tap or press Esc during video calls.',
            },
            {
              icon: <Video className="w-6 h-6 text-blue-300" />,
              title: 'P2P WebRTC Video',
              desc: 'Direct browser-to-browser media with STUN/TURN fallback, PiP, fullscreen, and mute/flip controls.',
            },
            {
              icon: <Lock className="w-6 h-6 text-orange" />,
              title: 'Ephemeral Text Chat',
              desc: 'Upgrade from text to video call with one invite. Private chats are not stored permanently by default.',
            },
            {
              icon: <ShieldCheck className="w-6 h-6 text-success" />,
              title: 'Free Report & Block',
              desc: 'One-tap reporting, blocking, and immediate disconnect are always free for every user.',
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-3xl p-6 bg-surface/65 border border-white/10 hover:border-cyan/35 transition"
            >
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                {f.icon}
              </div>
              <h3 className="text-lg font-bold text-white mb-1.5">{f.title}</h3>
              <p className="text-sm text-muted">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Transparent INR Pricing (NO fake discounts) */}
      <section id="pricing" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl sm:text-4xl font-extrabold">Simple, Transparent Pricing</h2>
          <p className="text-muted mt-2 text-sm sm:text-base">
            Random chat is always free. Upgrade only if you want unlimited Only Girls &amp; Only Boys
            matching. No auto-renewal.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map((p) => (
            <div
              key={p.slug}
              className={`rounded-3xl p-6 flex flex-col justify-between relative ${
                p.recommended
                  ? 'glass-card-purple border-2 border-cyan shadow-neon-blue'
                  : 'glass-panel border border-white/10'
              }`}
            >
              {p.recommended && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-blue-gradient text-[11px] font-bold text-white shadow-neon-blue">
                  Recommended
                </span>
              )}
              <div>
                <h3 className="text-lg font-bold text-white">{p.name}</h3>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-white">
                    {formatInr(p.priceInr)}
                  </span>
                  <span className="text-xs text-muted">/ {p.durationLabel}</span>
                </div>
                <p className="text-xs text-muted mt-2">{p.description}</p>
                <ul className="mt-5 space-y-2.5 text-sm text-white/90">
                  {p.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-cyan shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to={p.priceInr === 0 ? '/signup' : `/checkout/${p.slug}`}
                className={`mt-6 w-full ${p.recommended ? 'btn-blue-gradient' : 'btn-glass'}`}
              >
                {p.priceInr === 0 ? 'Start Free' : 'Choose Plan'}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Safety */}
      <section id="safety" className="py-16 px-4 sm:px-6 max-w-5xl mx-auto">
        <div className="glass-card-blue rounded-3xl p-7 sm:p-10">
          <div className="flex items-center gap-3 mb-4">
            <ShieldCheck className="w-7 h-7 text-cyan" />
            <h2 className="text-2xl sm:text-3xl font-extrabold">Community Safety Guidelines</h2>
          </div>
          <p className="text-sm text-muted mb-5">
            OmniLiveIn is strictly for adults (18+). We rely on user reporting, blocking, and human
            moderation review. Automated AI moderation is not active unless explicitly configured.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-white/90">
            {[
              'Treat everyone with respect; zero tolerance for harassment or hate speech.',
              'Never share private contact details, passwords, or financial information.',
              'Nudity, explicit sexual content, and illegal behavior are strictly prohibited.',
              'Use Report & Block immediately if anyone makes you uncomfortable.',
            ].map((rule) => (
              <div key={rule} className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                {rule}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 px-4 sm:px-6 max-w-4xl mx-auto">
        <h2 className="text-3xl font-extrabold text-center mb-10">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {FAQS.map((item, idx) => (
            <div key={item.q} className="glass-panel rounded-2xl overflow-hidden">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-white"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-5 h-5 text-cyan shrink-0 transition ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx && <div className="px-5 pb-4 text-sm text-muted">{item.a}</div>}
            </div>
          ))}
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="py-16 px-4 sm:px-6 max-w-3xl mx-auto">
        <div className="glass-card-purple rounded-3xl p-7 sm:p-9">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center">Contact Support</h2>
          <p className="text-sm text-muted text-center mt-1 mb-6">
            Have a billing, safety, or technical question? Send us a ticket.
          </p>
          <form onSubmit={handleContact} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                required
                placeholder="Your name"
                value={contact.name}
                onChange={(e) => setContact({ ...contact, name: e.target.value })}
                className="omni-input"
              />
              <input
                required
                type="email"
                placeholder="Your email"
                value={contact.email}
                onChange={(e) => setContact({ ...contact, email: e.target.value })}
                className="omni-input"
              />
            </div>
            <input
              required
              placeholder="Subject"
              value={contact.subject}
              onChange={(e) => setContact({ ...contact, subject: e.target.value })}
              className="omni-input"
            />
            <textarea
              required
              rows={4}
              minLength={10}
              placeholder="How can we help?"
              value={contact.message}
              onChange={(e) => setContact({ ...contact, message: e.target.value })}
              className="omni-input resize-none"
            />
            <button type="submit" disabled={sendingTicket} className="btn-primary-gradient w-full">
              {sendingTicket ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-10 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <OmniLiveInLogo size="sm" linkTo="/" />
          <div className="flex flex-wrap justify-center gap-5 text-xs text-muted">
            <Link to="/terms" className="hover:text-white transition">
              Terms &amp; Conditions
            </Link>
            <Link to="/privacy" className="hover:text-white transition">
              Privacy Policy
            </Link>
            <Link to="/guidelines" className="hover:text-white transition">
              Community Guidelines
            </Link>
            <Link to="/refund-policy" className="hover:text-white transition">
              Refund &amp; Cancellation Policy
            </Link>
          </div>
          <p className="text-xs text-muted inline-flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-cyan" />© {new Date().getFullYear()} OmniLiveIn. 18+
            Adults Only.
          </p>
        </div>
      </footer>
    </div>
  );
}
