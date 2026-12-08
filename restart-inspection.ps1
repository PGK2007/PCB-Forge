$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$quality = Join-Path $root "quality-inspection"
$python = Join-Path $quality ".venv\Scripts\python.exe"
if (-not (Test-Path -LiteralPath $python)) { throw "Inspection Python was not found: $python" }
$pythonPath = [System.IO.Path]::GetFullPath($python)
$healthUrl = "http://127.0.0.1:8001/health"
$health = $null
try { $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 3 } catch { }
function Get-InspectionPortOwnerPid {
    $netstat = Join-Path $env:SystemRoot "System32\netstat.exe"
    foreach ($line in (& $netstat -ano -p tcp 2>$null)) {
        if ($line -match '^\s*TCP\s+\S+:8001\s+\S+\s+LISTENING\s+(\d+)\s*$') {
            return [int]$Matches[1]
        }
    }
    return $null
}
$ownerPid = Get-InspectionPortOwnerPid

if ($null -ne $ownerPid) {
    if ($ownerPid -le 4) { throw "Windows reported system PID $ownerPid for port 8001. Nothing was stopped; please share the output of netstat -ano -p tcp | findstr :8001." }
    $owner = Get-CimInstance Win32_Process -Filter "ProcessId = $ownerPid" -ErrorAction SilentlyContinue
    $commandLine = if ($owner) { [string]$owner.CommandLine } else { "" }
    $samePython = $owner -and $owner.ExecutablePath -and ([System.IO.Path]::GetFullPath($owner.ExecutablePath) -ieq $pythonPath)
    $isPythonServer = $owner -and $owner.Name -match "(?i)^(python|pythonw|uvicorn)(\.exe)?$"
    $isInspectionCommand = $commandLine -match "(?i)uvicorn(?:\.exe)?\s+app\.main:app" -and $commandLine -match "(?i)--port\s+8001"
    $healthConfirmsInspection = $null -ne $health -and $health.status -eq "ok" -and $null -ne $health.gemini_key_count
    if (-not $isPythonServer -or -not $isInspectionCommand -or (-not $samePython -and -not $healthConfirmsInspection)) {
        $exe = if ($owner -and $owner.ExecutablePath) { $owner.ExecutablePath } else { "unavailable" }
        throw "Could not verify port 8001 as the PCB Forge inspection API (PID $ownerPid; executable $exe). Nothing was stopped. Close only the process serving port 8001, then rerun this script."
    }
    Stop-Process -Id $ownerPid -Force
    for ($i = 0; $i -lt 10; $i++) {
        Start-Sleep -Milliseconds 300
        if ($null -eq (Get-InspectionPortOwnerPid)) { break }
    }
}

$remainingPid = Get-InspectionPortOwnerPid
if ($null -ne $remainingPid) { throw "Port 8001 is still occupied by PID $remainingPid after stopping the verified PCB Forge inspection API. Nothing new was started." }

$logDir = Join-Path $root ".runlogs"
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$stdout = Join-Path $logDir "gemma-api.out.log"
$stderr = Join-Path $logDir "gemma-api.err.log"
$process = Start-Process -FilePath $python `
    -ArgumentList @("-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8001") `
    -WorkingDirectory $quality `
    -RedirectStandardOutput $stdout `
    -RedirectStandardError $stderr `
    -WindowStyle Hidden -PassThru

for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    try {
        $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2
        if ($health.status -eq "ok" -and $null -ne $health.gemini_key_count) {
            Write-Host "PCB Forge inspection API restarted on port 8001. Configured Gemini keys: $($health.gemini_key_count)." -ForegroundColor Green
            exit 0
        }
    } catch { }
    if ($process.HasExited) { break }
}

$details = if (Test-Path -LiteralPath $stderr) { (Get-Content -LiteralPath $stderr -Tail 12 -ErrorAction SilentlyContinue) -join [Environment]::NewLine } else { "No backend log was created." }
throw "Inspection API did not start. $details"
