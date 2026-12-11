import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/ascendra'),
  JWT_ACCESS_SECRET: z.string().min(16).default('ascendra-dev-access-secret-key-2026-rise-ready'),
  JWT_REFRESH_SECRET: z.string().min(16).default('ascendra-dev-refresh-secret-key-2026-rise-ready'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(7),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
  MAX_RESUME_SIZE_MB: z.coerce.number().positive().default(5),

  // Google Gemini & RAG Configuration
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  GEMINI_FALLBACK_MODELS: z
    .string()
    .optional()
    .default('gemini-flash-lite-latest,gemini-3-flash-preview'),
  GEMINI_EMBEDDING_MODEL: z.string().min(1).default('gemini-embedding-001'),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(25000),
  AI_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(20),
  USE_ATLAS_VECTOR_SEARCH: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
  MONGODB_VECTOR_INDEX: z.string().default('ascendra_kb_vector_index'),

  // Real Indian College Directory Synchronization (OpenAlex CC0 & HipoLabs MIT - no API keys required)
  COLLEGE_OPENALEX_MAILTO: z.string().optional().default(''),
  COLLEGE_SYNC_MAX_PAGES: z.coerce.number().int().positive().default(5),

  // Real Company Directory & Optional Logo.dev Publishable Key
  LOGO_DEV_PUBLISHABLE_KEY: z.string().optional().default(''),
  WIKIDATA_USER_AGENT: z
    .string()
    .optional()
    .default('AscendraCompanySync/1.0 (https://github.com/divyasaminathan02/ASCENDRA)'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (
  parsed.data.NODE_ENV === 'production' &&
  (parsed.data.JWT_ACCESS_SECRET.includes('ascendra-dev-') ||
    parsed.data.JWT_REFRESH_SECRET.includes('ascendra-dev-'))
) {
  console.error('Refusing to start in production with default development JWT secrets.');
  process.exit(1);
}

export const env = {
  ...parsed.data,
  fallbackModelList: String(parsed.data.GEMINI_FALLBACK_MODELS || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean),
  corsOriginList: parsed.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
