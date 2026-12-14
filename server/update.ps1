<#
Installs or updates a CosmioCraft server on Windows: the same job install.sh and update.sh do on Linux and macOS.

In the server folder, update.bat runs this:
  update.bat                    update to the newest release (while the server runs: at its next start)
  update.bat -Check             show what an update would change, and change nothing
  update.bat -Version 1.2.0     update, or go back, to that release
  update.bat -Yes               don't ask anything
  update.bat -Rollback          undo the last update
  update.bat -From <file.zip>   use a release zip that is already on this PC
A new server, from the unzipped release folder:
  powershell -ExecutionPolicy Bypass -File server\update.ps1 -Install [-ServerDir <folder>]
Settings: <server folder>\cosmiocraft\settings.conf, which explains each one.

An update never stops or starts the server. It downloads the release and every changed mod and gun pack and checks
each file's checksum. When the server is stopped, it puts the new files in right away. When the server is running, the
files wait in cosmiocraft\pending, and start.bat puts them in at the server's next start, before the game starts. Either
way, everything an update replaces (and a copy of the world) is kept in a backup folder, and an update that fails
part-way is undone. Mods and gun packs the server's owner added (not part of the pack) are left alone.
#>
[CmdletBinding()]
param(
    [string]$ServerDir,
    [switch]$Install,
    [switch]$Check,
    [switch]$Yes,
    [string]$Version,
    [string]$From,
    [switch]$Rollback,
    [switch]$Help,
    [switch]$Apply,        # internal: apply the release this copy of the script came with
    [switch]$HaveLock,     # internal
    [switch]$StartAfter,   # internal: start the server afterwards (start.bat in its own window when START_COMMAND is
                           # empty)
    [switch]$AtStart       # internal: from start.bat, as this release's copy in cosmiocraft\pending: puts this waiting
                           # update in before the server starts
)
$ReleaseDir = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'Common.ps1')
$Release = Read-Json (Join-Path $ReleaseDir 'pack\release.json')
$PackRepository = [string]$Release.repository
$PackName = $Release.name
$NeoForge = $Release.neoforge
if ($Help) { (Get-Content -LiteralPath $PSCommandPath -TotalCount 13 | Select-Object -Skip 1) | ForEach-Object { Write-Host $_ }; exit 0 }
$SettingNames = @('STOP_COMMAND', 'START_COMMAND', 'CONSOLE_COMMAND', 'WARN_SECONDS', 'BACKUP_DIR', 'KEEP_BACKUPS', 'BACKUP_WORLD', 'START_TIMEOUT')

function Read-Settings([string]$Path) {
    $s = @{ STOP_COMMAND = ''; START_COMMAND = ''; CONSOLE_COMMAND = ''; WARN_SECONDS = '60'; BACKUP_DIR = 'cosmiocraft\backups'
            KEEP_BACKUPS = '3'; BACKUP_WORLD = 'yes'; START_TIMEOUT = '900' }
    if (Test-Path -LiteralPath $Path) {
        foreach ($line in (Read-Lines $Path).Lines) {
            $line = $line.Trim()
            if ($line -eq '' -or $line.StartsWith('#')) { continue }
            $i = $line.IndexOf('=')
            if ($i -lt 1) { continue }
            $k = $line.Substring(0, $i).Trim()
            if ($SettingNames -contains $k) { $s[$k] = $line.Substring($i + 1).Trim() } else { Write-Warn "settings.conf: unknown setting '$k' (ignored)." }
        }
    }
    foreach ($k in 'WARN_SECONDS', 'KEEP_BACKUPS', 'START_TIMEOUT') {
        if ($s[$k] -notmatch '^\d{1,9}$') { Stop-Script "settings.conf: $k must be a whole number." }
        $s[$k] = [int]$s[$k]
    }
    # An update that doesn't start is undone from its own backup, so that one is always kept.
    if ($s.KEEP_BACKUPS -lt 1) { Stop-Script 'settings.conf: KEEP_BACKUPS must be 1 or more.' }
    $s.BACKUP_WORLD = $s.BACKUP_WORLD.ToLowerInvariant()
    if ($s.BACKUP_WORLD -notin 'yes', 'no') { Stop-Script "settings.conf: BACKUP_WORLD must be yes or no (it is '$($s.BACKUP_WORLD)')." }
    if (-not $s.BACKUP_DIR) { Stop-Script 'settings.conf: BACKUP_DIR is empty.' }
    if (-not [IO.Path]::IsPathRooted($s.BACKUP_DIR)) { $s.BACKUP_DIR = Join-Path $ServerDir $s.BACKUP_DIR }
    $s.BACKUP_DIR = [IO.Path]::GetFullPath($s.BACKUP_DIR)
    return $s
}

function Get-Property([string]$Name) {
    $path = Join-Path $ServerDir 'server.properties'
    if (-not (Test-Path -LiteralPath $path)) { return $null }
    foreach ($l in (Read-Lines $path).Lines) { if ($l.StartsWith("$Name=")) { return $l.Substring($Name.Length + 1) } }
    return $null
}

# True when a program has the file open. Opening it with no sharing fails then.
function Test-FileInUse([string]$Path) {
    try { $fs = [IO.File]::Open($Path, 'Open', 'Read', 'None'); $fs.Close(); return $false } catch { return $true }
}

# The server holds world\session.lock open while it runs.
function Test-ServerRunning {
    $level = Get-Property 'level-name'
    if (-not $level) { $level = 'world' }
    $lock = Join-Path $ServerDir "$level\session.lock"
    if (-not (Test-Path -LiteralPath $lock)) { return $false }
    return (Test-FileInUse $lock)
}

# Runs a command from settings.conf with cmd.exe, in the server folder, exactly as written there.
function Invoke-Setting([string]$Command) {
    return (Invoke-Program (Join-Path $env:SystemRoot 'System32\cmd.exe') "/c $Command" $ServerDir) -eq 0
}

