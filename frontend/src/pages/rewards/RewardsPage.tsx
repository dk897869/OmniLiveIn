import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Gift,
  Share2,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  useApplyReferralMutation,
  useClaimCheckInMutation,
  useClaimTaskMutation,
  useGetCoinSummaryQuery,
  useUnlockGenderFilterWithCoinsMutation,
} from '../../redux/api';
import { SkeletonCard } from '../../components/LoadingState';
import { getErrorMessage } from '../../utils/format';

export default function RewardsPage() {
  const { data, isLoading, refetch } = useGetCoinSummaryQuery();
  const [claimCheckIn, { isLoading: checkingIn }] = useClaimCheckInMutation();
  const [claimTask] = useClaimTaskMutation();
  const [applyReferral, { isLoading: applyingRef }] = useApplyReferralMutation();
  const [unlockFilter, { isLoading: unlocking }] = useUnlockGenderFilterWithCoinsMutation();

  const [refInput, setRefInput] = useState('');
  const [copied, setCopied] = useState(false);

  const summary = data?.data;
  if (isLoading || !summary) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  const shareUrl = `${window.location.origin}/signup?ref=${encodeURIComponent(summary.referral.code)}`;
  const refPct = Math.min(100, (summary.referral.count / summary.referral.milestoneTarget) * 100);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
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
          title: 'Join OmniLiveIn & get 50 free coins!',
          text: `Use my code ${summary.referral.code} on OmniLiveIn and get 50 free joining bonus coins!`,
          url: shareUrl,
        });
      } catch {
        // user cancelled share
      }
    } else {
      void handleCopy(shareUrl);
    }
  };

  const handleCheckIn = async () => {
    try {
      const res = await claimCheckIn().unwrap();
      toast.success(`Day ${res.data.day} claimed: +${res.data.rewardCoins} coins!`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleClaimTask = async (taskId: string) => {
    try {
      const res = await claimTask(taskId).unwrap();
      toast.success(`+${res.data.coinsEarned} coins added to your wallet!`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleApplyRef = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await applyReferral({ code: refInput.trim() }).unwrap();
      toast.success('Referral code applied! Your friend earned +50 coins.');
      setRefInput('');
      void refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleUnlockFilter = async () => {
    try {
      const res = await unlockFilter().unwrap();
      toast.success(
        `Unlocked! You now have ${res.data.remainingGenderFilterMatches} gender-filter matches.`
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Coin Wallet Hero */}
      <div className="glass-card-purple rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-amber-400/40">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/30 to-orange/25 border border-amber-300/50 flex items-center justify-center text-amber-300 shrink-0 shadow-[0_0_24px_rgba(251,191,36,0.25)]">
            <Coins className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-semibold text-amber-200 uppercase tracking-wider">
              OmniLiveIn Coin Wallet
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
              {summary.coinBalance.toLocaleString()}{' '}
              <span className="text-lg font-bold text-amber-300">Coins</span>
            </h1>
            <p className="text-xs text-muted mt-0.5">
              1 Coin = ₹1 value toward plans • First-time joining bonus: +{summary.welcomeBonusCoins} coins
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
          <button
            onClick={handleUnlockFilter}
            disabled={unlocking || summary.coinBalance < summary.genderFilterCoinCost}
            className="btn-blue-gradient py-2.5 px-4 text-xs"
          >
            <Video className="w-4 h-4" />
            Unlock 1 Filter ({summary.genderFilterCoinCost} coins)
          </button>
          <Link to="/pricing" className="btn-primary-gradient py-2.5 px-4 text-xs">
            <Crown className="w-4 h-4" />
            Buy Plan with Coins
          </Link>
        </div>
      </div>

      {/* 7-Day Daily Check-In (1–20 Coins) */}
      <div className="glass-card-blue rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarCheck className="w-5 h-5 text-cyan" />
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                7-Day Daily Check-In
              </h2>
              <p className="text-xs text-muted">
                Earn between 1–20 coins daily • Current streak: {summary.checkIn.streak} / 7 days
              </p>
            </div>
          </div>
          <button
            onClick={handleCheckIn}
            disabled={checkingIn || summary.checkIn.claimedToday}
            className="btn-blue-gradient py-2 px-4 text-xs"
          >
            {summary.checkIn.claimedToday
              ? 'Claimed Today ✓'
              : checkingIn
                ? 'Claiming...'
                : `Claim Day ${summary.checkIn.nextDay}`}
          </button>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {summary.checkIn.rewards.map((coins, idx) => {
            const day = idx + 1;
            const done = day <= summary.checkIn.streak;
            const isNext = !summary.checkIn.claimedToday && day === summary.checkIn.nextDay;
            return (
              <div
                key={day}
                className={`rounded-2xl p-2.5 sm:p-3 text-center border transition ${
                  done
                    ? 'bg-success/15 border-success/50 text-success'
                    : isNext
                      ? 'bg-cyan/20 border-cyan text-white shadow-neon-blue'
                      : 'bg-white/5 border-white/10 text-muted'
                }`}
              >
                <p className="text-[10px] font-bold uppercase">Day {day}</p>
                <p className="text-base sm:text-lg font-extrabold text-amber-300 mt-1">+{coins}</p>
                <p className="text-[10px]">{done ? '✓' : 'coins'}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Referral Program (50 coins/friend • 10 friends = 750 total coins!) */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4 border border-accent/35">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-pink-300" />
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                Refer Friends &amp; Earn Up to 750 Coins
              </h2>
              <p className="text-xs text-muted">
                <strong>50 coins</strong> per friend • Invite <strong>10 friends</strong> for{' '}
                <strong>750 total coins</strong> (500 + 250 milestone bonus!)
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-accent/20 border border-accent/45 text-xs font-bold text-pink-200">
            {summary.referral.count} / {summary.referral.milestoneTarget} Friends
          </span>
        </div>

        {/* Milestone Progress Bar */}
        <div>
          <div className="h-3 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent via-primary to-cyan transition-all duration-500"
              style={{ width: `${Math.max(refPct, 4)}%` }}
            />
          </div>
          <p className="text-[11px] text-muted mt-1.5">
            {summary.referral.milestoneClaimed
              ? '10-friend milestone unlocked (+250 bonus coins credited)!'
              : `${Math.max(0, 10 - summary.referral.count)} more friend(s) to unlock +250 bonus coins (750 total).`}
          </p>
        </div>

        {/* Shareable Code & Link */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 flex items-center justify-between gap-2 rounded-xl bg-[#0a0f25] border border-white/15 px-3.5 py-2.5">
            <span className="font-mono font-extrabold text-cyan tracking-wider text-sm">
              {summary.referral.code}
            </span>
            <button
              onClick={() => handleCopy(shareUrl)}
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

        {/* Apply friend's referral code if not yet used */}
        {!summary.referral.hasUsedReferral && (
          <form onSubmit={handleApplyRef} className="flex flex-col sm:flex-row gap-2 pt-1">
            <input
              value={refInput}
              onChange={(e) => setRefInput(e.target.value.toUpperCase())}
              placeholder="Have a friend's referral code?"
              maxLength={20}
              className="flex-1 omni-input py-2 text-xs font-mono uppercase"
            />
            <button
              type="submit"
              disabled={applyingRef || refInput.trim().length < 4}
              className="btn-glass py-2 px-4 text-xs"
            >
              Apply Code
            </button>
          </form>
        )}
      </div>

      {/* Tasks to Earn Coins */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Gift className="w-5 h-5 text-amber-300" />
          <h2 className="text-base sm:text-lg font-extrabold text-white">Tasks to Earn Coins</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {summary.tasks.map((task) => (
            <div
              key={task.id}
              className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-white flex items-center gap-1.5">
                  {task.title}
                  {task.claimed && <CheckCircle2 className="w-4 h-4 text-success shrink-0" />}
                </p>
                <p className="text-xs text-muted mt-0.5">{task.description}</p>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 mt-1">
                  <Sparkles className="w-3 h-3" /> +{task.coins} coins
                </span>
              </div>
              <div className="shrink-0">
                {task.claimed ? (
                  <span className="px-3 py-1.5 rounded-xl bg-success/15 text-success text-xs font-bold">
                    Claimed
                  </span>
                ) : task.autoCredited ? (
                  <button
                    onClick={handleShare}
                    className="btn-glass py-1.5 px-3 text-xs"
                  >
                    Invite
                  </button>
                ) : task.completed ? (
                  <button
                    onClick={() => handleClaimTask(task.id)}
                    className="btn-blue-gradient py-1.5 px-3.5 text-xs"
                  >
                    Claim
                  </button>
                ) : (
                  <Link to={task.href} className="btn-glass py-1.5 px-3 text-xs">
                    Go →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Coin Transaction Ledger */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6">
        <h2 className="text-base font-extrabold text-white mb-3">Coin History</h2>
        {summary.transactions.length ? (
          <div className="divide-y divide-white/5">
            {summary.transactions.map((tx) => (
              <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-white truncate">
                    {tx.description}
                  </p>
                  <p className="text-[11px] text-muted">
                    {new Date(tx.createdAt).toLocaleString()} • Balance: {tx.balanceAfter}
                  </p>
                </div>
                <span
                  className={`text-sm font-extrabold shrink-0 ${
                    tx.amount >= 0 ? 'text-success' : 'text-red-300'
                  }`}
                >
                  {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted text-center py-4">No coin activity yet.</p>
        )}
      </div>
    </div>
  );
}
