import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Clock,
  Crown,
  Gift,
  Home,
  LogOut,
  MessageCircle,
  Settings,
  Shield,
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
  const onlineUsers = useAppSelector((s) => s.chat.onlineUsers);
  const unread = useAppSelector((s) => s.chat.unreadNotifications);
  const reconnecting = useAppSelector((s) => s.chat.reconnecting);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [logout] = useLogoutMutation();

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

  const isAdminStaff = user && ['admin', 'moderator', 'support'].includes(user.role);

  const navItems = [
    { to: '/dashboard', label: 'Home', icon: Home },
    { to: '/referrals', label: 'Refer & Earn', icon: Gift },
    { to: '/history', label: 'History', icon: Clock },
    { to: '/pricing', label: 'Premium', icon: Crown },
    { to: '/orders', label: 'Orders', icon: Shield },
    { to: '/profile', label: 'Profile', icon: User },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-[100dvh] nebula-bg flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-white/10 bg-[#070b20]/90 backdrop-blur-xl px-4 py-5 z-30">
        <OmniLiveInLogo size="sm" linkTo="/dashboard" className="px-2 mb-6" />

        <nav className="flex-1 space-y-1.5">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-gradient-to-r from-primary/35 to-secondary/20 text-white border border-primary/40 shadow-neon-purple'
                    : 'text-muted hover:text-white hover:bg-white/5 border border-transparent'
                }`
              }
            >
              <item.icon className="w-4.5 h-4.5" />
              {item.label}
            </NavLink>
          ))}

          <Link
            to="/searching?mode=text&preference=random"
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-muted hover:text-white hover:bg-white/5 transition"
          >
            <MessageCircle className="w-4.5 h-4.5 text-cyan" />
            Random Text
          </Link>

          <Link
            to="/searching?mode=video&preference=random"
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-gradient shadow-neon-blue mt-3 hover:brightness-110 transition"
          >
            <Video className="w-4.5 h-4.5" />
            Start Video Chat
          </Link>

          {isAdminStaff && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition mt-2 ${
                  isActive
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    : 'text-amber-300/80 hover:text-amber-200 hover:bg-amber-500/10'
                }`
              }
            >
              <Shield className="w-4.5 h-4.5" />
              Admin Console
            </NavLink>
          )}
        </nav>

        {/* Bottom plan summary */}
        <div className="mt-4 space-y-3">
          <div className="rounded-2xl bg-surface/80 border border-white/10 p-3.5">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-muted">Online now</span>
              <span className="inline-flex items-center gap-1.5 text-success font-semibold">
                <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
                {onlineUsers}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Plan</span>
              <span
                className={`font-semibold ${
                  entitlements?.isPremium ? 'text-amber-300' : 'text-cyan'
                }`}
              >
                {entitlements?.isPremium ? entitlements.planName : 'Free'}
              </span>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-danger/35 bg-danger/10 py-2.5 text-sm font-medium text-red-300 hover:bg-danger/20 transition"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-[100dvh]">
        {/* Top bar */}
        <header className="sticky top-0 z-20 pt-safe flex items-center justify-between px-3 sm:px-6 h-14 sm:h-16 border-b border-white/10 bg-[#060818]/85 backdrop-blur-xl">
          <div className="lg:hidden">
            <OmniLiveInLogo size="sm" linkTo="/dashboard" />
          </div>
          <div className="hidden lg:flex items-center gap-2 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success/10 border border-success/30 text-success font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-success" />
              {onlineUsers} Online
            </span>
            {entitlements?.isPremium ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 font-semibold">
                <Crown className="w-3.5 h-3.5" />
                {entitlements.planName}
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-muted">
                {entitlements?.trial.message ?? '2 of 2 free matches remaining'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/referrals"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent/15 border border-accent/40 text-xs font-bold text-pink-200 hover:bg-accent/25 transition"
              title="Refer friends for free video call passes"
            >
              <Gift className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Passes:</span>
              <span>{user?.referralPassCount ?? 0}</span>
            </Link>
            <span className="lg:hidden inline-flex items-center gap-1 px-2 py-1 rounded-full bg-success/10 border border-success/30 text-[10px] font-semibold text-success">
              <span className="w-1.5 h-1.5 rounded-full bg-success" />
              {onlineUsers}
            </span>
            {reconnecting && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs">
                Reconnecting...
              </span>
            )}
            <Link
              to="/notifications"
              className="relative p-2 sm:p-2.5 rounded-xl bg-white/5 border border-white/10 text-muted hover:text-white hover:border-cyan/40 transition"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-accent text-[10px] font-bold text-white flex items-center justify-center px-1">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </Link>
            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 pl-1 pr-1 sm:pr-3 py-1 hover:border-primary/50 transition"
            >
              <div className="w-7 h-7 rounded-lg bg-brand-gradient flex items-center justify-center text-xs font-bold text-white overflow-hidden">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                ) : (
                  user?.fullName?.slice(0, 1).toUpperCase() || 'U'
                )}
              </div>
              <span className="hidden sm:block text-xs font-medium text-white max-w-[110px] truncate">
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
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#070b20]/95 backdrop-blur-xl border-t border-white/10 flex items-center justify-around px-2 pt-2"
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
            to="/history"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 min-w-[56px] py-1 text-[11px] ${
                isActive ? 'text-cyan font-semibold' : 'text-muted'
              }`
            }
          >
            <Clock className="w-5 h-5" />
            <span>History</span>
          </NavLink>
          <Link
            to="/searching?mode=video&preference=random"
            aria-label="Start Video Chat"
            className="-mt-7 w-14 h-14 rounded-full bg-blue-gradient flex items-center justify-center text-white shadow-[0_0_24px_rgba(0,212,255,0.55)] border-4 border-[#060818] active:scale-95 transition shrink-0"
          >
            <Video className="w-6 h-6" />
          </Link>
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
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 min-w-[56px] py-1 text-[11px] ${
                isActive ? 'text-cyan font-semibold' : 'text-muted'
              }`
            }
          >
            <Settings className="w-5 h-5" />
            <span>Settings</span>
          </NavLink>
        </nav>
      )}

      <UpgradeModal />
    </div>
  );
}
