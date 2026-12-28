import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Crown, Edit3, Gift, MessageCircle, ShieldCheck, Video } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppDispatch, useAppSelector } from '../../redux/store';
import { setUser } from '../../redux/authSlice';
import { useUpdateProfileMutation, useUploadAvatarMutation } from '../../redux/api';
import { COUNTRIES, LANGUAGES } from '../../constants';
import { formatDate, getErrorMessage } from '../../utils/format';

export default function ProfilePage() {
  const user = useAppSelector((s) => s.auth.user);
  const entitlements = useAppSelector((s) => s.auth.entitlements);
  const dispatch = useAppDispatch();
  const [uploadAvatar] = useUploadAvatarMutation();
  const [updateProfile, { isLoading: saving }] = useUpdateProfileMutation();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    bio: user?.bio || '',
    country: user?.country || 'IN',
    language: user?.language || 'en',
  });

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      const res = await uploadAvatar(fd).unwrap();
      dispatch(setUser(res.data.user));
      toast.success('Profile photo updated!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not upload photo'));
    }
  };

  const handlePrefChange = async (pref: 'only_girls' | 'only_boys' | 'random') => {
    try {
      const res = await updateProfile({ preferredGender: pref }).unwrap();
      dispatch(setUser(res.data.user));
      toast.success('Match preference updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await updateProfile(form).unwrap();
      dispatch(setUser(res.data.user));
      setEditing(false);
      toast.success('Profile saved!');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const remaining = entitlements?.trial.remaining ?? 2;
  const limit = entitlements?.trial.limit ?? 2;
  const used = entitlements?.trial.used ?? 0;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header card matching reference #1 */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-white">Profile</h1>
        <button onClick={() => setEditing((v) => !v)} className="btn-glass py-2 px-3.5 text-xs">
          <Edit3 className="w-4 h-4" /> {editing ? 'Cancel' : 'Edit Profile'}
        </button>
      </div>

      <div className="glass-card-blue rounded-3xl p-6 text-center relative overflow-hidden">
        <div className="relative inline-block">
          <div className="w-28 h-28 rounded-full bg-brand-gradient p-[3px] shadow-neon-blue">
            <div className="w-full h-full rounded-full bg-surface overflow-hidden flex items-center justify-center text-3xl font-bold">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
              ) : (
                user?.fullName?.slice(0, 1).toUpperCase()
              )}
            </div>
          </div>
          <button
            onClick={() => fileRef.current?.click()}
            className="absolute bottom-1 right-1 w-9 h-9 rounded-full bg-surface border border-cyan/60 flex items-center justify-center text-cyan hover:bg-cyan hover:text-[#060818] transition"
            aria-label="Upload avatar"
          >
            <Camera className="w-4 h-4" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAvatarChange}
            className="hidden"
          />
        </div>

        <h2 className="text-xl font-extrabold text-white mt-4 inline-flex items-center gap-1.5">
          {user?.fullName}
          {user?.isEmailVerified && <ShieldCheck className="w-5 h-5 text-cyan" />}
        </h2>
        <p className="text-xs text-muted">@{user?.username}</p>
        <div className="mt-2.5 flex items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success/15 border border-success/40 text-xs font-semibold text-success">
            <span className="w-2 h-2 rounded-full bg-success" /> Online
          </span>
          {!user?.isEmailVerified && (
            <Link
              to="/verify-email"
              className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-xs text-amber-300"
            >
              Verify Email
            </Link>
          )}
        </div>
        {user?.bio && <p className="text-sm text-white/80 mt-3 max-w-md mx-auto">{user.bio}</p>}
      </div>

      {/* Edit Profile Form */}
      {editing && (
        <form onSubmit={handleSave} className="glass-card-purple rounded-3xl p-5 space-y-4">
          <input
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            placeholder="Full Name"
            className="omni-input"
          />
          <textarea
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            placeholder="Short bio..."
            rows={2}
            maxLength={240}
            className="omni-input resize-none"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="omni-input text-sm"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value })}
              className="omni-input text-sm"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={saving} className="btn-blue-gradient w-full">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      )}

      {/* Stats Row matching reference #1 */}
      <div className="glass-panel rounded-2xl p-4 grid grid-cols-3 divide-x divide-white/10 text-center">
        <div>
          <p className="text-xl font-extrabold text-orange">{entitlements?.isPremium ? '∞' : remaining}</p>
          <p className="text-[11px] text-muted mt-0.5">Free Filters</p>
        </div>
        <div>
          <p className="text-xl font-extrabold text-cyan flex items-center justify-center gap-1">
            <MessageCircle className="w-4 h-4" /> {user?.stats.totalChats ?? 0}
          </p>
          <p className="text-[11px] text-muted mt-0.5">Total Chats</p>
        </div>
        <div>
          <p className="text-xl font-extrabold text-pink-400 flex items-center justify-center gap-1">
            <Video className="w-4 h-4" /> {user?.stats.totalVideoCalls ?? 0}
          </p>
          <p className="text-[11px] text-muted mt-0.5">Video Calls</p>
        </div>
      </div>

      {/* Gender Preference Pills matching reference #1 */}
      <div className="glass-panel rounded-2xl p-5 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-white">Gender Preference</h3>
          <p className="text-xs text-muted">Choose who you prefer to match with</p>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { id: 'random' as const, label: 'Random' },
            { id: 'only_girls' as const, label: '♀ Only Girls' },
            { id: 'only_boys' as const, label: '♂ Only Boys' },
          ].map((opt) => (
            <button
              key={opt.id}
              onClick={() => handlePrefChange(opt.id)}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition ${
                user?.preferredGender === opt.id
                  ? 'bg-secondary/30 border-cyan text-white shadow-neon-blue'
                  : 'bg-white/5 border-white/10 text-muted hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Free Trial Usage Bar matching reference #1 */}
      <div className="glass-panel rounded-2xl p-5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-sm font-bold">
            <Gift className="w-4.5 h-4.5 text-cyan" /> Free Gender-Filter Usage
          </span>
          <span className="text-xs text-muted">
            {used} / {limit}
          </span>
        </div>
        <p className="text-xs text-muted">{entitlements?.trial.message}</p>
        <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan to-primary transition-all"
            style={{ width: `${limit > 0 ? Math.min(100, (used / limit) * 100) : 0}%` }}
          />
        </div>
      </div>

      {/* Subscription Card matching reference #1 */}
      <div className="glass-card-blue rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Crown className="w-5 h-5 text-amber-300" />
            <span className="font-bold text-white">Subscription</span>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              entitlements?.isPremium
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                : 'bg-white/10 border-white/20 text-muted'
            }`}
          >
            {entitlements?.isPremium ? 'Premium' : 'Free'}
          </span>
        </div>
        <p className="text-xs text-muted">
          {entitlements?.isPremium && entitlements.subscription
            ? `Active Plan: ${entitlements.planName} • Valid till: ${formatDate(entitlements.subscription.endDate)}`
            : 'Random chat is free forever. Upgrade anytime for unlimited gender filters.'}
        </p>
        <Link to="/subscription" className="btn-blue-gradient w-full">
          <Crown className="w-4 h-4" /> Manage Subscription
        </Link>
      </div>
    </div>
  );
}