# How the server is started: start.bat, in a window of its own. (The installer of 1.2.1 and earlier wrote this with
# run.bat; Set-StartFiles changes that one.)
function Get-StartCommand { "start `"$PackName server`" /D `"$ServerDir`" start.bat nogui" }

# Returns $false if the server is still running after 10 minutes.
function Stop-Server {
    Write-Step 'Stopping the server'
    if ($Cfg.STOP_COMMAND) {
        if (-not (Invoke-Setting $Cfg.STOP_COMMAND)) { Write-Warn "The stop command failed: $($Cfg.STOP_COMMAND)" }
    } else {
        Write-Note 'Stop it now: type stop in its window. Waiting for it to close...'
    }
    $waited = 0
    while (Test-ServerRunning) {
        Start-Sleep -Seconds 1; $waited++
        if ($waited -gt 600) { return $false }
    }
    Write-Note 'Stopped.'
    return $true
}

function Start-AndWatch {
    Write-Step 'Starting the server'
    $log = Join-Path $ServerDir 'logs\latest.log'
    $since = Get-Date
    Start-Sleep -Seconds 1
    if (-not (Invoke-Setting $Cfg.START_COMMAND)) { Write-Warn "The start command failed: $($Cfg.START_COMMAND)"; return $false }
    Write-Note "Waiting for it to finish starting (up to $($Cfg.START_TIMEOUT) seconds; the first start takes longest)..."
    $waited = 0
    while ($waited -lt $Cfg.START_TIMEOUT) {
        Start-Sleep -Seconds 5; $waited += 5
        if ((Test-Path -LiteralPath $log) -and (Get-Item -LiteralPath $log).LastWriteTime -gt $since) {
            $text = ''
            try {
                $fs = [IO.File]::Open($log, 'Open', 'Read', 'ReadWrite')
                try { $text = (New-Object IO.StreamReader($fs)).ReadToEnd() } finally { $fs.Close() }
            } catch { continue }
            if ($text -match 'Done \(([^)]*)\)') { Write-Note "Running: Done ($($Matches[1]))."; return $true }
            if ($text -match 'Missing or unsupported mandatory dependencies|Crash report saved|Failed to start the minecraft server') { break }
            # The server keeps its log open while it runs: once nothing has it open, the server has exited.
            if ($waited -ge 30 -and -not (Test-FileInUse $log)) { Write-Warn 'The server stopped while it was starting.'; break }
        }
    }
    Write-Warn "The server didn't finish starting. The end of its log:"
    if (Test-Path -LiteralPath $log) {
        Get-Content -LiteralPath $log -ErrorAction SilentlyContinue | Where-Object { $_ -match '/ERROR\]|Missing or unsupported|requires |Crash report' } |
            Select-Object -Last 15 | ForEach-Object { Write-Host "     $($_.Substring(0, [Math]::Min(220, $_.Length)))" }
    }
    return $false
}

# True when both folders hold the same files with the same contents.
function Test-SameTree([string]$A, [string]$B) {
    if (-not (Test-Path -LiteralPath $A) -or -not (Test-Path -LiteralPath $B)) { return $false }
    $rootA = (Get-Item -LiteralPath $A -Force).FullName.TrimEnd('\')
    $rootB = (Get-Item -LiteralPath $B -Force).FullName.TrimEnd('\')
    $la = @(Get-ChildItem -LiteralPath $rootA -Recurse -File -Force | ForEach-Object { $_.FullName.Substring($rootA.Length) } | Sort-Object)
    $lb = @(Get-ChildItem -LiteralPath $rootB -Recurse -File -Force | ForEach-Object { $_.FullName.Substring($rootB.Length) } | Sort-Object)
    if (($la -join '|') -ne ($lb -join '|')) { return $false }
    foreach ($f in $la) { if ((Get-FileHash -LiteralPath "$rootA$f").Hash -ne (Get-FileHash -LiteralPath "$rootB$f").Hash) { return $false } }
    return $true
}

# Moves a folder. Windows PowerShell can't move a folder to another drive, so there it is copied, the copy checked, and
# the original removed. With -KeepSource the original stays, and the function returns $true when the caller still has
# to remove it (after noting the copy in the backup's manifest).
function Move-Folder([string]$From, [string]$To, [switch]$KeepSource) {
    if ([IO.Path]::GetPathRoot($From) -eq [IO.Path]::GetPathRoot($To)) { Move-Item -LiteralPath $From -Destination $To; return $false }
    Copy-Item -LiteralPath $From -Destination $To -Recurse
    if (-not (Test-SameTree $From $To)) { throw "The copy of $From in $To doesn't match it." }
    if ($KeepSource) { return $true }
    Remove-Item -LiteralPath $From -Recurse -Force
    return $false
}

# Puts back what the update in backup folder $Bk changed, newest change first. Carries on past a step that fails, and
# skips what isn't in the backup (an update that stopped part-way).
function Restore-Backup([string]$Bk) {
    $manifest = Join-Path $Bk 'manifest'
    $lines = @((Read-Lines $manifest).Lines)
    [Array]::Reverse($lines)
    foreach ($line in $lines) {
        $i = $line.IndexOf('='); if ($i -lt 1) { continue }
        $kind = $line.Substring(0, $i); $value = $line.Substring($i + 1)
        try {
            switch ($kind) {
                'added' { Remove-Item -LiteralPath (Join-Path $ServerDir "mods\$value") -Force -ErrorAction SilentlyContinue }
                'added_file' { Remove-Item -LiteralPath (Join-Path $ServerDir $value) -Force -ErrorAction SilentlyContinue }   # a gun pack: <folder>/<file>
                'moved_file' {
                    $saved = Join-Path $Bk "packfiles\$value"
                    $target = Join-Path $ServerDir $value
                    if ((Test-Path -LiteralPath $saved) -and -not (Test-Path -LiteralPath $target)) {
                        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
                        Move-Item -LiteralPath $saved -Destination $target -Force
                    }
                }
                'created' { Remove-Item -LiteralPath (Join-Path $ServerDir $value) -Force -ErrorAction SilentlyContinue }
                'moved' {
                    $saved = Join-Path $Bk "mods\$value"
                    if (Test-Path -LiteralPath $saved) { Move-Item -LiteralPath $saved -Destination (Join-Path $ServerDir "mods\$value") -Force }
                }
                'mirror' {
                    $target = Join-Path $ServerDir $value
                    if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Recurse -Force }
                    $saved = Join-Path $Bk "mirror\$value"
                    if (Test-Path -LiteralPath $saved) { $null = Move-Folder $saved $target }
                }
                'file' {
                    $saved = Join-Path $Bk "files\$value"
                    if (Test-Path -LiteralPath $saved) { Copy-Item -LiteralPath $saved -Destination (Join-Path $ServerDir $value) -Force }
                }
                'release' {
                    $saved = Join-Path $Bk 'release'
                    if (Test-Path -LiteralPath $saved) {
                        $current = Join-Path $Tool 'release'
                        if (Test-Path -LiteralPath $current) { Remove-Item -LiteralPath $current -Recurse -Force }
                        $null = Move-Folder $saved $current
                    }
                }
            }
        } catch { Write-Warn "Couldn't put back ${kind}: $value ($($_.Exception.Message))" }
    }
    $state = Join-Path $Bk 'state'
    if (Test-Path -LiteralPath $state) { Copy-Item -LiteralPath $state -Destination (Join-Path $Tool 'state') -Force }
    else { Remove-Item -LiteralPath (Join-Path $Tool 'state') -Force -ErrorAction SilentlyContinue }
    Add-Content -LiteralPath $manifest -Value "rolled_back=$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" -Encoding ASCII
}

# This server's backups, oldest first: folders named cosmiocraft-<date>_<time> whose manifest names this server folder
# (or no folder at all: backups made before the manifest did). Anything else in BACKUP_DIR is left alone.
function Test-OwnBackup([string]$Dir) {
    $m = Join-Path $Dir 'manifest'
    if (-not (Test-Path -LiteralPath $m)) { return $false }
    if ((Read-Text $m) -match '(?m)^server=(.*?)\r?$') { return $Matches[1].TrimEnd('\') -eq $ServerDir }
    return $true
}
function Get-Backups {
    @(Get-ChildItem -LiteralPath $Cfg.BACKUP_DIR -Directory -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '^cosmiocraft-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$' -and (Test-OwnBackup $_.FullName) } | Sort-Object Name)
}

# Keeps the newest KEEP_BACKUPS backups, counting this update's own one, which is never removed.
function Remove-OldBackups {
    $current = Split-Path -Leaf $bk
    $others = @(Get-Backups | Where-Object { $_.Name -ne $current })
    for ($i = 0; $i -lt $others.Count - ($Cfg.KEEP_BACKUPS - 1); $i++) {
        try { Remove-Item -LiteralPath $others[$i].FullName -Recurse -Force -ErrorAction Stop }
        catch { Write-Warn "Couldn't remove the old backup $($others[$i].FullName): $($_.Exception.Message)" }
    }
}

# ---------------------------------------------------------------- an update that waits for the server's next start
# While the server runs, an update downloads and checks everything into cosmiocraft\pending: its release (pending\<pack
# name>), its files (pending\files), and last pending\ready, which says it is complete. start.bat runs that release's
# copy of this script with -AtStart before the game starts.

function Test-SamePath([string]$A, [string]$B) { [IO.Path]::GetFullPath($A).TrimEnd('\') -eq [IO.Path]::GetFullPath($B).TrimEnd('\') }

# The version that waits in cosmiocraft\pending, or $null.
function Get-PendingVersion {
    $ready = Join-Path $pending 'ready'
    if (-not (Test-Path -LiteralPath $ready)) { return $null }
    if ((Read-Text $ready) -match '(?m)^version=([^\r\n]+)') { return $Matches[1].Trim() }
    return '?'
}

# Drops the update that waits (its ready file first, so that a start never takes part of it).
function Clear-Pending {
    if (-not (Test-Path -LiteralPath $pending)) { return }
    Remove-Item -LiteralPath (Join-Path $pending 'ready') -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $pending -Recurse -Force -ErrorAction SilentlyContinue
}

# Puts a file this update needs in $Dest: the copy an earlier download left in pending\files when it is the right file,
# otherwise a new download, checked (shown as $Label). $Name is its path under pending\files.
function Get-UpdateFile([string]$Url, [string]$Name, [string]$Dest, [string]$Hash, [string]$Algorithm, [string]$Label) {
    $earlier = Join-Path $pendingFiles $Name
    if ((Test-Path -LiteralPath $earlier) -and (Test-FileHash $earlier $Hash $Algorithm)) {
        Move-Item -LiteralPath $earlier -Destination $Dest -Force
        return
    }
    Write-Note $Label
    Get-CheckedFile $Url $Dest $Hash $Algorithm
}
# How many of these paths under pending\files aren't there yet: what is left to download.
function Get-MissingCount([string[]]$Names) { @($Names | Where-Object { $_ -and -not (Test-Path -LiteralPath (Join-Path $pendingFiles $_)) }).Count }

# start.bat starts the server in its own window, and first puts in an update that waits for that start. It is written
# only when it differs, and as one block, which cmd.exe reads whole before it runs it: the update at start can rewrite
# the file while it runs. START_COMMAND as the installer of 1.2.1 and earlier wrote it (with run.bat) now runs start.bat.
function Set-StartFiles {
    $text = (@(
        '@echo off',
        "rem Starts this $PackName server in this window; typing stop in it stops the server. An update that update.bat",
        'rem downloaded while the server was running goes in first. Settings: cosmiocraft\settings.conf',
        '(',
        "  title $PackName server",
        '  if exist "%~dp0cosmiocraft\pending\ready" (',
        "    title $PackName server ^(updater^)",
        "    powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"%~dp0cosmiocraft\pending\$PackName\server\update.ps1`" -ServerDir `"%~dp0.`" -AtStart",
        "    title $PackName server",
        '  )',
        '  call "%~dp0run.bat" %*',
        '  exit /b',
        ')') -join "`r`n") + "`r`n"
    $bat = Join-Path $ServerDir 'start.bat'
    $had = Test-Path -LiteralPath $bat
    if (-not $had -or (Read-Text $bat) -cne $text) {
        Write-Text $bat $text
        if ($had) { Write-Note 'Updated start.bat.' } else { Write-Note 'Made start.bat, which starts the server from now on (it puts a waiting update in first).' }
    }
    $settings = Join-Path $Tool 'settings.conf'
    if (-not (Test-Path -LiteralPath $settings)) { return }
    $old = "start `"$PackName server`" /D `"$ServerDir`" run.bat nogui"
    $f = Read-Lines $settings
    $changed = $false
    for ($i = 0; $i -lt $f.Lines.Count; $i++) {
        $l = $f.Lines[$i].Trim()
        if ($l.StartsWith('START_COMMAND=') -and $l.Substring(14).Trim() -eq $old) { $f.Lines[$i] = "START_COMMAND=$(Get-StartCommand)"; $changed = $true }
    }
    if ($changed) {
        Save-Lines $settings $f
        $Cfg.START_COMMAND = Get-StartCommand
        Write-Note 'settings.conf: START_COMMAND now runs start.bat instead of run.bat.'
    }
}

# ---------------------------------------------------------------- mods' TOML config files (one key in one [section])
# A value someone changed themselves is kept: only a missing value, or one the pack set last time, is changed.

function Find-TomlKey($Lines, [string]$Section, [string]$Key) {
    $result = @{ Header = -1; Line = -1; End = $Lines.Count }
    $inSection = $Section -eq ''
    for ($i = 0; $i -lt $Lines.Count; $i++) {
        $t = $Lines[$i].Trim()
        if ($t -match '^\[\s*([^\]]+?)\s*\]$') {
            if ($inSection -and $result.Header -ge 0) { $result.End = $i; break }
            $inSection = $Matches[1] -eq $Section
            if ($inSection) { $result.Header = $i }
            continue
        }
        if ($inSection -and $t -match ('^' + [regex]::Escape($Key) + '\s*=')) { $result.Line = $i }
    }
    return $result
}

function Get-TomlValue($Lines, [string]$Section, [string]$Key) {
    $f = Find-TomlKey $Lines $Section $Key
    if ($f.Line -lt 0) { return $null }
    return ($Lines[$f.Line] -replace '^[^=]*=\s*', '').Trim()
}

function Set-TomlValue($Lines, [string]$Section, [string]$Key, [string]$Value) {
    $f = Find-TomlKey $Lines $Section $Key
    if ($f.Line -ge 0) {
        $indent = [regex]::Match($Lines[$f.Line], '^\s*').Value
        $Lines[$f.Line] = "$indent$Key = $Value"
    } elseif ($f.Header -ge 0) {
        $indent = [regex]::Match($Lines[$f.Header], '^\s*').Value + "`t"
        $Lines.Insert($f.Header + 1, "$indent$Key = $Value")
    } else {
        if ($Lines.Count -and $Lines[$Lines.Count - 1].Trim() -ne '') { $Lines.Add('') }
        if ($Section) { $Lines.Add("[$Section]") }
        $Lines.Add("$Key = $Value")
    }
}

# ---------------------------------------------------------------- mods' JSON and plain config files
# One value in a JSON file, found by the member names that lead to it, and one "key<separator>value" line in a plain
# file (BadOptimizations' .txt, .properties, .cfg): edited the way the app and update.sh edit them. Only the value's
# text changes, or one member or line is added; the rest of the file stays as written. A name that is there twice
# means its last copy.

$JsonLiteral = [regex]'\G(?:-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|true|false|null)'

function Skip-JsonSpace($s) { while ($s.P -lt $s.T.Length -and " `t`r`n".IndexOf($s.T[$s.P]) -ge 0) { $s.P += 1 } }

function Read-JsonString($s) {
    $s.P += 1; $start = $s.P
    while ($s.P -lt $s.T.Length) {
        $c = $s.T[$s.P]
        if ($c -eq [char]'\') { $s.P += 2; continue }
        if ($c -eq [char]'"') { $s.P += 1; return $s.T.Substring($start, $s.P - 1 - $start) }
        if ([int]$c -lt 32) { throw 'json' }
        $s.P += 1
    }
    throw 'json'
}

# Reads the value at $s.P; returns whether it is an object. $K: how many names of the path lead to it; $OnPath: it is
# an object on the path (one whose members the path goes on through).
function Read-JsonValue($s, [int]$K, [bool]$OnPath) {
    Skip-JsonSpace $s
    if ($s.P -ge $s.T.Length) { throw 'json' }
    $c = $s.T[$s.P]
    if ($c -eq [char]'{') { Read-JsonObject $s $K $OnPath; return $true }
    if ($c -eq [char]'[') {
        $s.P += 1; Skip-JsonSpace $s
        if ($s.P -lt $s.T.Length -and $s.T[$s.P] -eq [char]']') { $s.P += 1; return $false }
        while ($true) {
            $null = Read-JsonValue $s 0 $false; Skip-JsonSpace $s
            if ($s.P -ge $s.T.Length) { throw 'json' }
            $c = $s.T[$s.P]; $s.P += 1
            if ($c -eq [char]']') { return $false }
            if ($c -ne [char]',') { throw 'json' }
        }
    }
    if ($c -eq [char]'"') { $null = Read-JsonString $s; return $false }
    $m = $JsonLiteral.Match($s.T, $s.P)
    if (-not $m.Success) { throw 'json' }
    $s.P += $m.Length
    return $false
}

function Read-JsonObject($s, [int]$K, [bool]$OnPath) {
    $last = $s.Path.Count
    if ($OnPath) { $s.Exists[$K] = $true; $s.Has[$K] = $false; $s.Open[$K] = $s.P }
    $s.P += 1; Skip-JsonSpace $s
    if ($s.P -lt $s.T.Length -and $s.T[$s.P] -eq [char]'}') { if ($OnPath) { $s.Close[$K] = $s.P }; $s.P += 1; return }
    while ($true) {
        Skip-JsonSpace $s
        if ($s.P -ge $s.T.Length -or $s.T[$s.P] -ne [char]'"') { throw 'json' }
        $keyAt = $s.P; $name = Read-JsonString $s; Skip-JsonSpace $s
        if ($s.P -ge $s.T.Length -or $s.T[$s.P] -ne [char]':') { throw 'json' }
        $s.P += 1
        $child = $OnPath -and ($name -ceq $s.Path[$K])
        if ($child) { for ($j = $K + 1; $j -le $last; $j++) { $s.Exists[$j] = $false }; $s.Found = $false; $s.Blocked = $false }
        Skip-JsonSpace $s; $start = $s.P
        $isObject = Read-JsonValue $s ($K + 1) ($child -and $K + 1 -lt $last)
        if ($child) {
            if ($K + 1 -eq $last) { $s.Found = $true; $s.Start = $start; $s.End = $s.P }
            elseif (-not $isObject) { $s.Blocked = $true }
        }
        if ($OnPath) { $s.Has[$K] = $true; $s.LastKey[$K] = $keyAt; $s.LastEnd[$K] = $s.P }
        Skip-JsonSpace $s
        if ($s.P -ge $s.T.Length) { throw 'json' }
        $c = $s.T[$s.P]; $s.P += 1
        if ($c -eq [char]'}') { if ($OnPath) { $s.Close[$K] = $s.P - 1 }; return }
        if ($c -ne [char]',') { throw 'json' }
    }
}

# Where the value at $Path is in a JSON text. State: found (Start and End are its span), missing, empty (no JSON at
# all), blocked (the text, or a member on the way, isn't an object) or invalid.
function Find-JsonValue([string]$Text, [string[]]$Path) {
    $s = @{ T = $Text; P = 0; Path = $Path; Exists = @{}; Has = @{}; Open = @{}; Close = @{}; LastKey = @{}; LastEnd = @{}
            Found = $false; Blocked = $false; Start = -1; End = -1; State = '' }
    if ($Text.Length -and $Text[0] -eq [char]0xFEFF) { $s.P = 1 }
    try {
        Skip-JsonSpace $s
        if ($s.P -ge $Text.Length) { $s.State = 'empty'; return $s }
        $isObject = $Text[$s.P] -eq [char]'{'
        $null = Read-JsonValue $s 0 $isObject; Skip-JsonSpace $s
        if ($s.P -lt $Text.Length) { throw 'json' }
    } catch { $s.State = 'invalid'; return $s }
    $s.State = if (-not $isObject -or $s.Blocked) { 'blocked' } elseif ($s.Found) { 'found' } else { 'missing' }
    return $s
}

# The indent of the line that has the character at $At.
function Get-LineIndent([string]$Text, [int]$At) {
    $from = $Text.LastIndexOf("`n", [math]::Max($At - 1, 0)) + 1
    if ($At -eq 0) { $from = 0 }
    return [regex]::Match($Text.Substring($from), '^[ \t]*').Value
}

# The JSON text with the value at $Path set to $Value (JSON text), adding the members it needs. $Nl: the file's line
# ending, for what is added on lines of its own.
function Set-JsonValue([string]$Text, [string[]]$Path, [string]$Value, [string]$Nl) {
    $f = Find-JsonValue $Text $Path
    if ($f.State -eq 'found') { return $Text.Substring(0, $f.Start) + $Value + $Text.Substring($f.End) }
    if ($f.State -eq 'empty') {
        $doc = $Value
        for ($i = $Path.Count - 1; $i -ge 0; $i--) { $doc = '{' + $Nl + ('  ' * ($i + 1)) + '"' + $Path[$i] + '": ' + $doc + $Nl + ('  ' * $i) + '}' }
        return $doc + $Nl
    }
    if ($f.State -ne 'missing') { throw "$($f.State) JSON" }
    $d = 0
    while ($d + 1 -lt $Path.Count -and $f.Exists[$d + 1]) { $d++ }
    $inner = $Value
    for ($i = $Path.Count - 1; $i -gt $d; $i--) { $inner = '{"' + $Path[$i] + '": ' + $inner + '}' }
    $member = '"' + $Path[$d] + '": ' + $inner
    if ($f.Has[$d]) {
        $sep = if ($Text.Substring($f.Open[$d], $f.LastKey[$d] - $f.Open[$d]).Contains("`n")) { ',' + $Nl + (Get-LineIndent $Text $f.LastKey[$d]) } else { ', ' }
        return $Text.Substring(0, $f.LastEnd[$d]) + $sep + $member + $Text.Substring($f.LastEnd[$d])
    }
    if (-not $Text.Contains("`n")) { return $Text.Substring(0, $f.Open[$d]) + '{' + $member + '}' + $Text.Substring($f.Close[$d] + 1) }
    $outer = Get-LineIndent $Text $f.Open[$d]
    $step = [regex]::Match($Text, '\n([ \t]+)[^ \t\r\n]').Groups[1].Value
    if (-not $step) { $step = '  ' }
    return $Text.Substring(0, $f.Open[$d]) + '{' + $Nl + $outer + $step + $member + $Nl + $outer + '}' + $Text.Substring($f.Close[$d] + 1)
}

# Whether two JSON values are the same, whatever their spacing (numbers compared as numbers).
function Test-SameJson([string]$A, [string]$B) {
    $norm = {
        param([string]$t)
        $sb = New-Object System.Text.StringBuilder; $quoted = $false
        for ($i = 0; $i -lt $t.Length; $i++) {
            $c = $t[$i]
            if ($quoted) {
                $null = $sb.Append($c)
                if ($c -eq [char]'\' -and $i + 1 -lt $t.Length) { $i++; $null = $sb.Append($t[$i]) }
                elseif ($c -eq [char]'"') { $quoted = $false }
            } elseif ($c -eq [char]'"') { $quoted = $true; $null = $sb.Append($c) }
            elseif (" `t`r`n".IndexOf($c) -lt 0) { $null = $sb.Append($c) }
        }
        $sb.ToString()
    }
    $a = & $norm $A; $b = & $norm $B
    if ($a -ceq $b) { return $true }
    $num = '^-?[0-9]+(\.[0-9]+)?([eE][+-]?[0-9]+)?$'
    if ($a -match $num -and $b -match $num) {
        $inv = [Globalization.CultureInfo]::InvariantCulture
        return [double]::Parse($a, $inv) -eq [double]::Parse($b, $inv)
    }
    return $false
}

# The last line that sets $Key in a plain file: its number, what comes before the value, and the value.
function Find-LineKey($Lines, [string]$Key) {
    $re = '^([ \t]*' + [regex]::Escape($Key) + '[ \t]*[:=][ \t]*)(.*?)[ \t]*$'
    for ($i = $Lines.Count - 1; $i -ge 0; $i--) {
        $m = [regex]::Match($Lines[$i], $re)
        if ($m.Success) { return @{ Line = $i; Lead = $m.Groups[1].Value; Value = $m.Groups[2].Value } }
    }
    return $null
}

# Sets the value on the key's last line, keeping its indent and separator, or adds "key<separator>value" at the end.
function Set-LineValue($Lines, [string]$Key, [string]$Separator, [string]$Value) {
    $f = Find-LineKey $Lines $Key
    if ($f) { $Lines[$f.Line] = $f.Lead + $Value } else { $Lines.Add($Key + $Separator + $Value) }
}

# A path the release names inside the server folder: not absolute, no drive, no "..".
function Test-PlainPath([string]$Path) { return [bool]($Path -and $Path -notmatch '^[\\/]|:|\.\.') }

# The settings the pack sets in mods' config files (pack\server-settings.tsv: file, section, key, value, why). A value
# the server's owner changed is kept: only a value that is missing, or still what the pack last set ($Last, from
# cosmiocraft\state), is changed. Returns the state lines for every setting and the ones to change now.
function Get-SettingChanges([string]$Tsv, $Last) {
    $records = @(); $changes = @(); $files = @{}
    if (-not (Test-Path -LiteralPath $Tsv)) { return @{ Records = $records; Changes = $changes } }
    foreach ($l in (Read-Lines $Tsv).Lines) {
        $f = @($l -split "`t", 5)
        if ($f.Count -lt 4) { continue }
        $file = $f[0]; $section = $f[1]; $key = $f[2]; $value = $f[3]
        $why = if ($f.Count -ge 5 -and $f[4]) { $f[4] } else { "$key in $file" }
        if (-not (Test-PlainPath $file) -or -not $key) { continue }
        $id = "$file|$section|$key"
        $records += "setting=$id`t$value"
        $path = Join-Path $ServerDir ($file -replace '/', '\')
        if (-not $files.ContainsKey($path)) { $files[$path] = (Read-Lines $path).Lines }
        $now = Get-TomlValue $files[$path] $section $key
        if ($null -ne $now) {
            if ($now -ceq $value) { continue }
            if ($Last.ContainsKey($id) -and $Last[$id] -ne '' -and $now -cne $Last[$id]) {
                Write-Note "Kept the server's own setting: $key = $now in $file"
                continue
            }
        }
        $changes += [pscustomobject]@{ Kind = 'toml'; File = $file; Section = $section; Key = $key; Value = $value; Name = $key; Why = $why }
    }
    return @{ Records = $records; Changes = $changes }
}

# The settings in mods' JSON and plain config files (pack\server-other-settings.tsv: kind, file, the path as a JSON
# list of names or the key, separator, value, why), kept the same way. A kind this script doesn't know is skipped.
function Get-OtherSettingChanges([string]$Tsv, $Last) {
    $records = @(); $changes = @(); $files = @{}
    if (-not (Test-Path -LiteralPath $Tsv)) { return @{ Records = $records; Changes = $changes } }
    foreach ($l in (Read-Lines $Tsv).Lines) {
        $f = @($l -split "`t", 6)
        if ($f.Count -lt 5) { continue }
        $kind = $f[0]; $file = $f[1]; $target = $f[2]; $separator = $f[3]; $value = $f[4]
        if (-not (Test-PlainPath $file) -or -not $target) { continue }
        $path = Join-Path $ServerDir ($file -replace '/', '\')
        if ($kind -ceq 'json') {
            if ($target -notmatch '^\[\s*"(.*)"\s*\]$') { continue }
            $names = [regex]::Split($Matches[1], '"\s*,\s*"'); $name = $names -join '.'
        } elseif ($kind -ceq 'lines') { $names = @(); $name = $target }
        else { continue }
        $why = if ($f.Count -ge 6 -and $f[5]) { $f[5] } else { "$name in $file" }
        $id = "$file|$name"
        $records += "setting=$id`t$value"
        if (-not $files.ContainsKey($path)) { $files[$path] = if (Test-Path -LiteralPath $path) { Read-Text $path } else { $null } }
        $now = $null
        if ($null -ne $files[$path]) {
            if ($kind -ceq 'json') {
                $found = Find-JsonValue $files[$path] $names
                if ($found.State -eq 'invalid') { Write-Warn "Left $file as it is: it isn't valid JSON, so $name can't be set."; continue }
                if ($found.State -eq 'blocked') { Write-Warn "Left $file as it is: something on the way to $name isn't a JSON object, so $name can't be set."; continue }
                if ($found.State -eq 'found') { $now = $files[$path].Substring($found.Start, $found.End - $found.Start) }
            } else {
                $hit = Find-LineKey @($files[$path] -split "`r?`n") $target
                if ($hit) { $now = $hit.Value }
            }
        }
        if ($null -ne $now) {
            $same = if ($kind -ceq 'json') { Test-SameJson $now $value } else { $now -eq $value }
            if ($same) { continue }
            if ($Last.ContainsKey($id) -and $Last[$id] -ne '') {
                $kept = if ($kind -ceq 'json') { -not (Test-SameJson $now $Last[$id]) } else { $now -ne $Last[$id] }
                if ($kept) { Write-Note "Kept the server's own setting: $name = $now in $file"; continue }
            }
        }
        $changes += [pscustomobject]@{ Kind = $kind; File = $file; Path = $names; Key = $target; Separator = $separator
                                       Value = $value; Name = $name; Why = $why }
    }
    return @{ Records = $records; Changes = $changes }
}

# Sets them, keeping a copy of each file it changes in the backup (or noting that it made the file).
function Set-PackSettings($Changes) {
    $byFile = [ordered]@{}
    foreach ($s in $Changes) { if (-not $byFile.Contains($s.File)) { $byFile[$s.File] = @() }; $byFile[$s.File] += $s }
    foreach ($file in @($byFile.Keys)) {
        $path = Join-Path $ServerDir ($file -replace '/', '\')
        $existed = Test-Path -LiteralPath $path
        if ($existed) {
            if (-not $SavedFiles.ContainsKey($file)) {
                $copy = Join-Path $bk ('files\' + ($file -replace '/', '\'))
                New-Item -ItemType Directory -Force -Path (Split-Path -Parent $copy) | Out-Null
                Copy-Item -LiteralPath $path -Destination $copy -Force
                Add-Manifest "file=$file"; $SavedFiles[$file] = $true
            }
        } else {
            Add-Manifest "created=$file"
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $path) | Out-Null
        }
        if ($byFile[$file][0].Kind -eq 'json') {
            $text = if ($existed) { Read-Text $path } else { '' }
            $nl = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
            foreach ($s in $byFile[$file]) { $text = Set-JsonValue $text $s.Path $s.Value $nl }
            Write-Text $path $text
        } else {
            $doc = Read-Lines $path
            foreach ($s in $byFile[$file]) {
                if ($s.Kind -eq 'lines') { Set-LineValue $doc.Lines $s.Key $s.Separator $s.Value }
                # A new TOML file: "[section]", then the key indented with a tab.
                elseif (-not $existed -and -not $doc.Lines.Count -and $s.Section) { $doc.Lines.Add("[$($s.Section)]"); $doc.Lines.Add("`t$($s.Key) = $($s.Value)") }
                else { Set-TomlValue $doc.Lines $s.Section $s.Key $s.Value }
            }
            Save-Lines $path $doc
        }
        foreach ($s in $byFile[$file]) { Write-Note "Setting: $($s.Why)" }
    }
}

# ---------------------------------------------------------------- install: questions, then the first apply

function Install-Server {
    Write-Step "$PackName $($Release.version) server: Minecraft $($Release.minecraft) with NeoForge $($NeoForge.version)"
    $java = Find-Java ([int]$Release.server_java) ''
    if (-not $java) {
        Stop-Script ("The server needs Java $($Release.server_java) or newer, and none was found. Install it first (Eclipse Temurin: " +
            "https://adoptium.net/temurin/releases/?version=$($Release.server_java) - Windows, JRE, .msi), then run this again.")
    }
    Write-Note "Java $(Get-JavaMajor $java): $java"

    $dir = $ServerDir
    if (-not $dir) {
        $default = Join-Path $env:USERPROFILE "$PackName Server"
        $dir = "$(Read-Host "Folder for the server (made if it doesn't exist) [$default]")".Trim().Trim('"')
        if (-not $dir) { $dir = $default }
    }
    # Nothing is made or changed until "Install now?" is answered, not even the folder.
    if (Test-Path -LiteralPath $dir -PathType Leaf) { Stop-Script "$dir is a file, not a folder." }
    $isNew = -not (Test-Path -LiteralPath $dir)
    if ($isNew) { $dir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($dir) }
    else { $dir = (Resolve-Path -LiteralPath $dir).ProviderPath }
    $script:ServerDir = $dir.TrimEnd('\')
    $script:Tool = Join-Path $ServerDir 'cosmiocraft'
    # An install that stopped part-way (settings.conf is there, but not the release or its record) is carried on.
    $resume = Test-Path -LiteralPath (Join-Path $Tool 'settings.conf')
    if ($resume -and (Test-Path -LiteralPath (Join-Path $Tool 'release')) -and (Test-Path -LiteralPath (Join-Path $Tool 'state'))) {
        Stop-Script "$ServerDir already has a $PackName server. Update it with its update.bat instead."
    }
    if (Test-ServerRunning) { Stop-Script "A server is running in $ServerDir. Stop it first." }
    if ($resume) {
        Write-Note "The install into $ServerDir didn't finish last time. This carries on with it (its settings.conf is kept)."
    } elseif (-not $isNew -and @(Get-ChildItem -LiteralPath $ServerDir -Force).Count) {
        if ((Test-Path -LiteralPath (Join-Path $ServerDir 'server.properties')) -or (Test-Path -LiteralPath (Join-Path $ServerDir 'mods'))) {
            Write-Note "$ServerDir already holds a server. Its world and settings are kept; the pack takes over its mods"
            Write-Note "folder (mods that aren't part of the pack stay)."
            if (-not (Read-YesNo 'Use it?' $true)) { Stop-Script 'Nothing was changed.' }
        } elseif (-not (Read-YesNo "$ServerDir isn't empty. Install the server into it anyway?" $false)) { Stop-Script 'Nothing was changed.' }
    }

    $eula = $false
    $eulaPath = Join-Path $ServerDir 'eula.txt'
    if (-not ((Test-Path -LiteralPath $eulaPath) -and ((Read-Text $eulaPath) -match '(?m)^eula=true'))) {
        Write-Step "Minecraft's EULA"
        Write-Note "Running a Minecraft server means agreeing to Mojang's End User License Agreement:"
        Write-Note 'https://aka.ms/MinecraftEULA'
        if (-not (Read-YesNo 'Do you agree to it?' $false)) { Stop-Script "A Minecraft server can't run without agreeing to the EULA. Nothing was installed." }
        $eula = $true
    }

    $memory = 0
    $jvmPath = Join-Path $ServerDir 'user_jvm_args.txt'
    if (-not ((Test-Path -LiteralPath $jvmPath) -and ((Read-Text $jvmPath) -match '(?m)^-Xmx'))) {
        $total = [int][math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)
        $suggest = [math]::Max(4, [math]::Min(10, $total - 4))
        Write-Step 'Memory'
        Write-Note "This PC has $total GB. The pack runs well with 6 to 8 GB for a few players; leave enough for Windows"
        Write-Note '(and for Minecraft itself, if you also play on this PC).'
        $most = [math]::Max(2, $total - 2)
        $memory = Read-Number 'GB of memory for the server:' ([math]::Min($suggest, $most)) 2 $most
    }

    $whitelist = $false
    if (-not (Test-Path -LiteralPath (Join-Path $ServerDir 'server.properties'))) {
        Write-Step 'Who can join'
        Write-Note 'Bots scan the internet for Minecraft servers all day long. With the whitelist on, only players you add'
        Write-Note 'can join (add them by typing in the server window: whitelist add <name>).'
        $whitelist = Read-YesNo 'Turn the whitelist on?' $true
    }

    Write-Step 'Starting and stopping'
    Write-Note 'The server runs in its own window, started with start.bat; typing stop there stops it. update.bat never'
    Write-Note 'stops it: an update downloaded while the server runs goes in at its next start.'
    $startNow = Read-YesNo 'Start the server when the install is done? (The first start makes the world: a few minutes.)' $true

    $dashboard = $false
    if (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'dashboard.jar')) {
        Write-Step 'The dashboard'
        Write-Note 'A web page for running the server from any computer or phone on your network: what happened and who'
        Write-Note "couldn't get in, who's playing and where, letting players in, the console, backups and health. You give it"
        Write-Note 'a password afterwards. It talks to the game through RCON (port 25575), which this turns on with a long'
        Write-Note 'random password. Keep both ports closed to the internet.'
        $dashboard = Read-YesNo 'Set up the dashboard?' $true
    }

    Write-Step 'Ready to install'
    Write-Note "Folder: $ServerDir$(if ($isNew) { ' (a new folder)' })"
    if ($memory) { Write-Note "Memory: $memory GB" }
    if ($whitelist) { Write-Note 'Whitelist: on' }
    if ($dashboard) { Write-Note 'Dashboard: on port 8443' }
    if (-not (Read-YesNo 'Install now?' $true)) { Stop-Script 'Nothing was changed.' }

    New-Item -ItemType Directory -Force -Path (Join-Path $Tool 'backups') | Out-Null
    $lockDir = Join-Path $Tool 'lock'
    if (-not (Enter-UpdateLock $lockDir)) { Stop-Script "Another install or update is running in $ServerDir." }
    $result = 1
    try {
    if ($eula) { Write-Text $eulaPath ("# Agreed to by $env:USERNAME on $(Get-Date -Format 'yyyy-MM-dd HH:mm'), through update.ps1 (https://aka.ms/MinecraftEULA)`r`neula=true`r`n") }
    $props = Join-Path $ServerDir 'server.properties'
    if (-not (Test-Path -LiteralPath $props)) {
        $text = (Read-Text (Join-Path $ReleaseDir 'pack\server.properties')) -replace "`r?`n", "`r`n"
        if ($whitelist) { $text += "white-list=true`r`nenforce-whitelist=true`r`n" }
        Write-Text $props $text
    }
    if ($memory) {
        Write-Text $jvmPath ((@('# Java settings for the server, read by run.bat. -Xmx is the most memory it may use.', '-Xms2G', "-Xmx${memory}G",
            '-XX:+UseG1GC', '-XX:+ParallelRefProcEnabled', '-XX:MaxGCPauseMillis=200', '-XX:+UnlockExperimentalVMOptions',
            '-XX:+DisableExplicitGC', '-XX:G1NewSizePercent=30', '-XX:G1MaxNewSizePercent=40', '-XX:G1HeapRegionSize=8M',
            '-XX:G1ReservePercent=20', '-XX:InitiatingHeapOccupancyPercent=15') -join "`r`n") + "`r`n")
    }
    if (-not $resume) {
        $settings = @(
            "# Settings for update.bat, which keeps this $PackName server up to date, and for the dashboard. One NAME=value",
            '# per line.',
            '',
            '# How the dashboard (and update.bat -Rollback) stops and starts the server: Windows commands, run in the server',
            '# folder. Empty STOP_COMMAND: the console''s own stop. START_COMMAND runs start.bat, which puts in an update',
            '# downloaded while the server was running before the game starts. Empty START_COMMAND: nothing starts it.',
            'STOP_COMMAND=',
            "START_COMMAND=$(Get-StartCommand)",
            '',
            '# How many seconds the dashboard warns the players before it stops or restarts the server. 0: no warning.',
            'WARN_SECONDS=60',
            '',
            '# Where backups go (a folder inside the server folder, or a full path), how many updates'' backups to keep, and',
            '# whether each backup also gets a copy of the world (yes or no).',
            'BACKUP_DIR=cosmiocraft\backups',
            'KEEP_BACKUPS=3',
            'BACKUP_WORLD=yes',
            '',
            '# How long to wait for the server to finish starting when the install starts it, in seconds.',
            'START_TIMEOUT=900')
        Write-Text (Join-Path $Tool 'settings.conf') (($settings -join "`r`n") + "`r`n")
    }

    $incoming = Join-Path $Tool 'incoming'
    if (Test-Path -LiteralPath $incoming) { Remove-Item -LiteralPath $incoming -Recurse -Force }
    New-Item -ItemType Directory -Path $incoming | Out-Null
    Copy-Item -LiteralPath $ReleaseDir -Destination (Join-Path $incoming $PackName) -Recurse
    $childArgs = @('-Apply', '-HaveLock', '-Yes', '-Install', '-ServerDir', $ServerDir)
    if ($startNow) { $childArgs += '-StartAfter' }
    $result = Invoke-PowerShellFile (Join-Path $incoming "$PackName\server\update.ps1") $childArgs
    # update.bat only once the server is installed: it runs the installed release's copy of this script.
    if ($result -eq 0) {
        Write-Text (Join-Path $ServerDir 'update.bat') ((@(
            '@echo off',
            'rem Updates this server to the newest release of the pack. "update.bat -Help" lists the options.',
            'rem Settings: cosmiocraft\settings.conf',
            'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0cosmiocraft\release\server\update.ps1" -ServerDir "%~dp0." %*',
            'set result=%errorlevel%',
            'rem Double-clicked: keep the window open to read.',
            'echo %cmdcmdline% | findstr /i /c:"%~nx0" >nul && pause',
            'exit /b %result%') -join "`r`n") + "`r`n")
        if ($dashboard) {
            # dashboard.bat first: when the setup doesn't finish, "dashboard.bat setup" runs it again.
            Write-Text (Join-Path $ServerDir 'dashboard.bat') ((@(
                '@echo off',
                'rem Runs the server''s web dashboard; close the window to stop it. "dashboard.bat -Help" lists what else it does.',
                'rem Settings: cosmiocraft\dashboard.conf',
                'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0cosmiocraft\release\server\dashboard.ps1" -ServerDir "%~dp0." %*',
                'set result=%errorlevel%',
                'rem Double-clicked: keep the window open to read.',
                'echo %cmdcmdline% | findstr /i /c:"%~nx0" >nul && pause',
                'exit /b %result%') -join "`r`n") + "`r`n")
            $tools = Join-Path $Tool 'release\server\dashboard.ps1'
            if ((Invoke-PowerShellFile $tools @('-ServerDir', $ServerDir, 'setup')) -ne 0) {
                Write-Warn "The dashboard's setup didn't finish (the rest of the install did): dashboard.bat setup runs it again."
                $dashboard = $false
            }
        }
    }
    } finally { Exit-UpdateLock $lockDir }
    if ($result -ne 0) { Stop-Script 'The install did not finish (see above). Run it again: it carries on where it stopped.' }

    Write-Step 'Installed'
    Write-Note "Server folder: $ServerDir"
    Write-Note 'Start it:      start.bat in that folder (stop it by typing stop in its window)'
    Write-Note 'Update it:     update.bat in that folder'
    Write-Note 'Make yourself an operator: type op <your name> in the server window.'
    if ($whitelist) { Write-Note 'Whitelist:     on. Let players in by typing in the server window: whitelist add <name>' }
    if ($dashboard) {
        Write-Note 'Dashboard:     dashboard.bat password, then dashboard.bat, in that folder; then'
        Write-Note "               https://$($env:COMPUTERNAME.ToLower()):8443 (the browser warns about its certificate the first time;"
        Write-Note "               accept it for this address). RCON starts with the server's next start. Don't forward ports"
        Write-Note '               8443 or 25575 on the router.'
    }
    $port = Get-Property 'server-port'; if (-not $port) { $port = 25565 }
    Write-Note "Players connect on port $port (TCP); voice chat also needs UDP port 24454. When Windows asks whether Java"
    Write-Note 'may use the network, allow it. Players outside your home network need those ports forwarded on the router.'
}

# ---------------------------------------------------------------- start

if ($Install -and -not $Apply) { $Cfg = $null; Install-Server; exit 0 }
if (-not $ServerDir) { Stop-Script 'Run this through the update.bat in the server folder.' }
$ServerDir = (Resolve-Path -LiteralPath $ServerDir).ProviderPath.TrimEnd('\')
$Tool = Join-Path $ServerDir 'cosmiocraft'
if (-not (Test-Path -LiteralPath $Tool)) { Stop-Script "$ServerDir has no cosmiocraft folder. Install the server first." }
$Cfg = Read-Settings (Join-Path $Tool 'settings.conf')
if ($StartAfter -and -not $Cfg.START_COMMAND) { $Cfg.START_COMMAND = Get-StartCommand }
$staging = Join-Path $Tool 'staging'
$incoming = Join-Path $Tool 'incoming'
$pending = Join-Path $Tool 'pending'
$pendingFiles = Join-Path $pending 'files'

# At the start (from start.bat): only this release's copy in cosmiocraft\pending puts itself in, only once it is
# complete, and never into a server that is already running. Whatever happens, the server starts afterwards.
if ($AtStart) {
    if (-not (Test-Path -LiteralPath (Join-Path $pending 'ready'))) { exit 0 }
    if (-not (Test-SamePath $ReleaseDir (Join-Path $pending $PackName))) { Stop-Script 'Only the update that waits in cosmiocraft\pending goes in at the start.' }
    if (Test-ServerRunning) { Stop-Script 'The server is already running. The downloaded update waits for its next start.' }
    $Yes = $true
}

# Only one update at a time. The copy of this script from the next release runs with -HaveLock while this one waits for
# it, so the process id in the lock stays right. The dashboard starts, stops and backs up nothing while it is there.
$lock = Join-Path $Tool 'lock'
if (-not $HaveLock -and -not (Enter-UpdateLock $lock)) {
    if ($AtStart) { Stop-Script 'Another update is running, so the server starts without the downloaded update.' }
    Stop-Script "Another update is running. (If one was interrupted and this message stays, delete the folder $lock and run this again.)"
}
# The window says what runs in it while this does; its own title comes back at the end.
$windowTitle = $null
try { $windowTitle = $Host.UI.RawUI.WindowTitle; $Host.UI.RawUI.WindowTitle = "$PackName server (updater)" } catch { $windowTitle = $null }
$work = Join-Path $env:TEMP ('cosmiocraft-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $work | Out-Null
$code = 0
try { do {

# ---------------------------------------------------------------- rollback

if ($Rollback) {
    $bk = $null
    foreach ($d in Get-Backups) {
        if (-not ((Read-Text (Join-Path $d.FullName 'manifest')) -match '(?m)^rolled_back=')) { $bk = $d.FullName }
    }
    if (-not $bk) { Stop-Script "There is no update to undo in $($Cfg.BACKUP_DIR)." }
    $mtext = Read-Text (Join-Path $bk 'manifest')
    $fromV = if ($mtext -match '(?m)^from=(.*)$') { $Matches[1].Trim() } else { '?' }
    $toV = if ($mtext -match '(?m)^to=(.*)$') { $Matches[1].Trim() } else { '?' }
    $isInstall = $fromV -eq 'none'
    if ($isInstall) {
        Write-Step "Undoing the install of $PackName $toV ($bk)"
        Write-Note 'That backup is from the install itself: undoing it takes out the mods, the quest book and the settings the'
        Write-Note 'install put in. The world, server.properties and mods you added yourself stay.'
        $q = 'Take out what the install put in?'
    } else {
        Write-Step "Undoing the update from $fromV to $toV ($bk)"
        $q = "Put the server's files back as they were before that update?"
    }
    $waiting = Get-PendingVersion
    if ($waiting) { Write-Note "The downloaded update to $PackName $waiting, which waits for the server's next start, is dropped as well." }
    if (-not $Yes -and -not (Read-YesNo $q $true)) { Stop-Script 'Nothing was changed.' }
    # The files can't change under a running server, so it is stopped, and left stopped.
    $running = Test-ServerRunning
    if ($running -and -not (Stop-Server)) { Stop-Script 'The server is still running after 10 minutes. Nothing was changed.' }
    Clear-Pending
    Restore-Backup $bk
    if ($isInstall) { Write-Note 'Done: what the install put in is taken out. update.bat puts the pack back in.' }
    else { Write-Note "Done: the server has $fromV's files again." }
    foreach ($w in 'world.tar.gz', 'world.zip') {
        if (Test-Path -LiteralPath (Join-Path $bk $w)) { Write-Note "The world as it was before that update is in $bk\$w (not put back: to restore it, stop the server, rename the world folder, and unpack this in the server folder)." }
    }
    if ($running -and -not $isInstall) { Write-Note 'The server stays stopped. start.bat starts it again.' }
    break
}

# ---------------------------------------------------------------- fetch: get the release to apply

if (-not $Apply -and -not $AtStart) {
    $file = $From
    if (-not $file) {
        $info = Get-PackRelease $Release.repository $PackName $Version
        if (-not $info) { Stop-Script "Couldn't get the release from GitHub$(if ($Version) { " (is there a release $Version?)" }). Check the internet connection." }
        if ($info.Version -ne $Release.version) {
            # A new major version can need a new world, so it's never installed without asking.
            if (-not $Version -and -not $Check -and ($info.Version -split '\.')[0] -ne ($Release.version -split '\.')[0]) {
                $notes = "https://github.com/$($Release.repository)/releases/tag/v$($info.Version)"
                if ($Yes) { Stop-Script "$PackName $($info.Version) is a new major version, which may need a new world, so it isn't installed without asking. Read its release notes ($notes), then update with -Version $($info.Version)." }
                Write-Warn "$PackName $($info.Version) is a new major version, which may need a new world. Its release notes: $notes"
                if (-not (Read-YesNo 'Update to it?' $false)) { Stop-Script 'Nothing was changed.' }
            }
            Write-Step "Downloading $PackName $($info.Version)"
            $file = Join-Path $work "$PackName-$($info.Version).zip"
            Get-CheckedFile $info.Zip $file $info.ZipSha256 'SHA256'
        }
    }
    if ($file) {
        if (Test-Path -LiteralPath $incoming) { Remove-Item -LiteralPath $incoming -Recurse -Force }
        New-Item -ItemType Directory -Path $incoming | Out-Null
        Expand-Archive -LiteralPath $file -DestinationPath $incoming
        $next = Join-Path $incoming "$PackName\server\update.ps1"
        if (-not (Test-Path -LiteralPath $next)) { Stop-Script "$file isn't a $PackName release." }
        $childArgs = @('-Apply', '-HaveLock', '-ServerDir', $ServerDir)
        if ($Check) { $childArgs += '-Check' }
        if ($Yes) { $childArgs += '-Yes' }
        $code = Invoke-PowerShellFile $next $childArgs
        break
    }
}

# ---------------------------------------------------------------- apply: bring the server in line with this release

$statePath = Join-Path $Tool 'state'
$oldVersion = ''; $oldNeoForge = ''; $oldMods = @(); $oldPacks = @()
$lastSettings = New-Object 'System.Collections.Generic.Dictionary[string,string]'
if (Test-Path -LiteralPath $statePath) {
    foreach ($l in (Read-Lines $statePath).Lines) {
        if ($l.StartsWith('version=')) { $oldVersion = $l.Substring(8) }
        elseif ($l.StartsWith('neoforge=')) { $oldNeoForge = $l.Substring(9) }
        elseif ($l.StartsWith('mod=')) { $oldMods += $l.Substring(4) }
        elseif ($l.StartsWith('packfile=')) { $oldPacks += $l.Substring(9) }
        elseif ($l.StartsWith('setting=')) {
            $t = $l.Substring(8); $j = $t.IndexOf("`t")
            if ($j -gt 0 -and -not $lastSettings.ContainsKey($t.Substring(0, $j))) { $lastSettings[$t.Substring(0, $j)] = $t.Substring($j + 1) }
        }
    }
}
$packMods = @()
foreach ($l in (Read-Lines (Join-Path $ReleaseDir 'pack\server-mods.tsv')).Lines) {
    $f = $l.Split("`t")
    if ($f.Count -ge 4) { $packMods += [pscustomobject]@{ File = $f[0]; Sha512 = $f[1]; Size = [long]$f[2]; Url = $f[3]; Name = $(if ($f.Count -ge 5) { $f[4] } else { $f[0] }) } }
}
$newNames = @($packMods | ForEach-Object { $_.File })
if ($oldVersion -and $oldVersion -ne $Release.version) { Write-Step "$PackName $oldVersion -> $($Release.version)" } else { Write-Step "$PackName $($Release.version)" }
Write-Note "Server folder: $ServerDir"

$modsDir = Join-Path $ServerDir 'mods'
New-Item -ItemType Directory -Force -Path $modsDir | Out-Null
$get = @(); $remove = @(); $theirs = @(); $keep = 0; $bytes = 0
foreach ($m in $packMods) {
    $p = Join-Path $modsDir $m.File
    if ((Test-Path -LiteralPath $p) -and (Test-FileHash $p $m.Sha512 'SHA512')) { $keep++ }
    else {
        $get += $m; $bytes += $m.Size
        if (Test-Path -LiteralPath $p) { $remove += $m.File }   # same name, different file
    }
}
foreach ($f in @(Get-ChildItem -LiteralPath $modsDir -File -Filter *.jar | ForEach-Object { $_.Name })) {
    if ($newNames -contains $f) { continue }
    if ($oldMods -contains $f) { $remove += $f } else { $theirs += $f }
}
# The pack's files in other folders (pack\server-packs.tsv: folder, file, SHA-512, size, URL, name): gun packs, which
# Timeless and Classics Zero reads from tacz\. Downloaded and checked like the mods. Only a file the pack put there
# itself (a packfile= line in cosmiocraft\state) is ever taken out; the files TaCZ writes there and the server owner's
# own gun packs stay. Paths are <folder>/<file>, as in the state file.
$packFiles = @(); $getPacks = @(); $removePacks = @(); $packKeep = 0; $packBytes = 0
$packsTsv = Join-Path $ReleaseDir 'pack\server-packs.tsv'
if (Test-Path -LiteralPath $packsTsv) {
    foreach ($l in (Read-Lines $packsTsv).Lines) {
        $f = $l.Split("`t")
        if ($f.Count -lt 5) { continue }
        if ($f[0] -notmatch '^[A-Za-z0-9_-][A-Za-z0-9._-]*$') { Stop-Script "This release names a folder that isn't a plain folder name: $($f[0])" }
        if ($f[1] -notmatch '^[^\\/:*?"<>|.][^\\/:*?"<>|]*\.zip$') { Stop-Script "This release lists a pack file that isn't a plain .zip name: $($f[1])" }
        $packFiles += [pscustomobject]@{ Folder = $f[0]; File = $f[1]; Path = "$($f[0])/$($f[1])"; Sha512 = $f[2]; Size = [long]$f[3]; Url = $f[4]; Name = $(if ($f.Count -ge 6) { $f[5] } else { $f[1] }) }
    }
}
$newPacks = @($packFiles | ForEach-Object { $_.Path })
foreach ($m in $packFiles) {
    $p = Join-Path $ServerDir "$($m.Folder)\$($m.File)"
    if ((Test-Path -LiteralPath $p) -and (Test-FileHash $p $m.Sha512 'SHA512')) { $packKeep++ }
    else {
        $getPacks += $m; $packBytes += $m.Size
        if (Test-Path -LiteralPath $p) { $removePacks += $m.Path }   # same name, different file
    }
}
foreach ($path in $oldPacks) {
    if ($path -notmatch '^[A-Za-z0-9_-][A-Za-z0-9._-]*/[^\\/:*?"<>|.][^\\/:*?"<>|]*\.zip$' -or $path.Contains('..')) { continue }   # only what this script wrote
    if ($newPacks -contains $path) { continue }
    if (Test-Path -LiteralPath (Join-Path $ServerDir $path) -PathType Leaf) { $removePacks += $path }
}
# Folders the pack owns outright (the quest book): replaced when this release's copy differs from the one the server
# last got, or the folder is missing. The live copy isn't compared: FTB Quests saves the book back in its own layout.
$mirrors = @()
foreach ($l in (Read-Lines (Join-Path $ReleaseDir 'pack\server-mirror.txt')).Lines) {
    $path = $l.Trim(); if (-not $path) { continue }
    $last = Join-Path $Tool "release\pack\server-files\$path"
    if ((Test-Path -LiteralPath (Join-Path $ServerDir $path)) -and (Test-Path -LiteralPath $last) -and
        (Test-SameTree (Join-Path $ReleaseDir "pack\server-files\$path") $last)) { continue }
    $mirrors += $path
}
$found = Get-SettingChanges (Join-Path $ReleaseDir 'pack\server-settings.tsv') $lastSettings
$other = Get-OtherSettingChanges (Join-Path $ReleaseDir 'pack\server-other-settings.tsv') $lastSettings
$settingRecords = @($found.Records) + @($other.Records); $settingChanges = @($found.Changes) + @($other.Changes)
# The args file alone isn't enough: undoing an update puts back run.bat for the old NeoForge but leaves the new one's
# libraries, so a NeoForge version the state remembers that isn't this release's counts too.
$argsFile = Join-Path $ServerDir "libraries\net\neoforged\neoforge\$($NeoForge.version)\win_args.txt"
$needNeoForge = (-not (Test-Path -LiteralPath $argsFile)) -or ($oldNeoForge -and $oldNeoForge -ne $NeoForge.version)

Write-Note ("Mods: {0} up to date, {1} to add or replace ({2} MB), {3} to take out." -f $keep, $get.Count, [math]::Ceiling($bytes / 1MB), $remove.Count)
if ($packKeep + $getPacks.Count + $removePacks.Count) { Write-Note ("Gun packs: {0} up to date, {1} to add or replace ({2} MB), {3} to take out." -f $packKeep, $getPacks.Count, [math]::Ceiling($packBytes / 1MB), $removePacks.Count) }
if ($mirrors.Count) { Write-Note "Pack files to replace: $($mirrors -join ', ')" }
if ($settingChanges.Count) { Write-Note ('Settings to change: ' + (@($settingChanges | ForEach-Object { "$($_.Name) in $($_.File)" }) -join '; ')) }
if ($needNeoForge) { Write-Note "NeoForge $($NeoForge.version) to install." }
if ($theirs.Count) { Write-Note 'Not part of the pack, left in place:'; $theirs | ForEach-Object { Write-Note "  $_" } }
$bk = $null
$SavedFiles = @{}   # files already copied into this update's backup
function Add-Manifest([string]$Line) { Add-Content -LiteralPath (Join-Path $bk 'manifest') -Value $Line -Encoding ASCII }
function Complete-Release {   # the release that was just applied becomes the server's current one
    $current = Join-Path $Tool 'release'
    if ((Test-SamePath $ReleaseDir (Join-Path $incoming $PackName)) -or (Test-SamePath $ReleaseDir (Join-Path $pending $PackName))) {
        if (Test-Path -LiteralPath $current) {
            if ($bk) {
                $removeLater = Move-Folder $current (Join-Path $bk 'release') -KeepSource
                Add-Manifest 'release=yes'
                if ($removeLater) { Remove-Item -LiteralPath $current -Recurse -Force }
            } else { Remove-Item -LiteralPath $current -Recurse -Force }
        }
        Move-Item -LiteralPath $ReleaseDir -Destination $current
        Remove-Item -LiteralPath $incoming -Force -ErrorAction SilentlyContinue
    }
    $lines = @("version=$($Release.version)", "neoforge=$($NeoForge.version)") + @($newNames | ForEach-Object { "mod=$_" }) + @($newPacks | ForEach-Object { "packfile=$_" }) + $settingRecords
    Write-Text $statePath (($lines -join "`n") + "`n")
}

# The server list's message names the release when the owner put "CosmioCraft 1.2.3" in it: that version becomes this
# one. It is never added. Every other byte of server.properties stays as it was: the file is read and written as
# ISO-8859-1, which turns each byte into one character and back, so \u escapes and line endings come through. The game
# reads the file when it starts, so a running server shows it from its next start.
function Set-MotdVersion {
    $props = Join-Path $ServerDir 'server.properties'
    $version = [string]$Release.version
    if (-not (Test-Path -LiteralPath $props) -or $version -notmatch '^[0-9]+\.[0-9]+\.[0-9]+$' -or $PackName -notmatch '^[A-Za-z0-9]+$') { return }
    $latin1 = [Text.Encoding]::GetEncoding(28591)
    $lines = $latin1.GetString([IO.File]::ReadAllBytes($props)).Split([char]10)
    $changed = $false
    for ($i = 0; $i -lt $lines.Length; $i++) {
        if (-not $lines[$i].StartsWith('motd=')) { continue }
        $new = [regex]::Replace($lines[$i], $PackName + ' [0-9]+\.[0-9]+\.[0-9]+', "$PackName $version")
        if ($new -cne $lines[$i]) { $lines[$i] = $new; $changed = $true }
    }
    if (-not $changed) { return }
    if ($bk -and -not $SavedFiles['server.properties']) {
        New-Item -ItemType Directory -Force -Path (Join-Path $bk 'files') | Out-Null
        Copy-Item -LiteralPath $props -Destination (Join-Path $bk 'files\server.properties')
        Add-Manifest 'file=server.properties'; $SavedFiles['server.properties'] = $true
    }
    [IO.File]::WriteAllBytes($props, $latin1.GetBytes($lines -join [string][char]10))
    Write-Note "Server list message: now names $PackName $version"
}

if (-not ($get.Count + $remove.Count + $getPacks.Count + $removePacks.Count + $mirrors.Count + $settingChanges.Count) -and -not $needNeoForge) {
    if (-not $Check) { Complete-Release; Set-MotdVersion; Clear-Pending; Set-StartFiles }
    Write-Note "Nothing to change: the server already matches $PackName $($Release.version)."
    break
}
if ($Check) {
    $get | ForEach-Object { Write-Note "+ $($_.File)" }
    $remove | ForEach-Object { Write-Note "- $_" }
    $getPacks | ForEach-Object { Write-Note "+ $($_.Path)" }
    $removePacks | ForEach-Object { Write-Note "- $_" }
    $waiting = Get-PendingVersion
    if ($waiting) { Write-Note "$PackName $waiting is downloaded already, and goes in at the server's next start." }
    Write-Note 'Check only: nothing was changed.'
    break
}

# The server is never stopped for an update. While it runs, the update waits for its next start; at the start itself,
# at the install, and while the server is stopped, it goes in now.
$later = (-not $AtStart) -and (-not $Install) -and (Test-ServerRunning)
if (-not $Yes) {
    $q = if ($later) { "The server is running: download the update now, to go in at the server's next start?" } else { 'Update the server now?' }
    if (-not (Read-YesNo $q $true)) { Stop-Script 'Nothing was changed.' }
}

# Every file is downloaded and checked before anything changes: into pending\next for an update that waits (it becomes
# pending\files once complete), or into staging for one that goes in now. What an earlier download left in pending\files
# is used when it is the right file.
$dl = if ($later) { Join-Path $pending 'next' } else { $staging }
if ($later) { Remove-Item -LiteralPath (Join-Path $pending 'ready') -Force -ErrorAction SilentlyContinue }   # complete again at the end
if (Test-Path -LiteralPath $dl) { Remove-Item -LiteralPath $dl -Recurse -Force }
New-Item -ItemType Directory -Force -Path $dl | Out-Null
if ($get.Count) {
    $missing = Get-MissingCount @($get | ForEach-Object { $_.File })
    if ($missing) { Write-Step "Downloading $missing mod$(if ($missing -ne 1) { 's' })" }
    $n = 0
    foreach ($m in $get) { $n++; Get-UpdateFile $m.Url $m.File (Join-Path $dl $m.File) $m.Sha512 'SHA512' "[$n/$($get.Count)] $($m.Name)" }
}
if ($getPacks.Count) {
    $missing = Get-MissingCount @($getPacks | ForEach-Object { "$($_.Folder)\$($_.File)" })
    if ($missing) { Write-Step "Downloading $missing gun pack$(if ($missing -ne 1) { 's' })" }
    $n = 0
    foreach ($m in $getPacks) {
        $n++
        New-Item -ItemType Directory -Force -Path (Join-Path $dl $m.Folder) | Out-Null
        Get-UpdateFile $m.Url "$($m.Folder)\$($m.File)" (Join-Path $dl "$($m.Folder)\$($m.File)") $m.Sha512 'SHA512' "[$n/$($getPacks.Count)] $($m.Name)"
    }
}
$java = $null
if ($needNeoForge) {
    $java = Find-Java ([int]$Release.server_java) ''
    if (-not $java) { Stop-Script "NeoForge needs Java $($Release.server_java) or newer, and none was found. Install it (Eclipse Temurin from adoptium.net, for example) and run this again." }
    Get-UpdateFile $NeoForge.installer_url 'neoforge-installer.jar' (Join-Path $dl 'neoforge-installer.jar') $NeoForge.installer_sha256 'SHA256' "NeoForge $($NeoForge.version) installer"
}

if ($later) {
    $copy = Join-Path $pending $PackName
    if (-not (Test-SamePath $ReleaseDir $copy)) {
        if (Test-Path -LiteralPath $copy) { Remove-Item -LiteralPath $copy -Recurse -Force }
        Copy-Item -LiteralPath $ReleaseDir -Destination $copy -Recurse
    }
    if (Test-Path -LiteralPath $pendingFiles) { Remove-Item -LiteralPath $pendingFiles -Recurse -Force }
    Move-Item -LiteralPath $dl -Destination $pendingFiles
    Write-Text (Join-Path $pending 'ready') "version=$($Release.version)`nfrom=$oldVersion`nsince=$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')`n"
    Set-StartFiles
    Write-Step 'Ready for the next start'
    Write-Note "$PackName $($Release.version) is downloaded and checked, and the server keeps running. The update goes in when"
    Write-Note 'start.bat next starts the server, before the game starts. The dashboard starts and restarts it with start.bat.'
    if ($Cfg.START_COMMAND -and $Cfg.START_COMMAND -notmatch 'start\.bat') {
        Write-Warn "START_COMMAND in settings.conf doesn't run start.bat, so a start with it doesn't put the update in."
    }
    break
}
# Whatever waited in pending\files is in staging now, and the update that waited is this one or one this replaces. At
# the start, this release itself is still in pending: it moves to cosmiocraft\release once the update is in.
if ($AtStart) { Remove-Item -LiteralPath (Join-Path $pending 'ready') -Force -ErrorAction SilentlyContinue }
else { Clear-Pending }

# The server is stopped. If something fails before any of its files change, the backup folder is removed; once
# something has changed, everything is put back from the backup.
$bk = Join-Path $Cfg.BACKUP_DIR "cosmiocraft-$(Get-Stamp)"
while (Test-Path -LiteralPath $bk) { Start-Sleep -Seconds 1; $bk = Join-Path $Cfg.BACKUP_DIR "cosmiocraft-$(Get-Stamp)" }
$touched = $false; $applied = $false
try {
    New-Item -ItemType Directory -Force -Path $bk | Out-Null
    Write-Text (Join-Path $bk 'manifest') "server=$ServerDir`nfrom=$(if ($oldVersion) { $oldVersion } else { 'none' })`nto=$($Release.version)`n"
    if (Test-Path -LiteralPath $statePath) { Copy-Item -LiteralPath $statePath -Destination (Join-Path $bk 'state') }
    $level = Get-Property 'level-name'; if (-not $level) { $level = 'world' }
    if ($Cfg.BACKUP_WORLD -eq 'yes' -and (Test-Path -LiteralPath (Join-Path $ServerDir $level)) -and -not $Install) {
        Write-Step 'Backing up the world'
        $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
        if (Test-Path -LiteralPath $tar) {
            & $tar -czf (Join-Path $bk 'world.tar.gz') -C $ServerDir $level
            if ($LASTEXITCODE -ne 0) { throw "Couldn't back up the world (tar.exe exit code $LASTEXITCODE)." }
        } else { Compress-Archive -LiteralPath (Join-Path $ServerDir $level) -DestinationPath (Join-Path $bk 'world.zip') }
    }

    Write-Step 'Updating'
    $touched = $true
    if ($needNeoForge) {
        New-Item -ItemType Directory -Force -Path (Join-Path $bk 'files') | Out-Null
        foreach ($f in 'run.sh', 'run.bat', 'user_jvm_args.txt') {
            $p = Join-Path $ServerDir $f
            if (Test-Path -LiteralPath $p) { Copy-Item -LiteralPath $p -Destination (Join-Path $bk "files\$f"); Add-Manifest "file=$f"; $SavedFiles[$f] = $true }
        }
        Write-Note "Installing NeoForge $($NeoForge.version) (a minute or two)..."
        Push-Location -LiteralPath $staging
        try {
            $ErrorActionPreference = 'Continue'
            & $java -jar neoforge-installer.jar --installServer $ServerDir *> (Join-Path $staging 'neoforge.log')
            $nfCode = $LASTEXITCODE
        } finally { $ErrorActionPreference = 'Stop'; Pop-Location }
        $savedArgs = Join-Path $bk 'files\user_jvm_args.txt'
        if (Test-Path -LiteralPath $savedArgs) { Copy-Item -LiteralPath $savedArgs -Destination (Join-Path $ServerDir 'user_jvm_args.txt') -Force }
        if ($nfCode -ne 0 -or -not (Test-Path -LiteralPath $argsFile)) {
            Get-Content -LiteralPath (Join-Path $staging 'neoforge.log') -Tail 20 | ForEach-Object { Write-Host "     $_" }
            throw "NeoForge didn't install (exit code $nfCode)."
        }
        Get-ChildItem -LiteralPath $ServerDir -File -Filter '*installer*.log' -ErrorAction SilentlyContinue | Remove-Item -Force
        Write-Note 'NeoForge installed.'
    }
    # Each change is noted in the manifest before it is made; putting things back skips what never got made.
    foreach ($f in $remove) {
        New-Item -ItemType Directory -Force -Path (Join-Path $bk 'mods') | Out-Null
        Add-Manifest "moved=$f"
        Move-Item -LiteralPath (Join-Path $modsDir $f) -Destination (Join-Path $bk "mods\$f") -Force
    }
    foreach ($m in $get) {
        Add-Manifest "added=$($m.File)"
        Move-Item -LiteralPath (Join-Path $staging $m.File) -Destination (Join-Path $modsDir $m.File) -Force
    }
    if ($get.Count + $remove.Count) { Write-Note "Mods: $($get.Count) added or replaced, $($remove.Count) taken out (kept in the backup)." }
    foreach ($path in $removePacks) {
        $saved = Join-Path $bk "packfiles\$path"
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $saved) | Out-Null
        Add-Manifest "moved_file=$path"
        Move-Item -LiteralPath (Join-Path $ServerDir $path) -Destination $saved -Force
    }
    foreach ($m in $getPacks) {
        $target = Join-Path $ServerDir "$($m.Folder)\$($m.File)"
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
        Add-Manifest "added_file=$($m.Path)"
        Move-Item -LiteralPath (Join-Path $staging "$($m.Folder)\$($m.File)") -Destination $target -Force
    }
    if ($getPacks.Count + $removePacks.Count) { Write-Note "Gun packs: $($getPacks.Count) added or replaced, $($removePacks.Count) taken out (kept in the backup)." }
    # A pack folder is noted only once the old one is safely in the backup: putting things back removes the live copy.
    foreach ($path in $mirrors) {
        $target = Join-Path $ServerDir $path
        if (Test-Path -LiteralPath $target) {
            $saved = Join-Path $bk "mirror\$path"
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $saved) | Out-Null
            $removeLater = Move-Folder $target $saved -KeepSource
            Add-Manifest "mirror=$path"
            if ($removeLater) { Remove-Item -LiteralPath $target -Recurse -Force }
        } else { Add-Manifest "mirror=$path" }
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
        Copy-Item -LiteralPath (Join-Path $ReleaseDir "pack\server-files\$path") -Destination $target -Recurse
        Write-Note "Replaced $path"
    }
    Set-PackSettings $settingChanges
    Set-MotdVersion
    Complete-Release
    $applied = $true
} finally {
    if (-not $applied) {
        if ($touched) {
            Write-Warn "Something went wrong part-way. Putting the old files back (what was replaced stays in $bk)."
            Restore-Backup $bk
        } else {
            Write-Warn "Something went wrong before any of the server's files changed."
            Remove-Item -LiteralPath $bk -Recurse -Force -ErrorAction SilentlyContinue
        }
        if ($AtStart) { Write-Warn "The update to $PackName $($Release.version) didn't go in. The server starts with the files it had; update.bat downloads the update again." }
    }
}

Set-StartFiles
Remove-OldBackups
if ($AtStart) {
    Write-Note "Done: $PackName $($Release.version) is in; what it replaced is in $bk. The server starts now."
    Write-Note "If the server doesn't start, update.bat -Rollback puts the previous files back."
    break
}
if ($StartAfter) {
    if (-not (Start-AndWatch)) { Write-Warn "Its window and logs\latest.log say why."; $code = 1 }
    break
}
if (-not $Install) {
    Write-Note "Done: $PackName $($Release.version); what it replaced is in $bk. The server wasn't running, and start.bat starts it."
    Write-Note "If the server doesn't start, update.bat -Rollback puts the previous files back."
}
break

} while ($false) } catch {
    Write-Host ''
    Write-Host "STOPPED: $($_.Exception.Message)" -ForegroundColor Red
    $code = 1
} finally {
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $incoming) { Remove-Item -LiteralPath $incoming -Recurse -Force -ErrorAction SilentlyContinue }
    # A downloaded update gets one try at the start: if it didn't go in, it doesn't hold up every start after this one.
    if ($AtStart) { Clear-Pending }
    if (-not $HaveLock) { Exit-UpdateLock $lock }
    if ($null -ne $windowTitle) { try { $Host.UI.RawUI.WindowTitle = $windowTitle } catch { } }
}
exit $code
