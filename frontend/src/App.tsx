import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAppDispatch } from './redux/store';
import { clearAuth, markInitialized, setCredentials } from './redux/authSlice';
import { useRefreshSessionMutation } from './redux/api';
import { SocketProvider } from './context/SocketContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { AppLayout } from './layouts/AppLayout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PageLoader } from './components/LoadingState';

// Route-based code splitting for fast initial bundle
const LandingPage = lazy(() => import('./pages/home/LandingPage'));
const LegalPage = lazy(() => import('./pages/home/LegalPage'));
const DashboardPage = lazy(() => import('./pages/home/DashboardPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const SignupPage = lazy(() => import('./pages/auth/SignupPage'));
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const ProfileSetupPage = lazy(() => import('./pages/auth/ProfileSetupPage'));
const SearchingPage = lazy(() => import('./pages/chat/SearchingPage'));
const TextChatPage = lazy(() => import('./pages/chat/TextChatPage'));
const HistoryPage = lazy(() => import('./pages/chat/HistoryPage'));
const VideoCallPage = lazy(() => import('./pages/video/VideoCallPage'));
const PricingPage = lazy(() => import('./pages/subscription/PricingPage'));
const SubscriptionPage = lazy(() => import('./pages/subscription/SubscriptionPage'));
const CheckoutPage = lazy(() => import('./pages/payment/CheckoutPage'));
const PaymentProcessingPage = lazy(() =>
  import('./pages/payment/PaymentStatusPages').then((m) => ({ default: m.PaymentProcessingPage }))
);
const PaymentSuccessPage = lazy(() =>
  import('./pages/payment/PaymentStatusPages').then((m) => ({ default: m.PaymentSuccessPage }))
);
const PaymentFailurePage = lazy(() =>
  import('./pages/payment/PaymentStatusPages').then((m) => ({ default: m.PaymentFailurePage }))
);
const PaymentPendingPage = lazy(() =>
  import('./pages/payment/PaymentStatusPages').then((m) => ({ default: m.PaymentPendingPage }))
);
const PaymentHistoryPage = lazy(() =>
  import('./pages/payment/PaymentStatusPages').then((m) => ({ default: m.PaymentHistoryPage }))
);
const InvoiceDetailPage = lazy(() =>
  import('./pages/payment/PaymentStatusPages').then((m) => ({ default: m.InvoiceDetailPage }))
);
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage'));
const ReferralsPage = lazy(() => import('./pages/referrals/ReferralsPage'));
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage'));
const NotificationsPage = lazy(() => import('./pages/settings/NotificationsPage'));
const SupportPage = lazy(() => import('./pages/support/SupportPage'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const NotFoundPage = lazy(() =>
  import('./pages/home/ErrorPages').then((m) => ({ default: m.NotFoundPage }))
);
const UnauthorizedPage = lazy(() =>
  import('./pages/home/ErrorPages').then((m) => ({ default: m.UnauthorizedPage }))
);
const MaintenancePage = lazy(() =>
  import('./pages/home/ErrorPages').then((m) => ({ default: m.MaintenancePage }))
);

let bootRefreshStarted = false;

export function App() {
  const dispatch = useAppDispatch();
  const [refreshSession] = useRefreshSessionMutation();

  // Attempt silent HttpOnly cookie refresh once on app load when a session hint is present
  useEffect(() => {
    if (bootRefreshStarted) return;
    let hasSessionHint = false;
    try {
      hasSessionHint = localStorage.getItem('omni_has_session') === '1';
    } catch {
      hasSessionHint = false;
    }

    if (!hasSessionHint) {
      dispatch(markInitialized());
      return;
    }

    bootRefreshStarted = true;
    refreshSession()
      .unwrap()
      .then((res) => {
        dispatch(setCredentials(res.data));
      })
      .catch(() => {
        dispatch(clearAuth());
        dispatch(markInitialized());
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ErrorBoundary>
      <SocketProvider>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/terms" element={<LegalPage type="terms" />} />
            <Route path="/privacy" element={<LegalPage type="privacy" />} />
            <Route path="/guidelines" element={<LegalPage type="guidelines" />} />
            <Route path="/refund-policy" element={<LegalPage type="refund" />} />
            <Route path="/pricing" element={<PricingPage />} />

            {/* Auth */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<LoginPage isAdmin />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/verify-otp" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/age-check" element={<ProfileSetupPage />} />

            {/* Protected App Shell */}
            <Route element={<ProtectedRoute />}>
              <Route path="/profile-setup" element={<ProfileSetupPage />} />
              <Route element={<AppLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/searching" element={<SearchingPage />} />
                <Route path="/chat" element={<TextChatPage />} />
                <Route path="/chat/:sessionId" element={<TextChatPage />} />
                <Route path="/video" element={<VideoCallPage />} />
                <Route path="/video/:sessionId" element={<VideoCallPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/subscription" element={<SubscriptionPage />} />
                <Route path="/checkout/:planId" element={<CheckoutPage />} />
                <Route path="/payment/processing" element={<PaymentProcessingPage />} />
                <Route path="/payment/success" element={<PaymentSuccessPage />} />
                <Route path="/payment/failure" element={<PaymentFailurePage />} />
                <Route path="/payment/pending" element={<PaymentPendingPage />} />
                <Route path="/payments/history" element={<PaymentHistoryPage />} />
                <Route path="/orders" element={<PaymentHistoryPage />} />
                <Route path="/referrals" element={<ReferralsPage />} />
                <Route path="/invoices/:paymentId" element={<InvoiceDetailPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/profile/edit" element={<ProfilePage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/support" element={<SupportPage />} />
              </Route>
            </Route>

            {/* Admin RBAC Route */}
            <Route element={<ProtectedRoute requireAdmin />}>
              <Route element={<AppLayout />}>
                <Route path="/admin" element={<AdminDashboardPage />} />
              </Route>
            </Route>

            <Route path="/unauthorized" element={<UnauthorizedPage />} />
            <Route path="/maintenance" element={<MaintenancePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: '#10152D',
              color: '#fff',
              border: '1px solid rgba(124,58,237,0.45)',
              fontSize: '13px',
            },
          }}
        />
      </SocketProvider>
    </ErrorBoundary>
  );
}

export default App;
