$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Set-Location (Join-Path $PSScriptRoot '..')
$compiler=Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'
if (!(Test-Path $compiler)) { choco install innosetup -y --no-progress; if ($LASTEXITCODE -ne 0) { throw 'Inno Setup unavailable' } }
$root=(Get-Location).Path
$target=Join-Path $env:RUNNER_TEMP 'NexSQL teste instalado'
$env:NEXSQL_CAIN_QA='1'
$env:SQLP_DATA_DIR=Join-Path $env:RUNNER_TEMP 'NexSQL dados isolados'
New-Item -ItemType Directory -Force $env:SQLP_DATA_DIR | Out-Null
$fixture=Join-Path $env:SQLP_DATA_DIR 'ptsa-fixture.txt'
Set-Content $fixture 'PTSA fixture'
$evidence=Join-Path $root 'evidencias-installer'
New-Item -ItemType Directory -Force $evidence | Out-Null
function Build([string]$version) {
  & $compiler "/DPackageVersion=$version" 'DISTRIBUICAO\nexsql.iss' | Out-Host
  if ($LASTEXITCODE -ne 0) { throw 'ISCC failed' }
  return (Join-Path $root 'dist\installer\Instalar_Windows.exe')
}
function Install([string]$exe,[string]$log,[string[]]$extra=@()) {
  $p=Start-Process $exe -ArgumentList (@('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-',('/LOG="'+(Join-Path $evidence $log)+'"'))+$extra) -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "Installer failed: $log ($($p.ExitCode))" }
}
function Check([string]$version) {
  $reg=Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Douglas.NexSQL.App_is1'
  if ($reg.DisplayVersion -ne $version) { throw 'Version mismatch' }
  $exe=Join-Path $target 'NexSQL.exe'
  if (!(Test-Path $exe)) { throw 'Missing application' }
  if ((Get-Content -Raw $fixture).Trim() -ne 'PTSA fixture') { throw 'Data lost' }
  $report=Join-Path $env:SQLP_DATA_DIR 'installer-self-test.json'
  Remove-Item $report -ErrorAction SilentlyContinue
  $p=Start-Process $exe -ArgumentList '--self-test' -PassThru
  if (!$p.WaitForExit(90000)) { $p.Kill(); throw 'Self-test timeout' }
  if ($p.ExitCode -ne 0 -or !(Test-Path $report)) { throw 'Self-test failed' }
  $result=Get-Content $report -Raw | ConvertFrom-Json
  if (!$result.ok -or !$result.professional_query_blocked -or !$result.cain24_manual_only -or !$result.cain24_neural_cold_start) { throw 'Manual-mode contract failed' }
  Copy-Item $report (Join-Path $evidence "self-test-$version.json")
}
$old=Build '39.0.2'
Install $old '01-install.log' @(('/DIR="'+$target+'"'))
Check '39.0.2'
$new=Build '39.0.3'
Install $new '02-update.log'
Check '39.0.3'
Remove-Item (Join-Path $target 'NexSQL.exe')
Install $new '03-repair.log'
Check '39.0.3'
Install (Join-Path $target 'unins000.exe') '04-uninstall.log'
if (Test-Path (Join-Path $target 'NexSQL.exe')) { throw 'Uninstall failed' }
if ((Get-Content -Raw $fixture).Trim() -ne 'PTSA fixture') { throw 'Data removed' }
Get-FileHash $new -Algorithm SHA256 | Format-List | Out-File (Join-Path $evidence 'SHA256.txt')
'PASS: install; upgrade; repair; installed EXE HTTP and manual mode; uninstall; synthetic fixture retained. GUI and legacy migration not tested.' | Set-Content (Join-Path $evidence 'resultado.txt')
