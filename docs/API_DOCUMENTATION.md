# ASCENDRA — REST API Documentation

Base URL (local): `http://localhost:5000/api`  
Authentication: Bearer JWT Access Token (`Authorization: Bearer <token>`) + `httpOnly` Refresh Cookie (`ascendra_refresh` at `/api/auth`).

## Core Endpoints
- `GET /api/health` — Public production health probe returning `{ status, database, geminiConfigured, vectorSearchMode }`.
- `GET /api/search?q=...` — College-scoped quick search across drives and interview experiences.

## Authentication & Profile
- `GET /api/auth/colleges` — Active colleges for registration.
- `POST /api/auth/register` — Student/alumni account signup.
- `POST /api/auth/login` — Issues access token + rotating refresh cookie.
- `POST /api/auth/refresh` — Rotates refresh cookie and returns fresh access token.
- `POST /api/auth/logout` — Revokes refresh token and clears cookie.
- `GET/PATCH /api/profile` — Student profile, skills, CGPA, and persisted light/dark theme.

## Placement Modules (Prompts 1 & 2)
- `GET /api/companies`, `GET /api/companies/:id`, `GET /api/companies/analytics/college`
- `GET/POST /api/drives`, `POST /api/drives/:id/apply`
- `GET/POST/PATCH/DELETE /api/experiences`, upvote, bookmark, comment, report
- `GET/POST/PATCH/DELETE /api/applications`, `GET /api/applications/export.csv`
- `GET/POST/PATCH/DELETE /api/planner/*` (plans, tasks, calendar, reminders, DSA topic tracker)
- `GET /api/prep/dashboard`
- `GET/PATCH /api/notifications/*`
- `/api/admin/*` — Officer CRUD, bulk CSV import, moderation queue, user management, college analytics, audit logs
- `/api/superadmin/*` — Multi-college & admin provisioning

## AI Intelligence & RAG (Prompt 3)
- `POST /api/ai/resumes/analyze`, `GET /api/ai/resumes`, `GET /api/ai/resumes/compare`
- `GET /api/ai/readiness`, `POST /api/ai/readiness/assessments`, `POST /api/ai/readiness/assessments/:id/submit`, `POST /api/ai/readiness/roadmap/sync-tasks`
- `GET/POST /api/ai/interviews/*` — Text mock interview sessions
- `GET/POST /api/ai/english/*` — English assessment template & submission
- `POST /api/ai/rag/query`, `GET/POST/DELETE /api/ai/rag/kb/documents`, `POST /api/ai/rag/kb/reindex`

## Live Interview Room (Prompt 4)
- `GET /api/live-interviews` — User's live interview session history.
- `GET /api/live-interviews/compare?sessionA=...&sessionB=...` — Two-session delta report.
- `GET /api/live-interviews/:id` — Single live interview transcript & report.
- `POST /api/live-interviews/start` — Starts configured session with consent and RAG retrieval.
- `PATCH /api/live-interviews/:id/status` — Pause, resume, or update screen-share/vision summary.
- `POST /api/live-interviews/:id/answer` — Evaluates turn answer & returns adaptive follow-up/next question.
- `POST /api/live-interviews/:id/transcribe` — Optional user-triggered `multipart/form-data` audio clip transcription.
- `POST /api/live-interviews/:id/complete` — Generates separated rubric, speech, and visual observations report.
- `POST /api/live-interviews/:id/tasks/sync` — Pushes recommended tasks to Study Planner.
- `DELETE /api/live-interviews/:id` — Permanently deletes user's live session data.
