<#
Removes a CosmioCraft server from Windows: the server folder's contents. It asks before it changes anything, and
keeps the world and the backups unless the answers say otherwise. The installer makes nothing outside the folder.
  powershell -ExecutionPolicy Bypass -File <server folder>\cosmiocraft\release\server\uninstall.ps1
  ... -ServerDir <folder>     for another server folder
#>
[CmdletBinding()]
param(
    [string]$ServerDir,
    [switch]$Help
)
$ReleaseDir = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'Common.ps1')
trap { Stop-Unexpected $_ }
if ($Help) {
    (Get-Content -LiteralPath $PSCommandPath -TotalCount 5 | Select-Object -Skip 1) | ForEach-Object { Write-Host $_ }
    exit 0
}
$Release = Read-Release $ReleaseDir
$PackName = $Release.name
$Lower = $PackName.ToLowerInvariant()

# ---------------------------------------------------------------- what is there

if (-not $ServerDir) {
    # The server this release is installed in: <server>\cosmiocraft\release.
    $tool = Split-Path -Parent $ReleaseDir
    if ((Split-Path -Leaf $ReleaseDir) -eq 'release' -and (Test-Path -LiteralPath (Join-Path $tool 'state'))) {
        $ServerDir = Split-Path -Parent $tool
    } else {
        Stop-Script "Name the server folder: -ServerDir <folder>"
    }
}
if (-not (Test-Path -LiteralPath $ServerDir -PathType Container)) { Stop-Script "There's no folder $ServerDir." }
$ServerDir = (Resolve-Path -LiteralPath $ServerDir).ProviderPath.TrimEnd('\')
$Tool = Join-Path $ServerDir 'cosmiocraft'
if (-not ((Test-Path -LiteralPath (Join-Path $Tool 'settings.conf')) -or (Test-Path -LiteralPath (Join-Path $Tool 'state')))) {
    Stop-Script "$ServerDir has no $PackName server: it has no cosmiocraft\settings.conf. Nothing was changed."
}
$version = ''
$stateFile = Join-Path $Tool 'state'
if (Test-Path -LiteralPath $stateFile) {
    $line = @((Read-Lines $stateFile).Lines | Where-Object { $_ -like 'version=*' }) | Select-Object -First 1
    if ($line) { $version = $line.Substring(8).Trim() }
}

# NAME=value settings in a file (settings.conf, dashboard.conf, server.properties); the last one counts.
function Get-Setting([string]$Path, [string]$Name) {
    if (-not (Test-Path -LiteralPath $Path)) { return '' }
    $value = ''
    foreach ($l in (Read-Lines $Path).Lines) {
        $t = $l.Trim()
        if ($t.StartsWith('#')) { continue }
        $i = $t.IndexOf('=')
        if ($i -gt 0 -and $t.Substring(0, $i).Trim() -eq $Name) { $value = $t.Substring($i + 1).Trim() }
    }
    return $value
}
# A folder setting as a full path: relative ones are in the server folder.
function Get-FolderPath([string]$Value) {
    if ([IO.Path]::IsPathRooted($Value)) { $p = $Value } else { $p = Join-Path $ServerDir $Value }
    return [IO.Path]::GetFullPath($p).TrimEnd('\')
}
function Test-Inside([string]$Path) { $Path.StartsWith($ServerDir + '\', [StringComparison]::OrdinalIgnoreCase) }
function Test-SamePath([string]$A, [string]$B) { [string]::Equals($A, $B, [StringComparison]::OrdinalIgnoreCase) }

$level = Get-Setting (Join-Path $ServerDir 'server.properties') 'level-name'
if (-not $level -or $level.Contains('..') -or [IO.Path]::IsPathRooted($level)) { $level = 'world' }
# The file holds some characters after a backslash, as Lets Go\! for the folder Lets Go!.
$level = [regex]::Replace($level, '\\(u([0-9A-Fa-f]{4})|.)', {
    param($m)
    if ($m.Groups[2].Success) { [string][char][Convert]::ToInt32($m.Groups[2].Value, 16) } else { $m.Groups[1].Value }
})
if ($level.Contains('..') -or [IO.Path]::IsPathRooted($level)) { $level = 'world' }
if (-not (Test-Path -LiteralPath (Join-Path $ServerDir $level) -PathType Container)) {
    # Another name, or one this can't read: the folder whose world was played last.
    $played = @(Get-ChildItem -LiteralPath $ServerDir -Directory -Force |
        ForEach-Object { Get-Item -LiteralPath (Join-Path $_.FullName 'level.dat') -Force -ErrorAction SilentlyContinue } |
        Sort-Object LastWriteTime -Descending) | Select-Object -First 1
    if ($played) { $level = $played.Directory.Name }
}
$World = Get-FolderPath $level
$backupSetting = Get-Setting (Join-Path $Tool 'settings.conf') 'BACKUP_DIR'
if (-not $backupSetting) { $backupSetting = 'cosmiocraft\backups' }
$Backups = Get-FolderPath $backupSetting
$worldSetting = Get-Setting (Join-Path $Tool 'dashboard.conf') 'WORLD_BACKUPS'
$WorldBackups = if ($worldSetting) { Get-FolderPath $worldSetting } else { Join-Path $Backups 'world' }

# ---------------------------------------------------------------- busy?

$lock = Join-Path $Tool 'lock'
if (Test-Path -LiteralPath $lock) {
    $pidFile = Join-Path $lock 'pid'
    $holder = 0
    $old = if (Test-Path -LiteralPath $pidFile) { [string](Get-Content -LiteralPath $pidFile -TotalCount 1) -replace '[^0-9]', '' } else { '' }
    if (-not [int]::TryParse($old, [ref]$holder)) {
        Stop-Script ("An install or update is at work in ${ServerDir}: it holds cosmiocraft\lock. If none is (one that " +
            'was stopped part-way leaves the folder behind), delete that folder and run this again.')
    }
    if (Get-Process -Id $holder -ErrorAction SilentlyContinue) {
        Stop-Script "An update is at work in $ServerDir (process $holder). Run this again when it has finished."
    }
}
# What still runs here, as the message to stop with; nothing when all is stopped.
function Get-Running {
    if ((Test-FileInUse (Join-Path $World 'session.lock')) -or (Test-FileInUse (Join-Path $ServerDir 'logs\latest.log'))) {
        return 'The server is running. Stop it first (type stop in its window), then run this again.'
    }
    if (Test-FileInUse (Join-Path $Tool 'dashboard\dashboard.jar')) {
        return 'The dashboard is running. Stop it first (close its window), then run this again.'
    }
}
$running = Get-Running
if ($running) { Stop-Script $running }

# The backups: a backup folder inside the server folder as a whole; in a folder outside it, only what the pack put
# there (this server's update backups, the dashboard's world backups and its copies of files it replaced), since such a
# folder may hold other backups.
$backupPaths = New-Object System.Collections.Generic.List[string]
foreach ($d in @($Backups, $WorldBackups)) {
    if (-not (Test-Path -LiteralPath $d -PathType Container)) { continue }
    if ((Test-SamePath $d $WorldBackups) -and (Test-Inside $Backups) -and
        ((Test-SamePath $d $Backups) -or $d.StartsWith($Backups + '\', [StringComparison]::OrdinalIgnoreCase))) { continue }
    if (Test-Inside $d) {
        if (@(Get-ChildItem -LiteralPath $d -Force).Count) { $backupPaths.Add($d) }
        continue
    }
    foreach ($e in @(Get-ChildItem -LiteralPath $d -Directory -Force -Filter "$Lower-*")) {
        if ($e.Name -notmatch "^$([regex]::Escape($Lower))-\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d$") { continue }
        # An update's backup names its server in its manifest, or, when the update stopped before the manifest, in
        # manifest.part.
        $manifest = Join-Path $e.FullName 'manifest'
        if (-not (Test-Path -LiteralPath $manifest)) { $manifest = Join-Path $e.FullName 'manifest.part' }
        if (-not (Test-Path -LiteralPath $manifest)) { continue }
        $server = @((Read-Lines $manifest).Lines | Where-Object { $_ -like 'server=*' }) | Select-Object -First 1
        if ($server -and (Test-SamePath $server.Substring(7).TrimEnd('\') $ServerDir)) { $backupPaths.Add($e.FullName) }
    }
    foreach ($e in @(Get-ChildItem -LiteralPath $d -File -Force -Filter 'world-*.tar.gz*')) {
        if ($e.Name -match '^world-\d.*\.tar\.gz(\..+)?$' -and -not $backupPaths.Contains($e.FullName)) { $backupPaths.Add($e.FullName) }
    }
    foreach ($e in @(Get-ChildItem -LiteralPath $d -File -Force -Filter 'server*')) {
        if ($e.Name -match '^(server\.properties|server-icon\.png)-\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d$' -and
            -not $backupPaths.Contains($e.FullName)) { $backupPaths.Add($e.FullName) }
    }
}

# size PATH...: their size on disk, in MB or GB.
function Get-Size([string[]]$Paths) {
    $sum = 0
    foreach ($p in $Paths) {
        if (Test-Path -LiteralPath $p -PathType Leaf) { $sum += (Get-Item -LiteralPath $p -Force).Length }
        elseif (Test-Path -LiteralPath $p) {
            $m = Get-ChildItem -LiteralPath $p -Recurse -Force -File -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum
            if ($m.Sum) { $sum += $m.Sum }
        }
    }
    if ($sum -ge 1GB) { return ('{0:0.0} GB' -f ($sum / 1GB)) }
    return ('{0} MB' -f [math]::Ceiling($sum / 1MB))
}

# ---------------------------------------------------------------- questions

Write-Step "$PackName $version in $ServerDir"
Write-Note 'This removes the server. The world and the backups stay unless the answers below say otherwise.'

$keep = New-Object System.Collections.Generic.List[string]
$keepWorld = $false
$keepBackups = $false
if (Test-Path -LiteralPath $World -PathType Container) {
    Write-Step 'The World'
    if (Read-YesNo "Keep the world ($level\, $(Get-Size @($World)))?" $true) { $keepWorld = $true; $keep.Add($World) }
}
$where = $Backups
if (-not (Test-SamePath $WorldBackups $Backups) -and -not $WorldBackups.StartsWith($Backups + '\', [StringComparison]::OrdinalIgnoreCase)) {
    $where = "$Backups and $WorldBackups"
}
if ($backupPaths.Count) {
    Write-Step 'The Backups'
    if (Read-YesNo "Keep the backups (in $where, $(Get-Size $backupPaths.ToArray()))?" $true) {
        $keepBackups = $true
        foreach ($p in $backupPaths) { if (Test-Inside $p) { $keep.Add($p) } }
    }
}

# 0: kept; 2: holds something kept; 1: goes.
function Get-KeptState([string]$Path) {
    foreach ($k in $keep) {
        if (Test-SamePath $Path $k) { return 0 }
        if ($k.StartsWith($Path + '\', [StringComparison]::OrdinalIgnoreCase)) { return 2 }
    }
    return 1
}

$goes = @(Get-ChildItem -LiteralPath $ServerDir -Force | Where-Object { (Get-KeptState $_.FullName) -eq 1 } | ForEach-Object { $_.Name })
Write-Step 'Ready to Uninstall'
if ($keep.Count -eq 0) {
    Write-Note "Deletes the server folder $ServerDir, with everything in it."
} else {
    $listed = ($goes | Select-Object -First 12) -join ', '
    if ($goes.Count -gt 12) { $listed += " and $($goes.Count - 12) more" }
    if (-not $listed) { $listed = 'nothing at its top level' }
    Write-Note "Deletes from ${ServerDir}: $listed, and what the folders that stay hold besides the world and the backups."
}
if (-not $keepBackups -and @($backupPaths | Where-Object { -not (Test-Inside $_) }).Count) {
    Write-Note "Deletes this server's backups in $where (other files there stay)."
}
if ($keepWorld) { Write-Note "Keeps the world: $World" }
if ($keepBackups) { Write-Note "Keeps the backups: $where" }
if (-not (Read-YesNo 'Uninstall now? Nothing deleted can be brought back.' $false)) { Stop-Script 'Nothing was changed.' }
# Either may have started while the questions waited for their answers.
$running = Get-Running
if ($running) { Stop-Script "$running Nothing was changed." }

# ---------------------------------------------------------------- removing

# The work is done from another folder: Windows doesn't delete the folder a program works in.
Set-Location -LiteralPath $env:TEMP
[Environment]::CurrentDirectory = $env:TEMP
if (-not (Enter-UpdateLock $lock)) { Stop-Script "An install or update started in $ServerDir meanwhile. Nothing was changed." }

$failed = New-Object System.Collections.Generic.List[string]
# Deletes a file or folder. A link or junction is taken away as a link, never followed into what it points to, so
# each folder is walked here rather than by a recursive delete; read-only files are made writable first.
function Remove-Tree([IO.FileSystemInfo]$Item) {
    $link = [bool]($Item.Attributes -band [IO.FileAttributes]::ReparsePoint)
    if ($Item.PSIsContainer -and -not $link) {
        foreach ($child in @(Get-ChildItem -LiteralPath $Item.FullName -Force)) { Remove-Tree $child }
    }
    if ($Item.PSIsContainer) {
        [IO.Directory]::Delete($Item.FullName, $false)
    } else {
        if ($Item.Attributes -band [IO.FileAttributes]::ReadOnly) { $Item.Attributes = 'Normal' }
        [IO.File]::Delete($Item.FullName)
    }
}
function Remove-Path([string]$Path) {
    try { Remove-Tree (Get-Item -LiteralPath $Path -Force -ErrorAction Stop) } catch { $failed.Add($Path) }
}
# Deletes what a folder holds, except the kept paths and the folders that lead to them.
function Remove-Except([string]$Dir) {
    foreach ($e in @(Get-ChildItem -LiteralPath $Dir -Force)) {
        switch (Get-KeptState $e.FullName) {
            1 { Remove-Path $e.FullName }
            2 { if ($e.PSIsContainer -and -not ($e.Attributes -band [IO.FileAttributes]::ReparsePoint)) { Remove-Except $e.FullName } }
        }
    }
}

Write-Step 'Uninstalling'
Remove-Except $ServerDir
if (-not $keepBackups) {
    foreach ($p in $backupPaths) { if (-not (Test-Inside $p) -and (Test-Path -LiteralPath $p)) { Remove-Path $p } }
    # The backup folders outside the server folder go too once they are empty.
    foreach ($d in @($WorldBackups, $Backups)) {
        if (-not (Test-Inside $d) -and (Test-Path -LiteralPath $d -PathType Container) -and -not @(Get-ChildItem -LiteralPath $d -Force).Count) {
            try { [IO.Directory]::Delete($d, $false) } catch { }
        }
    }
}
if ($keep.Count -eq 0 -and $failed.Count -eq 0) {
    try { [IO.Directory]::Delete($ServerDir, $false) } catch { }
} elseif (Test-Path -LiteralPath $lock) {
    Exit-UpdateLock $lock
}
Write-Note "Deleted the server's files in $ServerDir."

Write-Step 'Uninstalled'
foreach ($p in $failed) { Write-Warn "Couldn't delete $p (a program may have it open)." }
if (-not (Test-Path -LiteralPath $ServerDir)) {
    Write-Note "The server folder $ServerDir is gone."
} elseif ($keep.Count -eq 0 -and $failed.Count -eq 0) {
    Write-Note "The server folder $ServerDir is empty, and stays (a program has it open)."
}
if ($keepWorld) { Write-Note "The world stays in $World." }
if ($keepBackups) { Write-Note "The backups stay in $where." }
Write-Note 'A firewall rule that Windows made for Java when the server first ran stays; Windows Defender Firewall lists it.'
if ($failed.Count) { exit 1 }
exit 0
