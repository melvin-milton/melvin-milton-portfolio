@echo off
cd /d "%~dp0"
echo Starting Melvin Milton Portfolio local server at http://localhost:8765/
start "" "http://localhost:8765/"
python -m http.server 8765
