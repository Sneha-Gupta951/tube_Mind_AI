# TubeMind AI • Local MVP

Run Start.cmd on Windows after installing dependencies as below. Open http://localhost:5180/new. The launcher uses backend port 8012 and runs without hot reload for Python. For manual setup with the default port 8000, use the commands below. Keep existing .env files if already configured.

Paste a YouTube URL and select Analyze video to fetch captions and summarize them. If captions are unavailable, paste a transcript or upload a UTF-8 TXT, SRT or VTT file up to 1,000,000 bytes. Subtitle cues need blank lines between them. Local highlights select representative passages across the transcript. Local Ask returns the passage with the most matching keywords. Groq mode sends transcript text to the configured provider. For long videos, the summary uses representative excerpts from across the transcript. Search and Q&A still use the full transcript. Video Q&A uses local multilingual embeddings and keeps the eight most recent transcript indexes in memory. The first Q&A request may need to download the embedding model. Groq generates answers from the retrieved passages and cites the original timestamps. Check citations against the original transcript. Automatic caption import uses youtube-transcript-api for permitted videos. Import may fail when captions are unavailable or requests are blocked. Paste or upload in that case. No visual analysis.

Timestamp buttons reload the embedded player at the cue. Playback depends on YouTube permissions and connectivity. Flashcards and quizzes hide words from the source. Save to library stores the transcript, results and notes in this browser profile. Save again after edits. Chat is temporary. Markdown export includes the transcript. Use a private browser profile for sensitive material.

The landing preview and /workspace are illustrative. Choose Get started for live analysis. Older planning documents describe earlier milestones.

## Run locally

Install Node.js 22.12+ with npm and Python 3.10+. Commands below use Windows PowerShell and start from the repository root in two terminals.

```powershell
cd frontend
if (!(Test-Path .env) -and (Test-Path .env.example)) { Copy-Item .env.example .env }
npm ci
npm run dev
```

```powershell
cd backend
python -m venv .venv
if (!(Test-Path .env) -and (Test-Path .env.example)) { Copy-Item .env.example .env }
.venv/Scripts/python -m pip install -r requirements.txt
.venv/Scripts/python -m uvicorn app.main:app --reload
```

Open [the frontend](http://localhost:5173), [the health endpoint](http://127.0.0.1:8000/health), or [Swagger UI](http://127.0.0.1:8000/docs). Set `VITE_API_URL` in `frontend/.env` if the backend uses a different address. `CORS_ORIGINS` in `backend/.env` accepts comma-separated frontend origins.

### Enable a live Groq test

Set `GROQ_API_KEY` and `GROQ_MODEL` in `backend/.env`, then restart Uvicorn. Choose a model available to your Groq account that supports Chat Completions JSON mode and can fit the transcript and response in its context window. Keep the key out of frontend variables and version control. Open `/new` and submit a short transcript you have permission to send to Groq. [Groq API reference](https://console.groq.com/docs/api-reference)

## Test

Run `npm test` and `npm run build` in `frontend`. Run `.venv/Scripts/python -m unittest discover -s tests -v` in `backend`. The backend tests use an in-process ASGI client and mocked Groq transport. On Windows, Python's asyncio event loop uses a local socket pair internally. If the suite hangs during startup in a restricted shell, rerun it in a shell with loopback network access.

The production build, two frontend tests and eleven backend tests passed. Live Groq summary and Q&A verified via Chrome.

## Deployment

Deployment is planned for Phase 8 using Vercel, Render, and Supabase. The frontend will need an SPA rewrite to serve client routes on direct navigation. The current analysis endpoint is intended for local development. Add authentication, per-user quotas, and hosting request size limits before publishing it.

## Private libraries

Run supabase/migrations/202612130001_lessons.sql once in the Supabase SQL editor. Enable email authentication and allow http://localhost:5180/login as an email redirect. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to frontend/.env and rebuild. Use the public publishable key only. Choose Library and sign in before analyzing. Save to library stores a snapshot including transcript, notes, generated materials and Q&A. Save again after editing. Guest lessons remain browser-only.
