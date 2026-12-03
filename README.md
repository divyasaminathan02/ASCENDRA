# ASCENDRA — *Rise ready.*

An AI-powered placement preparation platform for college students, alumni, and campus placement teams.

---

## Problem Statement & Solution

Campus placement preparation is often fragmented across disconnected spreadsheets, static question lists, unverified interview rumors, and generic AI chat tools that lack college context or honest evaluation rubrics.

**ASCENDRA (*"Rise ready."*)** unifies the complete placement journey inside one college-scoped MERN platform:
- Structured company insights, verified alumni experiences, and Kanban application tracking.
- Targeted DSA practice and interview-dated study planning.
- Centralized Gemini + RAG pipelines for grounded resume analysis, skill readiness verification, English practice, and adaptive text mock interviews.
- A realistic **Live AI Video Interview Room** with explicit consent controls, browser speech dictation & fallback, screen sharing for project walkthroughs, and privacy-first local MediaPipe camera framing feedback.

---

## Architecture Diagram

```text
+-----------------------------------+        HTTPS + CORS + Cookies        +------------------------------------+
|       Vercel (React 18 + Vite)    | -----------------------------------> |     Render (Node.js + Express)     |
|  Tailwind • React Bits • Recharts |                                      |   JWT Auth • RBAC • Multer • Zod   |
|  MediaPipe Vision • Web Speech    | <----------------------------------- |   Centralized AI & RAG Services    |
+-----------------------------------+        JSON API + httpOnly JWT       +------------------------------------+
                                                                                      |                |
                                                              Mongoose (TLS SRV)      |                | HTTPS REST
                                                                                      v                v
                                                                       +--------------------+  +-------------------+
                                                                       |   MongoDB Atlas    |  |  Google Gemini    |
                                                                       |  Core + Vectors    |  |  LLM & Embeddings |
                                                                       +--------------------+  +-------------------+
```

---

## Core Features

- **Companies & College Placement Insights** (`/companies`, `/companies/:id`, `/analytics`): Searchable, paginated company directory, round timelines, likely questions grouped by topic/difficulty with reported counts, Recharts analytics, and `SAMPLE` labeling on demo records.
- **Student Experiences & Admin Moderation** (`/experiences`, `/admin/college`): Anonymous peer masking, upvotes, bookmarks, reporting, `AuditLog` tracking, and `Verified alumni` approval badges.
- **6-Stage Kanban Application Tracker** (`/drives`): Drag-and-drop stages (`applied`, `assessment`, `technical`, `hr`, `selected`, `rejected`), conversion funnel stats, reminders, and CSV export.
- **Study Planner & 9-Topic DSA Tracker** (`/study-plan`): Interview-date schedules, task priorities, reminders, calendar view, and weak-topic detection.
- **AI Resume Intelligence** (`/resume`): Multer + `pdf-parse` PDF upload, curated skill taxonomy extraction, fact-grounded bullet rewrites, version comparison, and `.txt` export.
- **Placement Readiness & Skill Assessments** (`/ai/readiness`): Separates resume-claimed skills from assessment-demonstrated skills with roadmap-to-Study-Planner syncing.
- **AI Mock Interview & English Practice** (`/interviews`, `/ai/english`): Multi-criterion rubric scoring, WPM/filler indicators without accent penalties, and RAG Q&A (`/ai/analytics`).
- **ASCENDRA Live Interview Room** (`/student/live-interview`, `/student/live-interview/privacy`): Device & readiness checks (`getUserMedia`, mic input meter), explicit consent controls, `SpeechSynthesis` interviewer voice + live Web Speech API captions & editable transcripts, optional local MediaRecorder video/audio clip fallback, `getDisplayMedia` screen sharing for Project Explanation mode, client-side `@mediapipe/tasks-vision` framing/lighting feedback (never predicting emotion, honesty, or hiring suitability), Recharts report + PDF export, 2-session comparisons, Study Planner task sync, and permanent session deletion.

---

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router, TanStack Query, Axios, Recharts, Framer Motion, React Hook Form + Zod, Lucide React, React Bits (`Aurora`, `BlurText`, `CountUp`, `GradientText`, `SpotlightCard`), `@mediapipe/tasks-vision`, `jspdf`.
- **Backend**: Node.js, Express, MongoDB + Mongoose, JWT + rotating `httpOnly` refresh cookies, `bcrypt`, Zod, Helmet, CORS allow-list, `express-rate-limit`, Multer, `pdf-parse`, Pino (with credential redaction).
- **AI & RAG**: Centralized Google Gemini API client (`geminiClient.js`) + vector/hybrid `KnowledgeDocument` retrieval (`rag.service.js`), with full deterministic fallbacks when `GEMINI_API_KEY` is omitted.
- **Testing & CI/CD**: Node test runner + Supertest (server), Vitest + React Testing Library (client), ESLint, Prettier, GitHub Actions (`.github/workflows/ci.yml`).

---

## Local Installation & Running

1. **Install dependencies**:
   ```bash
   npm run install:all
   ```
2. **Configure environment files** (copy examples; never commit real `.env` files):
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```
3. **Optional — Seed demo `[SAMPLE]` dataset**:
   ```bash
   npm run seed
   ```
   *(Demo credentials are created only when running `seed.js`: Student `aarav@horizon.sample.edu` / `AscendraDemo2026!`, Placement Officer `officer@horizon.sample.edu` / `AscendraDemo2026!`)*
4. **Run development servers**:
   ```bash
   npm run dev
   ```
5. **Run verification checks**:
   ```bash
   npm --prefix server test
   npm --prefix client test
   npm --prefix server run lint
   npm --prefix client run lint
   npm --prefix client run build
   ```

---

## Documentation Index

- [Architecture Overview](docs/ARCHITECTURE.md)
- [Production Deployment Guide (Atlas, Render, Vercel)](docs/DEPLOYMENT_GUIDE.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [Security Controls](docs/SECURITY.md)
- [Production Audit Report](docs/PRODUCTION_AUDIT.md)
- [Testing & Verification Report](docs/TESTING_REPORT.md)
- [AI Architecture](docs/AI_ARCHITECTURE.md) & [AI Evaluation](docs/AI_EVALUATION.md)
- [Live Interview Architecture](docs/LIVE_INTERVIEW_ARCHITECTURE.md), [Testing](docs/LIVE_INTERVIEW_TESTING.md) & [Privacy / Vision Limitations](docs/PRIVACY_AND_VISION_LIMITATIONS.md)
- [5-Minute Demo Script](docs/DEMO_SCRIPT.md)

## GitHub & Production Links

- **GitHub Repository**: https://github.com/divyasaminathan02/ASCENDRA
- **Deployment Targets**: Vercel (`client/`, configured via `client/vercel.json`) + Render (`server/`, configured via `render.yaml`).
