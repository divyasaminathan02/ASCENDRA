import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  CameraOff,
  Captions,
  Clock,
  Eye,
  Info,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Pause,
  PhoneOff,
  Play,
  Radio,
  Send,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { api } from '@/api/client';
import { AscendraLogo } from '@/components/brand/AscendraLogo';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Modal,
  Skeleton,
  useToast,
} from '@/components/ui';
import {
  createSpeechRecognizer,
  getBrowserCapabilities,
  listSynthesisVoices,
  speakText,
  stopSpeaking,
} from '@/utils/speechUtils';
import { LiveVisionAnalyzer } from '@/utils/visionAnalyzer';
import { PreInterviewSetup } from './PreInterviewSetup';
import { LiveReportView } from './LiveReportView';
import { PrivacyMethodologyContent, PrivacyMethodologyModal } from './PrivacyMethodologyModal';

function formatClock(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function LiveInterviewPage({ initialView = 'setup' }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const notify = (type, title, description = '') => toast({ type, title, description });
  const capabilities = getBrowserCapabilities();

  const [view, setView] = useState(initialView); // setup | room | report | privacy
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [voices, setVoices] = useState([]);
  const [config, setConfig] = useState({
    companyId: '',
    companyName: 'General Placement Prep',
    targetRole: 'Software Engineer',
    interviewType: 'technical',
    difficulty: 'medium',
    durationMinutes: 20,
    questionCount: 4,
    preferredVoice: '',
    speechRate: 1,
    volume: 1,
    mode: 'hybrid',
  });
  const [consent, setConsent] = useState({
    cameraConsent: true,
    micConsent: true,
    visionConsent: true,
    recordingConsent: false,
    transcriptStorageConsent: true,
  });

  // Active session room state
  const [activeSession, setActiveSession] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [selectedReportId, setSelectedReportId] = useState(null);
  const [compareIds, setCompareIds] = useState({ a: '', b: '' });

  // Live media, speech, recording & vision refs/state
  const userVideoRef = useRef(null);
  const screenVideoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const micStreamRef = useRef(null);
  const recognizerRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const visionRef = useRef(null);
  const turnStartRef = useRef(Date.now());
  const transcriptEndRef = useRef(null);
  const roomAudioCtxRef = useRef(null);
  const roomAudioRafRef = useRef(null);
  const dictationAudioStreamRef = useRef(null);

  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [aiMuted, setAiMuted] = useState(false);
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(true);
  const [cameraOn, setCameraOn] = useState(false);
  const [micDictating, setMicDictating] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [screenShareEverUsed, setScreenShareEverUsed] = useState(false);
  const [visionActive, setVisionActive] = useState(false);
  const [lowCpuMode, setLowCpuMode] = useState(false);
  const [visionSummary, setVisionSummary] = useState(null);

  const [recordingState, setRecordingState] = useState('idle'); // idle | recording | paused | stopped
  const [localRecordingUrl, setLocalRecordingUrl] = useState(null);

  const [answerDraft, setAnswerDraft] = useState('');
  const [rawTranscript, setRawTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [pauseStats, setPauseStats] = useState({ count: 0, seconds: 0 });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [roomMicLevel, setRoomMicLevel] = useState(0);
  const [lastTurnFeedback, setLastTurnFeedback] = useState(null);
  const [roomNotice, setRoomNotice] = useState('');
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  // Audio-only MediaRecorder fallback state (explicitly triggered, never auto-uploaded)
  const audioFallbackRecorderRef = useRef(null);
  const audioFallbackChunksRef = useRef([]);
  const [audioClipRecording, setAudioClipRecording] = useState(false);
  const [audioClipBlob, setAudioClipBlob] = useState(null);
  const [audioClipUrl, setAudioClipUrl] = useState(null);
  const [transcribingAudio, setTranscribingAudio] = useState(false);

  // Load voices cleanly
  useEffect(() => {
    const refreshVoices = () => setVoices(listSynthesisVoices());
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  // API health & companies & past sessions
  const healthQuery = useQuery({
    queryKey: ['api-health'],
    queryFn: async () => (await api.get('/health')).data,
    retry: 1,
  });

  const companiesQuery = useQuery({
    queryKey: ['companies-list-short'],
    queryFn: async () => {
      const payload = (await api.get('/companies?limit=40')).data.data;
      return Array.isArray(payload) ? payload : payload?.items || [];
    },
  });

  const historyQuery = useQuery({
    queryKey: ['live-interviews-history'],
    queryFn: async () => {
      const payload = (await api.get('/live-interviews?limit=25')).data.data;
      return Array.isArray(payload) ? payload : payload?.items || [];
    },
  });

  const selectedSessionQuery = useQuery({
    queryKey: ['live-interview-detail', selectedReportId],
    enabled: Boolean(selectedReportId) && view === 'report',
    queryFn: async () => (await api.get(`/live-interviews/${selectedReportId}`)).data.data,
  });

  const compareQuery = useQuery({
    queryKey: ['live-interview-compare', compareIds.a, compareIds.b],
    enabled: Boolean(compareIds.a && compareIds.b && compareIds.a !== compareIds.b),
    queryFn: async () =>
      (await api.get(`/live-interviews/compare?sessionA=${compareIds.a}&sessionB=${compareIds.b}`)).data.data,
  });

  const stopRoomMicMeter = () => {
    if (roomAudioRafRef.current) {
      cancelAnimationFrame(roomAudioRafRef.current);
      roomAudioRafRef.current = null;
    }
    if (roomAudioCtxRef.current) {
      roomAudioCtxRef.current.close().catch(() => {});
      roomAudioCtxRef.current = null;
    }
    if (dictationAudioStreamRef.current) {
      dictationAudioStreamRef.current.getTracks().forEach((t) => t.stop());
      dictationAudioStreamRef.current = null;
    }
    setRoomMicLevel(0);
  };

  // Strict media & vision cleanup helper
  const stopAllLiveMedia = () => {
    stopSpeaking();
    stopRoomMicMeter();
    if (recognizerRef.current) {
      recognizerRef.current.abort();
      recognizerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }
    if (audioFallbackRecorderRef.current && audioFallbackRecorderRef.current.state !== 'inactive') {
      try {
        audioFallbackRecorderRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }
    if (visionRef.current) {
      visionRef.current.dispose();
      visionRef.current = null;
    }
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (userVideoRef.current) userVideoRef.current.srcObject = null;
    if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
    setCameraOn(false);
    setMicDictating(false);
    setScreenSharing(false);
    setVisionActive(false);
    setAudioClipRecording(false);
  };

  const stopAllRef = useRef(stopAllLiveMedia);
  stopAllRef.current = stopAllLiveMedia;

  useEffect(() => {
    const handleUnload = () => stopAllRef.current();
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      stopAllRef.current();
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      setRoomNotice('Network connection lost—your answer draft stays saved locally so you can retry once reconnected.');
    };
    const handleDeviceChange = () => {
      if (view === 'room') {
        setRoomNotice('Audio/video device change detected. Verify your mic & camera indicators.');
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
    };
  }, [view]);

  // Persist draft locally per active session for crash/refresh recovery
  useEffect(() => {
    if (!activeSession?._id || view !== 'room') return;
    try {
      window.localStorage.setItem(`ascendra_live_draft_${activeSession._id}`, answerDraft);
    } catch {
      // ignore storage quota errors
    }
  }, [answerDraft, activeSession?._id, view]);

  // Auto-scroll conversation transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.transcript?.length]);

  // Session timer when active
  useEffect(() => {
    if (view !== 'room' || activeSession?.status !== 'active') return undefined;
    const id = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [view, activeSession?.status]);

  // Attach camera stream when userVideoRef mounts
  useEffect(() => {
    if (view === 'room' && cameraOn && userVideoRef.current && cameraStreamRef.current) {
      userVideoRef.current.srcObject = cameraStreamRef.current;
      userVideoRef.current.play().catch(() => {});
    }
  }, [view, cameraOn]);

  // Attach screen stream when screenVideoRef mounts
  useEffect(() => {
    if (view === 'room' && screenSharing && screenVideoRef.current && screenStreamRef.current) {
      screenVideoRef.current.srcObject = screenStreamRef.current;
      screenVideoRef.current.play().catch(() => {});
    }
  }, [view, screenSharing]);

  const speakPrompt = (textToSpeak, forceSpeak = false) => {
    speakText({
      text: textToSpeak,
      voiceURI: config.preferredVoice,
      rate: config.speechRate,
      volume: config.volume,
      muted: aiMuted,
      forceSpeak,
      onStart: () => setIsAiSpeaking(true),
      onEnd: () => setIsAiSpeaking(false),
      onError: (msg) => {
        setIsAiSpeaking(false);
        setRoomNotice(msg);
      },
    });
  };

  const initCameraAndVision = async (deviceInfo = {}) => {
    if (!consent.cameraConsent || !capabilities.hasGetUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: deviceInfo.selectedCamId ? { deviceId: { exact: deviceInfo.selectedCamId } } : true,
        audio: false,
      });
      const vTrack = stream.getVideoTracks()[0];
      if (vTrack) {
        vTrack.onended = () => {
          setCameraOn(false);
          setVisionActive(false);
          visionRef.current?.stop();
          setRoomNotice('Camera disconnected—you can continue via audio/text or toggle Camera On to reconnect.');
        };
      }
      cameraStreamRef.current = stream;
      setCameraOn(true);

      if (consent.visionConsent) {
        const analyzer = new LiveVisionAnalyzer({ sampleIntervalMs: lowCpuMode ? 1800 : 800 });
        visionRef.current = analyzer;
        setVisionActive(true);
        const initRes = await analyzer.init();
        if (!initRes.ready) {
          setRoomNotice('Visual Face Landmarker model unavailable; ambient lighting & captions stay active.');
        }
        setTimeout(() => {
          if (userVideoRef.current && visionRef.current) {
            visionRef.current.start(userVideoRef.current, (summary) => setVisionSummary(summary));
          }
        }, 450);
      }
    } catch {
      setCameraOn(false);
      setRoomNotice('Camera permission unavailable—continuing in audio/text interview mode.');
    }
  };

  const startDictation = async () => {
    if (!consent.micConsent) {
      notify('info', 'Microphone consent is disabled', 'Use the answer box to type your response.');
      return;
    }
    if (!capabilities.hasSpeechRecognition) {
      setRoomNotice('Speech dictation is unavailable in this browser—use Record Audio Fallback or type your response.');
      return;
    }
    if (recognizerRef.current) recognizerRef.current.abort();
    stopRoomMicMeter();

    if (capabilities.hasGetUserMedia && (window.AudioContext || window.webkitAudioContext)) {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        dictationAudioStreamRef.current = micStream;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx();
        roomAudioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(micStream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const loop = () => {
          analyser.getByteFrequencyData(data);
          const avg = data.reduce((a, b) => a + b, 0) / data.length;
          setRoomMicLevel(Math.min(100, Math.round(avg * 1.9)));
          roomAudioRafRef.current = requestAnimationFrame(loop);
        };
        loop();
      } catch {
        // Proceed with SpeechRecognition even if AudioContext meter fails
      }
    }

    const recognizer = createSpeechRecognizer({
      onTranscript: (chunk) => {
        setRawTranscript((prev) => `${prev} ${chunk}`.trim());
        setAnswerDraft((prev) => `${prev} ${chunk}`.trim());
        setInterimText('');
      },
      onInterim: (chunk) => setInterimText(chunk),
      onPause: (gapSec) =>
        setPauseStats((prev) => ({
          count: prev.count + 1,
          seconds: Number((prev.seconds + gapSec).toFixed(2)),
        })),
      onError: (msg) => {
        stopRoomMicMeter();
        setMicDictating(false);
        setRoomNotice(msg);
      },
      onEnd: () => {
        stopRoomMicMeter();
        setMicDictating(false);
      },
    });

    if (recognizer) {
      recognizerRef.current = recognizer;
      try {
        recognizer.start();
        setMicDictating(true);
      } catch {
        stopRoomMicMeter();
        setMicDictating(false);
      }
    }
  };

  const stopDictation = () => {
    stopRoomMicMeter();
    if (recognizerRef.current) {
      recognizerRef.current.stop();
      recognizerRef.current = null;
    }
    setMicDictating(false);
    setInterimText('');
  };

  const toggleCamera = async () => {
    if (cameraOn) {
      if (visionRef.current) {
        visionRef.current.stop();
      }
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
      if (userVideoRef.current) userVideoRef.current.srcObject = null;
      setCameraOn(false);
      setVisionActive(false);
    } else {
      await initCameraAndVision();
    }
  };

  const toggleVision = async () => {
    if (visionActive) {
      visionRef.current?.stop();
      setVisionActive(false);
    } else {
      if (!cameraOn) {
        notify('info', 'Turn on your camera first', 'Enable your webcam tile to run visual framing checks.');
        return;
      }
      if (!visionRef.current) {
        visionRef.current = new LiveVisionAnalyzer({ sampleIntervalMs: lowCpuMode ? 1800 : 800 });
        await visionRef.current.init();
      }
      setVisionActive(true);
      if (userVideoRef.current) {
        visionRef.current.start(userVideoRef.current, (summary) => setVisionSummary(summary));
      }
    }
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
      setScreenSharing(false);
      return;
    }

    if (!capabilities.hasGetDisplayMedia) {
      notify('error', 'Screen sharing is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = stream;
      setScreenSharing(true);
      setScreenShareEverUsed(true);
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          screenStreamRef.current = null;
          if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
          setScreenSharing(false);
          notify('info', 'Screen sharing ended.');
        };
      }
      if (activeSession?._id) {
        api.patch(`/live-interviews/${activeSession._id}/status`, { screenShareUsed: true }).catch(() => {
          setRoomNotice('Screen share started locally (server status sync pending).');
        });
      }
    } catch (err) {
      setRoomNotice(
        err?.name === 'NotAllowedError'
          ? 'Screen share permission cancelled—you can resume anytime or continue explaining verbally.'
          : 'Unable to start screen sharing.'
      );
    }
  };

  const toggleLocalRecording = async () => {
    if (!consent.recordingConsent) {
      notify('info', 'Local recording consent disabled', 'Enable local recording consent in Setup first.');
      return;
    }
    if (!capabilities.hasMediaRecorder) {
      notify('error', 'MediaRecorder is unavailable in this browser.');
      return;
    }

    if (recordingState === 'recording') {
      try {
        mediaRecorderRef.current?.pause();
        setRecordingState('paused');
      } catch {
        notify('error', 'Could not pause local recording.');
      }
      return;
    }
    if (recordingState === 'paused') {
      try {
        mediaRecorderRef.current?.resume();
        setRecordingState('recording');
      } catch {
        notify('error', 'Could not resume local recording.');
      }
      return;
    }

    try {
      const tracks = [];
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getVideoTracks().forEach((t) => tracks.push(t));
      }
      if (!micStreamRef.current && capabilities.hasGetUserMedia && consent.micConsent) {
        try {
          micStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
          // continue video-only if audio blocked
        }
      }
      if (micStreamRef.current) {
        micStreamRef.current.getAudioTracks().forEach((t) => tracks.push(t));
      }
      if (tracks.length === 0) {
        notify('error', 'Enable camera or microphone to record a local preview.');
        return;
      }

      const combined = new MediaStream(tracks);
      recordedChunksRef.current = [];
      if (localRecordingUrl) {
        URL.revokeObjectURL(localRecordingUrl);
        setLocalRecordingUrl(null);
      }

      const preferredMime = ['video/webm;codecs=vp8,opus', 'video/webm'].find(
        (m) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m)
      );
      const recorder = preferredMime
        ? new MediaRecorder(combined, { mimeType: preferredMime })
        : new MediaRecorder(combined);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        setLocalRecordingUrl(URL.createObjectURL(blob));
        setRecordingState('stopped');
      };
      mediaRecorderRef.current = recorder;
      recorder.start(1000);
      setRecordingState('recording');
      notify('success', 'Local recording started', 'Stored in browser memory only until downloaded.');
    } catch {
      notify('error', 'Could not start local recording.');
    }
  };

  const stopLocalRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const startMutation = useMutation({
    mutationFn: async (deviceInfo) => {
      const res = await api.post('/live-interviews/start', {
        companyId: config.companyId,
        companyName: config.companyName,
        targetRole: config.targetRole,
        interviewType: config.interviewType,
        difficulty: config.difficulty,
        durationMinutes: config.durationMinutes,
        questionCount: config.questionCount,
        preferredVoice: config.preferredVoice,
        mode: consent.micConsent ? 'hybrid' : 'text',
        consentRecords: consent,
      });
      return { payload: res.data.data, deviceInfo };
    },
    onSuccess: async ({ payload, deviceInfo }) => {
      setActiveSession(payload.session);
      setCurrentQuestion(payload.currentQuestion);
      setElapsedSeconds(0);
      setAnswerDraft('');
      setRawTranscript('');
      setLastTurnFeedback(null);
      setPauseStats({ count: 0, seconds: 0 });
      setRoomNotice('');
      setLocalRecordingUrl(null);
      setRecordingState('idle');
      setScreenShareEverUsed(false);
      turnStartRef.current = Date.now();
      setView('room');
      await initCameraAndVision(deviceInfo);
      speakPrompt(`${payload.session.interviewerGreeting} ${payload.currentQuestion.question}`);
      queryClient.invalidateQueries({ queryKey: ['live-interviews-history'] });
    },
    onError: (err) => {
      notify('error', 'Could not start live interview room', err?.response?.data?.error?.message || err?.message);
    },
  });

  const answerMutation = useMutation({
    mutationFn: async () => {
      stopDictation();
      stopSpeaking();
      const durationSeconds = Math.max(3, Math.round((Date.now() - turnStartRef.current) / 1000));
      const trimmed = answerDraft.trim();
      const inputMode = rawTranscript.trim()
        ? trimmed !== rawTranscript.trim()
          ? 'hybrid'
          : 'voice'
        : 'typed';

      const res = await api.post(`/live-interviews/${activeSession._id}/answer`, {
        questionIndex: currentQuestion.index,
        transcript: rawTranscript || trimmed,
        editedTranscript: trimmed,
        inputMode,
        durationSeconds,
        pauseCount: pauseStats.count,
        measurablePauseDurationSeconds: pauseStats.seconds,
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      try {
        window.localStorage.removeItem(`ascendra_live_draft_${activeSession._id}`);
      } catch {
        // ignore storage error
      }
      if (audioClipUrl) {
        URL.revokeObjectURL(audioClipUrl);
        setAudioClipUrl(null);
      }
      setAudioClipBlob(null);
      setActiveSession(data.session);
      setLastTurnFeedback(data.evaluation);
      setAnswerDraft('');
      setRawTranscript('');
      setPauseStats({ count: 0, seconds: 0 });
      turnStartRef.current = Date.now();

      if (data.nextQuestion) {
        setCurrentQuestion(data.nextQuestion);
        speakPrompt(`${data.transitionPhrase} ${data.nextQuestion.question}`);
      } else {
        speakPrompt('Thank you for your thoughtful responses today. We are now generating your comprehensive ASCENDRA performance report.');
        completeMutation.mutate();
      }
    },
    onError: (err) => {
      notify('error', 'Failed to submit answer', err?.response?.data?.error?.message || 'Please retry.');
    },
  });

  const pauseResumeMutation = useMutation({
    mutationFn: async (nextStatus) => {
      const res = await api.patch(`/live-interviews/${activeSession._id}/status`, {
        status: nextStatus,
        screenShareUsed: screenShareEverUsed,
        visualPresentationMetrics: visionRef.current ? visionRef.current.getSummary() : undefined,
      });
      return res.data.data;
    },
    onSuccess: (updated) => {
      setActiveSession(updated);
      if (updated.status === 'paused') {
        stopDictation();
        stopSpeaking();
        notify('info', 'Interview paused');
      } else {
        notify('success', 'Interview resumed');
      }
    },
    onError: (err) => {
      notify('error', 'Could not update session status', err?.response?.data?.error?.message || 'Please retry.');
    },
  });

  const toggleAudioClipFallback = async () => {
    if (audioClipRecording) {
      if (audioFallbackRecorderRef.current && audioFallbackRecorderRef.current.state !== 'inactive') {
        audioFallbackRecorderRef.current.stop();
      }
      setAudioClipRecording(false);
      return;
    }
    if (!consent.micConsent || !capabilities.hasGetUserMedia || !capabilities.hasMediaRecorder) {
      notify('info', 'Audio clip fallback requires microphone consent and MediaRecorder support.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioFallbackChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioFallbackChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioFallbackChunksRef.current, { type: 'audio/webm' });
        if (audioClipUrl) URL.revokeObjectURL(audioClipUrl);
        setAudioClipBlob(blob);
        setAudioClipUrl(URL.createObjectURL(blob));
      };
      audioFallbackRecorderRef.current = recorder;
      recorder.start();
      setAudioClipRecording(true);
    } catch {
      notify('error', 'Microphone unavailable for audio fallback', 'Use typed input instead.');
    }
  };

  const transcribeRecordedClip = async () => {
    if (!audioClipBlob || !activeSession?._id) return;
    setTranscribingAudio(true);
    try {
      const form = new FormData();
      form.append('audio', audioClipBlob, 'answer.webm');
      const res = await api.post(`/live-interviews/${activeSession._id}/transcribe`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const payload = res.data.data;
      if (payload?.transcript) {
        setRawTranscript(payload.transcript);
        setAnswerDraft((prev) => (prev ? `${prev} ${payload.transcript}` : payload.transcript));
        notify('success', 'Audio clip transcribed into the answer editor.');
      } else {
        notify('info', 'Server transcription not configured', payload?.message || 'Type your answer below.');
      }
    } catch (err) {
      notify('error', 'Transcription unavailable', err?.response?.data?.error?.message || 'Type your answer below.');
    } finally {
      setTranscribingAudio(false);
    }
  };

  const handleResumeUnfinished = async (sessionSummary) => {
    try {
      const res = await api.get(`/live-interviews/${sessionSummary._id}`);
      const full = res.data.data;
      setActiveSession(full);
      const answeredCount = full.answerEvaluations?.length || 0;
      const nextQ = full.questions?.[answeredCount] || full.questions?.[full.questions.length - 1] || null;
      setCurrentQuestion(nextQ);
      setElapsedSeconds(
        full.startedAt ? Math.max(0, Math.round((Date.now() - new Date(full.startedAt).getTime()) / 1000)) : 0
      );
      try {
        const savedDraft = window.localStorage.getItem(`ascendra_live_draft_${full._id}`);
        if (savedDraft) setAnswerDraft(savedDraft);
      } catch {
        // ignore storage error
      }
      setView('room');
      await initCameraAndVision();
      notify('success', 'Resumed your unfinished interview session.');
    } catch {
      notify('error', 'Could not resume session.');
    }
  };

  const completeMutation = useMutation({
    mutationFn: async () => {
      const visData = visionRef.current ? visionRef.current.getSummary() : visionSummary;
      stopAllLiveMedia();
      const res = await api.post(`/live-interviews/${activeSession._id}/complete`, {
        screenShareUsed: screenShareEverUsed,
        visualPresentationMetrics: visData || undefined,
      });
      return res.data.data;
    },
    onSuccess: (completed) => {
      setActiveSession(completed);
      setSelectedReportId(completed._id);
      setView('report');
      queryClient.invalidateQueries({ queryKey: ['live-interviews-history'] });
      notify('success', 'Live interview completed!', 'Your performance report is ready.');
    },
    onError: (err) => {
      notify('error', 'Could not finalize live report', err?.response?.data?.error?.message);
    },
  });

  const syncTasksMutation = useMutation({
    mutationFn: async (sessionId) => (await api.post(`/live-interviews/${sessionId}/tasks/sync`)).data.data,
    onSuccess: (res) => {
      notify('success', `Added ${res.createdTasks?.length || 0} tasks to Study Planner!`);
      queryClient.invalidateQueries({ queryKey: ['planner-plans'] });
      queryClient.invalidateQueries({ queryKey: ['planner-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => notify('error', 'Failed to add tasks', err?.response?.data?.error?.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (sessionId) => (await api.delete(`/live-interviews/${sessionId}`)).data,
    onSuccess: (_data, deletedId) => {
      notify('success', 'Session data permanently deleted.');
      setSelectedReportId(null);
      if (activeSession?._id === deletedId) setActiveSession(null);
      queryClient.setQueryData(['live-interviews-history'], (old) =>
        Array.isArray(old) ? old.filter((s) => s._id !== deletedId) : []
      );
      queryClient.invalidateQueries({ queryKey: ['live-interviews-history'] });
    },
    onError: (err) => notify('error', 'Failed to delete session', err?.response?.data?.error?.message),
  });

  if (view === 'privacy') {
    return (
      <div className="mx-auto max-w-5xl p-4 sm:p-6">
        <PrivacyMethodologyContent onBack={() => setView('setup')} />
      </div>
    );
  }

  if (view === 'report') {
    const historyList = historyQuery.data || [];
    const activeReport =
      (selectedReportId && selectedSessionQuery.data) ||
      (activeSession?.status === 'completed' ? activeSession : historyList[0]) ||
      null;

    return (
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
        <LiveReportView
          session={activeReport}
          history={historyList}
          comparisonData={compareQuery.data}
          compareIds={compareIds}
          setCompareIds={setCompareIds}
          onSelectSession={(id) => setSelectedReportId(id)}
          onCompareSessions={(a, b) => setCompareIds({ a, b })}
          onSyncTasks={(id) => syncTasksMutation.mutate(id)}
          isSyncingTasks={syncTasksMutation.isPending}
          onDeleteSession={(id) => deleteMutation.mutate(id)}
          isDeleting={deleteMutation.isPending}
          onStartNew={() => setView('setup')}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          localRecordingUrl={localRecordingUrl}
          isLoadingSession={Boolean(selectedReportId) && selectedSessionQuery.isLoading}
        />
        <PrivacyMethodologyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      </div>
    );
  }

  if (view === 'setup') {
    const historyList = historyQuery.data || [];
    const unfinishedSession =
      historyList.find((s) => s.status === 'active' || s.status === 'paused') || null;
    return (
      <div className="mx-auto max-w-6xl p-4 sm:p-6">
        <PreInterviewSetup
          companies={companiesQuery.data || []}
          voices={voices}
          capabilities={capabilities}
          apiConnected={!healthQuery.isError}
          onRetryHealth={() => healthQuery.refetch()}
          isOnline={isOnline}
          config={config}
          setConfig={setConfig}
          consent={consent}
          setConsent={setConsent}
          onStartInterview={(deviceInfo) => startMutation.mutate(deviceInfo)}
          isStarting={startMutation.isPending}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          onViewHistory={() => {
            const firstId = historyList[0]?._id || null;
            setSelectedReportId(firstId);
            setView('report');
          }}
          historyCount={historyList.length}
          unfinishedSession={unfinishedSession}
          onResumeSession={handleResumeUnfinished}
        />
        <PrivacyMethodologyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      </div>
    );
  }

  // ROOM VIEW (Dark Professional Video Interview Stage)
  const totalQ = activeSession?.questionCount || config.questionCount;
  const currentNum = Math.min(totalQ, (currentQuestion?.index ?? 0) + 1);
  const currentCheck = visionSummary?.currentCheck || {};
  const isPaused = activeSession?.status === 'paused';
  const durationLimitSec = (activeSession?.durationMinutes || config.durationMinutes) * 60;
  const framingGood = Boolean(currentCheck.faceVisible && currentCheck.inFrame);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-950 text-slate-100">
      {/* Room Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-4">
          <AscendraLogo size="sm" />
          <div className="hidden h-5 w-px bg-slate-700 sm:block" />
          <div>
            <div className="text-sm font-semibold text-white">
              {activeSession?.companyName} • {activeSession?.targetRole}
            </div>
            <div className="text-xs text-slate-400">
              {String(activeSession?.interviewType || '').toUpperCase()} Interview • Question {currentNum} of {totalQ}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isPaused ? 'warning' : 'success'}>
            {isPaused ? 'Paused' : 'Live Session'}
          </Badge>
          {recordingState === 'recording' && (
            <Badge variant="danger">
              <Radio className="mr-1 h-3 w-3 animate-pulse" />
              REC (Local)
            </Badge>
          )}
          {durationLimitSec - elapsedSeconds <= 120 && (
            <Badge variant="warning">Wrapping up soon</Badge>
          )}
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-mono text-slate-200">
            <Clock className="h-3.5 w-3.5 text-indigo-400" />
            {formatClock(elapsedSeconds)} / {activeSession?.durationMinutes || config.durationMinutes}:00
          </div>
          <Button variant="ghost" size="sm" onClick={() => setPrivacyOpen(true)} className="text-slate-300">
            <Info className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="mx-auto grid max-w-7xl gap-4 p-4 lg:grid-cols-12">
        {/* Left/Center: AI Interviewer Stage + Screen Share + Composer */}
        <section className="space-y-4 lg:col-span-8">
          {/* Screen share preview if active */}
          {screenSharing && (
            <div className="overflow-hidden rounded-2xl border border-indigo-500/40 bg-slate-900 p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-indigo-300">
                  <Monitor className="h-4 w-4" />
                  Screen Sharing Active (Local Walkthrough Only — No Screenshots Uploaded)
                </span>
                <Button size="sm" variant="danger" onClick={toggleScreenShare}>
                  Stop Sharing
                </Button>
              </div>
              <video ref={screenVideoRef} muted playsInline className="max-h-72 w-full rounded-xl bg-black object-contain" />
            </div>
          )}

          {/* AI Interviewer Card */}
          <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/60 p-5 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600/20 ring-2 ${
                    isAiSpeaking ? 'animate-pulse ring-indigo-400' : 'ring-indigo-500/40'
                  }`}
                >
                  <Sparkles className="h-6 w-6 text-indigo-400" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">ASCENDRA AI Interviewer</div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{isAiSpeaking ? 'Speaking aloud...' : 'Listening & ready'}</span>
                    {isAiSpeaking && (
                      <span className="flex items-end gap-0.5">
                        <span className="h-2 w-1 animate-bounce rounded bg-indigo-400" />
                        <span className="h-3 w-1 animate-bounce rounded bg-indigo-300" />
                        <span className="h-2 w-1 animate-bounce rounded bg-indigo-400" />
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {currentQuestion && (
                  <>
                    <Badge variant={currentQuestion.isAiGenerated ? 'neutral' : 'success'}>
                      {currentQuestion.sourceLabel}
                    </Badge>
                    <Badge variant="primary">{currentQuestion.skill}</Badge>
                  </>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => currentQuestion && speakPrompt(currentQuestion.question, true)}
                >
                  <Volume2 className="mr-1 h-3.5 w-3.5" />
                  Replay Question
                </Button>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-indigo-400">
                Question {currentNum} of {totalQ} {currentQuestion?.isFollowUp ? '• Adaptive Follow-up' : ''}
              </div>
              <p className="mt-1.5 text-lg font-medium leading-relaxed text-white">
                {currentQuestion?.question || 'Preparing question...'}
              </p>
              {currentQuestion?.rubric && (
                <p className="mt-2 text-xs text-slate-400">
                  <strong>Focus Criteria:</strong> {currentQuestion.rubric}
                </p>
              )}
            </div>

            {captionsEnabled && (interimText || rawTranscript || isAiSpeaking) && (
              <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2 text-xs text-slate-300">
                <span className="mr-2 font-semibold text-indigo-400">LIVE CAPTIONS:</span>
                {interimText || rawTranscript || currentQuestion?.question}
              </div>
            )}

            {roomNotice && (
              <div className="mt-3 rounded-xl border border-amber-800/60 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
                {roomNotice}
              </div>
            )}
          </div>

          {/* Candidate Answer Composer */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <Mic className={`h-4 w-4 ${micDictating ? 'animate-pulse text-emerald-400' : 'text-slate-400'}`} />
                {micDictating
                  ? 'Microphone Dictation Active — speak naturally, then edit before submitting'
                  : 'Dictation Paused — click Speak Answer or type your answer directly'}
              </div>
              <div className="flex flex-wrap gap-2">
                {capabilities.hasMediaRecorder && (
                  <Button
                    size="sm"
                    variant={audioClipRecording ? 'danger' : 'secondary'}
                    disabled={isPaused}
                    onClick={toggleAudioClipFallback}
                  >
                    <Radio className="mr-1.5 h-3.5 w-3.5" />
                    {audioClipRecording ? 'Stop Audio Clip' : 'Record Audio Clip'}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant={micDictating ? 'danger' : 'secondary'}
                  disabled={isPaused}
                  onClick={micDictating ? stopDictation : startDictation}
                >
                  {micDictating ? (
                    <>
                      <MicOff className="mr-1.5 h-3.5 w-3.5" />
                      Stop Mic
                    </>
                  ) : (
                    <>
                      <Mic className="mr-1.5 h-3.5 w-3.5" />
                      Speak Answer
                    </>
                  )}
                </Button>
              </div>
            </div>

            {audioClipUrl && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950 p-2.5">
                <audio src={audioClipUrl} controls className="h-8 max-w-xs" />
                <Button
                  size="sm"
                  variant="secondary"
                  loading={transcribingAudio}
                  onClick={transcribeRecordedClip}
                >
                  Transcribe Clip (Optional)
                </Button>
              </div>
            )}

            <textarea
              rows={4}
              disabled={isPaused || answerMutation.isPending}
              value={answerDraft}
              onChange={(e) => setAnswerDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !isPaused && answerDraft.trim().length >= 3) {
                  e.preventDefault();
                  answerMutation.mutate();
                }
              }}
              placeholder="Your spoken answer appears here automatically. You can freely edit or type your response (Ctrl+Enter to submit)..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              aria-label="Live interview response editor"
            />

            {micDictating && (
              <div className="mt-2 flex items-center gap-2 text-[11px] text-emerald-300">
                <span>Mic Signal</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all duration-75"
                    style={{ width: `${Math.max(8, roomMicLevel)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-400">
                Words: {answerDraft.trim() ? answerDraft.trim().split(/\s+/).length : 0}
              </span>
              <Button
                size="md"
                loading={answerMutation.isPending}
                disabled={isPaused || answerDraft.trim().length < 3}
                onClick={() => answerMutation.mutate()}
              >
                <Send className="mr-1.5 h-4 w-4" />
                {currentNum >= totalQ ? 'Submit Final Answer & Finish' : 'Submit Answer & Continue'}
              </Button>
            </div>
          </div>

          {lastTurnFeedback && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 text-xs text-slate-300">
              <div className="flex items-center justify-between">
                <strong className="text-sm text-white">Previous Answer Rubric Insight</strong>
                <Badge variant={lastTurnFeedback.score >= 75 ? 'success' : 'warning'}>
                  Score: {lastTurnFeedback.score}%
                </Badge>
              </div>
              <p className="mt-1">{lastTurnFeedback.explanation}</p>
            </div>
          )}
        </section>

        {/* Right Stage: Student Webcam Tile, Live Framing & Conversation History */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-3">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Your Camera Tile</span>
              <div className="flex gap-1.5">
                <Badge variant={cameraOn ? 'success' : 'neutral'}>{cameraOn ? 'Cam On' : 'Cam Off'}</Badge>
                <Badge variant={micDictating ? 'success' : 'neutral'}>
                  {micDictating ? 'Mic Live' : 'Mic Idle'}
                </Badge>
              </div>
            </div>

            <div
              className={`relative aspect-video overflow-hidden rounded-xl bg-slate-950 ring-2 ${
                visionActive
                  ? framingGood
                    ? 'ring-emerald-500/60'
                    : 'ring-amber-500/60'
                  : 'ring-slate-800'
              }`}
            >
              {cameraOn ? (
                <video ref={userVideoRef} muted playsInline className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-slate-500">
                  <CameraOff className="mb-1.5 h-7 w-7" />
                  <span className="text-xs">Camera Off</span>
                </div>
              )}
            </div>

            {/* Optional MediaPipe Visual Presentation Widget */}
            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <Eye className="h-3.5 w-3.5 text-indigo-400" />
                  Framing Check (Local Only)
                </span>
                <button
                  type="button"
                  onClick={toggleVision}
                  className="rounded-lg border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800"
                >
                  {visionActive ? 'Pause Vision' : 'Enable Vision'}
                </button>
              </div>

              {visionActive ? (
                <div className="mt-2 space-y-1.5 text-[11px]">
                  {visionSummary?.autoThrottled && (
                    <div className="text-[10px] text-amber-300">
                      Auto-throttled ({visionSummary.sampleIntervalMs}ms) for smooth device performance
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="rounded-lg bg-slate-900 px-2 py-1">
                      Face: <strong>{currentCheck.faceVisible ? 'Visible' : 'Not detected'}</strong>
                    </div>
                    <div className="rounded-lg bg-slate-900 px-2 py-1">
                      Framing: <strong>{currentCheck.inFrame ? 'Centered' : 'Adjust'}</strong>
                    </div>
                    <div className="rounded-lg bg-slate-900 px-2 py-1">
                      Alignment: <strong>{currentCheck.facingCamera ? 'Facing Cam' : 'Turned'}</strong>
                    </div>
                    <div className="rounded-lg bg-slate-900 px-2 py-1">
                      Lighting: <strong>{currentCheck.lighting || 'checking'}</strong>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Visual framing analysis is paused or disabled. Never affects answer rubric scoring.
                </p>
              )}
            </div>
          </div>

          {/* Conversation History */}
          <Card className="border-slate-800 bg-slate-900 text-slate-100">
            <CardContent className="p-3">
              <button
                type="button"
                onClick={() => setShowHistoryDrawer((p) => !p)}
                className="flex w-full items-center justify-between text-xs font-semibold text-white"
              >
                <span className="flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5 text-indigo-400" />
                  Conversation Transcript ({(activeSession?.transcript || []).length})
                </span>
                <span>{showHistoryDrawer ? 'Hide' : 'Show'}</span>
              </button>

              {showHistoryDrawer && (
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1 text-xs">
                  {(activeSession?.transcript || []).map((entry, idx) => (
                    <div
                      key={idx}
                      className={`rounded-xl p-2.5 ${
                        entry.speaker === 'ai'
                          ? 'bg-indigo-950/50 text-indigo-100'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      <div className="mb-0.5 text-[10px] font-bold uppercase text-slate-400">
                        {entry.speaker === 'ai' ? 'Interviewer' : 'You'}
                      </div>
                      <div>{entry.text}</div>
                    </div>
                  ))}
                  {answerMutation.isPending && <Skeleton className="h-12 w-full bg-slate-800" />}
                  <div ref={transcriptEndRef} />
                </div>
              )}
            </CardContent>
          </Card>
        </aside>
      </main>

      {/* Bottom Control Bar */}
      <footer className="sticky bottom-0 border-t border-slate-800 bg-slate-900/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-2 sm:justify-between">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              size="sm"
              variant={aiMuted ? 'danger' : 'secondary'}
              onClick={() => {
                if (!aiMuted) stopSpeaking();
                setAiMuted((p) => !p);
              }}
              aria-label="Toggle AI interviewer voice mute"
            >
              {aiMuted ? <VolumeX className="mr-1.5 h-4 w-4" /> : <Volume2 className="mr-1.5 h-4 w-4" />}
              {aiMuted ? 'Unmute Voice' : 'Mute Voice'}
            </Button>

            <Button
              size="sm"
              variant={cameraOn ? 'secondary' : 'danger'}
              onClick={toggleCamera}
              aria-label="Toggle student webcam"
            >
              {cameraOn ? <Camera className="mr-1.5 h-4 w-4" /> : <CameraOff className="mr-1.5 h-4 w-4" />}
              {cameraOn ? 'Camera On' : 'Camera Off'}
            </Button>

            <Button
              size="sm"
              variant={screenSharing ? 'primary' : 'secondary'}
              onClick={toggleScreenShare}
              aria-label="Toggle screen share"
            >
              {screenSharing ? <MonitorOff className="mr-1.5 h-4 w-4" /> : <Monitor className="mr-1.5 h-4 w-4" />}
              {screenSharing ? 'Stop Share' : 'Share Screen'}
            </Button>

            {consent.recordingConsent && (
              <>
                <Button
                  size="sm"
                  variant={recordingState === 'recording' ? 'danger' : 'secondary'}
                  onClick={toggleLocalRecording}
                >
                  <Radio className="mr-1.5 h-4 w-4" />
                  {recordingState === 'recording'
                    ? 'Pause Rec'
                    : recordingState === 'paused'
                      ? 'Resume Rec'
                      : 'Record Local'}
                </Button>
                {(recordingState === 'recording' || recordingState === 'paused') && (
                  <Button size="sm" variant="secondary" onClick={stopLocalRecording}>
                    Stop Rec
                  </Button>
                )}
              </>
            )}

            <Button
              size="sm"
              variant={captionsEnabled ? 'primary' : 'secondary'}
              onClick={() => setCaptionsEnabled((p) => !p)}
              aria-label="Toggle live captions"
            >
              <Captions className="mr-1.5 h-4 w-4" />
              Captions
            </Button>

            <Button size="sm" variant="secondary" onClick={() => setSettingsOpen(true)} aria-label="Room settings">
              <Settings className="mr-1.5 h-4 w-4" />
              Settings
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={pauseResumeMutation.isPending}
              onClick={() => pauseResumeMutation.mutate(isPaused ? 'active' : 'paused')}
            >
              {isPaused ? <Play className="mr-1.5 h-4 w-4" /> : <Pause className="mr-1.5 h-4 w-4" />}
              {isPaused ? 'Resume' : 'Pause'}
            </Button>

            <Button
              size="sm"
              variant="danger"
              loading={completeMutation.isPending}
              onClick={() => completeMutation.mutate()}
            >
              <PhoneOff className="mr-1.5 h-4 w-4" />
              End & Generate Report
            </Button>
          </div>
        </div>
      </footer>

      {/* Room Settings Modal */}
      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Room Audio & Performance Settings">
        <div className="space-y-4 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Interviewer Voice
            </label>
            <select
              value={config.preferredVoice}
              onChange={(e) => setConfig((p) => ({ ...p, preferredVoice: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">Browser Default Voice</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>Speech Rate</span>
              <span>{config.speechRate.toFixed(2)}x</span>
            </label>
            <input
              type="range"
              min="0.8"
              max="1.25"
              step="0.05"
              value={config.speechRate}
              onChange={(e) => setConfig((p) => ({ ...p, speechRate: Number(e.target.value) }))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div>
            <label className="mb-1 flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>Voice Volume</span>
              <span>{Math.round(config.volume * 100)}%</span>
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={config.volume}
              onChange={(e) => setConfig((p) => ({ ...p, volume: Number(e.target.value) }))}
              className="w-full accent-indigo-600"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <input
              type="checkbox"
              checked={lowCpuMode}
              onChange={(e) => {
                const checked = e.target.checked;
                setLowCpuMode(checked);
                visionRef.current?.setThrottleMs(checked ? 1800 : 800);
              }}
              className="h-4 w-4 accent-indigo-600"
            />
            <div>
              <div className="font-medium">Low-CPU Vision Throttle (1.8s interval)</div>
              <div className="text-xs text-slate-500">Reduces MediaPipe frame frequency for older laptops.</div>
            </div>
          </label>
        </div>
      </Modal>

      <PrivacyMethodologyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}
