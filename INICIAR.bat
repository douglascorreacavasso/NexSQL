@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
set "PYEXE="
set "PYARG="
set "SQLP_HOME=%LOCALAPPDATA%\NexSQL"
if not exist "%SQLP_HOME%" mkdir "%SQLP_HOME%" 2>nul
if not exist "APP\inicializar.py" goto missing
call :findpython
if defined PYEXE goto run
 echo Python 3.11 ou superior nao encontrado. Instalando Python 3.13...
where winget.exe >nul 2>&1
if errorlevel 1 goto nowinget
winget.exe install --id Python.Python.3.13 --exact --source winget --scope user --silent --accept-package-agreements --accept-source-agreements --disable-interactivity >>"%SQLP_HOME%\instalacao.log" 2>&1
call :findpython
if not defined PYEXE goto installfail
:run
"%PYEXE%" %PYARG% "%~dp0APP\inicializar.py" %*
set "RC=%ERRORLEVEL%"
if "%RC%"=="0" exit /b 0
echo Falha. Consulte "%SQLP_HOME%\instalacao.log"
pause
exit /b %RC%
:findpython
set "PYEXE="
set "PYARG="
if exist "%SQLP_HOME%\venv\Scripts\python.exe" call :probe "%SQLP_HOME%\venv\Scripts\python.exe"
for %%V in (314 313 312 311) do if not defined PYEXE if exist "%LOCALAPPDATA%\Programs\Python\Python%%V\python.exe" call :probe "%LOCALAPPDATA%\Programs\Python\Python%%V\python.exe"
for %%V in (314 313 312 311) do if not defined PYEXE if exist "%ProgramFiles%\Python%%V\python.exe" call :probe "%ProgramFiles%\Python%%V\python.exe"
for %%V in (3.14 3.13 3.12 3.11 3) do if not defined PYEXE call :probe py.exe -%%V
if not defined PYEXE for /f "delims=" %%P in ('where python.exe 2^>nul ^| findstr /i /v /l "WindowsApps"') do if not defined PYEXE call :probe "%%P"
exit /b 0
:probe
if defined PYEXE exit /b 0
"%~1" %~2 -c "import sys,sqlite3,ssl,venv; assert (3,11) <= sys.version_info[:2] < (4,0)" >nul 2>&1
if errorlevel 1 exit /b 0
set "PYEXE=%~1"
set "PYARG=%~2"
exit /b 0
:missing
echo Extraia o ZIP inteiro antes de executar.
goto fail
:nowinget
echo WinGet indisponivel. Instale App Installer ou Python em https://www.python.org/downloads/windows/
goto fail
:installfail
echo Instalacao do Python nao confirmada. Verifique internet e o log. Tente novamente.
:fail
echo Log: "%SQLP_HOME%\instalacao.log"
pause
exit /b 1
