import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { API_URL } from '../constants';
import { clearAuth, setCredentials } from './authSlice';
import type { ApiResponse, Entitlements, PlanItem, UserProfile } from '../types';
import type { RootState } from './store';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_URL,
  credentials: 'include', // Send HttpOnly refresh token cookie automatically
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.accessToken;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  },
});

let refreshPromise: Promise<boolean> | null = null;

const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions
) => {
  let result = await rawBaseQuery(args, api, extraOptions);
  const url = typeof args === 'string' ? args : args.url;

  if (
    result.error?.status === 401 &&
    !url.startsWith('/auth/login') &&
    !url.startsWith('/auth/signup') &&
    !url.startsWith('/auth/refresh')
  ) {
    if (!refreshPromise) {
      refreshPromise = (async () => {
        const refreshRes = await rawBaseQuery(
          { url: '/auth/refresh', method: 'POST' },
          api,
          extraOptions
        );
        if (refreshRes.data) {
          const env = refreshRes.data as ApiResponse<{
            accessToken: string;
            user: UserProfile;
            entitlements: Entitlements;
          }>;
          api.dispatch(setCredentials(env.data));
          return true;
        }
        api.dispatch(clearAuth());
        return false;
      })().finally(() => {
        refreshPromise = null;
      });
    }

    const refreshed = await refreshPromise;
    if (refreshed) {
      result = await rawBaseQuery(args, api, extraOptions);
    }
  }
  return result;
};

