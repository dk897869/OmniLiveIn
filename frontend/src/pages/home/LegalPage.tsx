import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { OmniLiveInLogo } from '../../components/OmniLiveInLogo';

const POLICIES = {
  terms: {
    title: 'Terms and Conditions',
    sections: [
      {
        h: '1. Adults-Only Eligibility (18+)',
        p: 'You must be at least 18 years old to register or use OmniLiveIn. Misrepresenting your age is strictly prohibited and may result in permanent account termination.',
      },
      {
        h: '2. Acceptable Use',
        p: 'Users agree not to engage in harassment, hate speech, nudity, sexual exploitation, spam, scams, impersonation, or recording others without explicit informed consent.',
      },
      {
        h: '3. Free & Premium Access',
        p: 'Random matching is free and unlimited. Gender-filter matching includes a configurable trial quota (default 2 successful matches) and unlimited access during an active Premium subscription.',
      },
      {
        h: '4. No Automatic Renewal',
        p: 'Paid plans (Weekly ₹200, Monthly ₹600, Quarterly ₹1600) do not automatically renew without explicit authorization.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    sections: [
      {
        h: '1. Data We Collect',
        p: 'We collect account information you provide (name, username, email, date of birth, gender, country), authentication tokens (hashed refresh tokens stored via HttpOnly cookies), payment metadata, and lightweight session metadata.',
      },
      {
        h: '2. Ephemeral Conversations & P2P Video',
        p: 'Private text messages are not stored permanently by default. Audio and video flow peer-to-peer via WebRTC (or relayed via TURN when necessary) and are never recorded by OmniLiveIn.',
      },
      {
        h: '3. Account Deletion',
        p: 'You may permanently delete your account from Settings → Security at any time. Refresh tokens are revoked immediately.',
      },
    ],
  },
  guidelines: {
    title: 'Community Guidelines',
    sections: [
      {
        h: 'Respect First',
        p: 'Every person on OmniLiveIn deserves respect. Immediately disconnect, report, and block anyone who violates your boundaries.',
      },
      {
        h: 'Protect Your Privacy',
        p: 'Do not share personal addresses, phone numbers, financial details, or passwords with strangers.',
      },
      {
        h: 'Human Moderation Review',
        p: 'Safety reports are reviewed by trained staff. Automated content-moderation integrations are disabled unless explicitly configured by the operator.',
      },
    ],
  },
  refund: {
    title: 'Refund and Cancellation Policy',
    sections: [
      {
        h: 'Cancellations',
        p: 'Plans are one-time purchases for 7 days, 1 calendar month, or 3 calendar months and do not auto-renew.',
      },
      {
        h: 'Duplicate or Failed Charges',
        p: 'If a Razorpay payment is captured twice or charged without activating a subscription, contact support with your invoice number for reconciliation and refund review.',
      },
      {
        h: 'Policy Violations',
        p: 'Accounts banned for severe violations of Community Guidelines may forfeit remaining subscription time.',
      },
    ],
  },
};

export default function LegalPage({ type }: { type: keyof typeof POLICIES }) {
  const policy = POLICIES[type];
  return (
    <div className="min-h-screen nebula-bg text-white px-4 py-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <OmniLiveInLogo size="sm" linkTo="/" />
          <Link to="/" className="btn-glass py-2 px-3.5 text-xs">
            <ArrowLeft className="w-4 h-4" /> Back Home
          </Link>
        </div>
        <article className="glass-card-purple rounded-3xl p-7 sm:p-10 space-y-6">
          <h1 className="text-3xl font-extrabold">{policy.title}</h1>
          <p className="text-xs text-muted">Last updated: December 2026</p>
          {policy.sections.map((s) => (
            <div key={s.h} className="space-y-1.5">
              <h2 className="text-lg font-bold text-cyan">{s.h}</h2>
              <p className="text-sm text-white/85 leading-relaxed">{s.p}</p>
            </div>
          ))}
        </article>
      </div>
    </div>
  );
}
