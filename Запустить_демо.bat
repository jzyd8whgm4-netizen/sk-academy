@echo off
rem Local demo of the academy site (data stays in this browser only).
rem Needs Python. The window must stay open while you use the site.
cd /d "%~dp0"
start "" "http://localhost:8765/index.html?demo=1"
python -m http.server 8765 --bind 127.0.0.1
if errorlevel 1 (
  echo.
  echo Python not found. Install it from https://www.python.org or publish the site via Firebase.
  pause
)
