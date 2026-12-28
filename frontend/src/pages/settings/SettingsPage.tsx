import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronRight,
  Crown,
  FileText,
  Globe,
  HelpCircle,
  Lock,
  LogOut,
  Shield,
  ShieldBan,
  Trash2,
  User,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppDispatch, useAppSelector } from '../../redux/store';
import { clearAuth, setUser } from '../../redux/authSlice';
import {
  useChangePasswordMutation,
  useDeleteAccountMutation,
  useGetBlockedUsersQuery,
  useLogoutMutation,
  useUnblockUserMutation,
  useUpdateProfileMutation,
} from '../../redux/api';
import { LANGUAGES } from '../../constants';
import { disconnectSocket } from '../../services/socket';
import { getErrorMessage } from '../../utils/format';

export default function SettingsPage() {
  const user = useAppSelector((s) => s.auth.user);
  const entitlements = useAppSelector((s) => s.auth.entitlements);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const { data: blocks } = useGetBlockedUsersQuery();
  const [unblockUser] = useUnblockUserMutation();
  const [updateProfile] = useUpdateProfileMutation();
  const [changePassword] = useChangePasswordMutation();
  const [deleteAccount] = useDeleteAccountMutation();
  const [logout] = useLogoutMutation();

  const [section, setSection] = useState<'main' | 'privacy' | 'blocked' | 'security' | 'language'>('main');
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [delForm, setDelForm] = useState({ password: '', confirmText: '' });

  const toggleNotif = async () => {
    try {
      const res = await updateProfile({ notificationsEnabled: !user?.notificationsEnabled }).unwrap();
      dispatch(setUser(res.data.user));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleLogout = async () => {
    await logout().catch(() => undefined);
    disconnectSocket();
    dispatch(clearAuth());
    navigate('/login');
  };

  const handleChangePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await changePassword(pwdForm).unwrap();
      toast.success('Password changed. Please log in again on other devices.');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (delForm.confirmText !== 'DELETE') {
      toast.error('Type DELETE to confirm');
      return;
    }
    try {
      await deleteAccount({ password: delForm.password || undefined, confirmText: 'DELETE' }).unwrap();
      disconnectSocket();
      dispatch(clearAuth());
      toast.success('Account deleted permanently.');
      navigate('/');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (section !== 'main') {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <button onClick={() => setSection('main')} className="btn-glass py-2 px-4 text-xs">
          ← Back to Settings
        </button>

        {section === 'blocked' && (
          <div className="glass-panel rounded-3xl p-5 space-y-4">
            <h2 className="text-lg font-bold">Blocked Users</h2>
            {blocks?.data.length ? (
              <div className="divide-y divide-white/5">
                {blocks.data.map((b) => (
                  <div key={b.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold">{b.label}</p>
                      <p className="text-xs text-muted">{new Date(b.createdAt).toLocaleDateString()}</p>
                    </div>
                    <button
                      onClick={() => unblockUser(b.blockedUserId)}
                      className="btn-glass py-1.5 px-3 text-xs"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">You haven&apos;t blocked anyone.</p>
            )}
          </div>
        )}

        {section === 'privacy' && (
          <div className="glass-panel rounded-3xl p-5 space-y-4">
            <h2 className="text-lg font-bold">Privacy & Safety</h2>
            {[
              { key: 'showCountry', label: 'Show country to matched stranger' },
              { key: 'allowVideoRequests', label: 'Allow video call upgrade requests' },
              { key: 'saveSessionMetadata', label: 'Keep lightweight session metadata history' },
            ].map((item) => {
              const checked =
                user?.privacySettings?.[item.key as keyof typeof user.privacySettings] ?? true;
              return (
                <div key={item.key} className="flex items-center justify-between py-2">
                  <span className="text-sm">{item.label}</span>
                  <button
                    onClick={async () => {
                      const res = await updateProfile({
                        privacySettings: { [item.key]: !checked },
                      }).unwrap();
                      dispatch(setUser(res.data.user));
                    }}
                    className={`w-12 h-6 rounded-full transition p-0.5 ${
                      checked ? 'bg-cyan' : 'bg-white/20'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        checked ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {section === 'language' && (
          <div className="glass-panel rounded-3xl p-5 space-y-2">
            <h2 className="text-lg font-bold mb-3">Language Settings</h2>
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={async () => {
                  const res = await updateProfile({ language: l.code }).unwrap();
                  dispatch(setUser(res.data.user));
                  toast.success(`Preferred language set to ${l.name}`);
                }}
                className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition ${
                  user?.language === l.code
                    ? 'bg-secondary/25 border-cyan text-white'
                    : 'bg-white/5 border-white/10 text-muted hover:text-white'
                }`}
              >
                {l.name}
              </button>
            ))}
          </div>
        )}

        {section === 'security' && (
          <div className="space-y-5">
            <form onSubmit={handleChangePwd} className="glass-panel rounded-3xl p-5 space-y-3">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Lock className="w-4 h-4 text-cyan" /> Change Password
              </h2>
              <input
                type="password"
                required
                placeholder="Current password"
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                className="omni-input"
              />
              <input
                type="password"
                required
                placeholder="New password"
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                className="omni-input"
              />
              <input
                type="password"
                required
                placeholder="Confirm new password"
                value={pwdForm.confirmPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                className="omni-input"
              />
              <button type="submit" className="btn-blue-gradient w-full">
                Update Password
              </button>
            </form>

            <form
              onSubmit={handleDelete}
              className="rounded-3xl bg-danger/10 border border-danger/40 p-5 space-y-3"
            >
              <h2 className="text-lg font-bold text-red-300 flex items-center gap-2">
                <Trash2 className="w-4 h-4" /> Delete Account
              </h2>
              <p className="text-xs text-red-200/80">
                This permanently deletes your profile and revokes all active sessions.
              </p>
              <input
                type="password"
                placeholder="Your current password"
                value={delForm.password}
                onChange={(e) => setDelForm({ ...delForm, password: e.target.value })}
                className="omni-input"
              />
              <input
                required
                placeholder="Type DELETE to confirm"
                value={delForm.confirmText}
                onChange={(e) => setDelForm({ ...delForm, confirmText: e.target.value })}
                className="omni-input"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-danger text-white font-semibold text-sm hover:brightness-110"
              >
                Permanently Delete Account
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 space-y-4">
      <h1 className="text-2xl font-extrabold text-white">Settings</h1>

      {/* Notifications toggle matching reference #1 */}
      <div className="glass-panel rounded-2xl px-4 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <Bell className="w-5 h-5 text-white" />
          <div>
            <p className="text-sm font-bold">Notifications</p>
            <p className="text-xs text-muted">Chat, subscription & safety alerts</p>
          </div>
        </div>
        <button
          onClick={toggleNotif}
          className={`w-12 h-6 rounded-full p-0.5 transition ${
            user?.notificationsEnabled ? 'bg-cyan' : 'bg-white/20'
          }`}
          aria-label="Toggle notifications"
        >
          <span
            className={`block w-5 h-5 rounded-full bg-white transition-transform ${
              user?.notificationsEnabled ? 'translate-x-6' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <button
        onClick={() => setSection('privacy')}
        className="w-full glass-panel rounded-2xl px-4 py-3.5 flex items-center justify-between hover:border-cyan/40 transition"
      >
        <div className="flex items-center gap-3.5 text-left">
          <Shield className="w-5 h-5 text-white" />
          <div>
            <p className="text-sm font-bold">Privacy & Safety</p>
            <p className="text-xs text-muted">Control who can interact with you</p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-muted" />
      </button>

      <button
        onClick={() => setSection('blocked')}
        className="w-full glass-panel rounded-2xl px-4 py-3.5 flex items-center justify-between hover:border-cyan/40 transition"
      >
        <div className="flex items-center gap-3.5 text-left">
          <ShieldBan className="w-5 h-5 text-white" />
          <div>
            <p className="text-sm font-bold">Blocked Users</p>
            <p className="text-xs text-muted">Manage blocked people</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-bold">
            {blocks?.data.length ?? 0}
          </span>
          <ChevronRight className="w-5 h-5 text-muted" />
        </div>
      </button>

      <p className="text-xs font-semibold text-muted uppercase tracking-wider pt-2 px-1">
        Account
      </p>

      <div className="glass-panel rounded-2xl divide-y divide-white/5 overflow-hidden">
        <Link
          to="/subscription"
          className="px-4 py-3.5 flex items-center justify-between hover:bg-white/[0.03]"
        >
          <div className="flex items-center gap-3.5">
            <Crown className="w-5 h-5 text-amber-300" />
            <div>
              <p className="text-sm font-bold">Subscription</p>
              <p className="text-xs text-muted">View or change your plan</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold">
              {entitlements?.isPremium ? 'Premium' : 'Free'}
            </span>
            <ChevronRight className="w-5 h-5 text-muted" />
          </div>
        </Link>

        <Link
          to="/profile"
          className="px-4 py-3.5 flex items-center justify-between hover:bg-white/[0.03]"
        >
          <div className="flex items-center gap-3.5">
            <User className="w-5 h-5 text-white" />
            <div>
              <p className="text-sm font-bold">Edit Profile</p>
              <p className="text-xs text-muted">Update your name, photo & info</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-muted" />
        </Link>

        <button
          onClick={() => setSection('security')}
          className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/[0.03]"
        >
          <div className="flex items-center gap-3.5 text-left">
            <Lock className="w-5 h-5 text-white" />
            <div>
              <p className="text-sm font-bold">Change Password & Delete Account</p>
              <p className="text-xs text-muted">Manage account security</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-muted" />
        </button>

        <button
          onClick={() => setSection('language')}
          className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/[0.03]"
        >
          <div className="flex items-center gap-3.5 text-left">
            <Globe className="w-5 h-5 text-white" />
            <div>
              <p className="text-sm font-bold">Language</p>
              <p className="text-xs text-muted">Preferred matching language</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-muted" />
        </button>
      </div>

      <p className="text-xs font-semibold text-muted uppercase tracking-wider pt-2 px-1">
        Support
      </p>

      <div className="glass-panel rounded-2xl divide-y divide-white/5 overflow-hidden">
        <Link to="/support" className="px-4 py-3.5 flex items-center justify-between hover:bg-white/[0.03]">
          <div className="flex items-center gap-3.5">
            <HelpCircle className="w-5 h-5 text-white" />
            <div>
              <p className="text-sm font-bold">Help & Support</p>
              <p className="text-xs text-muted">Get help & submit tickets</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-muted" />
        </Link>
        <Link to="/terms" className="px-4 py-3.5 flex items-center justify-between hover:bg-white/[0.03]">
          <div className="flex items-center gap-3.5">
            <FileText className="w-5 h-5 text-white" />
            <div>
              <p className="text-sm font-bold">Terms & Policies</p>
              <p className="text-xs text-muted">Privacy, Terms of Use & Guidelines</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-muted" />
        </Link>
      </div>

      <button
        onClick={handleLogout}
        className="w-full py-3.5 rounded-2xl border border-danger/50 bg-danger/10 text-red-300 font-bold text-sm flex items-center justify-center gap-2 hover:bg-danger/20 transition"
      >
        <LogOut className="w-4.5 h-4.5" /> Logout
      </button>
    </div>
  );
}
