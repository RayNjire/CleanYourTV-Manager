$ErrorActionPreference = 'Stop'
$managerRoot = Split-Path $PSScriptRoot -Parent
$frontendRoot = Join-Path $managerRoot 'frontend'
$pythonPath = Join-Path $managerRoot '.venv\Scripts\python.exe'
$runtimePath = Join-Path $managerRoot '.runtime'
$ownedProcesses = @()
function Get-Health {
    try { return Invoke-RestMethod 'http://127.0.0.1:5188/api/health' -TimeoutSec 2 } catch { return $null }
}
function Test-Frontend {
    try { return (Invoke-WebRequest 'http://127.0.0.1:5187/' -Headers @{ Host = 'cleanyourtv-manager.test' } -UseBasicParsing -TimeoutSec 2).Content -match '<title>Clean Your TV Manager</title>' } catch { return $false }
}
try {
    if (!(Test-Path -LiteralPath $pythonPath)) {
        $pythonCommand = Get-Command py.exe -ErrorAction SilentlyContinue
        if (!$pythonCommand) { $pythonCommand = Get-Command python.exe -ErrorAction SilentlyContinue }
        if (!$pythonCommand) { throw 'Python is missing. Install Python 3.11 or newer from https://www.python.org/downloads/windows/ and reopen Start Manager.cmd.' }
        $pythonArgs = @()
        if ($pythonCommand.Name -eq 'py.exe') { $pythonArgs += '-3' }
        & $pythonCommand.Source @pythonArgs -c 'import sys; sys.exit(sys.version_info < (3, 11))'
        if ($LASTEXITCODE -ne 0) { throw 'Install Python 3.11 or newer from https://www.python.org/downloads/windows/ and reopen Start Manager.cmd.' }
        Write-Host 'Preparing the local checker. This first-time setup downloads Python dependencies.'
        & $pythonCommand.Source @pythonArgs -m venv (Join-Path $managerRoot '.venv')
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the Python environment. Check the message above and try again.' }
    }
    & $pythonPath -c 'from importlib.util import find_spec; import sys; sys.exit(find_spec(sys.argv[1]) is None or find_spec(sys.argv[2]) is None)' fastapi uvicorn
    if ($LASTEXITCODE -ne 0) {
        & $pythonPath -m pip install --disable-pip-version-check -r (Join-Path $managerRoot 'backend\requirements.txt')
        if ($LASTEXITCODE -ne 0) { throw 'The checker dependencies could not be installed. Check your internet connection and retry Start Manager.cmd.' }
    }
    New-Item -ItemType Directory -Force -Path $runtimePath | Out-Null
    $checker = Get-Health
    if ($checker -and ($checker.service -ne 'Clean Your TV Manager' -or !$checker.development)) { throw 'Port 5188 is in use by another service. Close it before starting development mode.' }
    if (!$checker) {
        $ownedProcesses += Start-Process -FilePath $pythonPath -ArgumentList '-m', 'backend', '--dev' -WorkingDirectory $managerRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtimePath 'checker.log') -RedirectStandardError (Join-Path $runtimePath 'checker-errors.log')
    }
    if (!(Test-Frontend)) {
        if (!(Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'Node.js is missing. Install the supported LTS release from https://nodejs.org/ and reopen Start Manager.cmd.' }
        if (!(Test-Path -LiteralPath (Join-Path $frontendRoot 'node_modules'))) {
            Push-Location $frontendRoot
            try { & npm.cmd ci; if ($LASTEXITCODE -ne 0) { throw 'Frontend installation failed. Check the message above and retry.' } } finally { Pop-Location }
        }
        $env:BROWSER = 'none'
        $ownedProcesses += Start-Process -FilePath $env:ComSpec -ArgumentList '/d', '/c', 'npm.cmd run dev' -WorkingDirectory $frontendRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtimePath 'website.log') -RedirectStandardError (Join-Path $runtimePath 'website-errors.log')
    }
    $deadline = (Get-Date).AddSeconds(30)
    while (!(Get-Health) -or !(Test-Frontend)) {
        if ((Get-Date) -gt $deadline -or ($ownedProcesses | Where-Object { $_.HasExited })) { throw "The manager could not start. See logs in $runtimePath" }
        Start-Sleep -Milliseconds 300
    }
    Write-Host 'Clean Your TV Manager: https://cleanyourtv-manager.test/'
    Write-Host 'The website and computer checker are ready. Keep this window open. Press Ctrl+C to stop services started by this window.'
    if ($env:CYTV_NO_BROWSER -ne '1') { Start-Process 'https://cleanyourtv-manager.test/' }
    if (!$ownedProcesses.Count) { return }
    while ($true) {
        if ($ownedProcesses | Where-Object { $_.HasExited }) { throw "A manager service stopped. See logs in $runtimePath" }
        Start-Sleep -Seconds 1
    }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    Read-Host 'Press Enter to close'
} finally {
    # Stop only the process trees created by this launcher; never a reused server.
    foreach ($child in $ownedProcesses) { if (!$child.HasExited) { & taskkill.exe /PID $child.Id /T /F | Out-Null } }
}
