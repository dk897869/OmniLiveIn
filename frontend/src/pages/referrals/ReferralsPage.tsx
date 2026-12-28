import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Gift,
  Share2,
  Users,
  Video,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  useApplyReferralMutation,
  useGetReferralSummaryQuery,
} from '../../redux/api';
import { SkeletonCard } from '../../components/LoadingState';
import { formatDuration, getErrorMessage } from '../../utils/format';

export default function ReferralsPage() {
  const { data, isLoading, refetch } = useGetReferralSummaryQuery();
  const [applyReferral, { isLoading: applying }] = useApplyReferralMutation();
  const [refInput, setRefInput] = useState('');
  const [copied, setCopied] = useState(false);

  const summary = data?.data;
  if (isLoading || !summary) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  const shareUrl = `${window.location.origin}/signup?ref=${encodeURIComponent(summary.code)}`;
  const pct = Math.min(100, (summary.referralCount / summary.milestoneTarget) * 100);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success('Referral link copied!');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Copy failed — please copy manually');
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join OmniLiveIn!',
          text: `Join OmniLiveIn using my referral link (code: ${summary.code})!`,
          url: shareUrl,
        });
      } catch {
        // cancelled
      }
    } else {
      void handleCopy();
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await applyReferral({ code: refInput.trim() }).unwrap();
      toast.success(res.message || 'Referral applied!');
      setRefInput('');
      void refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Hero Banner */}
      <div className="glass-card-purple rounded-3xl p-5 sm:p-6 border border-accent/40 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 w-12 h-12 rounded-2xl bg-gradient-to-br from-accent/30 to-primary/30 border border-accent/50 flex items-center justify-center text-pink-200 shrink-0">
              <Gift className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white">
                Refer Friends, Get Free Video Calls
              </h1>
              <p className="text-xs sm:text-sm text-muted mt-0.5">
                Invite friends &amp; unlock free Male and Female video call passes
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-accent/20 border border-accent/45 text-xs font-bold text-pink-200">
            {summary.referralCount} / {summary.milestoneTarget} Friends
          </span>
        </div>

        {/* Reward Tiers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-1">
            <p className="text-xs font-bold text-cyan uppercase tracking-wider">Per 1 Friend</p>
            <p className="text-base font-extrabold text-white">
              1 Male + 1 Female Video Call
            </p>
            <p className="text-xs text-muted">Each free video call pass lasts 1 minute (60s).</p>
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-amber-500/15 to-accent/15 border border-amber-400/40 p-4 space-y-1">
            <p className="text-xs font-bold text-amber-300 uppercase tracking-wider">
              3 Friends Milestone
            </p>
            <p className="text-base font-extrabold text-white">
              +5 Minutes Free Video Call
            </p>
            <p className="text-xs text-muted">
              Bonus 5-minute Male or Female video call pass unlocked automatically!
            </p>
          </div>
        </div>

        {/* Progress bar */}
        <div>
          <div className="h-3 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent via-primary to-cyan transition-all duration-500"
              style={{ width: `${Math.max(pct, 5)}%` }}
            />
          </div>
          <p className="text-[11px] text-muted mt-1.5">
            {summary.milestone3Unlocked
              ? '3-friend 5-minute bonus pass unlocked! You still earn 1 Male + 1 Female 1-min pass for every extra friend.'
              : `${Math.max(0, 3 - summary.referralCount)} more friend(s) to unlock your 5-minute free video call pass!`}
          </p>
        </div>

        {/* Shareable Link */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 flex items-center justify-between gap-2 rounded-xl bg-[#0a0f25] border border-white/15 px-3.5 py-2.5">
            <span className="font-mono font-extrabold text-cyan tracking-wider text-sm">
              {summary.code}
            </span>
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-cyan"
            >
              {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
          </div>
          <button onClick={handleShare} className="btn-primary-gradient py-2.5 px-5 text-xs">
            <Share2 className="w-4 h-4" /> Share Invite
          </button>
        </div>
      </div>

      {/* Available Free Passes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 border border-cyan/30">
          <div>
            <p className="text-xs text-muted">Male Video (1 min)</p>
            <p className="text-2xl font-extrabold text-cyan mt-1">
              {summary.available.maleOneMinPasses} <span className="text-xs font-medium text-muted">passes</span>
            </p>
          </div>
          <Link to="/searching?mode=video&preference=only_boys" className="btn-glass py-2 text-xs">
            <Video className="w-3.5 h-3.5 text-cyan" /> Start Only Boys
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 border border-pink-400/30">
          <div>
            <p className="text-xs text-muted">Female Video (1 min)</p>
            <p className="text-2xl font-extrabold text-pink-300 mt-1">
              {summary.available.femaleOneMinPasses} <span className="text-xs font-medium text-muted">passes</span>
            </p>
          </div>
          <Link to="/searching?mode=video&preference=only_girls" className="btn-glass py-2 text-xs">
            <Video className="w-3.5 h-3.5 text-pink-300" /> Start Only Girls
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 border border-amber-400/40">
          <div>
            <p className="text-xs text-muted">5-Min Bonus Pass</p>
            <p className="text-2xl font-extrabold text-amber-300 mt-1">
              {summary.available.fiveMinAnyPasses} <span className="text-xs font-medium text-muted">passes</span>
            </p>
          </div>
          <Link to="/pricing" className="btn-glass py-2 text-xs">
            <Crown className="w-3.5 h-3.5 text-amber-300" /> Or Go Unlimited
          </Link>
        </div>
      </div>

      {/* Apply friend's code */}
      {!summary.hasUsedReferral && (
        <form onSubmit={handleApply} className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row gap-2.5">
          <input
            value={refInput}
            onChange={(e) => setRefInput(e.target.value.toUpperCase())}
            placeholder="Have a friend's referral code? Enter it here"
            maxLength={20}
            className="flex-1 omni-input py-2.5 text-xs font-mono uppercase"
          />
          <button
            type="submit"
            disabled={applying || refInput.trim().length < 4}
            className="btn-blue-gradient py-2.5 px-5 text-xs"
          >
            <Users className="w-4 h-4" /> Apply Code
          </button>
        </form>
      )}

      {/* Pass history */}
      <div className="glass-panel rounded-3xl p-5 space-y-3">
        <h2 className="text-base font-extrabold text-white flex items-center gap-2">
          <Clock className="w-4 h-4 text-cyan" /> Referral Passes History
        </h2>
        {summary.passes.length ? (
          <div className="divide-y divide-white/5">
            {summary.passes.map((p) => (
              <div key={p.passId} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-white">
                    {p.preference === 'only_boys'
                      ? 'Male Video Call Pass'
                      : p.preference === 'only_girls'
                        ? 'Female Video Call Pass'
                        : 'Any Gender Bonus Pass'}{' '}
                    ({formatDuration(p.durationSeconds)})
                  </p>
                  <p className="text-[11px] text-muted">
                    {p.source === 'referral_3' ? '3-friend milestone' : '1-friend referral'} •{' '}
                    {new Date(p.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    p.used
                      ? 'bg-white/10 text-muted'
                      : 'bg-success/15 text-success border border-success/40'
                  }`}
                >
                  {p.used ? 'Used' : 'Available'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted text-center py-4">
            No referral passes yet. Share your link to earn free Male &amp; Female video calls!
          </p>
        )}
      </div>
    </div>
  );
}
