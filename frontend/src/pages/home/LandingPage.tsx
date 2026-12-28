import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  Crown,
  Globe,
  Lock,
  MessageCircle,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Video,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { OmniLiveInLogo } from '../../components/OmniLiveInLogo';
import { useCreateSupportTicketMutation, useGetPlansQuery } from '../../redux/api';
import { formatInr, getErrorMessage } from '../../utils/format';

const FAQS = [
  {
    q: 'Is random chat really free on OmniLiveIn?',
    a: 'Yes. Random text and video matching is 100% free and unlimited forever, even if you never purchase a subscription.',
  },
  {
    q: 'How do the Only Girls and Only Boys filters work?',
    a: 'Every eligible verified adult account receives 2 free gender-filter trial matches. A trial credit is only deducted when a match is actually established — never while searching. After 2 matches, you can upgrade to Premium or continue free random chat anytime.',
  },
  {
    q: 'Do Premium subscriptions auto-renew?',
    a: 'No. OmniLiveIn does not auto-renew or charge you again without your explicit authorization. When your plan expires, you seamlessly keep unlimited free random chat.',
  },
  {
    q: 'Are my private conversations or video calls recorded?',
    a: 'No. Video and audio flow directly peer-to-peer between browsers using WebRTC (with TURN relay fallback when needed). Private text messages are ephemeral and not stored permanently by default.',
  },
  {
    q: 'Who is allowed to use OmniLiveIn?',
    a: 'OmniLiveIn is strictly restricted to adults aged 18 and above who accept our community guidelines and safety terms.',
  },
];

