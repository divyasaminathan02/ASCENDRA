import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export function computeCanvasLuminance(videoEl, canvasEl) {
  if (!videoEl || !canvasEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
    return null;
  }
  const w = 96;
  const h = 72;
  if (canvasEl.width !== w) canvasEl.width = w;
  if (canvasEl.height !== h) canvasEl.height = h;
  const ctx = canvasEl.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(videoEl, 0, 0, w, h);
  const frame = ctx.getImageData(0, 0, w, h).data;
  let totalLum = 0;
  const pixels = frame.length / 4;
  for (let i = 0; i < frame.length; i += 4) {
    totalLum += 0.2126 * frame[i] + 0.7152 * frame[i + 1] + 0.0722 * frame[i + 2];
  }
  return totalLum / Math.max(1, pixels);
}

/**
 * Client-side Face Landmarker wrapper using @mediapipe/tasks-vision.
 * Computes ONLY neutral camera presentation indicators (visibility, framing,
 * forward orientation, head stability, lighting brightness, optional smile frequency).
 * Never stores raw video frames and never predicts emotion, personality, or honesty.
 */
export class LiveVisionAnalyzer {
  constructor({ sampleIntervalMs = 800 } = {}) {
    const isLowCore =
      typeof navigator !== 'undefined' &&
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency <= 4;
    this.sampleIntervalMs = isLowCore ? Math.max(sampleIntervalMs, 1400) : sampleIntervalMs;
    this.landmarker = null;
    this.timer = null;
    this.canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    this.state = {
      status: 'idle', // idle | loading | ready | unavailable
      error: null,
      autoThrottled: isLowCore,
      slowFrameStreak: 0,
      framesAnalyzed: 0,
      faceVisibleFrames: 0,
      inFrameFrames: 0,
      facingCameraFrames: 0,
      smileFrames: 0,
      headDeltas: [],
      lastNose: null,
      luminanceSamples: [],
      currentCheck: {
        faceVisible: false,
        inFrame: false,
        facingCamera: false,
        lighting: 'not_measured',
      },
    };
  }

