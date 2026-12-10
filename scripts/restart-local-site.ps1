$ErrorActionPreference = 'Stop'
$portToRestart = 5173
$listenerPids = @()

foreach ($line in (& netstat.exe -aon -p tcp)) {
  $columns = ($line.Trim() -split '\s+')
  if ($columns.Count -lt 5 -or $columns[0] -ne 'TCP' -or $columns[3] -ne 'LISTENING') { continue }
  if ($columns[1] -notmatch ":$portToRestart$") { continue }
  $parsedPid = 0
  if ([int]::TryParse($columns[4], [ref]$parsedPid) -and $parsedPid -ne $PID) { $listenerPids += $parsedPid }
}

foreach ($listenerPid in ($listenerPids | Sort-Object -Unique)) {
  $listener = Get-Process -Id $listenerPid -ErrorAction SilentlyContinue
  if (-not $listener) { continue }
  if ($listener.ProcessName -notin @('node', 'cmd')) {
    throw "Port $portToRestart is being used by '$($listener.ProcessName)' (PID $listenerPid). Close it manually before restarting the site."
  }
  Write-Host "Stopping stale local dev server on port $portToRestart (PID $listenerPid)..."
  Stop-Process -Id $listenerPid -Force
}

Start-Sleep -Milliseconds 500
Write-Host "Starting Technergy on http://localhost:$portToRestart ..."
& npm.cmd run dev
