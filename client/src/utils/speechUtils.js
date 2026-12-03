export function getBrowserCapabilities() {
  const hasWindow = typeof window !== 'undefined';
  const SpeechRecognitionCtor =
    hasWindow && (window.SpeechRecognition || window.webkitSpeechRecognition || null);
  return {
    isSecureContext: hasWindow ? window.isSecureContext : true,
    hasGetUserMedia: Boolean(hasWindow && navigator.mediaDevices?.getUserMedia),
    hasGetDisplayMedia: Boolean(hasWindow && navigator.mediaDevices?.getDisplayMedia),
    hasSpeechRecognition: Boolean(SpeechRecognitionCtor),
    hasSpeechSynthesis: Boolean(hasWindow && 'speechSynthesis' in window),
    hasMediaRecorder: Boolean(hasWindow && 'MediaRecorder' in window),
  };
}

export function listSynthesisVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  return voices
    .filter((v) => !v.lang || v.lang.toLowerCase().startsWith('en'))
    .concat(voices.filter((v) => v.lang && !v.lang.toLowerCase().startsWith('en')));
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cancel errors
    }
  }
}

export function speakText({
  text,
  voiceURI = '',
  rate = 1,
  volume = 1,
  muted = false,
  forceSpeak = false,
  onStart,
  onEnd,
  onError,
}) {
  if ((!forceSpeak && muted) || typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
    onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = Math.max(0.75, Math.min(1.4, Number(rate) || 1));
    utterance.volume = Math.max(0, Math.min(1, Number.isFinite(Number(volume)) ? Number(volume) : 1));
    if (voiceURI) {
      const match = (window.speechSynthesis.getVoices() || []).find((v) => v.voiceURI === voiceURI);
      if (match) utterance.voice = match;
    }
    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => {
      onError?.('Speech playback unavailable; showing text transcript.');
      onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    onError?.('Speech synthesis could not start; showing live captions.');
    onEnd?.();
  }
}

export function createSpeechRecognizer({ onTranscript, onInterim, onPause, onError, onEnd }) {
  if (typeof window === 'undefined') return null;
  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognitionCtor) return null;

  const recognition = new SpeechRecognitionCtor();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  let lastResultTs = Date.now();
  let stoppedManually = false;
  let fatalError = false;

  recognition.onresult = (event) => {
    const now = Date.now();
    const gapSeconds = (now - lastResultTs) / 1000;
    if (gapSeconds >= 2.2) {
      onPause?.(Number(gapSeconds.toFixed(2)));
    }
    lastResultTs = now;

    let finalChunk = '';
    let interimChunk = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const piece = event.results[i][0]?.transcript || '';
      if (event.results[i].isFinal) {
        finalChunk += `${piece} `;
      } else {
        interimChunk += piece;
      }
    }
    if (finalChunk.trim()) onTranscript?.(finalChunk.trim());
    onInterim?.(interimChunk.trim());
  };

  recognition.onerror = (ev) => {
    if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed' || ev.error === 'audio-capture') {
      fatalError = true;
      onError?.(
        ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
          ? 'Microphone speech permission was denied—you can type or edit your answer below.'
          : 'No active microphone detected for speech dictation—typed input remains active.'
      );
      return;
    }
    if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
      onError?.(`Speech recognition notice (${ev.error})—typed input remains active.`);
    }
  };

  recognition.onend = () => {
    if (!stoppedManually && !fatalError) {
      // Browsers stop continuous recognition after pauses; restart seamlessly while user is active
      try {
        recognition.start();
        return;
      } catch {
        // Fall through cleanly if browser disallows immediate restart
      }
    }
    onEnd?.();
  };

  return {
    start() {
      stoppedManually = false;
      fatalError = false;
      lastResultTs = Date.now();
      recognition.start();
    },
    stop() {
      stoppedManually = true;
      try {
        recognition.stop();
      } catch {
        // ignore stop error
      }
    },
    abort() {
      stoppedManually = true;
      try {
        recognition.abort();
      } catch {
        // ignore abort error
      }
    },
  };
}
