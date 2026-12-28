import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useForgotPasswordMutation } from '../../redux/api';
import { getErrorMessage } from '../../utils/format';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [forgot, { isLoading }] = useForgotPasswordMutation();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await forgot({ email }).unwrap();
      setSent(true);
      if (res.data.devResetToken) setDevToken(res.data.devResetToken);
      toast.success('Reset instructions processed.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <AuthLayout headline="Recover Your" subline="Account Safely">
      <div className="text-center mb-6">
        <div className="w-12 h-12 rounded-2xl bg-primary/20 border border-primary/40 flex items-center justify-center mx-auto mb-3 text-purple-300">
          <KeyRound className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-white">Forgot Password?</h1>
        <p className="text-xs text-muted mt-1">
          Enter your email to receive a secure password reset link.
        </p>
      </div>

      {sent ? (
        <div className="space-y-4 text-center">
          <p className="text-sm text-white/90">
            If an account exists for <strong>{email}</strong>, a reset link has been sent.
          </p>
          {devToken && (
            <Link
              to={`/reset-password?token=${encodeURIComponent(devToken)}`}
              className="block rounded-xl bg-amber-500/15 border border-amber-400/40 p-3 text-xs text-amber-200 hover:underline"
            >
              Dev Mode: Open Reset Password Link →
            </Link>
          )}
          <Link to="/login" className="btn-glass w-full">
            Back to Login
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="w-4.5 h-4.5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="omni-input pl-11"
            />
          </div>
          <button type="submit" disabled={isLoading} className="btn-primary-gradient w-full">
            {isLoading ? 'Sending...' : 'Send Reset Link'}
          </button>
          <p className="text-center text-xs text-muted">
            <Link to="/login" className="text-cyan hover:underline">
              Back to Login
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
