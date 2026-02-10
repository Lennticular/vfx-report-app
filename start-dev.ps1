#!/usr/bin/env pwsh
<#
Start both backend and frontend on Windows (PowerShell).
#>

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectDir = (Resolve-Path $ScriptDir).Path
$VenvPython = Join-Path $ProjectDir ".venv\Scripts\python.exe"

Write-Host "Starting VFX Shot Logger..."
Write-Host ""

function Kill-Port($port) {
    Write-Host "Checking port $port..."
    $pids = @()
    try {
        $conns = Get-NetTCPConnection -LocalPort $port -ErrorAction Stop
        $pids += $conns | Select-Object -ExpandProperty OwningProcess
    } catch {
        # fallback to netstat parsing
        $lines = netstat -ano | Select-String ":[0-9]+:$port\b"
        foreach ($l in $lines) {
            $parts = ($l -split '\s+') | Where-Object { $_ -ne '' }
            $m = $parts[-1]
            if ($m -match '^\d+$') { $pids += [int]$m }
        }
    }
    $pids = $pids | Select-Object -Unique
    foreach ($pid in $pids) {
        try { Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue; Write-Host "Stopped PID $pid on port $port" } catch {}
    }
}

Kill-Port 8000
Kill-Port 3000

Start-Sleep -Seconds 1
Write-Host "Cleanup complete.`n"

if (-not (Test-Path $VenvPython)) {
    Write-Host "Virtual environment not found at $VenvPython"
    Write-Host "Run: python -m venv .venv; .\\.venv\\Scripts\\pip install -r requirements.txt"
    exit 1
}

# Start backend
Write-Host "Starting Backend Server (port 8000)..."
Push-Location $ProjectDir
$backend = Start-Process -FilePath $VenvPython -ArgumentList "-m","uvicorn","main:app","--reload","--host","0.0.0.0","--port","8000" -PassThru
Write-Host "Backend started (PID $($backend.Id))`n"
Start-Sleep -Seconds 2

# Start frontend
Write-Host "Starting Frontend Server (port 3000)..."
Push-Location (Join-Path $ProjectDir "frontend")
$frontend = Start-Process -FilePath $VenvPython -ArgumentList "-m","http.server","3000" -PassThru
Write-Host "Frontend started (PID $($frontend.Id))`n"

Write-Host "============================================"
Write-Host "  VFX Shot Logger is running!"
Write-Host "============================================`n"
Write-Host "  Frontend: http://localhost:3000"
Write-Host "  Backend:  http://localhost:8000"
Write-Host "  API docs: http://localhost:8000/docs`n"
Write-Host "Press Ctrl+C to stop both servers`n"

try {
    Wait-Process -Id $backend.Id, $frontend.Id
} catch [System.Exception] {
    Write-Host "`nShutting down..."
    if ($backend -and -not $backend.HasExited) { Stop-Process -Id $backend.Id -Force -ErrorAction SilentlyContinue }
    if ($frontend -and -not $frontend.HasExited) { Stop-Process -Id $frontend.Id -Force -ErrorAction SilentlyContinue }
    Write-Host "All servers stopped"
} finally {
    Pop-Location -ErrorAction SilentlyContinue
    Pop-Location -ErrorAction SilentlyContinue
}
