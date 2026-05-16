@echo off
setlocal

set "SCRIPT_DIR=%~dp0"
for %%I in ("%SCRIPT_DIR%..") do set "PROJECT_ROOT=%%~fI"

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found in PATH.
  echo Install Node.js with npm, then run this script again.
  pause
  endlocal
  goto :eof
)

pushd "%PROJECT_ROOT%"
npm run dev
popd
endlocal
