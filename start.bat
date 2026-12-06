@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 server.py
  goto end
)
where python >nul 2>nul
if %errorlevel%==0 (
  python server.py
  goto end
)
echo.
echo  Python 3 not found.
echo  Install it from https://www.python.org/downloads/
echo  (tick "Add python.exe to PATH" on the first screen), then double-click start.bat again.
echo.
start https://www.python.org/downloads/
:end
pause
