import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Calendar, Eye, EyeOff, Globe, Lock, Mail, User, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthLayout } from '../../layouts/AuthLayout';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { COUNTRIES } from '../../constants';
import { useSignupMutation } from '../../redux/api';
import { useAppDispatch } from '../../redux/store';
import { setCredentials } from '../../redux/authSlice';
import { getErrorMessage } from '../../utils/format';

const schema = z
  .object({
    fullName: z.string().min(2, 'Full name required').max(80),
    username: z
      .string()
      .min(3, 'At least 3 characters')
      .max(30)
      .regex(/^[a-zA-Z0-9_]+$/, 'Letters, numbers & underscores only'),
    email: z.string().email('Valid email required'),
    password: z
      .string()
      .min(8, 'At least 8 characters')
      .regex(/[A-Z]/, 'Include an uppercase letter')
      .regex(/[a-z]/, 'Include a lowercase letter')
      .regex(/[0-9]/, 'Include a number'),
    confirmPassword: z.string(),
    dateOfBirth: z.string().min(1, 'Date of birth is required'),
    gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']),
    country: z.string().min(2),
    referralCode: z.string().trim().max(20).optional(),
    ageConfirmed: z.boolean().refine((v) => v, 'Confirm you are 18 years or older'),
    guidelinesAccepted: z.boolean().refine((v) => v, 'Accept community guidelines & terms'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type FormData = z.infer<typeof schema>;

export default function SignupPage() {
  const [searchParams] = useSearchParams();
  const refFromUrl = (searchParams.get('ref') || '').toUpperCase();
  const [showPwd, setShowPwd] = useState(false);
  const [signup, { isLoading }] = useSignupMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      country: 'IN',
      gender: 'male',
      referralCode: refFromUrl,
      ageConfirmed: false,
      guidelinesAccepted: false,
    },
  });

  const onSubmit = async (values: FormData) => {
    try {
      const res = await signup({
        ...values,
        username: values.username.toLowerCase(),
      }).unwrap();
      dispatch(setCredentials(res.data));
      toast.success('Account created! Please verify your email.');
      navigate('/verify-email', {
        state: {
          email: values.email,
          devOtp: res.data.devVerificationOtp,
        },
        replace: true,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create account'));
    }
  };

  return (
    <AuthLayout headline="Meet New People" subline="Around the World">
      <div className="text-center mb-5">
        <h1 className="text-2xl font-extrabold text-white">Create Your Account</h1>
        <p className="text-xs text-muted mt-1">
          Join OmniLiveIn (18+ adults only) and start chatting worldwide.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="relative">
              <User className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input placeholder="Full Name" {...register('fullName')} className="omni-input pl-9 py-2.5" />
            </div>
            {errors.fullName && <p className="text-[11px] text-danger mt-0.5">{errors.fullName.message}</p>}
          </div>
          <div>
            <input placeholder="Username" {...register('username')} className="omni-input py-2.5" />
            {errors.username && <p className="text-[11px] text-danger mt-0.5">{errors.username.message}</p>}
          </div>
        </div>

        <div>
          <div className="relative">
            <Mail className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="email" placeholder="Email Address" {...register('email')} className="omni-input pl-9 py-2.5" />
          </div>
          {errors.email && <p className="text-[11px] text-danger mt-0.5">{errors.email.message}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="relative">
              <Lock className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPwd ? 'text' : 'password'}
                placeholder="Password"
                {...register('password')}
                className="omni-input pl-9 pr-9 py-2.5"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                aria-label="Toggle password"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="text-[11px] text-danger mt-0.5">{errors.password.message}</p>}
          </div>
          <div>
            <input
              type={showPwd ? 'text' : 'password'}
              placeholder="Confirm Password"
              {...register('confirmPassword')}
              className="omni-input py-2.5"
            />
            {errors.confirmPassword && (
              <p className="text-[11px] text-danger mt-0.5">{errors.confirmPassword.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] text-muted block mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3" /> Date of Birth (18+)
            </label>
            <input type="date" {...register('dateOfBirth')} className="omni-input py-2 text-xs" />
            {errors.dateOfBirth && (
              <p className="text-[11px] text-danger mt-0.5">{errors.dateOfBirth.message}</p>
            )}
          </div>
          <div>
            <label className="text-[11px] text-muted block mb-1">Gender</label>
            <select {...register('gender')} className="omni-input py-2 text-xs">
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-[11px] text-muted block mb-1 flex items-center gap-1">
            <Globe className="w-3 h-3" /> Country
          </label>
          <select {...register('country')} className="omni-input py-2 text-xs">
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <input
            placeholder="Referral code (optional) • Unlocks free video call passes for your friend"
            {...register('referralCode')}
            className="omni-input py-2 text-xs font-mono uppercase"
          />
        </div>

        <div className="space-y-1.5 pt-1 text-[11px] text-muted">
          <label className="flex items-start gap-2 cursor-pointer">
            <input type="checkbox" {...register('ageConfirmed')} className="mt-0.5 accent-primary" />
            <span>I confirm that I am at least 18 years old.</span>
          </label>
          {errors.ageConfirmed && <p className="text-danger">{errors.ageConfirmed.message}</p>}

          <label className="flex items-start gap-2 cursor-pointer">
            <input type="checkbox" {...register('guidelinesAccepted')} className="mt-0.5 accent-primary" />
            <span>
              I accept the{' '}
              <Link to="/terms" className="text-cyan underline">Terms</Link>,{' '}
              <Link to="/privacy" className="text-cyan underline">Privacy Policy</Link>, and{' '}
              <Link to="/guidelines" className="text-cyan underline">Community Guidelines</Link>.
            </span>
          </label>
          {errors.guidelinesAccepted && (
            <p className="text-danger">{errors.guidelinesAccepted.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-signup-gradient py-3 text-sm font-bold text-white shadow-neon-pink hover:brightness-110 transition disabled:opacity-50"
        >
          <UserPlus className="w-4.5 h-4.5" />
          {isLoading ? 'Creating Account...' : 'Create Account'}
        </button>
      </form>

      <div className="my-4 flex items-center gap-3 text-xs text-muted">
        <div className="flex-1 h-px bg-white/10" />
        <span>Or sign up with</span>
        <div className="flex-1 h-px bg-white/10" />
      </div>

      <GoogleSignInButton mode="signup" />

      <p className="text-center text-xs text-muted mt-4">
        Already have an account?{' '}
        <Link to="/login" className="text-accent font-semibold hover:underline">
          Log In
        </Link>
      </p>
    </AuthLayout>
  );
}
