# ASCENDRA Live Interview Room — Testing Guide

## Automated Verification
Run all server unit and route tests:
```powershell
npm --prefix server test
```
Covered in `server/tests/liveInterview.service.test.js`:
- Project & technical rubric scoring (`computeLiveRubricScore`)
- Communication metrics calculation including filler %, WPM, repeated words, and measurable pauses (`aggregateSessionCommunication`)
- Consent enforcement & neutral framing constraints (`sanitizeVisualMetrics`)
- 2-session side-by-side comparison (`compareLiveSessions`)
- Auth & route boundary enforcement (`401` for unauthenticated requests to `/api/live-interviews*`)

## Lint & Production Build Verification
```powershell
npm --prefix server run lint
npm --prefix client run lint
npm --prefix client run build
```

## Manual Browser Checklist (Multi-Browser Hardware Matrix)
1. **Setup & Device Check (`/student/live-interview`)**:
   - Deny camera/mic permission cleanly -> verify informative warning and ability to proceed in typed/hybrid mode.
   - Grant camera/mic -> verify live `<video>` preview, device `<select>` population, and reactive microphone meter.
2. **Active Interview Room**:
   - Verify AI interviewer speech synthesis playback, mute/unmute toggle, and live captions toggle.
   - Dictate via microphone AND manually edit transcript text before clicking **Submit Answer**.
   - Toggle Screen Share (`getDisplayMedia`), then click browser's native "Stop sharing" pill -> verify clean UI reset via `track.onended`.
   - Toggle Pause/Resume and verify answer submission is blocked while paused.
   - End Interview -> verify webcam, microphone, MediaRecorder, and MediaPipe tracks stop cleanly (browser camera LED turns off).
3. **Report, PDF & Cleanup**:
   - Verify Answer Rubric, Communication Metrics, and Visual Observations render in 3 separate cards.
   - Click **Download PDF** -> verify clean multi-section PDF generated via `jspdf`.
   - Click **Add Tasks to Study Planner** -> verify tasks appear on `/study-plan`.
   - Click **Delete Session** -> confirm session disappears permanently.