export const omniApi = createApi({
  reducerPath: 'omniApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'Profile',
    'Dashboard',
    'Plans',
    'Subscription',
    'Payments',
    'Coins',
    'History',
    'Blocks',
    'Notifications',
    'Support',
    'AdminOverview',
    'AdminUsers',
    'AdminReports',
    'AdminPlans',
    'AdminSettings',
    'AdminTickets',
  ],
  endpoints: (builder) => ({
    // Auth
    getAuthConfig: builder.query<
      ApiResponse<{ googleOAuthEnabled: boolean; googleClientId?: string; minimumAge: number }>,
      void
    >({
      query: () => '/auth/config',
    }),
    refreshSession: builder.mutation<
      ApiResponse<{ accessToken: string; user: UserProfile; entitlements: Entitlements }>,
      void
    >({
      query: () => ({ url: '/auth/refresh', method: 'POST' }),
    }),
    login: builder.mutation<
      ApiResponse<{ accessToken: string; user: UserProfile; entitlements: Entitlements }>,
      { email: string; password: string; rememberMe?: boolean }
    >({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
    }),
    googleLogin: builder.mutation<
      ApiResponse<{ accessToken: string; user: UserProfile; entitlements: Entitlements }>,
      { idToken: string; rememberMe?: boolean }
    >({
      query: (body) => ({ url: '/auth/google', method: 'POST', body }),
    }),
    signup: builder.mutation<
      ApiResponse<{
        accessToken: string;
        user: UserProfile;
        entitlements: Entitlements;
        devVerificationOtp?: string;
      }>,
      Record<string, unknown>
    >({
      query: (body) => ({ url: '/auth/signup', method: 'POST', body }),
    }),
    logout: builder.mutation<ApiResponse<null>, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
    }),
    verifyEmail: builder.mutation<
      ApiResponse<{ user: UserProfile }>,
      { token?: string; email?: string; otp?: string }
    >({
      query: (body) => ({ url: '/auth/verify-email', method: 'POST', body }),
    }),
    resendVerification: builder.mutation<ApiResponse<{ devVerificationOtp?: string }>, void>({
      query: () => ({ url: '/auth/resend-verification', method: 'POST' }),
    }),
    forgotPassword: builder.mutation<ApiResponse<{ devResetToken?: string }>, { email: string }>({
      query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }),
    }),
    resetPassword: builder.mutation<
      ApiResponse<null>,
      { token: string; password: string; confirmPassword: string }
    >({
      query: (body) => ({ url: '/auth/reset-password', method: 'POST', body }),
    }),
    changePassword: builder.mutation<
      ApiResponse<null>,
      { currentPassword: string; newPassword: string; confirmPassword: string }
    >({
      query: (body) => ({ url: '/auth/change-password', method: 'POST', body }),
    }),
    deleteAccount: builder.mutation<ApiResponse<null>, { password?: string; confirmText: 'DELETE' }>({
      query: (body) => ({ url: '/auth/account', method: 'DELETE', body }),
    }),

    // Profile & Dashboard
    getProfile: builder.query<ApiResponse<{ user: UserProfile; entitlements: Entitlements }>, void>({
      query: () => '/profile',
      providesTags: ['Profile'],
    }),
    updateProfile: builder.mutation<
      ApiResponse<{ user: UserProfile; entitlements: Entitlements }>,
      Record<string, unknown>
    >({
      query: (body) => ({ url: '/profile', method: 'PATCH', body }),
      invalidatesTags: ['Profile', 'Dashboard'],
    }),
    uploadAvatar: builder.mutation<ApiResponse<{ avatarUrl: string; user: UserProfile }>, FormData>({
      query: (body) => ({ url: '/profile/avatar', method: 'POST', body }),
      invalidatesTags: ['Profile'],
    }),
    getDashboard: builder.query<
      ApiResponse<{
        onlineUsers: number;
        entitlements: Entitlements;
        blockedCount: number;
        stats: { totalChats: number; totalVideoCalls: number; totalSeconds: number };
        preferences: { mode: 'text' | 'video'; gender: 'random' | 'only_girls' | 'only_boys' };
        recentSessions: Array<{
          sessionId: string;
          mode: 'text' | 'video';
          preference: string;
          status: string;
          startedAt: string;
          durationSeconds: number;
          hadVideoCall: boolean;
        }>;
      }>,
      void
    >({
      query: () => '/users/dashboard',
      providesTags: ['Dashboard'],
    }),

    // Matchmaking & WebRTC
    getOnlineCount: builder.query<ApiResponse<{ onlineUsers: number }>, void>({
      query: () => '/matchmaking/online-count',
    }),
    checkEligibility: builder.mutation<
      ApiResponse<{
        allowed: boolean;
        reason?: string;
        status: Entitlements;
        timeoutSeconds: number;
      }>,
      { mode: 'text' | 'video'; preference: 'random' | 'only_girls' | 'only_boys' }
    >({
      query: (body) => ({ url: '/matchmaking/check-eligibility', method: 'POST', body }),
    }),
    getIceServers: builder.query<
      ApiResponse<{ iceServers: RTCIceServer[]; hasTurnRelay: boolean; expiresAt: string }>,
      void
    >({
      query: () => '/matchmaking/ice-servers',
    }),

    // Chat history
    getChatHistory: builder.query<
      ApiResponse<
        Array<{
          sessionId: string;
          mode: 'text' | 'video';
          preference: string;
          partnerAlias: string;
          partnerCountry: string;
          status: string;
          startedAt: string;
          durationSeconds: number;
          hadVideoCall: boolean;
          messageCount: number;
        }>
      >,
      { mode?: string } | void
    >({
      query: (params) => ({
        url: '/chat/history',
        params: params && params.mode && params.mode !== 'all' ? { mode: params.mode } : undefined,
      }),
      providesTags: ['History'],
    }),

    // Plans, Subscriptions & Payments
    getPlans: builder.query<
      ApiResponse<{ plans: PlanItem[]; freeGenderFilterMatches: number }>,
      void
    >({
      query: () => '/plans',
      providesTags: ['Plans'],
    }),
    getMySubscription: builder.query<
      ApiResponse<
        Entitlements & {
          history: Array<{
            id: string;
            planName: string;
            planSlug: string;
            status: string;
            amountInr: number;
            startDate: string;
            endDate: string;
            autoRenew: boolean;
          }>;
        }
      >,
      void
    >({
      query: () => '/subscriptions/me',
      providesTags: ['Subscription'],
    }),
    getPaymentConfig: builder.query<
      ApiResponse<{ razorpayConfigured: boolean; currency: string; mode: string }>,
      void
    >({
      query: () => '/payments/config',
    }),
    createPaymentOrder: builder.mutation<
      ApiResponse<{
        paymentId: string;
        orderId: string;
        razorpayOrderId: string;
        amountPaise: number;
        amountInr: number;
        currency: string;
        keyId: string;
        planName: string;
        invoiceNumber: string;
      }>,
      { planSlug: 'weekly' | 'monthly' | 'quarterly'; idempotencyKey?: string }
    >({
      query: (body) => ({ url: '/payments/create-order', method: 'POST', body }),
    }),
    createPaymentIntent: builder.mutation<
      ApiResponse<{
        id: string;
        orderId: string;
        invoiceNumber: string;
        planSlug: string;
        planName: string;
        amountInr: number;
        method: 'upi_qr' | 'debit_card';
        status: string;
        upiUri: string;
      }>,
      { planSlug: 'weekly' | 'monthly' | 'quarterly'; method: 'upi_qr' | 'debit_card' }
    >({
      query: (body) => ({ url: '/payments/create-intent', method: 'POST', body }),
      invalidatesTags: ['Payments'],
    }),
    markPaymentFailed: builder.mutation<
      ApiResponse<{ id: string; orderId: string; status: string }>,
      { orderId: string; reason?: string }
    >({
      query: (body) => ({ url: '/payments/mark-failed', method: 'POST', body }),
      invalidatesTags: ['Payments'],
    }),
    verifyPayment: builder.mutation<
      ApiResponse<{
        status: 'captured' | 'pending';
        payment?: { id: string; invoiceNumber: string; planName: string; amountInr: number };
        subscription?: { endDate: string; planName: string };
      }>,
      { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
    >({
      query: (body) => ({ url: '/payments/verify', method: 'POST', body }),
      invalidatesTags: ['Subscription', 'Dashboard', 'Payments', 'Profile'],
    }),
    getPaymentHistory: builder.query<
      ApiResponse<
        Array<{
          id: string;
          orderId?: string;
          invoiceNumber: string;
          planName: string;
          amountInr: number;
          coinsUsed?: number;
          status: string;
          method: string;
          razorpayOrderId: string;
          createdAt: string;
        }>
      >,
      void
    >({
      query: () => '/payments/history',
      providesTags: ['Payments'],
    }),
    // Coins & Rewards
    getCoinSummary: builder.query<
      ApiResponse<{
        coinBalance: number;
        welcomeBonusCoins: number;
        genderFilterCoinCost: number;
        referral: {
          code: string;
          count: number;
          perFriendCoins: number;
          milestoneTarget: number;
          milestoneTotalCoins: number;
          milestoneExtraCoins: number;
          milestoneClaimed: boolean;
          hasUsedReferral: boolean;
        };
        checkIn: {
          streak: number;
          claimedToday: boolean;
          nextDay: number;
          rewards: number[];
        };
        tasks: Array<{
          id: string;
          title: string;
          description: string;
          coins: number;
          href: string;
          completed: boolean;
          claimed: boolean;
          autoCredited: boolean;
        }>;
        transactions: Array<{
          id: string;
          type: string;
          amount: number;
          balanceAfter: number;
          description: string;
          createdAt: string;
        }>;
      }>,
      void
    >({
      query: () => '/coins/summary',
      providesTags: ['Coins'],
    }),
    claimCheckIn: builder.mutation<
      ApiResponse<{ day: number; rewardCoins: number; coinBalance: number; checkInStreak: number }>,
      void
    >({
      query: () => ({ url: '/coins/check-in', method: 'POST' }),
      invalidatesTags: ['Coins', 'Profile'],
    }),
    applyReferral: builder.mutation<
      ApiResponse<{ applied: boolean; referrerRewarded?: number; milestoneAwarded?: boolean }>,
      { code: string }
    >({
      query: (body) => ({ url: '/coins/apply-referral', method: 'POST', body }),
      invalidatesTags: ['Coins', 'Profile'],
    }),
    claimTask: builder.mutation<
      ApiResponse<{ taskId: string; coinsEarned: number; coinBalance: number }>,
      string
    >({
      query: (taskId) => ({ url: `/coins/tasks/${taskId}/claim`, method: 'POST' }),
      invalidatesTags: ['Coins', 'Profile'],
    }),
    unlockGenderFilterWithCoins: builder.mutation<
      ApiResponse<{ coinBalance: number; remainingGenderFilterMatches: number }>,
      void
    >({
      query: () => ({ url: '/coins/unlock-gender-filter', method: 'POST' }),
      invalidatesTags: ['Coins', 'Subscription', 'Dashboard', 'Profile'],
    }),
    redeemSubscriptionWithCoins: builder.mutation<
      ApiResponse<{
        coinBalance: number;
        order: {
          id: string;
          orderId: string;
          invoiceNumber: string;
          planName: string;
          amountInr: number;
          coinsUsed: number;
          method: string;
          status: string;
        };
        subscription: {
          id: string;
          planSlug: string;
          planName: string;
          startDate: string;
          endDate: string;
          status: string;
        };
      }>,
      { planSlug: 'weekly' | 'monthly' | 'quarterly' }
    >({
      query: (body) => ({ url: '/coins/redeem-subscription', method: 'POST', body }),
      invalidatesTags: ['Coins', 'Subscription', 'Payments', 'Dashboard', 'Profile'],
    }),
    getInvoice: builder.query<ApiResponse<Record<string, unknown>>, string>({
      query: (id) => `/payments/${id}/invoice`,
    }),

    // Safety & Blocks
    createReport: builder.mutation<
      ApiResponse<{ id: string }>,
      { sessionId?: string; reportedUserId?: string; reason: string; description?: string }
    >({
      query: (body) => ({ url: '/reports', method: 'POST', body }),
    }),
    getBlockedUsers: builder.query<
      ApiResponse<Array<{ id: string; blockedUserId: string; label: string; createdAt: string }>>,
      void
    >({
      query: () => '/blocks',
      providesTags: ['Blocks'],
    }),
    blockUser: builder.mutation<ApiResponse<null>, { sessionId?: string; blockedUserId?: string }>({
      query: (body) => ({ url: '/blocks', method: 'POST', body }),
      invalidatesTags: ['Blocks', 'Dashboard'],
    }),
    unblockUser: builder.mutation<ApiResponse<null>, string>({
      query: (blockedUserId) => ({ url: `/blocks/${blockedUserId}`, method: 'DELETE' }),
      invalidatesTags: ['Blocks', 'Dashboard'],
    }),

    // Notifications & Support
    getNotifications: builder.query<
      ApiResponse<{
        items: Array<{
          id: string;
          title: string;
          body: string;
          type: string;
          link?: string;
          isRead: boolean;
          createdAt: string;
        }>;
        unreadCount: number;
      }>,
      void
    >({
      query: () => '/notifications',
      providesTags: ['Notifications'],
    }),
    markNotificationRead: builder.mutation<ApiResponse<null>, string>({
      query: (id) => ({ url: `/notifications/${id}/read`, method: 'PATCH' }),
      invalidatesTags: ['Notifications'],
    }),
    markAllNotificationsRead: builder.mutation<ApiResponse<null>, void>({
      query: () => ({ url: '/notifications/read-all', method: 'PATCH' }),
      invalidatesTags: ['Notifications'],
    }),
    createSupportTicket: builder.mutation<
      ApiResponse<{ id: string }>,
      { name: string; email: string; subject: string; category?: string; message: string }
    >({
      query: (body) => ({ url: '/support/tickets', method: 'POST', body }),
      invalidatesTags: ['Support'],
    }),
    getMyTickets: builder.query<ApiResponse<Array<Record<string, unknown>>>, void>({
      query: () => '/support/tickets/mine',
      providesTags: ['Support'],
    }),

    // Admin
    getAdminOverview: builder.query<ApiResponse<Record<string, unknown>>, void>({
      query: () => '/admin/overview',
      providesTags: ['AdminOverview'],
    }),
    getAdminUsers: builder.query<
      ApiResponse<Array<Record<string, unknown>>>,
      { search?: string; status?: string } | void
    >({
      query: (params) => ({ url: '/admin/users', params: params || undefined }),
      providesTags: ['AdminUsers'],
    }),
    adminUserAction: builder.mutation<
      ApiResponse<Record<string, unknown>>,
      { id: string; action: string; reason?: string; durationDays?: number; role?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/admin/users/${id}/action`, method: 'PATCH', body }),
      invalidatesTags: ['AdminUsers', 'AdminOverview'],
    }),
    getAdminReports: builder.query<ApiResponse<Array<Record<string, unknown>>>, void>({
      query: () => '/admin/reports',
      providesTags: ['AdminReports'],
    }),
    adminReviewReport: builder.mutation<
      ApiResponse<Record<string, unknown>>,
      { id: string; status: string; actionTaken?: string; reviewNotes?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/admin/reports/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['AdminReports', 'AdminOverview', 'AdminUsers'],
    }),
    getAdminPayments: builder.query<ApiResponse<Array<Record<string, unknown>>>, void>({
      query: () => '/admin/payments',
    }),
    getAdminSettings: builder.query<ApiResponse<Record<string, unknown>>, void>({
      query: () => '/admin/settings',
      providesTags: ['AdminSettings'],
    }),
    updateAdminSettings: builder.mutation<
      ApiResponse<Record<string, unknown>>,
      Record<string, unknown>
    >({
      query: (body) => ({ url: '/admin/settings', method: 'PATCH', body }),
      invalidatesTags: ['AdminSettings', 'Plans'],
    }),
    getAdminTickets: builder.query<ApiResponse<Array<Record<string, unknown>>>, void>({
      query: () => '/admin/tickets',
      providesTags: ['AdminTickets'],
    }),
    updateAdminTicket: builder.mutation<
      ApiResponse<Record<string, unknown>>,
      { id: string; status?: string; adminReply?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/admin/tickets/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['AdminTickets', 'AdminOverview'],
    }),
    getAdminAuditLogs: builder.query<ApiResponse<Array<Record<string, unknown>>>, void>({
      query: () => '/admin/audit-logs',
    }),
  }),
});

export const {
  useGetAuthConfigQuery,
  useRefreshSessionMutation,
  useLoginMutation,
  useGoogleLoginMutation,
  useSignupMutation,
  useLogoutMutation,
  useVerifyEmailMutation,
  useResendVerificationMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useChangePasswordMutation,
  useDeleteAccountMutation,
  useGetProfileQuery,
  useUpdateProfileMutation,
  useUploadAvatarMutation,
  useGetDashboardQuery,
  useGetOnlineCountQuery,
  useCheckEligibilityMutation,
  useLazyGetIceServersQuery,
  useGetChatHistoryQuery,
  useGetPlansQuery,
  useGetMySubscriptionQuery,
  useGetPaymentConfigQuery,
  useCreatePaymentOrderMutation,
  useCreatePaymentIntentMutation,
  useMarkPaymentFailedMutation,
  useVerifyPaymentMutation,
  useGetPaymentHistoryQuery,
  useGetCoinSummaryQuery,
  useClaimCheckInMutation,
  useApplyReferralMutation,
  useClaimTaskMutation,
  useUnlockGenderFilterWithCoinsMutation,
  useRedeemSubscriptionWithCoinsMutation,
  useGetInvoiceQuery,
  useCreateReportMutation,
  useGetBlockedUsersQuery,
  useBlockUserMutation,
  useUnblockUserMutation,
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useCreateSupportTicketMutation,
  useGetMyTicketsQuery,
  useGetAdminOverviewQuery,
  useGetAdminUsersQuery,
  useAdminUserActionMutation,
  useGetAdminReportsQuery,
  useAdminReviewReportMutation,
  useGetAdminPaymentsQuery,
  useGetAdminSettingsQuery,
  useUpdateAdminSettingsMutation,
  useGetAdminTicketsQuery,
  useUpdateAdminTicketMutation,
  useGetAdminAuditLogsQuery,
} = omniApi;
