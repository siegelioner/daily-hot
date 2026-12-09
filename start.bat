@echo off
chcp 65001 >nul 2>&1
setlocal
cd /d "%~dp0"

rem Windows launcher: forward everything to start.sh via Git Bash.
rem Usage: double-click to start, or  start.bat stop / status / restart / logs / check

set "BASH_EXE="
for %%P in (
  "%ProgramFiles%\Git\bin\bash.exe"
  "%ProgramFiles%\Git\usr\bin\bash.exe"
  "%LocalAppData%\Programs\Git\bin\bash.exe"
) do if not defined BASH_EXE if exist %%~P set "BASH_EXE=%%~P"

if not defined BASH_EXE (
  for /f "delims=" %%B in ('where bash 2^>nul') do if not defined BASH_EXE set "BASH_EXE=%%B"
)

if not defined BASH_EXE (
  echo [ERROR] Git Bash not found.
  echo         Install Git for Windows, or run start.sh directly in a bash shell.
  echo.
  pause
  exit /b 1
)

"%BASH_EXE%" start.sh %*
set "EXITCODE=%ERRORLEVEL%"

rem Only hold the window when launched by double-click (no arguments).
if "%~1"=="" (
  echo.
  echo  服务已启动。请保持此窗口打开（可最小化），关闭窗口会同时停止后端和前端。
  echo ---- 按任意键关闭窗口并停止服务 ----
  pause >nul
)
exit /b %EXITCODE%
