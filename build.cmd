@echo off
setlocal
pushd "%~dp0src" || exit /b 1
where go >nul 2>nul
if errorlevel 1 (
  echo Install Go 1.26.5 or later from https://go.dev/dl/ and reopen your terminal.
  popd
  pause
  exit /b 1
)
go run -mod=vendor ./cmd/build %*
set "result=%errorlevel%"
popd
if not "%result%"=="0" echo Build failed. See the error above.
if not defined CI pause
exit /b %result%
