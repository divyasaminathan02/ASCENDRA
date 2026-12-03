import { Eye, Lock, Mic, ShieldAlert, ShieldCheck, Video } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Modal } from '@/components/ui';

export function PrivacyMethodologyContent({ onBack }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="primary" className="mb-2">ASCENDRA Ethics & Privacy</Badge>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Live Interview Privacy, Vision & Scoring Methodology
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Transparent design for college placement practice—Rise ready.
          </p>
        </div>
        {onBack && (
          <Button variant="secondary" onClick={onBack}>
            Back to Live Interview Room
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Video className="h-4 w-4 text-indigo-500" />
              What MediaPipe Vision Measures (Client-Side Only)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <p>All webcam frame checks run locally inside your browser using MediaPipe Face Landmarker. Raw video frames are never sent to MongoDB or Gemini.</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Face visibility % across sampled frames</li>
              <li>Camera framing (head and shoulders centered)</li>
              <li>Forward head alignment & head movement stability</li>
              <li>Ambient pixel brightness check (good, dim, bright, or variable)</li>
              <li>Optional neutral smile frequency percentage</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4 text-amber-500" />
              What Computer Vision NEVER Measures
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <p>Facial landmarks cannot reliably infer internal states. ASCENDRA strictly refuses to claim or score:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Emotion, stress, nervousness, or hidden feelings</li>
              <li>Deception, honesty, or trustworthiness</li>
              <li>Personality, intelligence, or IQ</li>
              <li>Hiring suitability or an opaque visual confidence score</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Mic className="h-4 w-4 text-indigo-500" />
              Speech & Communication Practice Indicators
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <p>Speech recognition runs via your browser Web Speech API with full manual editing and typed fallback.</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Words per minute (WPM), total words, and average answer length</li>
              <li>Common filler word count and percentage</li>
              <li>Measured speaking duration and timed pause gaps (only when measured)</li>
              <li>Lexical variety and repeated words—zero accent or dialect penalties</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="h-4 w-4 text-emerald-500" />
              Recordings, Screen Share & Data Control
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <ul className="list-disc space-y-1 pl-5">
              <li><strong>Local Recording:</strong> MediaRecorder saves video only in browser memory for your local preview/download—never uploaded automatically.</li>
              <li><strong>Screen Sharing:</strong> Displayed only for your live project explanation walkthrough; screenshots are never uploaded automatically.</li>
              <li><strong>Delete Anytime:</strong> You can permanently delete any saved session transcript and report with one click.</li>
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="border-indigo-200 bg-indigo-50/70 dark:border-indigo-900/60 dark:bg-indigo-950/30">
        <CardContent className="flex items-start gap-3 p-4 text-sm text-slate-700 dark:text-slate-200">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <div>
            <strong>Score Separation Guarantee:</strong> Your final report separates (1) Answer Quality Rubric Scores, (2) Communication Practice Indicators, and (3) Optional Visual Framing Observations so technical depth is never distorted by camera angle or lighting.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function PrivacyMethodologyModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Privacy, Vision & Scoring Methodology" size="xl">
      <div className="max-h-[75vh] overflow-y-auto pr-1">
        <PrivacyMethodologyContent />
        <div className="mt-5 flex justify-end">
          <Button onClick={onClose}>
            <Eye className="mr-1.5 h-4 w-4" />
            Got it
          </Button>
        </div>
      </div>
    </Modal>
  );
}
