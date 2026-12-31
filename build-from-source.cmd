@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
if /i "%VSCMD_ARG_TGT_ARCH%"=="x64" goto checktools
set "locator=%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe"
if not exist "%locator%" goto missing
set "vsdir="
for /f "usebackq delims=" %%i in (`"%locator%" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "vsdir=%%i"
if not defined vsdir goto missing
if not exist "%vsdir%\VC\Auxiliary\Build\vcvars64.bat" goto missing
call "%vsdir%\VC\Auxiliary\Build\vcvars64.bat"
if errorlevel 1 goto missing
:checktools
if /i not "%VSCMD_ARG_TGT_ARCH%"=="x64" goto missing
for %%i in (cl.exe nmake.exe rc.exe) do (
  where /q %%i
  if errorlevel 1 goto missing
)
where /q cmake.exe
if errorlevel 1 (
  echo CMake missing. Install CMake and add it to PATH, then reopen the terminal.
  goto failed
)
echo Building whisper.cpp with NMake and the x64 MSVC environment.
call "%~dp0build.cmd" -source %*
set "result=%errorlevel%"
popd
exit /b %result%
:missing
echo Could not initialize the x64 C++ compiler, NMake or Windows SDK.
echo Install Desktop development with C++ in Visual Studio Installer.
echo Include the MSVC x64/x86 build tools and Windows 10 or 11 SDK.
echo Or run this file in an x64 Native Tools Command Prompt for Visual Studio.
:failed
echo For all features using prebuilt Whisper, run build-full.cmd instead.
popd
if not defined CI pause
exit /b 1
