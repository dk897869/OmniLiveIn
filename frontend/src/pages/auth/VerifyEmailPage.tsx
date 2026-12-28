import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MailCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useResendVerificationMutation, useVerifyEmailMutation } from '../../redux/api';
import { useAppDispatch, useAppSelector } from '../../redux/store';
import { setUser } from '../../redux/authSlice';
import { getErrorMessage } from '../../utils/format';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);

  const state = location.state as { email?: string; devOtp?: string } | null;
  const [email, setEmail] = useState(state?.email || user?.email || '');
  const [otp, setOtp] = useState(state?.devOtp || '');
  const [verified, setVerified] = useState(false);

  const [verifyEmail, { isLoading }] = useVerifyEmailMutation();
  const [resend, { isLoading: resending }] = useResendVerificationMutation();

  const urlToken = params.get('token');

  useEffect(() => {
    if (!urlToken) return;
    verifyEmail({ token: urlToken })
      .unwrap()
      .then((res) => {
        dispatch(setUser(res.data.user));
        setVerified(true);
        toast.success('Email verified!');
      })
      .catch((err) => toast.error(getErrorMessage(err, 'Verification link expired')));
  }, [urlToken, verifyEmail, dispatch]);

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await verifyEmail({ email, otp }).unwrap();
      dispatch(setUser(res.data.user));
      setVerified(true);
      toast.success('Email verified successfully!');
      setTimeout(() => navigate('/dashboard'), 900);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid OTP code'));
    }
  };

  const handleResend = async () => {
    try {
      const res = await resend().unwrap();
      toast.success('Verification code sent!');
      if (res.data.devVerificationOtp) setOtp(res.data.devVerificationOtp);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <AuthLayout headline="Verify Your" subline="Email Address">
      <div className="text-center">
        <div className="w-14 h-14 rounded-2xl bg-cyan/15 border border-cyan/40 flex items-center justify-center mx-auto mb-4 text-cyan">
          {verified ? <CheckCircle2 className="w-7 h-7 text-success" /> : <MailCheck className="w-7 h-7" />}
        </div>
        <h1 className="text-2xl font-extrabold text-white">
          {verified ? 'Email Verified!' : 'Verify Your Email'}
        </h1>
        <p className="text-xs text-muted mt-1 mb-6">
          {verified
            ? 'You are all set to meet people on OmniLiveIn.'
            : 'Enter the 6-digit OTP code sent to your email address.'}
        </p>

        {state?.devOtp && !verified && (
          <div className="mb-4 rounded-xl bg-amber-500/15 border border-amber-400/40 px-3 py-2 text-xs text-amber-200">
            Development OTP (SMTP unconfigured): <strong className="font-mono">{state.devOtp}</strong>
          </div>
        )}

        {verified ? (
          <Link to="/dashboard" className="btn-blue-gradient w-full">
            Go to Dashboard
          </Link>
        ) : (
          <form onSubmit={handleOtpSubmit} className="space-y-4 text-left">
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="omni-input"
            />
            <input
              required
              maxLength={6}
              placeholder="6-digit OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              className="omni-input text-center text-xl tracking-[0.5em] font-bold"
            />
            <button type="submit" disabled={isLoading || otp.length !== 6} className="btn-primary-gradient w-full">
              {isLoading ? 'Verifying...' : 'Verify OTP'}
            </button>
            <div className="flex items-center justify-between text-xs">
              {user && (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="text-cyan hover:underline"
                >
                  {resending ? 'Sending...' : 'Resend code'}
                </button>
              )}
              <Link to="/dashboard" className="text-muted hover:text-white ml-auto">
                Skip for now →
              </Link>
            </div>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}
