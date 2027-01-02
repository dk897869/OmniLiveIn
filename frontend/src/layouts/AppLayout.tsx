import { useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Clock,
  Crown,
  Gift,
  Home,
  LogOut,
  MessageCircle,
  Search,
  Settings,
  Shield,
  Shuffle,
  User,
  Video,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { OmniLiveInLogo } from '../components/OmniLiveInLogo';
import { UpgradeModal } from '../components/UpgradeModal';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { clearAuth } from '../redux/authSlice';
import { useLogoutMutation } from '../redux/api';
import { disconnectSocket } from '../services/socket';

export function AppLayout() {
  const user = useAppSelector((s) => s.auth.user);
  const entitlements = useAppSelector((s) => s.auth.entitlements);
  const unread = useAppSelector((s) => s.chat.unreadNotifications);
  const reconnecting = useAppSelector((s) => s.chat.reconnecting);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [logout] = useLogoutMutation();
  const [searchQuery, setSearchQuery] = useState('');

  // Hide mobile bottom navigation bar during active full-screen chat/video calls
  // so message composers and call controls have full unobstructed viewport space.
  const isImmersiveRoute =
    location.pathname.startsWith('/chat') || location.pathname.startsWith('/video');

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Clear local state regardless
    }
    disconnectSocket();
    dispatch(clearAuth());
    toast.success('Signed out securely');
    navigate('/login');
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      navigate('/searching?mode=video&preference=random');
      return;
    }
    navigate(`/searching?mode=video&preference=random&interests=${encodeURIComponent(trimmed)}`);
  };

  const isAdminStaff = user && ['admin', 'moderator', 'support'].includes(user.role);

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: Home },
    { to: '/searching?mode=text&preference=random', label: 'Random Chat', icon: Shuffle, exact: false },
    { to: '/history', label: 'History', icon: Clock },
    { to: '/searching?mode=video&preference=random', label: 'Video Chat', icon: Video, exact: false },
    { to: '/referrals', label: 'Refer & Earn', icon: Gift },
    { to: '/pricing', label: 'Subscriptions', icon: Crown },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-[100dvh] nebula-bg flex flex-col lg:flex-row relative">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-white/[0.08] bg-[#070a1e]/95 backdrop-blur-2xl px-4 py-5 z-30">
        <OmniLiveInLogo size="sm" linkTo="/dashboard" className="px-2 mb-7" />

        <nav className="flex-1 space-y-1.5 overflow-y-auto pr-0.5">
          {navItems.map((item) => {
            const isQueryLink = item.to.includes('?');
            const isActiveManual = isQueryLink
              ? location.pathname + location.search === item.to
              : location.pathname === item.to;

            return isQueryLink ? (
              <Link
                key={item.label}
                to={item.to}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition ${
                  isActiveManual
                    ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white shadow-[0_0_24px_rgba(124,58,237,0.5)]'
                    : 'text-muted hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <item.icon className="w-[18px] h-[18px]" />
                <span>{item.label}</span>
              </Link>
            ) : (
              <NavLink
                key={item.label}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white shadow-[0_0_24px_rgba(124,58,237,0.5)]'
                      : 'text-muted hover:text-white hover:bg-white/[0.06]'
                  }`
                }
              >
                <item.icon className="w-[18px] h-[18px]" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          {isAdminStaff && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition mt-2 ${
                  isActive
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    : 'text-amber-300/80 hover:text-amber-200 hover:bg-amber-500/10'
                }`
              }
            >
              <Shield className="w-[18px] h-[18px]" />
              Admin Console
            </NavLink>
          )}
        </nav>

        {/* Bottom Go Premium Promo Card (matches reference!) */}
        <div className="mt-4 space-y-2.5">
          {!entitlements?.isPremium ? (
            <div className="card-promo-crown rounded-3xl p-4 relative overflow-hidden">
              <div className="flex items-start justify-between mb-1.5">
                <h3 className="text-base font-extrabold text-white leading-tight">Go Premium</h3>
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-300 to-orange flex items-center justify-center shadow-[0_0_20px_rgba(251,191,36,0.5)] -rotate-6 shrink-0">
                  <Crown className="w-5 h-5 text-[#1a0f02]" />
                </div>
              </div>
              <p className="text-[11px] text-purple-200/85 mb-2.5">Unlock all features</p>
              <ul className="space-y-1 text-[11px] text-white/85 mb-3.5">
                <li className="flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-cyan" /> Unlimited Gender Filter
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-accent" /> Only Girls &amp; Only Boys
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-purple-300" /> HD Video &amp; Text Chat
                </li>
              </ul>
              <Link
                to="/pricing"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#FF9F43] via-[#EC4899] to-[#7C3AED] shadow-[0_0_22px_rgba(236,72,153,0.45)] hover:brightness-110 active:scale-[0.98] transition"
              >
                Upgrade Now <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <Link
              to="/subscription"
              className="card-promo-crown rounded-2xl p-3.5 flex items-center justify-between hover:brightness-110 transition"
            >
              <div>
                <p className="text-[11px] text-amber-300 font-bold uppercase tracking-wider">Active Plan</p>
                <p className="text-sm font-extrabold text-white">{entitlements.planName}</p>
              </div>
              <Crown className="w-6 h-6 text-amber-300" />
            </Link>
          )}

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] py-2 text-xs font-medium text-muted hover:text-red-300 hover:border-danger/35 hover:bg-danger/10 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-[100dvh]">
        {/* Top bar */}
        <header className="sticky top-0 z-20 pt-safe flex items-center justify-between gap-3 px-3 sm:px-6 h-14 sm:h-[68px] border-b border-white/[0.07] bg-[#060818]/75 backdrop-blur-2xl">
          <div className="lg:hidden shrink-0">
            <OmniLiveInLogo size="sm" linkTo="/dashboard" />
          </div>

          {/* Sleek Search Bar (matches reference!) */}
          <form onSubmit={handleSearchSubmit} className="hidden lg:flex items-center relative w-full max-w-md">
            <Search className="w-4 h-4 text-muted absolute left-4 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search interests, topics or jump into chat..."
              className="w-full rounded-full bg-white/[0.06] border border-white/10 pl-10 pr-4 py-2 text-xs sm:text-sm text-white placeholder:text-muted/75 outline-none transition focus:border-purple-400/60 focus:bg-white/[0.09] focus:ring-2 focus:ring-primary/25"
            />
          </form>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {reconnecting && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs">
                Reconnecting...
              </span>
            )}

            {/* Free Referral Passes Pill */}
            <Link
              to="/referrals"
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-[#131735]/90 border border-purple-400/35 text-xs font-bold text-white hover:border-accent/60 shadow-[0_0_16px_rgba(124,58,237,0.22)] transition"
              title="Refer friends for free Male & Female video call passes"
            >
              <Gift className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline text-purple-100">Passes</span>
              <span>{user?.referralPassCount ?? 0}</span>
              <span className="w-5 h-5 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-[12px] leading-none font-bold">
                +
              </span>
            </Link>

            <Link
              to="/notifications"
              className="relative w-9 h-9 rounded-full bg-white/[0.06] border border-white/10 text-muted hover:text-white hover:border-cyan/40 flex items-center justify-center transition"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] rounded-full bg-accent text-[9px] font-bold text-white flex items-center justify-center px-1">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </Link>

            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-full bg-white/[0.05] border border-white/10 pl-1 pr-1 sm:pr-3.5 py-1 hover:border-purple-400/50 transition"
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-xs font-bold text-white overflow-hidden">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                ) : (
                  user?.fullName?.slice(0, 1).toUpperCase() || 'U'
                )}
              </div>
              <span className="hidden sm:block text-xs font-semibold text-white max-w-[100px] truncate">
                {user?.fullName?.split(' ')[0] || 'Account'}
              </span>
            </Link>
          </div>
        </header>

        <main className={`flex-1 ${isImmersiveRoute ? 'pb-0' : 'pb-24 lg:pb-8'}`}>
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom nav — hidden during active /chat & /video sessions */}
      {!isImmersiveRoute && (
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#070a1e]/95 backdrop-blur-xl border-t border-white/10 flex items-center justify-around px-2 pt-2"
          style={{ paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom))' }}
        >
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 min-w-[56px] py-1 text-[11px] ${
                isActive ? 'text-cyan font-semibold' : 'text-muted'
              }`
            }
          >
            <Home className="w-5 h-5" />
            <span>Home</span>
          </NavLink>
          <NavLink
            to="/referrals"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 min-w-[56px] py-1 text-[11px] ${
                isActive ? 'text-cyan font-semibold' : 'text-muted'
              }`
            }
          >
            <Gift className="w-5 h-5" />
            <span>Refer</span>
          </NavLink>
          <Link
            to="/searching?mode=video&preference=random"
            aria-label="Start Video Chat"
            className="-mt-7 w-14 h-14 rounded-full bg-gradient-to-br from-[#EC4899] via-[#7C3AED] to-[#2563EB] flex items-center justify-center text-white shadow-[0_0_26px_rgba(124,58,237,0.65)] border-4 border-[#060818] active:scale-95 transition shrink-0"
          >
            <Video className="w-6 h-6" />
          </Link>
          <NavLink
            to="/searching?mode=text&preference=random"
            className="flex flex-col items-center gap-1 min-w-[56px] py-1 text-[11px] text-muted"
          >
            <MessageCircle className="w-5 h-5" />
            <span>Text</span>
          </NavLink>
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 min-w-[56px] py-1 text-[11px] ${
                isActive ? 'text-cyan font-semibold' : 'text-muted'
              }`
            }
          >
            <User className="w-5 h-5" />
            <span>Profile</span>
          </NavLink>
        </nav>
      )}

      <UpgradeModal />
    </div>
  );
}
