# TubeMind AI • 270-minute MVP plan

Source audited in Documents/Codex/2026-12-10/files-pasted-by-the-user-project. The current chat started empty. Preserve React/Vite/Tailwind, sample dashboard, URL checks, FastAPI health, Groq JSON adapter and segment validation. The real analysis path required credentials and lost state on reload. Preview tabs were fixture-only. No database, login, caption retrieval, real player, study workflow or comparison service was present. No configured Groq key found. Frontend baseline passed two URL tests and a production build.

| Minutes | Scope and files | Integration and expected output | Acceptance checks |
|---|---|---|---|
| 0–25 | Audit React routes, backend/app, tests, environment and build | GET /health and existing POST /api/v1/analyses baseline | URL tests, build, API suite and dependency check |
| 25–105 | backend/app/analysis.py, groq_adapter.py, api/analyses.py, frontend/src/pages/NewAnalysis.jsx | Extend analyses with local extracts, timed subtitles and optional Groq modes in English, Hindi and Hinglish | Plain text, SRT/VTT, invalid inputs, missing credentials, mocked provider and real local POST |
| 105–180 | pages/AnalysisResult.jsx, styles.css, backend/app/api/analyses.py, utils/analysisApi.js | YouTube embed, cited navigation, search and POST /api/v1/ask for lexical retrieval and optional Groq answers | Verify timestamp target, evidence, unrelated query, narrow layout |
| 180–240 | App.jsx, pages/Library.jsx, Study.jsx, Landing.jsx | Browser storage, editable notes, Markdown export, recall cards and quiz | Save, reload, reopen, edit, export, score and delete |
| 240–270 | README.md, tests and browser checks | Run both services and publish local handoff | Repeat suites, production build and Chrome workflow |

Keep cloud auth, PostgreSQL/pgvector, automatic authorized captions, large transcript jobs, mind maps and multi-video comparison outside this timebox. Live AI validation requires server credentials. Local storage is browser-specific.
