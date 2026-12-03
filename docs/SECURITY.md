# ASCENDRA — Security Architecture & Controls

## 1. Authentication & Token Security
- **Password Hashing**: Passwords are salted and hashed with `bcrypt` before persistence; password hashes are excluded from default projections and serialized responses (`serializeUser.js`).
- **Access & Refresh Tokens**: Short-lived JWT access tokens (`JWT_ACCESS_EXPIRES_IN=15m`) kept in client memory (`client/src/api/client.js`), paired with rotating refresh tokens hashed (`SHA-256`) in `User.refreshTokens` and stored strictly in `httpOnly` cookies (`path: '/api/auth'`).
- **Production Cookie Posture**: When `COOKIE_SECURE=true` or `NODE_ENV=production`, refresh cookies enforce `httpOnly: true`, `secure: true`, and `sameSite: 'none'` to operate securely over HTTPS across Vercel and Render origins.
- **Secret Protection**: `server/src/config/env.js` validates environment schema with Zod on boot and refuses production startup if development fallback JWT secrets are present.

## 2. Authorization & Tenant Data Isolation
- **RBAC (`requireRole`)**: Separates `student`, `alumni`, `admin` (Placement Officer), and `superadmin` capabilities. Admin and Knowledge Base routes reject non-admin tokens with `403 FORBIDDEN`.
- **College Isolation (`scopeCollege`)**: Every standard query automatically filters by the authenticated user's `collegeId`.
- **Private User Ownership**: Personal resources (`Application`, `StudyPlan`, `Task`, `ResumeReport`, `SkillAssessment`, `MockInterview`, `LiveInterviewSession`, `Notification`) enforce `{ userId: req.user._id, ...req.collegeFilter }` on read, mutate, and delete operations.

## 3. Transport, Validation & Abuse Prevention
- **HTTP Hardening**: `helmet` sets security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options`, HSTS, CSP).
- **Strict CORS Allow-list**: Only origins explicitly listed in `CORS_ORIGINS` (with `credentials: true`) are accepted; untrusted origins fail preflight/requests.
- **Input Validation**: Request bodies, query strings, and params are validated via Zod schemas (`validate.js`). Centralized `errorHandler.js` suppresses stack traces outside `development`.
- **Rate Limiting**: Global limiter (`300` requests / `15m`), dedicated auth limiter (`40` attempts / `15m`), and per-user AI rate limiter (`AI_RATE_LIMIT_PER_MIN`, default `20/min`).
- **File Uploads**: `multer.memoryStorage()` limits PDF resumes (`MAX_RESUME_SIZE_MB=5`, strict `application/pdf` filter) and optional audio clips (`10 MB`, `audio/*` or `video/webm`).

## 4. AI & Computer Vision Privacy
- **Server-Only Keys**: `GEMINI_API_KEY` is read strictly on the Node.js backend (`server/.env`) and is never bundled into Vite (`VITE_*`) variables.
- **Log Redaction**: Pino redacts `authorization`, `cookie`, `set-cookie`, `password`, `tokenHash`, and API keys from server logs.
- **Biometrics & Local Processing**: MediaPipe Face Landmarker runs locally in the user's browser; raw video frames are never uploaded or saved to MongoDB. Sessions and transcripts can be deleted permanently via `DELETE /api/live-interviews/:id`.
