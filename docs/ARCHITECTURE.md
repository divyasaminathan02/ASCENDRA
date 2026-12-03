# ASCENDRA — System & AI Architecture

**ASCENDRA — *Rise ready.***

## High-Level Production Topology

```text
+-----------------------------------+        HTTPS + CORS + Cookies        +------------------------------------+
|       Vercel (React 18 + Vite)    | -----------------------------------> |     Render (Node.js + Express)     |
|  Tailwind • React Bits • Recharts |                                      |   JWT Auth • RBAC • Multer • Zod   |
|  MediaPipe Vision • Web Speech    | <----------------------------------- |   Centralized AI & RAG Services    |
+-----------------------------------+        JSON API + httpOnly JWT       +------------------------------------+
                                                                                      |                |
                                                              Mongoose (TLS SRV)      |                | HTTPS REST
                                                                                      v                v
                                                                       +--------------------+  +-------------------+
                                                                       |   MongoDB Atlas    |  |  Google Gemini    |
                                                                       |  Core + Vectors    |  |  LLM & Embeddings |
                                                                       +--------------------+  +-------------------+
```

## Monorepo Layout
- `client/`: React 18, Vite, Tailwind CSS, React Router, TanStack Query, Axios, Recharts, Framer Motion, React Bits (`Aurora`, `BlurText`, `CountUp`, `GradientText`, `SpotlightCard`), `@mediapipe/tasks-vision`, `jspdf`.
- `server/`: Express, Mongoose, JWT + `httpOnly` cookie rotation, `bcrypt`, Zod, Helmet, CORS allow-list, `express-rate-limit`, Multer, `pdf-parse`, Pino logger.
- `docs/`: Architecture, security, privacy/vision methodology, audit, testing, and deployment guides.

## AI & RAG Pipeline
1. **Centralized Gemini Client** (`server/src/services/ai/geminiClient.js`): Manages timeouts, retries on malformed JSON, Zod output validation, token usage telemetry (`AIUsageLog`), per-user rate limits, and deterministic fallbacks when `GEMINI_API_KEY` is absent.
2. **RAG & Embeddings** (`server/src/services/ai/rag.service.js`): Chunks verified companies, drives, questions, approved experiences, and custom Knowledge Base documents into `KnowledgeDocument`. Supports MongoDB Atlas Vector Search (`USE_ATLAS_VECTOR_SEARCH=true`) and local hybrid vector + keyword scoring.
3. **Domain Engines**: Resume Intelligence, Placement Readiness & Assessments, Adaptive Text Mock Interviews, English Communication Practice, and Live Interview Room (`liveInterview.service.js`).
