@echo off
cd /d "%~dp0"
echo Preview running at http://127.0.0.1:8765  (close this window to stop)
start "" http://127.0.0.1:8765/index.html
python -m http.server 8765 --bind 127.0.0.1
