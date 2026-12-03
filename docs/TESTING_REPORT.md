# ASCENDRA — Testing & Verification Report

All results recorded below reflect actual executed commands and observed outcomes after final code edits.

## 1. Automated Backend Unit & Supertest API Suite
Command: `npm --prefix server test` (`node --test tests/*.test.js`)  
Result: **30/30 passed** (`0` failed, `0` skipped)

Covered suites:
- [security.api.test.js](file:///d:/Ascendra/server/tests/security.api.test.js): `GET /api/health` non-sensitive payload check, clean 24-hex `collegeId` token normalization (`signAccessToken`), Helmet headers + strict CORS allow-list (`supertest`), 401 enforcement across protected routes with missing/tampered tokens, `httpOnly` refresh cookie settings.
- [liveInterview.service.test.js](file:///d:/Ascendra/server/tests/liveInterview.service.test.js): `computeLiveRubricScore` (`project` criteria), `aggregateSessionCommunication` (WPM, filler %, leading `'so'` fillers, repeated words, measurable pauses), `transcribeAudioBuffer` fallback when `GEMINI_API_KEY` is absent, `sanitizeVisualMetrics` consent enforcement, `compareLiveSessions`, and `401` route boundaries.
- Existing Prompt 1–3 suites: RBAC (`requireRole`), per-user AI rate limiting (`checkAiRateLimit`), `401` on `/api/ai/resumes`, Kanban funnel & CSV formula injection protection (`applications.service.test.js`), anonymous experience masking & Verified Alumni moderation (`experiences.service.test.js`), rubric & speech indicators (`interviewEngine.service.test.js`), study planner progress & DSA weak-topic detection (`planner.service.test.js`), chunking & deterministic embeddings (`rag.service.test.js`), readiness & assessment grading (`readiness.service.test.js`), skill normalization & deterministic extraction (`skillTaxonomy.service.test.js`).

## 2. Automated Frontend Component Suite (Vitest + React Testing Library)
Command: `npm --prefix client test` (`vitest run`)  
Result: **3/3 passed** (`0` failed, `0` skipped)

Covered interactions ([LiveAndSecurity.test.jsx](file:///d:/Ascendra/client/src/tests/LiveAndSecurity.test.jsx)):
- `PreInterviewSetup`: Verified consent dependency (toggling off webcam consent disables & unchecks MediaPipe visual analysis), selected interview type card, and verified interview start payload dispatch.
- `LiveReportView`: Verified separate rendering of Answer Quality, Communication Practice Metrics, and Visual Observations cards, `[SAMPLE]` badge display, and two-step Delete Session confirmation guard.
- `PrivacyMethodologyContent`: Verified transparent disclosure of non-measurable traits and Score Separation Guarantee.

## 3. Linting & Production Bundle Verification
- `npm --prefix server run lint`: **0 errors, 0 warnings**
- `npm --prefix client run lint`: **0 errors** (`3` pre-existing `react-refresh/only-export-components` warnings in `Toast.jsx`, `AuthContext.jsx`, and `ThemeContext.jsx`)
- `npm --prefix client run build`: Exited `0` (`dist/index.html` built cleanly in `27.88s`)

## 4. End-to-End Integration & Security Verification (Local MongoDB)
Ran real Express HTTP E2E checks against local MongoDB (`mongodb://127.0.0.1:27017/ascendra`):
- Confirmed `GET /api/health` returned `200` with `database: "connected"`.
- Verified login (`POST /api/auth/login`) and `httpOnly` cookie rotation (`POST /api/auth/refresh`), plus log redaction (`[REDACTED]`) for `authorization`, `cookie`, and `set-cookie`.
- Verified student endpoints across Prompts 1–4 (`/prep/dashboard`, `/companies`, `/experiences`, `/planner/plans`, `/ai/readiness/evaluate`, `/ai/english/history`, `/applications`, `/live-interviews/*`) and Prompt 4 multipart `/transcribe` fallback.
- Verified cross-student isolation (`404` when Student B attempts to access Student A's `LiveInterviewSession` or `Application`), RBAC isolation (`403` when Student accesses `/admin/*` or `/ai/rag/kb/reindex` or `/superadmin/*`), admin routes (`200` for `officer@horizon.sample.edu`), and foreign/invalid JWT rejection (`401`).

## 5. Manual & Cloud Items Requiring Real Browser / Account Authorization
- **Playwright Live Cloud Browser Smoke Test**: Not executed against Vercel/Render because cloud deployment & GitHub authentication require user login/credentials (see Deployment Summary).
- **Live Camera / Mic / Screen Share / MediaPipe `.task` Download**: Verified via unit tests, Vite build, and static capability/error guards; end-to-end webcam hardware and Web Speech API recognition should be verified manually in Chrome/Edge over HTTPS after deploying to Vercel.
