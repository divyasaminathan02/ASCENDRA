# ASCENDRA Live Interview Room — Privacy & Computer Vision Limitations

## What Runs Locally in Your Browser
- **Webcam Video Preview (`getUserMedia`)**: Rendered strictly in your browser `<video>` element. Raw frames are **never** sent to Gemini or saved to MongoDB.
- **Computer Vision Framing Checks (`@mediapipe/tasks-vision`)**: When consented, MediaPipe Face Landmarker evaluates sampled frames locally (`~800ms` default or `1800ms` in low-CPU mode) solely for:
  - Face visibility percentage
  - Framing centeredness
  - Approximate forward head alignment and head movement stability
  - Ambient canvas brightness (`good`, `dim`, `bright`, `variable`)
  - Optional neutral smile frequency percentage
- **Screen Sharing (`getDisplayMedia`)**: Used only for live local preview during Project Explanation walkthroughs. No automatic screenshots are uploaded.
- **Local Recording (`MediaRecorder`)**: Stored solely inside browser memory (`Blob` URL) so you can preview or download `.webm` after ending a session.

## What Computer Vision Cannot and Will Never Measure
ASCENDRA rejects pseudoscientific affective claims. Facial landmarks do **not** measure:
- Emotion, stress, nervousness, or internal mental state
- Honesty, deception, or trustworthiness
- Intelligence, personality traits, or hiring suitability
- Opaque visual "confidence percentages"

## Speech & Communication Boundaries
- Speech transcription (`SpeechRecognition`) supports full manual editing and typed fallback for unsupported browsers or denied microphone permissions.
- Communication practice metrics compute WPM, filler word count/%, average answer length, speaking time, timed measurable pauses, and lexical variety without penalizing accents or speech speed variations unfairly.

## User Control & Data Deletion
- Every camera, microphone, vision, and recording capability requires explicit consent before launch and can be toggled off at any moment inside the room.
- Saved transcripts, evaluations, and reports can be permanently deleted at any time via `DELETE /api/live-interviews/:id` ("Delete Session").
