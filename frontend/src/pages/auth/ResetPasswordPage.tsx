import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useResetPasswordMutation } from '../../redux/api';
import { getErrorMessage } from '../../utils/format';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [reset, { isLoading }] = useResetPasswordMutation();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    try {
      await reset({ token, password, confirmPassword }).unwrap();
      toast.success('Password updated! Please log in.');
      navigate('/login');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <AuthLayout headline="Set a New" subline="Strong Password">
      <div className="text-center mb-6">
        <h1 className="text-2xl font-extrabold text-white">Reset Password</h1>
        <p className="text-xs text-muted mt-1">
          Use at least 8 characters with uppercase, lowercase, and a number.
        </p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="relative">
          <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            required
            placeholder="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="omni-input pl-10"
          />
        </div>
        <div className="relative">
          <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            required
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="omni-input pl-10"
          />
        </div>
        <button type="submit" disabled={isLoading || !token} className="btn-primary-gradient w-full">
          {isLoading ? 'Updating...' : 'Update Password'}
        </button>
        <p className="text-center text-xs text-muted">
          <Link to="/login" className="text-cyan hover:underline">
            Back to Login
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
