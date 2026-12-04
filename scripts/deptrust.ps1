param(
  [ValidateSet('environment','start','stop','restart','status','logs','test','docker-start','docker-stop','docker-restart','docker-status','docker-logs','monitoring-start','monitoring-stop')]
  [string]$Action = 'status',
  [ValidateSet('all','backend','worker','frontend')]
  [string]$Service = 'all',
  [ValidateRange(1024,65535)][int]$ApiPort = 8000,
  [ValidateRange(1024,65535)][int]$FrontendPort = 5173,
  [ValidateRange(1024,65535)][int]$WorkerPort = 9101,
  [switch]$Monitoring,
  [switch]$NoBuild
)
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$runtime = Join-Path $projectRoot '.runtime'
$python = Join-Path $projectRoot '.venv/Scripts/python.exe'
$recordPath = Join-Path $runtime 'processes.json'
$selectedServices = if ($Service -eq 'all') { @('backend','worker','frontend') } else { @($Service) }
New-Item -ItemType Directory -Path $runtime -Force | Out-Null
Set-Location -LiteralPath $projectRoot
function InvokeDocker {
  # PowerShell 5.1 represents redirected native stderr as ErrorRecord objects,
  # including successful Compose progress. Flatten those records and judge the
  # command using its actual exit code; retain failures as terminating errors.
  $ErrorActionPreference = 'Continue'
  & docker @args 2>&1 | ForEach-Object { $_.ToString() }
  $dockerExitCode = $LASTEXITCODE
  if ($dockerExitCode -ne 0) { throw "Docker exited with code $dockerExitCode. Inspect the command output." }
}
function OwnedProcess($record) {
  $process = Get-Process -Id $record.id -ErrorAction SilentlyContinue
  if (!$process) { return $null }
  if ($process.StartTime.ToUniversalTime().ToString('o') -ne $record.started) {
    Write-Warning 'A stale service PID was reused. The unrelated process is preserved.'
    return $null
  }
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
  $allRecords = @(Records)
  $records = @($allRecords | Where-Object { $selectedServices -contains $_.name })
  if ($selectedServices -contains 'worker') { New-Item -ItemType File -Path (Join-Path $runtime 'stop-worker') -Force | Out-Null }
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
  $remaining = @($allRecords | Where-Object { $selectedServices -notcontains $_.name })
  if ($remaining.Count) { $remaining | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $recordPath -Encoding UTF8 } else { Remove-Item -LiteralPath $recordPath -ErrorAction SilentlyContinue }
}
function StartNative {
  if (Get-Command docker -ErrorAction SilentlyContinue) {
    $runningContainers = @()
    try { $runningContainers = @(docker ps --filter 'label=com.docker.compose.project=deptrust-local' --format '{{.Names}}' 2>$null) } catch { Write-Host 'Docker daemon is unavailable; native service port checks still apply.' }
    if ($runningContainers.Count) { throw 'DepTrust Docker services are running. Run docker-stop before starting native services.' }
  }
  $existing = @(Records)
  if (@($existing | Where-Object { $selectedServices -contains $_.name }).Count) { throw 'Selected service records exist. Run status or restart first.' }
  $ports = @{backend=$ApiPort;frontend=$FrontendPort;worker=$WorkerPort}
  foreach ($name in $selectedServices) {
    $port = $ports[$name]
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Port $port is occupied. No existing process was stopped. Inspect its owner first." }
  }
  if ($selectedServices -contains 'worker') { Remove-Item -LiteralPath (Join-Path $runtime 'stop-worker') -ErrorAction SilentlyContinue }
  $records = @($existing)
  foreach ($item in @(
    @{name='backend';exe=$python;args=@('-m','uvicorn','backend.app.main:app','--host','127.0.0.1','--port',"$ApiPort",'--no-proxy-headers','--no-access-log');marker='backend.app.main:app'},
    @{name='worker';exe=$python;args=@('-m','backend.app.jobs.worker');marker='backend.app.jobs.worker'},
    @{name='frontend';exe='node';args=@('frontend/node_modules/vite/bin/vite.js','frontend','--host','127.0.0.1','--port',"$FrontendPort",'--strictPort');marker='vite/bin/vite.js'}
  ) | Where-Object { $selectedServices -contains $_.name }) {
    foreach ($suffix in @('.log','.err.log')) {
      $logPath = Join-Path $runtime ($item.name+$suffix)
      if (Test-Path -LiteralPath $logPath) { Copy-Item -LiteralPath $logPath -Destination ($logPath+'.previous') -Force }
    }
    $numericPrevious = @{}
    foreach ($key in @('OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','NUMEXPR_NUM_THREADS')) {
      $numericPrevious[$key] = [Environment]::GetEnvironmentVariable($key,'Process')
      [Environment]::SetEnvironmentVariable($key,'1','Process')
    }
    $extraEnvironment = @{VITE_API_PROXY_TARGET="http://127.0.0.1:$ApiPort";DEPTRUST_CORS_ORIGINS=(@("http://localhost:$FrontendPort","http://127.0.0.1:$FrontendPort") | ConvertTo-Json -Compress);DEPTRUST_WORKER_METRICS_PORT="$WorkerPort"}
    foreach ($key in $extraEnvironment.Keys) { $numericPrevious[$key]=[Environment]::GetEnvironmentVariable($key,'Process'); [Environment]::SetEnvironmentVariable($key,$extraEnvironment[$key],'Process') }
    try {
      $process = Start-Process -FilePath $item.exe -ArgumentList $item.args -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtime ($item.name+'.log')) -RedirectStandardError (Join-Path $runtime ($item.name+'.err.log'))
    } finally {
      foreach ($key in $numericPrevious.Keys) { [Environment]::SetEnvironmentVariable($key,$numericPrevious[$key],'Process') }
    }
    $records += @{name=$item.name;id=$process.Id;started=$process.StartTime.ToUniversalTime().ToString('o');marker=$item.marker;api_port=$ApiPort;frontend_port=$FrontendPort;worker_port=$WorkerPort}
    $records | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $recordPath -Encoding UTF8
  }
  Write-Host "Starting frontend http://localhost:$FrontendPort and API http://127.0.0.1:$ApiPort. Run status after model initialization."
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
    if (Get-Command docker -ErrorAction SilentlyContinue) { docker version; InvokeDocker compose version } else { Write-Host 'Docker is not installed. See docs/PHASE_8_DOCKER_GUIDE.md.' }
    Get-NetTCPConnection -State Listen | Where-Object LocalPort -in @(8000,5173,9101,9090,3000) | Select-Object LocalAddress,LocalPort,OwningProcess
  }
  'start' { StartNative }
  'stop' { StopNative }
  'restart' { StopNative; StartNative }
  'status' {
    foreach ($record in @(Records)) { $process=OwnedProcess $record; [pscustomobject]@{Service=$record.name;Running=[bool]$process;PID=$record.id} }
    $backendRecord = @(Records) | Where-Object name -eq 'backend'
    $statusPort = if ($backendRecord.api_port) { $backendRecord.api_port } else { $ApiPort }
    try { Invoke-RestMethod "http://127.0.0.1:$statusPort/api/v1/ready" -TimeoutSec 15 | ConvertTo-Json } catch { Write-Host 'Readiness unavailable or not ready. Inspect logs.' }
  }
  'logs' { Get-ChildItem -LiteralPath $runtime -Filter '*.log' | ForEach-Object { Write-Host $_.Name; Get-Content -LiteralPath $_.FullName -Tail 25 } }
  'test' { & $python -m pytest backend/tests -m 'not live'; if ($LASTEXITCODE) { exit $LASTEXITCODE }; Push-Location frontend; try { npm test; if (!$LASTEXITCODE) { npm run lint } } finally { Pop-Location } }
  'docker-start' {
    $available = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory * 1024
    $requiredMemory = if ($NoBuild) { 1GB } else { 3GB }
    if ($available -lt $requiredMemory) { throw 'Available host RAM is insufficient. Builds require 3 GiB; -NoBuild requires 1 GiB. Close unused applications and retry; no applications were stopped.' }
    foreach ($record in @(Records)) {
      if (OwnedProcess $record) { throw 'A recorded native service is running. Stop native services before starting Docker.' }
    }
    foreach ($port in @($ApiPort,$FrontendPort)) {
      if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Port $port is occupied. Select -ApiPort/-FrontendPort; no process was stopped." }
    }
    & $python -m backend.scripts.phase8_setup
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    $previous = @{}
    foreach ($key in @('COMPOSE_PARALLEL_LIMIT','DEPTRUST_API_PORT','DEPTRUST_FRONTEND_PORT')) { $previous[$key]=[Environment]::GetEnvironmentVariable($key,'Process') }
    try {
      $env:COMPOSE_PARALLEL_LIMIT='1'; $env:DEPTRUST_API_PORT="$ApiPort"; $env:DEPTRUST_FRONTEND_PORT="$FrontendPort"
      # Persist only non-secret port choices for subsequent status/restart commands.
      $composeEnv = Join-Path $projectRoot 'infra/.env'
      $lines = @(Get-Content -LiteralPath $composeEnv | Where-Object { $_ -notmatch '^DEPTRUST_(API|FRONTEND)_PORT=' })
      $lines += @("DEPTRUST_API_PORT=$ApiPort", "DEPTRUST_FRONTEND_PORT=$FrontendPort")
      $lines | Set-Content -LiteralPath $composeEnv -Encoding UTF8
      if (!$NoBuild) {
        foreach ($image in @('backend','worker','frontend')) {
          InvokeDocker compose --env-file infra/.env build $image
          if ($LASTEXITCODE) { exit $LASTEXITCODE }
        }
      }
      if ($Monitoring) { InvokeDocker compose --env-file infra/.env --profile monitoring up --no-build -d --wait } else { InvokeDocker compose --env-file infra/.env up --no-build -d --wait }
    } finally { foreach ($key in $previous.Keys) { [Environment]::SetEnvironmentVariable($key,$previous[$key],'Process') } }
  }
  'docker-stop' { InvokeDocker compose --env-file infra/.env --profile monitoring down }
  'docker-restart' { InvokeDocker compose --env-file infra/.env --profile monitoring restart }
  'docker-status' { InvokeDocker compose --env-file infra/.env --profile monitoring ps }
  'docker-logs' { InvokeDocker compose --env-file infra/.env --profile monitoring logs --tail 50 }
  'monitoring-start' {
    if ((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory * 1024 -lt 1GB) { throw 'At least 1 GiB available host RAM is required to start monitoring.' }
    InvokeDocker compose --env-file infra/.env --profile monitoring up --no-build -d --wait prometheus grafana
  }
  'monitoring-stop' { InvokeDocker compose --env-file infra/.env --profile monitoring stop grafana prometheus }
}