export default function LandingPage() {
  const { data: plansRes } = useGetPlansQuery();
  const [createTicket, { isLoading: sendingTicket }] = useCreateSupportTicketMutation();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contact, setContact] = useState({ name: '', email: '', subject: '', message: '' });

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

  return (
    <div className="min-h-screen nebula-bg text-white">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#060818]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <OmniLiveInLogo size="sm" linkTo="/" />

          <nav className="hidden md:flex items-center gap-7 text-sm text-muted">
            <a href="#how-it-works" className="hover:text-white transition">
              How It Works
            </a>
            <a href="#features" className="hover:text-white transition">
              Features
            </a>
            <a href="#pricing" className="hover:text-white transition">
              Pricing
            </a>
            <a href="#safety" className="hover:text-white transition">
              Safety
            </a>
            <a href="#faq" className="hover:text-white transition">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link to="/login" className="btn-glass py-2 px-4 text-xs sm:text-sm">
              Log In
            </Link>
            <Link to="/signup" className="btn-primary-gradient py-2 px-4 text-xs sm:text-sm">
              Sign Up
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 text-center lg:text-left">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/15 border border-primary/40 text-xs font-semibold text-purple-200 mb-6">
              <Sparkles className="w-3.5 h-3.5 text-cyan" />
              Adults Only (18+) • Instant Real-Time Connections
            </span>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.08] tracking-tight">
              Meet New People.{' '}
              <span className="bg-gradient-to-r from-cyan via-purple-400 to-accent bg-clip-text text-transparent">
                Make Real Connections.
              </span>
            </h1>

            <p className="mt-5 text-base sm:text-lg text-muted max-w-2xl mx-auto lg:mx-0">
              Connect with people around the world through instant random video and text chats.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row gap-3.5 justify-center lg:justify-start">
              <Link
                to="/searching?mode=text&preference=random"
                className="btn-primary-gradient text-base px-7 py-3.5"
              >
                <MessageCircle className="w-5 h-5" />
                Start Random Chat
              </Link>
              <Link
                to="/searching?mode=video&preference=random"
                className="btn-blue-gradient text-base px-7 py-3.5"
              >
                <Video className="w-5 h-5" />
                Start Video Chat
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-5 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Shuffle className="w-4 h-4 text-cyan" /> Random chat is 100% free
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-success" /> Instant report & block
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-purple-300" /> P2P WebRTC media
              </span>
            </div>
          </div>

          {/* Hero visual mockup card (pure HTML/CSS, fast LCP) */}
          <div className="lg:col-span-5">
            <div className="glass-card-purple rounded-3xl p-5 sm:p-6 border border-cyan/30 shadow-neon-blue">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-success" />
                  <span className="text-xs font-semibold text-white">Video Call Preview</span>
                </div>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 text-cyan">
                  Random Chat — Free
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="aspect-[4/5] rounded-2xl bg-gradient-to-br from-primary/35 to-[#0b1026] border border-cyan/40 p-3 flex flex-col justify-between">
                  <span className="self-start text-[11px] px-2 py-0.5 rounded-full bg-black/45 text-white">
                    ● You
                  </span>
                  <div className="text-center pb-4">
                    <div className="w-12 h-12 mx-auto rounded-full bg-cyan/20 border border-cyan/40 flex items-center justify-center">
                      <Video className="w-6 h-6 text-cyan" />
                    </div>
                  </div>
                </div>
                <div className="aspect-[4/5] rounded-2xl bg-gradient-to-br from-accent/35 to-[#0b1026] border border-accent/40 p-3 flex flex-col justify-between">
                  <span className="self-start text-[11px] px-2 py-0.5 rounded-full bg-black/45 text-white">
                    ● Stranger
                  </span>
                  <div className="text-center pb-4">
                    <div className="w-12 h-12 mx-auto rounded-full bg-accent/20 border border-accent/40 flex items-center justify-center">
                      <Globe className="w-6 h-6 text-pink-300" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2 text-xs text-muted bg-[#080d22]/80 rounded-xl px-4 py-3 border border-white/10">
                <span>&ldquo;2 free gender-filter trial matches included&rdquo;</span>
                <Crown className="w-4 h-4 text-amber-300 shrink-0" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl sm:text-4xl font-extrabold">How It Works</h2>
          <p className="text-muted mt-2 text-sm sm:text-base">
            Start meaningful 1-on-1 conversations in three simple steps.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              title: 'Create Your Adult Account',
              desc: 'Verify you are 18+, confirm your email, and choose your chat preferences.',
            },
            {
              step: '02',
              title: 'Pick Mode & Filter',
              desc: 'Choose free Random Chat or try Only Girls / Only Boys filters with 2 free trial matches.',
            },
            {
              step: '03',
              title: 'Chat, Switch or Video Call',
              desc: 'Talk over ephemeral text or peer-to-peer WebRTC video. Tap Next, Report, or Block anytime.',
            },
          ].map((item) => (
            <div key={item.step} className="glass-card-blue rounded-3xl p-6">
              <span className="text-xs font-extrabold text-cyan tracking-widest">
                STEP {item.step}
              </span>
              <h3 className="text-xl font-bold mt-2 mb-2">{item.title}</h3>
              <p className="text-sm text-muted">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl sm:text-4xl font-extrabold">Built for Speed & Privacy</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: <Video className="w-6 h-6 text-cyan" />,
              title: 'WebRTC Video Calls',
              desc: 'Low-latency peer-to-peer browser video with STUN/TURN fallback and adaptive quality.',
            },
            {
              icon: <Zap className="w-6 h-6 text-orange" />,
              title: 'Real-Time Matchmaking',
              desc: 'Powered by Socket.IO & Redis queues with block checks and repeat-partner avoidance.',
            },
            {
              icon: <Lock className="w-6 h-6 text-purple-300" />,
              title: 'Ephemeral Text Chat',
              desc: 'Private conversations are not stored permanently by default.',
            },
            {
              icon: <ShieldCheck className="w-6 h-6 text-success" />,
              title: 'Safety Controls',
              desc: 'One-tap report, instant block, and immediate session termination are always free.',
            },
          ].map((f) => (
            <div key={f.title} className="glass-panel rounded-2xl p-5">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                {f.icon}
              </div>
              <h3 className="font-bold text-white mb-1.5">{f.title}</h3>
              <p className="text-xs sm:text-sm text-muted">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing Section (Exact INR, NO fake discounts!) */}
      <section id="pricing" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl sm:text-4xl font-extrabold">Simple, Transparent Pricing</h2>
          <p className="text-muted mt-2 text-sm sm:text-base">
            Random chat is always free. Upgrade only if you want unlimited Only Girls & Only Boys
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
                className={`mt-6 w-full ${
                  p.recommended ? 'btn-blue-gradient' : 'btn-glass'
                }`}
              >
                {p.priceInr === 0 ? 'Start Free' : 'Choose Plan'}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Safety Guidelines */}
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
              {openFaq === idx && (
                <div className="px-5 pb-4 text-sm text-muted">{item.a}</div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Contact Section */}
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
              Terms & Conditions
            </Link>
            <Link to="/privacy" className="hover:text-white transition">
              Privacy Policy
            </Link>
            <Link to="/guidelines" className="hover:text-white transition">
              Community Guidelines
            </Link>
            <Link to="/refund-policy" className="hover:text-white transition">
              Refund & Cancellation Policy
            </Link>
          </div>
          <p className="text-xs text-muted">© {new Date().getFullYear()} OmniLiveIn. 18+ Adults Only.</p>
        </div>
      </footer>
    </div>
  );
}
