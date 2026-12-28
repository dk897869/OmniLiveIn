import { useNavigate } from 'react-router-dom';
import { Check, Crown, Shuffle, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { setMatchConfig, setUpgradeModalOpen } from '../redux/chatSlice';

export function UpgradeModal() {
  const open = useAppSelector((s) => s.chat.upgradeModalOpen);
  const entitlements = useAppSelector((s) => s.auth.entitlements);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  if (!open) return null;

  const used = entitlements?.trial.used ?? 2;
  const limit = entitlements?.trial.limit ?? 2;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div
        className="glass-card-purple rounded-3xl w-full max-w-md p-6 sm:p-7 relative overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-modal-title"
      >
        <button
          onClick={() => dispatch(setUpgradeModalOpen(false))}
          className="absolute top-4 right-4 p-2 rounded-xl text-muted hover:text-white hover:bg-white/10 transition"
          aria-label="Close upgrade dialog"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/30 to-orange/20 border border-amber-400/50 flex items-center justify-center mb-3 shadow-neon-purple">
            <Crown className="w-7 h-7 text-amber-300" />
          </div>
          <h2 id="upgrade-modal-title" className="text-2xl font-extrabold text-white">
            Unlock Gender Filters
          </h2>
          <p className="text-sm text-muted mt-1">
            You&apos;ve used {used}/{limit} free matches for Only Girls / Only Boys.
          </p>
        </div>

        <div className="mt-5 rounded-2xl bg-gradient-to-r from-accent/20 via-primary/20 to-cyan/20 border border-white/15 p-4 text-center">
          <div className="text-xl font-bold tracking-wide">
            <span className="text-pink-400">♀</span>
            <span className="text-muted mx-2">/</span>
            <span className="text-cyan">♂</span>
          </div>
          <p className="text-xs text-muted mt-1">Upgrade for unlimited gender-filtered chats</p>
          <p className="text-sm font-bold text-white mt-0.5">Plans start at ₹200 / Week</p>
        </div>

        <ul className="mt-5 space-y-2.5 text-sm text-white/90">
          {[
            'Unlimited Only Girls & Only Boys matching',
            'Gender-filtered text & video chat',
            'Unlimited free random chat always included',
            'No auto-renewal without your explicit approval',
          ].map((item) => (
            <li key={item} className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-cyan shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-6 space-y-2.5">
          <button
            onClick={() => {
              dispatch(setUpgradeModalOpen(false));
              navigate('/pricing');
            }}
            className="btn-primary-gradient w-full text-base py-3.5"
          >
            Choose a Plan →
          </button>
          <button
            onClick={() => {
              dispatch(setUpgradeModalOpen(false));
              dispatch(setMatchConfig({ preference: 'random' }));
              navigate('/searching?preference=random');
            }}
            className="btn-glass w-full"
          >
            <Shuffle className="w-4 h-4 text-cyan" />
            Continue Free Random Chat
          </button>
        </div>
      </div>
    </div>
  );
}
