import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  History,
  Info,
  Mic,
  Play,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Volume2,
  Wifi,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '@/components/ui';
import SpotlightCard from '@/components/reactbits/SpotlightCard';
import { speakText } from '@/utils/speechUtils';

const INTERVIEW_TYPES = [
  { id: 'hr', label: 'HR Interview', desc: 'Culture fit, motivation, teamwork & strengths' },
  { id: 'technical', label: 'Technical Interview', desc: 'DSA, CS fundamentals, backend/frontend depth' },
  { id: 'behavioral', label: 'Behavioral (STAR)', desc: 'Ownership, conflict resolution & adaptability' },
  { id: 'project', label: 'Project Explanation', desc: 'Architecture walkthrough with optional screen share' },
  { id: 'general', label: 'General Placement', desc: 'Balanced mix tailored for campus drives' },
];

export function PreInterviewSetup({
  companies = [],
  voices = [],
  capabilities,
  apiConnected,
  onRetryHealth,
  config,
  setConfig,
  consent,
  setConsent,
  onStartInterview,
  isStarting,
  onOpenPrivacy,
  onViewHistory,
  historyCount = 0,
  unfinishedSession = null,
  onResumeSession,
  isOnline = true,
}) {
  const companyList = Array.isArray(companies) ? companies : companies?.items || [];
  const previewVideoRef = useRef(null);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);

  const [cameras, setCameras] = useState([]);
  const [mics, setMics] = useState([]);
  const [selectedCamId, setSelectedCamId] = useState('');
  const [selectedMicId, setSelectedMicId] = useState('');
  const [camStatus, setCamStatus] = useState('idle'); // idle | checking | ready | denied | unavailable
  const [micStatus, setMicStatus] = useState('idle');
  const [micLevel, setMicLevel] = useState(0);
  const [deviceError, setDeviceError] = useState('');

  const stopPreviewMedia = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    return () => {
      stopPreviewMedia();
    };
  }, []);

  const refreshDevices = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = list.filter((d) => d.kind === 'videoinput');
      const audioInputs = list.filter((d) => d.kind === 'audioinput');
      setCameras(videoInputs);
      setMics(audioInputs);
      if (!selectedCamId && videoInputs[0]?.deviceId) setSelectedCamId(videoInputs[0].deviceId);
      if (!selectedMicId && audioInputs[0]?.deviceId) setSelectedMicId(audioInputs[0].deviceId);
    } catch {
      // ignore enumeration errors
    }
  };

  const runDeviceCheck = async ({ wantVideo = true, wantAudio = true, camIdOverride, micIdOverride } = {}) => {
    setDeviceError('');
    stopPreviewMedia();
    if (!capabilities.hasGetUserMedia) {
      setCamStatus('unavailable');
      setMicStatus('unavailable');
      setDeviceError('This browser does not support getUserMedia; you can still join in text/hybrid mode.');
      return;
    }

    const activeCamId = camIdOverride !== undefined ? camIdOverride : selectedCamId;
    const activeMicId = micIdOverride !== undefined ? micIdOverride : selectedMicId;

    if (wantVideo) setCamStatus('checking');
    if (wantAudio) setMicStatus('checking');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: wantVideo ? (activeCamId ? { deviceId: { exact: activeCamId } } : true) : false,
        audio: wantAudio ? (activeMicId ? { deviceId: { exact: activeMicId } } : true) : false,
      });
      streamRef.current = stream;

      const hasVideoTrack = stream.getVideoTracks().length > 0;
      const hasAudioTrack = stream.getAudioTracks().length > 0;
      if (wantVideo) setCamStatus(hasVideoTrack ? 'ready' : 'unavailable');
      if (wantAudio) setMicStatus(hasAudioTrack ? 'ready' : 'unavailable');

      if (previewVideoRef.current && hasVideoTrack) {
        previewVideoRef.current.srcObject = stream;
        await previewVideoRef.current.play().catch(() => {});
      }

      if (hasAudioTrack && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const sampleMeter = () => {
          analyser.getByteFrequencyData(data);
          const avg = data.reduce((a, b) => a + b, 0) / data.length;
          setMicLevel(Math.min(100, Math.round(avg * 1.9)));
          rafRef.current = requestAnimationFrame(sampleMeter);
        };
        sampleMeter();
      }

      await refreshDevices();
    } catch (err) {
      if (wantVideo) setCamStatus('denied');
      if (wantAudio) setMicStatus('denied');
      setDeviceError(
        err?.name === 'NotAllowedError'
          ? 'Camera or microphone permission was denied. Allow access in your browser bar or proceed using text mode.'
          : err?.message || 'Could not initialize camera/microphone hardware.'
      );
    }
  };

  const handleLaunch = () => {
    stopPreviewMedia();
    onStartInterview({
      selectedCamId,
      selectedMicId,
      camReady: camStatus === 'ready',
      micReady: micStatus === 'ready',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Badge variant="primary">Live AI Video Room</Badge>
            <Badge variant={apiConnected && isOnline ? 'success' : 'danger'}>
              <Wifi className="mr-1 h-3 w-3" />
              {!isOnline ? 'Browser Offline' : apiConnected ? 'API Connected' : 'API Unreachable'}
            </Badge>
            {!apiConnected && onRetryHealth && (
              <Button size="sm" variant="secondary" onClick={onRetryHealth}>
                <RefreshCw className="mr-1 h-3 w-3" />
                Retry Connection
              </Button>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            ASCENDRA Live Interview Room
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Practice realistic 1-on-1 interviews with adaptive RAG questioning, voice captions, optional webcam framing feedback, and screen sharing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onOpenPrivacy}>
            <Info className="mr-1.5 h-4 w-4" />
            Privacy & Scoring Policy
          </Button>
          <Button variant="secondary" size="sm" onClick={onViewHistory}>
            <History className="mr-1.5 h-4 w-4" />
            Past Reports ({historyCount})
          </Button>
        </div>
      </div>

      {unfinishedSession && onResumeSession && (
        <Card className="border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="text-sm">
              <div className="font-semibold text-amber-900 dark:text-amber-200">
                Resume Unfinished Session: {unfinishedSession.companyName} ({unfinishedSession.targetRole})
              </div>
              <div className="text-xs text-amber-800 dark:text-amber-300">
                Status: {unfinishedSession.status} • {unfinishedSession.answerEvaluations?.length || 0} of{' '}
                {unfinishedSession.questionCount} questions answered
              </div>
            </div>
            <Button size="sm" onClick={() => onResumeSession(unfinishedSession)}>
              <Play className="mr-1.5 h-3.5 w-3.5" />
              Resume Live Room
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Interview Setup */}
        <div className="space-y-5 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>1. Configure Your Interview Session</CardTitle>
              <CardDescription>Choose target company context, role, format, and interviewer voice.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Target Company (Optional)"
                  value={config.companyId}
                  onChange={(e) => {
                    const selected = companyList.find((c) => (c._id || c.id) === e.target.value);
                    setConfig((prev) => ({
                      ...prev,
                      companyId: e.target.value,
                      companyName: selected ? selected.name : 'General Placement Prep',
                    }));
                  }}
                >
                  <option value="">General Placement Prep</option>
                  {companyList.map((c) => {
                    const cid = c._id || c.id;
                    return (
                      <option key={cid} value={cid}>
                        {c.name}
                      </option>
                    );
                  })}
                </Select>

                <Input
                  label="Target Job Role"
                  value={config.targetRole}
                  onChange={(e) => setConfig((prev) => ({ ...prev, targetRole: e.target.value }))}
                  placeholder="e.g. Full-Stack Developer"
                />
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Interview Type
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {INTERVIEW_TYPES.map((t) => {
                    const active = config.interviewType === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, interviewType: t.id }))}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-indigo-500 bg-indigo-50/80 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-950/40'
                            : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">{t.label}</div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Select
                  label="Difficulty"
                  value={config.difficulty}
                  onChange={(e) => setConfig((prev) => ({ ...prev, difficulty: e.target.value }))}
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </Select>

                <Select
                  label="Duration"
                  value={String(config.durationMinutes)}
                  onChange={(e) => setConfig((prev) => ({ ...prev, durationMinutes: Number(e.target.value) }))}
                >
                  <option value="10">10 minutes</option>
                  <option value="20">20 minutes</option>
                  <option value="30">30 minutes</option>
                  <option value="45">45 minutes</option>
                </Select>

                <Select
                  label="Question Count"
                  value={String(config.questionCount)}
                  onChange={(e) => setConfig((prev) => ({ ...prev, questionCount: Number(e.target.value) }))}
                >
                  {[2, 3, 4, 5, 6, 8].map((n) => (
                    <option key={n} value={String(n)}>
                      {n} Questions
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Select
                    label="Preferred Interviewer Voice"
                    value={config.preferredVoice}
                    onChange={(e) => setConfig((prev) => ({ ...prev, preferredVoice: e.target.value }))}
                  >
                    <option value="">Browser Default Voice</option>
                    {voices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </Select>
                  {capabilities.hasSpeechSynthesis && (
                    <button
                      type="button"
                      onClick={() =>
                        speakText({
                          text: 'Hello! I am your ASCENDRA interviewer. Welcome to your live placement practice session.',
                          voiceURI: config.preferredVoice,
                          rate: config.speechRate,
                          volume: config.volume,
                          forceSpeak: true,
                        })
                      }
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Preview Selected Voice
                    </button>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1">
                      <Volume2 className="h-3.5 w-3.5" />
                      Speech Speed
                    </span>
                    <span>{config.speechRate.toFixed(2)}x</span>
                  </label>
                  <input
                    type="range"
                    min="0.8"
                    max="1.25"
                    step="0.05"
                    value={config.speechRate}
                    onChange={(e) => setConfig((prev) => ({ ...prev, speechRate: Number(e.target.value) }))}
                    className="w-full accent-indigo-600"
                    aria-label="Interviewer speech speed"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Consent Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-indigo-500" />
                3. Explicit Consent & Privacy Controls
              </CardTitle>
              <CardDescription>
                You control what runs during practice. All computer vision runs locally—never uploaded automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={consent.cameraConsent}
                  onChange={(e) =>
                    setConsent((prev) => ({
                      ...prev,
                      cameraConsent: e.target.checked,
                      visionConsent: e.target.checked ? prev.visionConsent : false,
                    }))
                  }
                  className="mt-0.5 h-4 w-4 accent-indigo-600"
                />
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">Enable Webcam Video Preview</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Displayed locally inside your interview room tile. Can be toggled off anytime.
                  </div>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={consent.micConsent}
                  onChange={(e) => setConsent((prev) => ({ ...prev, micConsent: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-indigo-600"
                />
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">Enable Microphone & Live Speech Transcription</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Converts speech to editable text in the browser. You can always type or edit answers manually.
                  </div>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={consent.visionConsent}
                  disabled={!consent.cameraConsent}
                  onChange={(e) => setConsent((prev) => ({ ...prev, visionConsent: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-indigo-600"
                />
                <div>
                  <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-white">
                    Enable Optional Visual Framing Feedback (MediaPipe)
                    <Badge variant="neutral">Local Only</Badge>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Measures only framing, face visibility, head stability, and lighting brightness. Never evaluates emotion, honesty, or hiring suitability.
                  </div>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={consent.recordingConsent}
                  onChange={(e) => setConsent((prev) => ({ ...prev, recordingConsent: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-indigo-600"
                />
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">
                    Allow Local Session Recording (MediaRecorder)
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Saves a local browser recording you can preview and download after ending—never uploaded to ASCENDRA servers.
                  </div>
                </div>
              </label>
            </CardContent>
          </Card>
        </div>

        {/* Right: Device & Compatibility Check */}
        <div className="space-y-5 lg:col-span-5">
          <SpotlightCard className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">2. Device & Readiness Check</h2>
              <Button size="sm" variant="secondary" onClick={() => runDeviceCheck({ wantVideo: true, wantAudio: true })}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Test Cam & Mic
              </Button>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
              <div className="relative aspect-video w-full">
                <video
                  ref={previewVideoRef}
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
                {camStatus !== 'ready' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-slate-300">
                    <Camera className="mb-2 h-8 w-8 text-slate-500" />
                    <p className="text-xs">
                      {camStatus === 'checking'
                        ? 'Requesting camera preview...'
                        : 'Click "Test Cam & Mic" to verify framing & lighting.'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Mic Level Meter */}
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Mic className="h-3.5 w-3.5 text-indigo-500" />
                  Microphone Input Meter
                </span>
                <div className="flex gap-1.5">
                  <Badge variant={camStatus === 'ready' ? 'success' : camStatus === 'denied' ? 'danger' : 'neutral'}>
                    Cam: {camStatus}
                  </Badge>
                  <Badge variant={micStatus === 'ready' ? 'success' : micStatus === 'denied' ? 'danger' : 'neutral'}>
                    Mic: {micStatus}
                  </Badge>
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-100"
                  style={{ width: `${micLevel}%` }}
                />
              </div>
            </div>

            {deviceError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{deviceError}</span>
              </div>
            )}

            <div className="mt-4 grid gap-3">
              <Select
                label="Camera Device"
                value={selectedCamId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedCamId(val);
                  if (camStatus === 'ready') {
                    runDeviceCheck({ wantVideo: true, wantAudio: micStatus === 'ready', camIdOverride: val });
                  }
                }}
              >
                <option value="">Default Camera</option>
                {cameras.map((c, i) => (
                  <option key={c.deviceId || i} value={c.deviceId}>
                    {c.label || `Camera ${i + 1}`}
                  </option>
                ))}
              </Select>

              <Select
                label="Microphone Device"
                value={selectedMicId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedMicId(val);
                  if (micStatus === 'ready') {
                    runDeviceCheck({ wantVideo: camStatus === 'ready', wantAudio: true, micIdOverride: val });
                  }
                }}
              >
                <option value="">Default Microphone</option>
                {mics.map((m, i) => (
                  <option key={m.deviceId || i} value={m.deviceId}>
                    {m.label || `Microphone ${i + 1}`}
                  </option>
                ))}
              </Select>
            </div>

            {/* Browser compatibility */}
            <div className="mt-4 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Browser Capabilities
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {[
                  ['Camera / Mic API', capabilities.hasGetUserMedia],
                  ['Voice Synthesis', capabilities.hasSpeechSynthesis],
                  ['Speech Dictation', capabilities.hasSpeechRecognition],
                  ['Screen Share', capabilities.hasGetDisplayMedia],
                  ['Local Recording', capabilities.hasMediaRecorder],
                  ['Secure Origin', capabilities.isSecureContext],
                ].map(([label, ok]) => (
                  <div key={label} className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <CheckCircle2 className={`h-3.5 w-3.5 ${ok ? 'text-emerald-500' : 'text-amber-500'}`} />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              {!capabilities.hasSpeechRecognition && (
                <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">
                  Live browser SpeechRecognition is unavailable here—typed answer input works automatically inside the room.
                </p>
              )}
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 p-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
              <div className="font-semibold text-slate-900 dark:text-white">Quick Readiness Tips</div>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                <li>Face a front light source (window or desk lamp) so your face is evenly lit.</li>
                <li>Position webcam near eye level with head and shoulders centered.</li>
                <li>Use earphones/headset when enabling voice playback to avoid echo.</li>
              </ul>
            </div>

            <Button
              size="lg"
              className="mt-5 w-full"
              loading={isStarting}
              disabled={!apiConnected || !config.targetRole.trim()}
              onClick={handleLaunch}
            >
              <Play className="mr-2 h-4 w-4" />
              Enter Live Interview Room
            </Button>
          </SpotlightCard>
        </div>
      </div>
    </div>
  );
}
