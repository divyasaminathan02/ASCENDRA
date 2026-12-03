# ASCENDRA — AI Architecture

**Brand:** ASCENDRA — *"Rise ready."*

## 1. Centralized Google Gemini Integration
- All LLM and embedding calls execute strictly on the Node.js/Express backend via [geminiClient.js](file:///d:/Ascendra/server/src/services/ai/geminiClient.js). Frontend code never holds or receives `GEMINI_API_KEY`.
- Model selection is environment-configurable via `GEMINI_MODEL` (default `gemini-2.5-flash`) and `GEMINI_EMBEDDING_MODEL` (default `gemini-embedding-001`) in [env.js](file:///d:/Ascendra/server/src/config/env.js).
- **Reliability Controls**:
  - **Timeouts**: Every outbound Gemini call is wrapped with an `AbortController` bounded by `AI_REQUEST_TIMEOUT_MS` (default `25000` ms).
  - **Per-User Rate Limiting**: `checkAiRateLimit` enforces a sliding 60-second window (`AI_RATE_LIMIT_PER_MIN`, default `20`), returning `429 AI_RATE_LIMITED` when exceeded.
  - **Token & Latency Logging**: `AIUsageLog` ([AIUsageLog.js](file:///d:/Ascendra/server/src/models/AIUsageLog.js)) persists `serviceName`, `model`, `promptTokens`, `completionTokens`, `totalTokens`, `latencyMs`, and `status` (`success | fallback | error`) without storing PII or raw resume text.
  - **Graceful Fallback**: When `GEMINI_API_KEY` is empty or upstream requests fail/time out, each service runs a deterministic, transparent fallback and labels the result `aiMode: 'fallback'`.

## 2. Prompt Engineering & Structured Outputs
- Reusable system and user prompts live in [promptTemplates.js](file:///d:/Ascendra/server/src/services/ai/promptTemplates.js).
- Every prompt includes `AI_GUARDRAILS`:
  - Never invent student qualifications, certifications, internships, experience, metrics, or skills.
  - Trace every recommendation to supplied input or retrieved context.
  - Never label AI-generated practice questions as previously asked interview questions.
- **Structured Output Validation & Repair**:
  - Gemini requests set `generationConfig.responseMimeType = "application/json"`.
  - Responses are stripped of accidental markdown fences, parsed as JSON, and validated with **Zod** schemas.
  - If JSON parsing or Zod validation fails, `generateStructuredJson` retries (up to 2 retries) with a repair instruction containing the exact validation error before falling back.

## 3. Skill Taxonomy & Hybrid Matching
- Implemented in [skillTaxonomy.service.js](file:///d:/Ascendra/server/src/services/ai/skillTaxonomy.service.js) covering 8 domains (`Programming`, `Frontend`, `Backend`, `Databases`, `AI/ML`, `Data`, `Core CS`, `DSA`) with canonical names and aliases.
- **Pipeline**:
  1. Deterministic boundary-aware regex matching runs first (`confidence: 1`), preserving exact text evidence snippets and normalizing aliases to canonical skills without duplicates.
  2. When `GEMINI_API_KEY` is configured, Gemini runs only on remaining ambiguous phrasing; any candidate skill must still pass a textual evidence check before inclusion.

## 4. Placement Readiness & Transparent Scoring
- Implemented in [readinessEngine.service.js](file:///d:/Ascendra/server/src/services/ai/readinessEngine.service.js).
- **Claimed vs. Demonstrated Separation**:
  - *Claimed skills*: extracted from uploaded resumes and the student's profile.
  - *Demonstrated skills*: validated through completed `SkillAssessment` questions (`>= 60%` average).
- **Formula**:
  `Readiness = 0.35 * RequiredSkillCoverage + 0.45 * DemonstratedSkillPerformance + 0.20 * AssessmentConsistency`
- **Confidence Guard**: Sets `isLowConfidence = true` when `< 2` completed assessments or `< 4` evaluated questions exist.

## 5. Embeddings, Vector Search & Real RAG Pipeline
- Implemented in [rag.service.js](file:///d:/Ascendra/server/src/services/ai/rag.service.js) backed by [KnowledgeDocument.js](file:///d:/Ascendra/server/src/models/KnowledgeDocument.js).
- **Step 1 — Document Preparation**: Collects approved `Company`, `PlacementDrive`, `Question`, `InterviewExperience` (`verificationStatus: 'approved'`), and admin curated docs; normalizes text and splits into overlapping chunks (`900` chars, `120` overlap) preserving metadata (`collegeId`, `sourceType`, `sourceId`, `sourceTitle`, `companyName`, `role`, `roundType`, `topic`, `difficulty`).
- **Step 2 — Embedding & Deduplication**: Computes SHA-256 `contentHash` to skip re-embedding unchanged chunks. Uses Gemini `embedContent` when configured, or deterministic normalized 64-dim hash vectors (`computeDeterministicEmbedding`) as a fallback.
- **Step 3 — Vector Retrieval**: Executes MongoDB Atlas `$vectorSearch` (`USE_ATLAS_VECTOR_SEARCH=true`, index `MONGODB_VECTOR_INDEX`) when enabled, or local cosine similarity + keyword overlap hybrid ranking scoped strictly to `collegeId` and `isApproved: true`.
- **Step 4 & 5 — Context-Aware Generation & Source Attribution**: Passes retrieved chunks to Gemini and clearly separates **Previously Reported Questions**, **AI-Generated Practice Questions**, and **General Preparation Recommendations**. When no matching context is found, the system informs the student directly instead of inventing company facts.

## 6. Evaluation & Limitations
- **Evaluation Methodology**: Objective components (deterministic skill extraction, transparent ATS/readiness formulas, rubric aggregation, and retrieval ranking) are tested deterministically via `node --test` and labelled evaluation sets in [AI_EVALUATION.md](file:///d:/Ascendra/docs/AI_EVALUATION.md).
- **Known Limitations**:
  - Deterministic fallback mode cannot perform open-ended semantic paraphrasing when `GEMINI_API_KEY` is absent.
  - ATS-style resume scores are transparent rubric estimates and do not replicate proprietary commercial ATS parsers.
  - English communication scores are practice indicators, not certified CEFR/IELTS/TOEFL proficiency results.
  - Spoken communication uses the browser Web Speech API (`SpeechRecognition`), which varies by browser; a typed fallback is always available.
