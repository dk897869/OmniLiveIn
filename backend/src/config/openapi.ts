export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'OmniLiveIn API',
    version: '1.0.0',
    description:
      'REST API for OmniLiveIn — random video & text chat platform with atomic gender-filter trials, Razorpay subscriptions, WebRTC TURN credentials, safety moderation, and admin controls.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': { get: { summary: 'System health check', responses: { '200': { description: 'OK' } } } },
    '/auth/signup': { post: { summary: 'Register adult (18+) user account', responses: { '201': { description: 'Created' } } } },
    '/auth/login': { post: { summary: 'Authenticate user and set HttpOnly refresh cookie', responses: { '200': { description: 'OK' } } } },
    '/auth/refresh': { post: { summary: 'Rotate refresh token cookie and issue new access token', responses: { '200': { description: 'OK' } } } },
    '/auth/logout': { post: { summary: 'Revoke refresh token and clear cookie', responses: { '200': { description: 'OK' } } } },
    '/auth/verify-email': { post: { summary: 'Verify email with link token or 6-digit OTP', responses: { '200': { description: 'OK' } } } },
    '/auth/forgot-password': { post: { summary: 'Request password reset email', responses: { '200': { description: 'OK' } } } },
    '/auth/reset-password': { post: { summary: 'Reset password using token', responses: { '200': { description: 'OK' } } } },
    '/profile': {
      get: { summary: 'Get authenticated profile & entitlements', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
      patch: { summary: 'Update profile & preferences', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
    },
    '/users/dashboard': { get: { summary: 'Dashboard metrics, real online count & recent sessions', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/matchmaking/online-count': { get: { summary: 'Real online user count', responses: { '200': { description: 'OK' } } } },
    '/matchmaking/check-eligibility': { post: { summary: 'Check eligibility before entering queue', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/matchmaking/ice-servers': { get: { summary: 'Generate short-lived TURN/STUN credentials', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/plans': { get: { summary: 'List active INR subscription plans', responses: { '200': { description: 'OK' } } } },
    '/subscriptions/me': { get: { summary: 'Get active subscription, trial quota & history', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/payments/create-order': { post: { summary: 'Create backend-priced Razorpay order', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } } },
    '/payments/verify': { post: { summary: 'Verify Razorpay payment signature & activate subscription', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/payments/webhook': { post: { summary: 'Razorpay HMAC-verified webhook handler (raw body)', responses: { '200': { description: 'OK' } } } },
    '/payments/history': { get: { summary: 'User payment transaction history', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/reports': { post: { summary: 'Submit safety report', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } } },
    '/blocks': {
      get: { summary: 'List blocked users', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
      post: { summary: 'Block a user', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/notifications': { get: { summary: 'List user notifications', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/support/tickets': { post: { summary: 'Submit support ticket', responses: { '201': { description: 'Created' } } } },
    '/admin/overview': { get: { summary: 'Admin analytics & system health', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/admin/users': { get: { summary: 'Search and filter users', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/admin/reports': { get: { summary: 'Moderation report queue', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/admin/payments/export': { get: { summary: 'Export payment records as CSV', security: [{ bearerAuth: [] }], responses: { '200': { description: 'CSV' } } } },
  },
};
