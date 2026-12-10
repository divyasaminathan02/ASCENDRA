import crypto from 'crypto';
import { env } from '../../config/env.js';
import { AIUsageLog } from '../../models/index.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';

const userCallTimestamps = new Map();

export function checkAiRateLimit(userId, limitPerMin = env.AI_RATE_LIMIT_PER_MIN) {
  if (!userId) return;
  const key = String(userId);
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (userCallTimestamps.get(key) || []).filter((ts) => ts > windowStart);

  if (recent.length >= limitPerMin) {
    throw new AppError(
      'AI request limit reached for this minute. Please wait briefly and try again.',
      429,
      'AI_RATE_LIMITED'
    );
  }
  recent.push(now);
  userCallTimestamps.set(key, recent);
}

export function resetAiRateLimits() {
  userCallTimestamps.clear();
}

export function computeDeterministicEmbedding(text, dimensions = 64) {
  const vec = new Array(dimensions).fill(0);
  const tokens = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  for (const token of tokens) {
    const hash = crypto.createHash('sha256').update(token).digest();
    const idx = hash[0] % dimensions;
    const sign = hash[1] % 2 === 0 ? 1 : -1;
    vec[idx] += sign;
  }

  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export function cosineSimilarity(vecA = [], vecB = []) {
  if (!vecA.length || !vecB.length || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

async function logUsage({
  collegeId,
  userId,
  serviceName,
  model,
  promptTokens = 0,
  completionTokens = 0,
  totalTokens = 0,
  latencyMs = 0,
  status = 'success',
  usedFallback = false,
  errorCode = '',
}) {
  if (!collegeId || !userId) return;
  try {
    await AIUsageLog.create({
      collegeId,
      userId,
      serviceName,
      model,
      promptTokens,
      completionTokens,
      totalTokens,
      latencyMs,
      status,
      usedFallback,
      errorCode,
    });
  } catch (err) {
    logger.warn({ err: err.message, serviceName }, 'Failed to persist AIUsageLog');
  }
}

function stripJsonFences(rawText) {
  const trimmed = String(rawText || '').trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

async function callGeminiRest({ model, systemPrompt, userPrompt, temperature = 0.25, timeoutMs }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      const err = new AppError(
        `Gemini API returned HTTP ${response.status}`,
        502,
        'GEMINI_UPSTREAM_ERROR',
        errBody.slice(0, 300)
      );
      err.httpStatus = response.status;
      throw err;
    }

    const payload = await response.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const usage = payload?.usageMetadata || {};
    return {
      rawText,
      promptTokens: usage.promptTokenCount || 0,
      completionTokens: usage.candidatesTokenCount || 0,
      totalTokens: usage.totalTokenCount || 0,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function generateStructuredJson({
  serviceName,
  systemPrompt,
  userPrompt,
  schema,
  userId,
  collegeId,
  maxRetries = 2,
  temperature = 0.25,
  fallbackFn,
  fetchImpl = callGeminiRest,
}) {
  checkAiRateLimit(userId);
  const startedAt = Date.now();
  const model = env.GEMINI_MODEL;

  if (!env.GEMINI_API_KEY) {
    const fallbackData = await fallbackFn({ reason: 'GEMINI_API_KEY_NOT_CONFIGURED' });
    await logUsage({
      collegeId,
      userId,
      serviceName,
      model: `${model} (fallback)`,
      latencyMs: Date.now() - startedAt,
      status: 'fallback',
      usedFallback: true,
      errorCode: 'NO_API_KEY',
    });
    return { data: fallbackData, aiMode: 'fallback', model: 'deterministic-fallback', usage: null };
  }

  const candidateModels = Array.from(
    new Set([model, ...(env.fallbackModelList || [])].filter(Boolean))
  );

  let currentPrompt = userPrompt;
  let lastError = null;
  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;
  let totalTokens = 0;

  for (const activeModel of candidateModels) {
    currentPrompt = userPrompt;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await fetchImpl({
          model: activeModel,
          systemPrompt,
          userPrompt: currentPrompt,
          temperature,
          timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
        });

        totalPromptTokens += result.promptTokens || 0;
        totalCompletionTokens += result.completionTokens || 0;
        totalTokens += result.totalTokens || 0;

        const parsedJson = JSON.parse(stripJsonFences(result.rawText));
        const validated = schema.parse(parsedJson);

        await logUsage({
          collegeId,
          userId,
          serviceName,
          model: activeModel,
          promptTokens: totalPromptTokens,
          completionTokens: totalCompletionTokens,
          totalTokens,
          latencyMs: Date.now() - startedAt,
          status: 'success',
          usedFallback: false,
        });

        logger.info(
          { serviceName, model: activeModel, attempt, totalTokens, latencyMs: Date.now() - startedAt },
          'Gemini structured generation completed'
        );

        return {
          data: validated,
          aiMode: 'gemini',
          model: activeModel,
          usage: {
            promptTokens: totalPromptTokens,
            completionTokens: totalCompletionTokens,
            totalTokens,
          },
        };
      } catch (err) {
        lastError = err;
        logger.warn(
          { serviceName, model: activeModel, attempt, httpStatus: err.httpStatus, errorCode: err.code || err.name },
          'Gemini attempt failed or returned invalid structured output'
        );
        // Move immediately to next candidate model on 404/503 or stop retries on network/auth errors
        if (err.httpStatus === 404 || err.httpStatus === 503 || err.httpStatus === 429) {
          break;
        }
        if (err.name === 'TypeError' || err.httpStatus === 401 || err.httpStatus === 403) {
          break;
        }
        currentPrompt = `${userPrompt}\n\nREPAIR INSTRUCTION: Your previous response failed JSON/schema validation (${err.message}). Return ONLY valid JSON matching the exact requested keys and types.`;
      }
    }
    // If offline or unauthorized, do not spin through every fallback model
    if (lastError?.name === 'TypeError' || lastError?.httpStatus === 401 || lastError?.httpStatus === 403) {
      break;
    }
  }

  // Graceful fallback if Gemini failed or timed out
  if (typeof fallbackFn === 'function') {
    const fallbackData = await fallbackFn({ reason: lastError?.message || 'GEMINI_FAILED' });
    await logUsage({
      collegeId,
      userId,
      serviceName,
      model,
      promptTokens: totalPromptTokens,
      completionTokens: totalCompletionTokens,
      totalTokens,
      latencyMs: Date.now() - startedAt,
      status: 'fallback',
      usedFallback: true,
      errorCode: lastError?.code || lastError?.name || 'FALLBACK',
    });
    return { data: fallbackData, aiMode: 'fallback', model: `${model}->fallback`, usage: null };
  }

  await logUsage({
    collegeId,
    userId,
    serviceName,
    model,
    latencyMs: Date.now() - startedAt,
    status: 'error',
    usedFallback: false,
    errorCode: lastError?.code || 'AI_ERROR',
  });
  throw lastError;
}

export async function generateEmbedding({ text, userId, collegeId }) {
  const startedAt = Date.now();
  const model = env.GEMINI_EMBEDDING_MODEL;

  if (!env.GEMINI_API_KEY) {
    return {
      embedding: computeDeterministicEmbedding(text),
      model: 'deterministic-hash-64',
      usedFallback: true,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.AI_REQUEST_TIMEOUT_MS);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:embedContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        content: { parts: [{ text: String(text || '').slice(0, 6000) }] },
      }),
    });

    if (!res.ok) {
      throw new Error(`Embedding HTTP ${res.status}`);
    }

    const payload = await res.json();
    const values = payload?.embedding?.values;
    if (!Array.isArray(values) || values.length === 0) {
      throw new Error('Empty embedding vector returned');
    }

    await logUsage({
      collegeId,
      userId,
      serviceName: 'rag_embedding',
      model,
      latencyMs: Date.now() - startedAt,
      status: 'success',
      usedFallback: false,
    });

    return { embedding: values, model, usedFallback: false };
  } catch (err) {
    logger.warn({ err: err.message }, 'Falling back to deterministic embedding');
    return {
      embedding: computeDeterministicEmbedding(text),
      model: 'deterministic-hash-64',
      usedFallback: true,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function transcribeAudioBuffer({ audioBuffer, mimeType = 'audio/webm', userId, collegeId }) {
  checkAiRateLimit(userId);
  const startedAt = Date.now();
  const model = env.GEMINI_MODEL;

  if (!env.GEMINI_API_KEY) {
    await logUsage({
      collegeId,
      userId,
      serviceName: 'live_audio_transcribe',
      model: `${model} (unconfigured)`,
      latencyMs: Date.now() - startedAt,
      status: 'fallback',
      usedFallback: true,
      errorCode: 'NO_API_KEY',
    });
    return {
      transcript: '',
      configured: false,
      message:
        'Server-side transcription requires GEMINI_API_KEY in server/.env. You can play back your clip locally or type your answer below.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.AI_REQUEST_TIMEOUT_MS);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Transcribe the spoken interview response accurately. Return JSON with exact key {"transcript": "..."}. Preserve natural pauses without adding words the speaker did not say.',
              },
              {
                inlineData: {
                  mimeType: mimeType || 'audio/webm',
                  data: Buffer.from(audioBuffer).toString('base64'),
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      throw new AppError(`Transcription upstream error HTTP ${response.status}`, 502, 'GEMINI_UPSTREAM_ERROR');
    }

    const payload = await response.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(stripJsonFences(rawText));
    const usage = payload?.usageMetadata || {};

    await logUsage({
      collegeId,
      userId,
      serviceName: 'live_audio_transcribe',
      model,
      promptTokens: usage.promptTokenCount || 0,
      completionTokens: usage.candidatesTokenCount || 0,
      totalTokens: usage.totalTokenCount || 0,
      latencyMs: Date.now() - startedAt,
      status: 'success',
      usedFallback: false,
    });

    return {
      transcript: String(parsed?.transcript || '').trim(),
      configured: true,
      message: 'Transcribed via configured Gemini model.',
    };
  } catch (err) {
    logger.warn({ errorCode: err.code || err.name }, 'Gemini audio transcription request failed');
    await logUsage({
      collegeId,
      userId,
      serviceName: 'live_audio_transcribe',
      model,
      latencyMs: Date.now() - startedAt,
      status: 'error',
      usedFallback: true,
      errorCode: err.code || err.name || 'TRANSCRIBE_FAILED',
    });
    return {
      transcript: '',
      configured: true,
      message: 'Could not transcribe audio clip right now. Please type or edit your answer below.',
    };
  } finally {
    clearTimeout(timer);
  }
}
