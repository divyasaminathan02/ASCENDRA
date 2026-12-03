# ASCENDRA — Placement & Technical Interview Demo Script

**Duration**: ~5 minutes  
**Demo Accounts** *(when seeded with `npm --prefix server run seed` — clearly marked `SAMPLE`)*:
- **Student**: `aarav@horizon.sample.edu` / `AscendraDemo2026!`
- **Placement Officer (Admin)**: `officer@horizon.sample.edu` / `AscendraDemo2026!`

## Walkthrough
1. **Landing & Brand (`0:00–0:30`)**: Show ASCENDRA (*"Rise ready."*), dark/light theme toggle, and clean responsive design.
2. **Placement Directory & Kanban Tracker (`0:30–1:30`)**: Sign in as `aarav@horizon.sample.edu`. Inspect `/companies` (showing `[SAMPLE]` badge transparency), open a company detail page to show round timelines + likely questions, then move an application card on `/drives` Kanban board.
3. **AI Resume, Readiness & RAG (`1:30–2:30`)**: Open `/resume` and `/ai/readiness` to demonstrate resume-claimed vs demonstrated skill separation, transparent readiness formula, and Study Planner task sync (`/study-plan`).
4. **Live AI Video Interview Room (`2:30–4:15`)**: Open `/student/live-interview`:
   - Demonstrate camera preview, live mic meter, explicit consent controls, and Privacy & Vision Limitations disclosure.
   - Start a **Project Explanation** live interview; show spoken AI question + captions, optional MediaPipe local framing/lighting indicators, `getDisplayMedia` screen sharing, and typed/voice answer submission.
   - End the interview and show the **3 separated report cards** (Answer Rubric, Communication Pace/Fillers, Visual Framing), PDF download, 2-session comparison, and Study Planner task sync.
5. **Placement Office Admin & Security (`4:15–5:00`)**: Sign in as `officer@horizon.sample.edu`, moderate an experience in `/admin/college` (showing `AuditLog`), and inspect RAG Knowledge Base indexing (`/admin/knowledge-base`).
