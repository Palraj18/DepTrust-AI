param(
  [ValidateSet('environment','start','stop','restart','status','logs','test','docker-start','docker-stop','docker-status')]
  [string]$Action = 'status',
  [switch]$Monitoring
)
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$runtime = Join-Path $projectRoot '.runtime'
$python = Join-Path $projectRoot '.venv/Scripts/python.exe'
$recordPath = Join-Path $runtime 'processes.json'
New-Item -ItemType Directory -Path $runtime -Force | Out-Null
Set-Location -LiteralPath $projectRoot
function OwnedProcess($record) {
  $process = Get-Process -Id $record.id -ErrorAction SilentlyContinue
  if (!$process) { return $null }
  if ($process.StartTime.ToUniversalTime().ToString('o') -ne $record.started) { throw 'PID was reused. Refusing to stop an unrelated process.' }
  $command = (Get-CimInstance Win32_Process -Filter "ProcessId=$($record.id)").CommandLine
  if (!$command.Contains($record.marker)) { throw 'Process identity changed. Refusing to stop it.' }
  return $process
}
function Records {
  if (Test-Path -LiteralPath $recordPath) {
    $saved = Get-Content -LiteralPath $recordPath -Raw | ConvertFrom-Json
    foreach ($item in $saved) { Write-Output $item }
  }
}
function StopNative {
  $records = @(Records)
  New-Item -ItemType File -Path (Join-Path $runtime 'stop-worker') -Force | Out-Null
  foreach ($record in $records | Where-Object name -eq 'worker') {
    $process = OwnedProcess $record
    if ($process -and !$process.WaitForExit(220000)) { throw 'Worker is still finishing a bounded scan. No process was killed; inspect logs and retry stop.' }
  }
  foreach ($record in $records | Where-Object name -ne 'worker') {
    $process = OwnedProcess $record
    if ($process) {
      # Windows venv launchers can spawn a second Python process. Check identity
      # before stopping only that launcher's matching children.
      Get-CimInstance Win32_Process -Filter "ParentProcessId=$($process.Id)" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($record.marker) } | ForEach-Object { Stop-Process -Id $_.ProcessId }
      Stop-Process -Id $process.Id -ErrorAction SilentlyContinue
    }
  }
  Remove-Item -LiteralPath $recordPath -ErrorAction SilentlyContinue
}
function StartNative {
  if (Records) { throw 'Process records exist. Run status or restart first.' }
  foreach ($port in @(8000,5173,9101)) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Port $port is occupied. No existing process was stopped. Inspect its owner first." }
  }
  Remove-Item -LiteralPath (Join-Path $runtime 'stop-worker') -ErrorAction SilentlyContinue
  $records = @()
  foreach ($item in @(
    @{name='backend';exe=$python;args=@('-m','uvicorn','backend.app.main:app','--host','127.0.0.1','--port','8000','--no-access-log');marker='backend.app.main:app'},
    @{name='worker';exe=$python;args=@('-m','backend.app.jobs.worker');marker='backend.app.jobs.worker'},
    @{name='frontend';exe='node';args=@('frontend/node_modules/vite/bin/vite.js','frontend','--host','127.0.0.1','--port','5173','--strictPort');marker='vite/bin/vite.js'}
  )) {
    $process = Start-Process -FilePath $item.exe -ArgumentList $item.args -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtime ($item.name+'.log')) -RedirectStandardError (Join-Path $runtime ($item.name+'.err.log'))
    $records += @{name=$item.name;id=$process.Id;started=$process.StartTime.ToUniversalTime().ToString('o');marker=$item.marker}
    $records | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $recordPath -Encoding UTF8
  }
  Write-Host 'Starting frontend http://localhost:5173 and API http://127.0.0.1:8000. Run status after model initialization.'
}
switch ($Action) {
  'environment' {
    Get-CimInstance Win32_ComputerSystem | Select-Object TotalPhysicalMemory,NumberOfLogicalProcessors,HypervisorPresent
    Get-CimInstance Win32_Processor | Select-Object Name,VirtualizationFirmwareEnabled
    Get-PSDrive C | Select-Object Used,Free
    & $python --version
    node --version
    npm --version
    wsl --list --verbose
    if (Get-Command docker -ErrorAction SilentlyContinue) { docker version; docker compose version } else { Write-Host 'Docker is not installed. See docs/PHASE_8_DOCKER_GUIDE.md.' }
    Get-NetTCPConnection -State Listen | Where-Object LocalPort -in @(8000,5173,9101,9090,3000) | Select-Object LocalAddress,LocalPort,OwningProcess
  }
  'start' { StartNative }
  'stop' { StopNative }
  'restart' { StopNative; StartNative }
  'status' {
    foreach ($record in @(Records)) { $process=OwnedProcess $record; [pscustomobject]@{Service=$record.name;Running=[bool]$process;PID=$record.id} }
    try { Invoke-RestMethod http://127.0.0.1:8000/api/v1/ready -TimeoutSec 15 | ConvertTo-Json } catch { Write-Host 'Readiness unavailable or not ready. Inspect logs.' }
  }
  'logs' { Get-ChildItem -LiteralPath $runtime -Filter '*.log' | ForEach-Object { Write-Host $_.Name; Get-Content -LiteralPath $_.FullName -Tail 25 } }
  'test' { & $python -m pytest backend/tests -m 'not live'; if ($LASTEXITCODE) { exit $LASTEXITCODE }; Push-Location frontend; try { npm test; if (!$LASTEXITCODE) { npm run lint } } finally { Pop-Location } }
  'docker-start' {
    & $python -m backend.scripts.phase8_setup
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    if ($Monitoring) { docker compose --env-file infra/.env --profile monitoring up --build -d } else { docker compose --env-file infra/.env up --build -d }
  }
  'docker-stop' { docker compose --env-file infra/.env --profile monitoring down }
  'docker-status' { docker compose --env-file infra/.env --profile monitoring ps }
}
