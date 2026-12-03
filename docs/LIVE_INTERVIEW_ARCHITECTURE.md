# ASCENDRA Live Interview Room — Architecture

Tagline: *"Rise ready."*

## Overview
The Live Interview Room (`/student/live-interview`) provides a realistic 1-on-1 AI video interview practice environment integrated with ASCENDRA's existing Prompt 1–3 architecture:
- **AI Engine & RAG**: Reuses `server/src/services/ai/geminiClient.js` (`generateStructuredJson`), `server/src/services/ai/rag.service.js` (`retrieveKnowledgeContext`), and `server/src/services/ai/interviewEngine.service.js` (`computeTurnScoreFromRubric`).
- **Persistence**: Extends `LiveInterviewSession` (`server/src/models/LiveInterviewSession.js`) scoped strictly to `collegeId` and `userId`.
- **REST API**: Mounted at `/api/live-interviews` (`server/src/routes/liveInterview.routes.js`) behind `requireAuth` and `scopeCollege`, including optional user-triggered audio clip transcription (`POST /api/live-interviews/:id/transcribe` via `audioUpload` + `transcribeAudioBuffer`).

## Client Modules
- `client/src/pages/live-interview/LiveInterviewPage.jsx`: Orchestrates pre-interview setup, dark video interview stage, device/stream lifecycle cleanup, and report history.
- `client/src/pages/live-interview/PreInterviewSetup.jsx`: Configuration (`hr`, `technical`, `behavioral`, `project`, `general`), `getUserMedia` camera/mic check + live `AudioContext` meter, browser capability detection, and explicit consent switches.
- `client/src/pages/live-interview/LiveReportView.jsx`: Displays strictly separated metrics for (1) Answer Quality Rubric Scores, (2) Communication Practice Metrics, and (3) Optional Visual Framing Observations, plus Recharts charts, PDF download (`reportPdf.js`), 2-session comparison, Study Planner task sync, and permanent session deletion.
- `client/src/utils/visionAnalyzer.js`: Client-side `@mediapipe/tasks-vision` (`FaceLandmarker`) + offscreen canvas luminance check with automatic frame-rate throttling on slower devices.
- `client/src/utils/speechUtils.js`: Browser `SpeechSynthesis`, Web Speech API (`SpeechRecognition`) transcription, measurable pause gaps, and fallback state helpers.

## Score Separation Contract
1. **Answer Quality Score**: Graded purely on transcript substance via explicit technical, HR/behavioral, or project architecture rubrics.
2. **Communication Practice Metrics**: Calculated from word count, WPM, filler word %, speaking duration, measurable pauses, and lexical variety—zero accent penalty.
3. **Visual Presentation Observations**: Optional, consent-gated camera framing, visibility, head stability, and ambient lighting observations computed in-browser. Never merged into answer rubric scores.
