@echo off
setlocal
cd /d "%~dp0"
if exist .env (
  echo Existing .env kept. Use docker compose config --quiet to validate.
  exit /b 0
)
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $bytes=New-Object byte[] 24; $rng=[Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($bytes); $rng.Dispose(); $key=[BitConverter]::ToString($bytes).Replace('-',''); ('PG_TEAM_PASSWORD='+$key) | Out-File -FilePath .env -Encoding ascii -NoClobber"
if errorlevel 1 exit /b 1
echo Created .env for this computer. Keep it private.
