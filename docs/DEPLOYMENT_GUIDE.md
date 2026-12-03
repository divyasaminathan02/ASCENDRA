# ASCENDRA — Production Deployment Guide

Follow these steps to run ASCENDRA in production across **MongoDB Atlas**, **Render** (Backend), **Vercel** (Frontend), and **Google Gemini**.

## 1. MongoDB Atlas Setup
1. Sign in to [MongoDB Atlas](https://cloud.mongodb.com) and create a free/M0 cluster (or choose an existing cluster).
2. Under **Database Access**, create a database user with `readWrite` permission on the `ascendra` database (avoid special unescaped URL characters or URL-encode them).
3. Under **Network Access**, allow connections from Render (or `0.0.0.0/0` if dynamic Render outbound IPs are used—strictly protected by username/password + TLS).
4. Copy the SRV connection string:
   ```text
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/ascendra?retryWrites=true&w=majority
   ```
5. *(Optional Vector Search)* To enable Atlas Vector Search on `knowledgedocuments`, create a Vector Search index named `ascendra_kb_vector_index` on path `embedding` (`dimensions: 768` for `gemini-embedding-001`, `similarity: cosine`) and set `USE_ATLAS_VECTOR_SEARCH=true`. Leaving `false` uses the built-in hybrid cosine + keyword search cleanly.
6. **Optional Demo Seed** (run once manually from local CLI with `MONGODB_URI` pointing to Atlas—never auto-run on every deploy):
   ```powershell
   $env:MONGODB_URI="mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/ascendra?retryWrites=true&w=majority"
   npm --prefix server run seed
   ```
7. **Database Backups**: Enable Atlas automated Continuous/Cloud Backups or schedule `mongodump --uri="$MONGODB_URI" --archive=ascendra-backup.gz --gzip`.

## 2. Backend Deployment on Render
1. Push repository to GitHub (`https://github.com/divyasaminathan02/ASCENDRA`).
2. In [Render Dashboard](https://dashboard.render.com), click **New + -> Blueprint** (uses root `render.yaml`) or **Web Service**:
   - **Root Directory**: `server`
   - **Build Command**: `npm ci`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Configure **Environment Variables** in Render:
   - `NODE_ENV=production`
   - `PORT=10000`
   - `MONGODB_URI=<your-atlas-srv-uri>`
   - `JWT_ACCESS_SECRET=<64-char-random-secret>`
   - `JWT_REFRESH_SECRET=<different-64-char-random-secret>`
   - `COOKIE_SECURE=true`
   - `CORS_ORIGINS=https://<your-vercel-domain>.vercel.app`
   - `CLIENT_URL=https://<your-vercel-domain>.vercel.app`
   - `GEMINI_API_KEY=<your-google-ai-studio-api-key>`
   - `GEMINI_MODEL=gemini-2.5-flash`
   - `GEMINI_EMBEDDING_MODEL=gemini-embedding-001`
4. Verify after deploy: `GET https://<your-render-url>.onrender.com/api/health` returns HTTP `200` with `"database": "connected"`.

## 3. Frontend Deployment on Vercel
1. In [Vercel Dashboard](https://vercel.com/new), import `divyasaminathan02/ASCENDRA`.
2. Set **Root Directory** to `client`.
3. Confirm Framework Preset **Vite**, Build Command `npm run build`, Output Directory `dist`. ([vercel.json](file:///d:/Ascendra/client/vercel.json) handles SPA rewrites and camera/mic `Permissions-Policy` headers automatically.)
4. Configure **Environment Variables** in Vercel:
   - `VITE_API_URL=https://<your-render-url>.onrender.com/api`
   - `VITE_APP_NAME=ASCENDRA`
   - `VITE_APP_TAGLINE=Rise ready.`
5. Deploy, copy your final Vercel HTTPS URL, and ensure `CORS_ORIGINS` & `CLIENT_URL` on Render match it exactly (no trailing slash).
6. Refresh nested routes (e.g. `/student/live-interview`, `/companies`) to verify SPA routing and inspect Network tab for live API requests.
