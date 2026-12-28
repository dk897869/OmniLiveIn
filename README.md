# OmniLiveIn — Random Video & Text Chat Platform

OmniLiveIn is a full-stack **MERN + TypeScript + Socket.IO + WebRTC + Redis + Razorpay** platform for real-time 1-on-1 random text and video chats for verified adults (18+).

## Key Features

- **Real-Time Random Chat (Always Free & Unlimited)**: Instant text and peer-to-peer WebRTC video matching.
- **Gender Filter Matching (`Only Girls` / `Only Boys`)**:
  - Configurable shared trial quota of **2 free successful matches** per account (default).
  - Trials are deducted **atomically** in MongoDB *only when a match is actually established* — never while searching or when no partner is available.
  - Concurrent requests cannot bypass or double-deduct trial credits.
  - Random matching remains free and unlimited even after trial exhaustion.
- **Exact INR Subscription Pricing (No Auto-Renewal, No Fake Discounts)**:
  - **Free**: ₹0 — Unlimited random chat + 2 free gender-filter trial matches
  - **Weekly Premium**: ₹200 / 7 days
  - **Monthly Premium**: ₹600 / 1 calendar month (*Recommended*)
  - **Quarterly Premium**: ₹1600 / 3 calendar months
- **Razorpay Integration**: Backend-priced order creation, constant-time HMAC-SHA256 signature verification, raw-body webhook signature verification, idempotent webhook processing (`PaymentWebhookEvent`), and exactly-once subscription activation.
- **Authentication & Security**:
  - Adults-only (18+) DOB check and confirmation
  - Access JWT stored strictly in **Redux memory** (never `localStorage`)
  - Refresh tokens stored **hashed (SHA-256)** in MongoDB, rotated on every refresh with **reuse detection**, delivered via **HttpOnly** cookie
  - Email verification (URL token + 6-digit OTP), password reset, change password, account deletion
  - Helmet headers, strict CORS, rate limiting, NoSQL operator sanitization, Zod validation, Pino log redaction
- **WebRTC Video Calling**: Browser-to-browser P2P video with short-lived Coturn TURN credentials (`GET /api/v1/matchmaking/ice-servers`), SDP offer/answer & ICE candidate signaling over Socket.IO, ICE restart, mute/camera/flip/PiP/fullscreen controls, and collapsible in-call chat.
- **Safety & Privacy**:
  - Private text messages are **ephemeral by default** (not stored permanently unless explicitly enabled for moderation with TTL expiry).
  - One-tap Report, Block, and End Chat are always free.
  - Blocked pairs are never re-matched.
  - Honest moderation status: automated AI moderation reports `false` until an external provider is configured.
- **Admin Console (`/admin`)**: RBAC (`admin`, `moderator`, `support`), live metrics, user suspend/ban/unban, report moderation queue, payment history + CSV export, support tickets, trial quota configuration, audit logs, and system health. Admins cannot view live video calls or read private chats.

---

## Project Structure

```text
OmniLiveIn/
├── frontend/                 # React 18 + Vite + TS + Tailwind + Redux/RTK Query + WebRTC
├── backend/                  # Express + TS + Mongoose + Socket.IO + Redis + Razorpay
├── infrastructure/
│   ├── coturn/turnserver.conf
│   └── nginx/nginx.conf
├── .github/workflows/ci.yml
└── docker-compose.yml
```

---

## Local Development Setup

### Prerequisites
- Node.js `>= 20`
- MongoDB (local or MongoDB Atlas URI)
- Redis *(optional locally — falls back to in-memory store with warning; required for multi-node horizontal scaling)*

### 1. Backend
```bash
cd backend
cp .env.example .env
# Edit .env with your MONGODB_URI and secrets
npm install
npm run seed        # Seeds plans, AppSettings, and initial admin user
npm run dev         # Starts on http://localhost:5000 (Swagger docs at /api/docs)
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev         # Starts on http://localhost:5173 (proxies /api and /socket.io to :5000)
```

### 3. Run Automated Tests
```bash
cd backend
npm test            # Runs Vitest + Supertest + Socket.IO against MongoMemoryServer
```

---

## REST API Overview (`/api/v1`)

Interactive OpenAPI documentation is served at `http://localhost:5000/api/docs`.

| Prefix | Purpose |
|---|---|
| `/api/v1/health` | Dependency health check |
| `/api/v1/auth` | Signup, login, Google OAuth, refresh rotation, logout, email OTP, password reset, account delete |
| `/api/v1/profile` | Profile read/update, avatar upload |
| `/api/v1/users` | Dashboard summary & recent session metadata |
| `/api/v1/matchmaking` | Real online count, eligibility check, short-lived STUN/TURN credentials |
| `/api/v1/chat` | Session metadata history & retention policy |
| `/api/v1/plans` | Authoritative INR subscription plans |
| `/api/v1/subscriptions` | Active subscription, trial quota & history |
| `/api/v1/payments` | Order creation, checkout signature verification, raw-body webhook, history & invoices |
| `/api/v1/reports` | Report submission, appeals, moderation provider status |
| `/api/v1/blocks` | Block / unblock users |
| `/api/v1/notifications` | In-app notifications |
| `/api/v1/support` | Public & authenticated support tickets |
| `/api/v1/admin` | RBAC-protected analytics, users, reports, payments CSV export, settings & audit logs |

## Socket.IO Events

Authenticated via `socket.handshake.auth.token` (access JWT):

`user:online`, `presence:count`, `presence:get`, `match:join`, `match:cancel`, `match:searching`, `match:found`, `match:next`, `match:leave`, `match:ended`, `match:error`, `chat:message`, `chat:typing`, `chat:stop-typing`, `chat:delivered`, `video:request`, `video:accept`, `video:reject`, `webrtc:offer`, `webrtc:answer`, `webrtc:ice-candidate`, `call:end`, `call:reconnect`, `user:report`, `user:block`, `notification:new`, `subscription:updated`.

---

## Production Deployment (Docker Compose)

1. Provision a persistent server (do **not** deploy Socket.IO backend to short-lived serverless functions).
2. Configure `backend/.env` with strong secrets, MongoDB Atlas URI, managed Redis URL, Razorpay credentials, SMTP credentials, and Coturn shared secret.
3. Update `infrastructure/coturn/turnserver.conf` with your domain `realm`, `external-ip`, TLS certs, and matching `static-auth-secret`.
4. Place TLS certificates in `infrastructure/certs/` and configure HTTPS server block in `infrastructure/nginx/nginx.conf`.
5. Register your Razorpay webhook endpoint at `https://<your-domain>/api/v1/payments/webhook` for `payment.captured`, `order.paid`, `payment.failed`, and `refund.processed`.
6. Start the stack:
```bash
docker compose up -d --build
```

## External Configuration Needed Before Live Launch

- `MONGODB_URI`: MongoDB Atlas or self-hosted MongoDB replica set
- `REDIS_URL`: Managed Redis (required for multi-instance matchmaking & Socket.IO adapter)
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (test mode first)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `VITE_GOOGLE_CLIENT_ID` (optional Google OAuth)
- `TURN_URL`, `TURN_SHARED_SECRET` + Coturn public server & TLS certs
- External automated moderation API provider (optional; currently human review only)
- Production JWT secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`) and strong `ADMIN_PASSWORD`
