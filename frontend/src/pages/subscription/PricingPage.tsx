import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Crown, Lock, ShieldCheck, Shuffle, Sparkles, Zap } from 'lucide-react';
import { useGetPlansQuery } from '../../redux/api';
import { formatInr } from '../../utils/format';

export default function PricingPage() {
  const { data } = useGetPlansQuery();
  const navigate = useNavigate();
  const [selectedSlug, setSelectedSlug] = useState<'weekly' | 'monthly' | 'quarterly'>('monthly');

  const paidPlans = (data?.data.plans ?? []).filter((p) => p.allowsGenderFilter);
  const fallbackPaid = [
    {
      id: 'weekly',
      slug: 'weekly' as const,
      name: 'Weekly Premium',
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
      slug: 'monthly' as const,
      name: 'Monthly Premium',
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
      slug: 'quarterly' as const,
      name: 'Quarterly Premium',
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

  const plans = paidPlans.length > 0 ? paidPlans : fallbackPaid;
  const activePlan = plans.find((p) => p.slug === selectedSlug) ?? plans[1] ?? plans[0];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header matching reference #6 */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-bold">
          <Crown className="w-4 h-4" /> Unlock Premium
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
          Unlock <span className="text-cyan">Premium</span>
        </h1>
        <p className="text-sm text-muted max-w-xl mx-auto">
          Get unlimited Only Girls and Only Boys matching across text & video chat. Random chat
          remains 100% free forever.
        </p>
      </div>

      {/* Trial Quota Banner matching reference #6 */}
      <div className="glass-card-blue rounded-3xl p-5 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-girl-card border border-pink-400/40 p-4 flex items-center gap-3.5">
            <span className="text-3xl font-bold text-pink-200">♀</span>
            <div>
              <p className="font-bold text-white">Only Girls</p>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-secondary/40 text-[11px] font-semibold text-white">
                {data?.data.freeGenderFilterMatches ?? 2} Free Trial Matches
              </span>
            </div>
          </div>
          <div className="rounded-2xl bg-boy-card border border-cyan/40 p-4 flex items-center gap-3.5">
            <span className="text-3xl font-bold text-cyan">♂</span>
            <div>
              <p className="font-bold text-white">Only Boys</p>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-secondary/40 text-[11px] font-semibold text-white">
                {data?.data.freeGenderFilterMatches ?? 2} Free Trial Matches
              </span>
            </div>
          </div>
        </div>
        <p className="text-center text-xs text-muted mt-3">
          Shared trial quota of {data?.data.freeGenderFilterMatches ?? 2} successful gender-filter
          matches per account. Credits are deducted only when a partner is matched.
        </p>
      </div>

      {/* Benefit Icons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        {[
          { icon: <Zap className="w-5 h-5 text-cyan" />, label: 'Unlimited Random Chat' },
          { icon: <Sparkles className="w-5 h-5 text-pink-300" />, label: 'Gender Filters' },
          { icon: <ShieldCheck className="w-5 h-5 text-success" />, label: 'No Auto-Renewal' },
          { icon: <Lock className="w-5 h-5 text-purple-300" />, label: 'Razorpay Verified' },
        ].map((b) => (
          <div key={b.label} className="glass-panel rounded-2xl p-3.5 flex flex-col items-center gap-2">
            {b.icon}
            <span className="text-xs font-medium text-white/90">{b.label}</span>
          </div>
        ))}
      </div>

      {/* Plan Cards — EXACT INR prices, NO fake discount percentages or fake original prices! */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((p) => {
          const isSelected = selectedSlug === p.slug;
          return (
            <button
              key={p.slug}
              type="button"
              onClick={() => setSelectedSlug(p.slug as 'weekly' | 'monthly' | 'quarterly')}
              className={`text-left rounded-3xl p-6 relative transition flex flex-col justify-between ${
                isSelected
                  ? 'glass-card-purple border-2 border-cyan shadow-neon-blue scale-[1.01]'
                  : 'glass-panel border border-white/15 hover:border-white/35'
              }`}
            >
              {p.recommended && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-blue-gradient text-[11px] font-bold text-white shadow-neon-blue inline-flex items-center gap-1">
                  <Crown className="w-3 h-3" /> Recommended
                </span>
              )}
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">{p.name}</span>
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      isSelected ? 'border-cyan bg-cyan text-[#060818]' : 'border-white/30'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-white">{formatInr(p.priceInr)}</span>
                  <span className="text-xs text-muted">/ {p.durationLabel}</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-xs sm:text-sm text-white/90">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-cyan shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </button>
          );
        })}
      </div>

      {/* Continue to Pay CTA */}
      <div className="max-w-lg mx-auto space-y-3 text-center">
        <button
          onClick={() => navigate(`/checkout/${selectedSlug}`)}
          className="btn-blue-gradient w-full py-4 text-base rounded-full shadow-neon-blue"
        >
          <Lock className="w-4.5 h-4.5" />
          Continue to Pay {formatInr(activePlan.priceInr)}
        </button>

        <div className="flex items-center justify-center gap-3 text-[11px] text-muted">
          <span>UPI</span>
          <span>•</span>
          <span>Credit / Debit Card</span>
          <span>•</span>
          <span>Net Banking</span>
          <span>•</span>
          <span>Wallets</span>
        </div>

        <Link
          to="/searching?mode=video&preference=random"
          className="inline-flex items-center gap-2 text-xs text-cyan hover:underline pt-1"
        >
          <Shuffle className="w-3.5 h-3.5" /> Or continue with Free Random Chat (always unlimited)
        </Link>
      </div>
    </div>
  );
}
