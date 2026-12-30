$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (Test-Path .env) { throw '.env already exists. Keeping it unchanged.' }
$bytes = New-Object byte[] 24
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$rng.Dispose()
$key = [BitConverter]::ToString($bytes).Replace('-', '')
$source = Get-Content .env.example -Raw
$source.Replace('REPLACE_ME',$key).Replace('POSTGRES_PASSWORD=',"POSTGRES_PASSWORD=$key").Replace('localhost:5432','localhost:5433') | Out-File -Encoding ascii -NoClobber .env
Write-Host 'Created .env for Docker. Do not commit it.'