  async init() {
    if (this.landmarker) {
      this.state.status = 'ready';
      return { ready: true, status: 'ready' };
    }
    this.state.status = 'loading';
    try {
      const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
      this.landmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: false,
      });
      this.state.status = 'ready';
      return { ready: true, status: 'ready' };
    } catch (gpuErr) {
      try {
        const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
        this.landmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numFaces: 1,
          outputFaceBlendshapes: true,
        });
        this.state.status = 'ready';
        return { ready: true, status: 'ready' };
      } catch (err) {
        this.state.status = 'unavailable';
        this.state.error =
          err?.message || gpuErr?.message || 'Face Landmarker model could not load (lighting check remains active).';
        return { ready: false, status: 'unavailable', error: this.state.error };
      }
    }
  }

  setThrottleMs(ms) {
    this.sampleIntervalMs = Math.max(400, Math.min(3000, Number(ms) || 800));
  }

  start(videoEl, onUpdate) {
    this.stop();
    const tick = () => {
      if (!videoEl || videoEl.readyState < 2 || videoEl.paused || videoEl.ended) {
        this.timer = setTimeout(tick, this.sampleIntervalMs);
        return;
      }

      const lum = computeCanvasLuminance(videoEl, this.canvas);
      let lightingLabel = 'not_measured';
      if (typeof lum === 'number') {
        this.state.luminanceSamples.push(lum);
        lightingLabel = lum < 58 ? 'dim' : lum > 215 ? 'bright' : 'good';
      }

      if (this.landmarker) {
        try {
          const t0 = performance.now();
          const result = this.landmarker.detectForVideo(videoEl, t0);
          const inferMs = performance.now() - t0;
          if (inferMs > 110) {
            this.state.slowFrameStreak += 1;
            if (this.state.slowFrameStreak >= 2 && this.sampleIntervalMs < 1800) {
              this.sampleIntervalMs = Math.min(2000, this.sampleIntervalMs + 500);
              this.state.autoThrottled = true;
            }
          } else {
            this.state.slowFrameStreak = 0;
          }
          this.state.framesAnalyzed += 1;
          const landmarks = result?.faceLandmarks?.[0];
          const blendshapes = result?.faceBlendshapes?.[0]?.categories || [];

          if (landmarks && landmarks.length > 263) {
            this.state.faceVisibleFrames += 1;
            const nose = landmarks[1];
            const leftCheek = landmarks[234];
            const rightCheek = landmarks[454];
            const forehead = landmarks[10];
            const chin = landmarks[152];

            const inFrame =
              forehead.y > 0.04 &&
              chin.y < 0.96 &&
              leftCheek.x > 0.05 &&
              rightCheek.x < 0.95 &&
              nose.x > 0.22 &&
              nose.x < 0.78;
            if (inFrame) this.state.inFrameFrames += 1;

            const leftDist = Math.abs(nose.x - leftCheek.x);
            const rightDist = Math.abs(rightCheek.x - nose.x);
            const symmetryRatio =
              Math.max(leftDist, rightDist) > 0
                ? Math.min(leftDist, rightDist) / Math.max(leftDist, rightDist)
                : 0;
            const facingCamera = symmetryRatio >= 0.58 && nose.y > 0.2 && nose.y < 0.8;
            if (facingCamera) this.state.facingCameraFrames += 1;

            if (this.state.lastNose) {
              const dist = Math.hypot(nose.x - this.state.lastNose.x, nose.y - this.state.lastNose.y);
              this.state.headDeltas.push(dist);
            }
            this.state.lastNose = { x: nose.x, y: nose.y };

            const smileLeft = blendshapes.find((c) => c.categoryName === 'mouthSmileLeft')?.score || 0;
            const smileRight = blendshapes.find((c) => c.categoryName === 'mouthSmileRight')?.score || 0;
            if ((smileLeft + smileRight) / 2 > 0.32) {
              this.state.smileFrames += 1;
            }

            this.state.currentCheck = {
              faceVisible: true,
              inFrame,
              facingCamera,
              lighting: lightingLabel,
            };
          } else {
            this.state.currentCheck = {
              faceVisible: false,
              inFrame: false,
              facingCamera: false,
              lighting: lightingLabel,
            };
          }
        } catch {
          // Skip transient frame detection error cleanly
        }
      } else {
        this.state.currentCheck = {
          ...this.state.currentCheck,
          lighting: lightingLabel,
        };
      }

      if (typeof onUpdate === 'function') {
        onUpdate(this.getSummary());
      }
      this.timer = setTimeout(tick, this.sampleIntervalMs);
    };

    this.timer = setTimeout(tick, 350);
  }

  stop() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  dispose() {
    this.stop();
    if (this.landmarker && typeof this.landmarker.close === 'function') {
      try {
        this.landmarker.close();
      } catch {
        // ignore close error
      }
    }
    this.landmarker = null;
  }

  getSummary() {
    const frames = this.state.framesAnalyzed;
    const lumSamples = this.state.luminanceSamples;
    let lightingStatus = 'not_measured';
    if (lumSamples.length > 0) {
      const avg = lumSamples.reduce((a, b) => a + b, 0) / lumSamples.length;
      const variance =
        lumSamples.reduce((acc, v) => acc + Math.pow(v - avg, 2), 0) / lumSamples.length;
      if (Math.sqrt(variance) > 38) lightingStatus = 'variable';
      else if (avg < 58) lightingStatus = 'dim';
      else if (avg > 215) lightingStatus = 'bright';
      else lightingStatus = 'good';
    }

    const avgHeadMove =
      this.state.headDeltas.length > 0
        ? this.state.headDeltas.reduce((a, b) => a + b, 0) / this.state.headDeltas.length
        : 0;
    const headStabilityScore =
      frames > 0 ? Math.max(25, Math.min(100, Math.round(100 - avgHeadMove * 950))) : 0;

    return {
      enabled: this.state.status === 'ready' || lumSamples.length > 0,
      modelStatus: this.state.status,
      modelError: this.state.error,
      autoThrottled: this.state.autoThrottled,
      sampleIntervalMs: this.sampleIntervalMs,
      framesAnalyzed: frames,
      faceVisibilityPercent: frames > 0 ? Math.round((this.state.faceVisibleFrames / frames) * 100) : 0,
      inFramePercent: frames > 0 ? Math.round((this.state.inFrameFrames / frames) * 100) : 0,
      facingCameraPercent: frames > 0 ? Math.round((this.state.facingCameraFrames / frames) * 100) : 0,
      headStabilityScore,
      lightingStatus,
      smileFrequencyPercent: frames > 0 ? Math.round((this.state.smileFrames / frames) * 100) : 0,
      currentCheck: this.state.currentCheck,
    };
  }
}
