import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Lock, LogIn, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthLayout } from '../../layouts/AuthLayout';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { useLoginMutation } from '../../redux/api';
import { useAppDispatch } from '../../redux/store';
import { setCredentials } from '../../redux/authSlice';
import { getErrorMessage } from '../../utils/format';

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});
type FormData = z.infer<typeof schema>;

export default function LoginPage({ isAdmin = false }: { isAdmin?: boolean }) {
  const [showPwd, setShowPwd] = useState(false);
  const [login, { isLoading }] = useLoginMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { rememberMe: true },
  });

  const onSubmit = async (values: FormData) => {
    try {
      const res = await login({
        email: values.email,
        password: values.password,
        rememberMe: values.rememberMe ?? true,
      }).unwrap();

      dispatch(setCredentials(res.data));
      toast.success(`Welcome back, ${res.data.user.fullName.split(' ')[0]}!`);

      if (isAdmin) {
        if (['admin', 'moderator', 'support'].includes(res.data.user.role)) {
          navigate('/admin', { replace: true });
        } else {
          toast.error('This account does not have admin access.');
          navigate('/unauthorized', { replace: true });
        }
      } else {
        navigate(from || '/dashboard', { replace: true });
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid email or password'));
    }
  };

  return (
    <AuthLayout
      headline={isAdmin ? 'Admin Console' : 'Welcome Back'}
      subline={isAdmin ? 'Secure Staff Access' : 'Ready to connect?'}
    >
      <div className="text-center mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          {isAdmin ? 'Admin Login' : 'Welcome Back 👋'}
        </h1>
        <p className="text-sm text-muted mt-1">
          {isAdmin ? 'Authorized staff only' : 'Log in to continue on OmniLiveIn'}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <div className="relative">
            <Mail className="w-4.5 h-4.5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              placeholder="Enter your email"
              {...register('email')}
              className="omni-input pl-11"
            />
          </div>
          {errors.email && <p className="text-xs text-danger mt-1">{errors.email.message}</p>}
        </div>

        <div>
          <div className="relative">
            <Lock className="w-4.5 h-4.5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPwd ? 'text' : 'password'}
              placeholder="Enter your password"
              {...register('password')}
              className="omni-input pl-11 pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-white"
              aria-label="Toggle password visibility"
            >
              {showPwd ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
            </button>
          </div>
          {errors.password && <p className="text-xs text-danger mt-1">{errors.password.message}</p>}
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 text-muted cursor-pointer select-none">
            <input type="checkbox" {...register('rememberMe')} className="accent-primary rounded" />
            Remember me
          </label>
          <Link to="/forgot-password" className="text-cyan hover:underline font-medium">
            Forgot Password?
          </Link>
        </div>

        <button type="submit" disabled={isLoading} className="btn-primary-gradient w-full py-3.5 text-base">
          <LogIn className="w-4.5 h-4.5" />
          {isLoading ? 'Logging in...' : 'Log In'}
        </button>
      </form>

      {!isAdmin && (
        <>
          <div className="my-5 flex items-center gap-3 text-xs text-muted">
            <div className="flex-1 h-px bg-white/10" />
            <span>Or continue with</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <GoogleSignInButton mode="signin" redirectTo={from} />

          <p className="text-center text-xs text-muted mt-6">
            Don&apos;t have an account?{' '}
            <Link to="/signup" className="text-accent font-semibold hover:underline">
              Sign Up
            </Link>
          </p>
        </>
      )}
    </AuthLayout>
  );
}
