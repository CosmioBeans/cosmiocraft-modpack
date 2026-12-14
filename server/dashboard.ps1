<#
Runs the server's web dashboard on Windows. In the server folder, dashboard.bat runs this:
  dashboard.bat              runs it: https://<this PC>:8443 (settings: cosmiocraft\dashboard.conf); close the window to stop it
  dashboard.bat password     sets its password (it asks in this window)
  dashboard.bat setup        turns on the game's RCON, which the dashboard needs; restart the server after it
It runs a copy of the dashboard kept in cosmiocraft\dashboard, so update.bat can replace the release while it runs.
#>
[CmdletBinding()]
param(
    [string]$ServerDir,
    [switch]$Help,
    [Parameter(ValueFromRemainingArguments = $true)][string[]]$Rest
)
$ReleaseDir = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'Common.ps1')
trap { Stop-Unexpected $_ }
if ($Help -or ($Rest -and ($Rest[0] -eq '--help' -or $Rest[0] -eq '-h'))) {
    (Get-Content -LiteralPath $PSCommandPath -TotalCount 6 | Select-Object -Skip 1) | ForEach-Object { Write-Host $_ }
    exit 0
}
if (-not $ServerDir) { Stop-Script 'Run this through the dashboard.bat in the server folder.' }
$ServerDir = (Resolve-Path -LiteralPath $ServerDir).ProviderPath.TrimEnd('\')
if (-not (Test-Path -LiteralPath (Join-Path $ServerDir 'server.properties'))) {
    Stop-Script "$ServerDir has no server.properties: is it the server folder?"
}
$Release = Read-Release $ReleaseDir
$jar = Join-Path $PSScriptRoot 'dashboard.jar'
if (-not (Test-Path -LiteralPath $jar)) { Stop-Script "This release of $($Release.name) has no dashboard.jar." }
$java = Find-Java ([int]$Release.server_java) ''
if (-not $java) { Stop-Script "The dashboard runs on the server's Java ($($Release.server_java) or newer), and none was found." }

$command = @($Rest | Where-Object { $_ })
if (-not $command) { $command = @('run') }
# Its own folder, not the server's, and its own copy of the jar: Java keeps a jar it runs locked. The password and
# setup commands have a copy of their own, so they work while the dashboard runs (it reads a new password at once).
$work = Join-Path $ServerDir 'cosmiocraft\dashboard'
New-Item -ItemType Directory -Force -Path $work | Out-Null
$running = $command[0] -eq 'run'
$name = if ($running) { 'dashboard.jar' } else { 'dashboard-command.jar' }
$copy = Join-Path $work $name
# Windows lets a copy overwrite a jar that Java is running, so the check comes first.
if (Test-FileInUse $copy) {
    if ($running) { Stop-Script 'The dashboard is already running (its copy in cosmiocraft\dashboard is in use).' }
    Stop-Script 'Another dashboard command is running (its copy in cosmiocraft\dashboard is in use).'
}
Copy-Item -LiteralPath $jar -Destination $copy -Force
# A cap on its memory: without one, Java may take up to a quarter of the machine's memory, which belongs to the game.
# The dashboard keeps two months of the logbook and the newest few thousand log lines; 256 MB holds that with room.
# The jar and the server folder relative to the folder Java works in, so that a user name Java's launcher can't read
# (see ConvertTo-JavaPath) is never on its command line.
$list = @('-Xmx256m', '-jar', $name) + @($command | ForEach-Object { ConvertTo-Argument $_ }) + @('--server', '..\..')
$code = Invoke-Program $java ($list -join ' ') $work
# 75: a new release of the pack went in while the dashboard ran (an update at the server's start), and that release's
# dashboard takes over.
if ($running -and $code -eq 75) {
    exit (Invoke-PowerShellFile (Join-Path $ServerDir 'cosmiocraft\release\server\dashboard.ps1') (@('-ServerDir', $ServerDir) + $command))
}
exit $code
