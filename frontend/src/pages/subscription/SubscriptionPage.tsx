import { Link } from 'react-router-dom';
import { Calendar, Crown, Receipt, Shuffle } from 'lucide-react';
import { useGetMySubscriptionQuery } from '../../redux/api';
import { formatDate, formatInr } from '../../utils/format';
import { SkeletonCard } from '../../components/LoadingState';

export default function SubscriptionPage() {
  const { data, isLoading } = useGetMySubscriptionQuery();
  const sub = data?.data;

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-white">My Subscription</h1>
        <Link to="/payments/history" className="btn-glass py-2 px-3.5 text-xs">
          <Receipt className="w-4 h-4" /> Payment History
        </Link>
      </div>

      {/* Current Status Card */}
      <div className="glass-card-purple rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-muted">Active Plan</p>
              <h2 className="text-xl font-extrabold text-white">
                {sub?.isPremium ? sub.planName : 'Free Plan'}
              </h2>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              sub?.isPremium
                ? 'bg-success/15 border-success/40 text-success'
                : 'bg-white/5 border-white/15 text-muted'
            }`}
          >
            {sub?.isPremium ? 'Active' : 'Free Tier'}
          </span>
        </div>

        {sub?.isPremium && sub.subscription ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm pt-2">
            <div className="rounded-xl bg-white/5 p-3.5">
              <p className="text-xs text-muted">Started</p>
              <p className="font-semibold mt-0.5">{formatDate(sub.subscription.startDate)}</p>
            </div>
            <div className="rounded-xl bg-white/5 p-3.5">
              <p className="text-xs text-muted">Valid Till</p>
              <p className="font-semibold text-cyan mt-0.5">
                {formatDate(sub.subscription.endDate)}
              </p>
            </div>
            <div className="rounded-xl bg-white/5 p-3.5">
              <p className="text-xs text-muted">Auto-Renewal</p>
              <p className="font-semibold mt-0.5">Off</p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-white/5 border border-white/10 p-4 text-sm text-muted">
            {sub?.trial.message ?? '2 of 2 free matches remaining'}. Random chat is always free and
            unlimited.
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/pricing" className="btn-primary-gradient">
            <Crown className="w-4 h-4" /> {sub?.isPremium ? 'Extend Plan' : 'Upgrade to Premium'}
          </Link>
          <Link to="/searching?mode=video&preference=random" className="btn-glass">
            <Shuffle className="w-4 h-4 text-cyan" /> Start Free Random Chat
          </Link>
        </div>
      </div>

      {/* History */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6">
        <h3 className="text-base font-bold mb-4 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-cyan" /> Subscription History
        </h3>
        {sub?.history?.length ? (
          <div className="divide-y divide-white/5 text-sm">
            {sub.history.map((h) => (
              <div key={h.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-white">{h.planName}</p>
                  <p className="text-xs text-muted">
                    {formatDate(h.startDate)} → {formatDate(h.endDate)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-white">{formatInr(h.amountInr)}</p>
                  <span
                    className={`text-[11px] capitalize ${
                      h.status === 'active' ? 'text-success' : 'text-muted'
                    }`}
                  >
                    {h.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted py-4 text-center">No subscription history yet.</p>
        )}
      </div>
    </div>
  );
}
