import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthLayout } from '../../layouts/AuthLayout';
import { COUNTRIES, LANGUAGES } from '../../constants';
import { useUpdateProfileMutation } from '../../redux/api';
import { useAppDispatch, useAppSelector } from '../../redux/store';
import { setUser } from '../../redux/authSlice';
import { getErrorMessage } from '../../utils/format';

export default function ProfileSetupPage() {
  const user = useAppSelector((s) => s.auth.user);
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth || '');
  const [gender, setGender] = useState(user?.gender || 'prefer_not_to_say');
  const [country, setCountry] = useState(user?.country || 'IN');
  const [language, setLanguage] = useState(user?.language || 'en');
  const [ageConfirmed, setAgeConfirmed] = useState(Boolean(user?.ageConfirmed));
  const [guidelinesAccepted, setGuidelinesAccepted] = useState(Boolean(user?.guidelinesAccepted));
  const [updateProfile, { isLoading }] = useUpdateProfileMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ageConfirmed || !guidelinesAccepted) {
      toast.error('Please confirm 18+ eligibility and accept community guidelines.');
      return;
    }
    try {
      const res = await updateProfile({
        dateOfBirth,
        gender,
        country,
        language,
        ageConfirmed,
        guidelinesAccepted,
      }).unwrap();
      dispatch(setUser(res.data.user));
      toast.success('Profile setup complete!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <AuthLayout headline="Complete Your" subline="Adult Profile">
      <div className="text-center mb-5">
        <div className="w-12 h-12 rounded-2xl bg-cyan/15 border border-cyan/40 flex items-center justify-center mx-auto mb-3 text-cyan">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-white">Profile & Age Eligibility</h1>
        <p className="text-xs text-muted mt-1">OmniLiveIn is strictly restricted to adults 18+.</p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="text-xs text-muted block mb-1">Date of Birth</label>
          <input
            type="date"
            required
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            className="omni-input"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-muted block mb-1">Gender</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as typeof gender)}
              className="omni-input text-sm"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="omni-input text-sm"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="text-xs text-muted block mb-1">Country</label>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="omni-input text-sm"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2 text-xs text-muted">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={ageConfirmed}
              onChange={(e) => setAgeConfirmed(e.target.checked)}
              className="accent-primary mt-0.5"
            />
            <span>I confirm that I am aged 18 or above.</span>
          </label>
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={guidelinesAccepted}
              onChange={(e) => setGuidelinesAccepted(e.target.checked)}
              className="accent-primary mt-0.5"
            />
            <span>I agree to abide by OmniLiveIn Community Guidelines.</span>
          </label>
        </div>
        <button type="submit" disabled={isLoading} className="btn-blue-gradient w-full">
          {isLoading ? 'Saving...' : 'Save & Continue'}
        </button>
      </form>
    </AuthLayout>
  );
}
