@echo off
cd /d "%~dp0"
if not exist backend\.venv\Scripts\python.exe goto setup
if not exist frontend\node_modules\vite goto setup
set "CORS_ORIGINS=http://localhost:5180,http://127.0.0.1:5180"
start "TubeMind API" /D "%~dp0backend" "%~dp0backend\.venv\Scripts\python.exe" -m uvicorn app.main:app --port 8012
set VITE_API_URL=http://127.0.0.1:8012
cd frontend
call npm.cmd run build && call npm.cmd run preview -- --strictPort --port 5180 --open /new
pause
exit /b
:setup
echo Follow README.md to install the frontend and backend dependencies first.
pause
