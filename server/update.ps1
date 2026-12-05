<#
Installs or updates a CosmioCraft server on Windows: the same job install.sh and update.sh do on Linux and macOS.

In the server folder, update.bat runs this:
  update.bat                    update to the newest release (asks before it stops the server)
  update.bat -Check             show what an update would change, and change nothing
  update.bat -Version 1.2.0     update, or go back, to that release
  update.bat -Yes               don't ask anything
  update.bat -Rollback          undo the last update
  update.bat -From <file.zip>   use a release zip that is already on this PC
A new server: CosmioCraft.cmd > "Install a server", or
  powershell -ExecutionPolicy Bypass -File server\update.ps1 -Install [-ServerDir <folder>]
Settings: <server folder>\cosmiocraft\settings.conf (docs/server.md in the repository explains them).

An update downloads the release and every changed mod and checks each file's checksum, warns the players, stops the
server, keeps everything it replaces (and a copy of the world) in a backup folder, puts the new files in, then starts
the server and watches its log. If the server doesn't start, it puts the old files back and starts it again.
Mods the server's owner added (not part of the pack) are left alone.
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
    [switch]$StartAfter,   # internal: start the server afterwards even if it wasn't running
    [string]$StartOnce     # internal: the command for that start, if START_COMMAND is empty
)
$ReleaseDir = Split-Path -Parent $PSScriptRoot
. (Join-Path $ReleaseDir 'client\Common.ps1')
if ($Help) { (Get-Content -LiteralPath $PSCommandPath -TotalCount 15 | Select-Object -Skip 1) | ForEach-Object { Write-Host $_ }; exit 0 }

$Release = Read-Json (Join-Path $ReleaseDir 'pack\release.json')
$PackName = $Release.name
$NeoForge = $Release.neoforge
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
        if ($s[$k] -notmatch '^\d+$') { Stop-Script "settings.conf: $k must be a whole number." }
        $s[$k] = [int]$s[$k]
    }
    if (-not [IO.Path]::IsPathRooted($s.BACKUP_DIR)) { $s.BACKUP_DIR = Join-Path $ServerDir $s.BACKUP_DIR }
    return $s
}

function Get-Property([string]$Name) {
    $path = Join-Path $ServerDir 'server.properties'
    if (-not (Test-Path -LiteralPath $path)) { return $null }
    foreach ($l in (Read-Lines $path).Lines) { if ($l.StartsWith("$Name=")) { return $l.Substring($Name.Length + 1) } }
    return $null
}

# The server holds world\session.lock open while it runs, so opening it with no sharing fails.
function Test-ServerRunning {
    $level = Get-Property 'level-name'
    if (-not $level) { $level = 'world' }
    $lock = Join-Path $ServerDir "$level\session.lock"
    if (-not (Test-Path -LiteralPath $lock)) { return $false }
    try { $fs = [IO.File]::Open($lock, 'Open', 'ReadWrite', 'None'); $fs.Close(); return $false } catch { return $true }
}

# Runs a command from settings.conf with cmd.exe, in the server folder, exactly as written there.
function Invoke-Setting([string]$Command) {
    return (Invoke-Program (Join-Path $env:SystemRoot 'System32\cmd.exe') "/c $Command" $ServerDir) -eq 0
}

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
        if ($waited -gt 600) { Stop-Script 'The server is still running after 10 minutes. Nothing was changed.' }
    }
    Write-Note 'Stopped.'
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
        }
    }
    Write-Warn "The server didn't finish starting. The end of its log:"
    if (Test-Path -LiteralPath $log) {
        Get-Content -LiteralPath $log -ErrorAction SilentlyContinue | Where-Object { $_ -match '/ERROR\]|Missing or unsupported|requires |Crash report' } |
            Select-Object -Last 15 | ForEach-Object { Write-Host "     $($_.Substring(0, [Math]::Min(220, $_.Length)))" }
    }
    return $false
}

function Send-Console([string]$Line) {
    if (-not $Cfg.CONSOLE_COMMAND) { return $false }
    return Invoke-Setting "$($Cfg.CONSOLE_COMMAND) $Line"
}

# Puts back what the update in backup folder $Bk changed, newest change first. Carries on past a step that fails.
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
                'moved' { Move-Item -LiteralPath (Join-Path $Bk "mods\$value") -Destination (Join-Path $ServerDir "mods\$value") -Force }
                'mirror' {
                    $target = Join-Path $ServerDir $value
                    if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Recurse -Force }
                    $saved = Join-Path $Bk "mirror\$value"
                    if (Test-Path -LiteralPath $saved) { Move-Item -LiteralPath $saved -Destination $target }
                }
                'file' { Copy-Item -LiteralPath (Join-Path $Bk "files\$value") -Destination (Join-Path $ServerDir $value) -Force }
                'release' {
                    $current = Join-Path $Tool 'release'
                    if (Test-Path -LiteralPath $current) { Remove-Item -LiteralPath $current -Recurse -Force }
                    Move-Item -LiteralPath (Join-Path $Bk 'release') -Destination $current
                }
            }
        } catch { Write-Warn "Couldn't put back ${kind}: $value ($($_.Exception.Message))" }
    }
    $state = Join-Path $Bk 'state'
    if (Test-Path -LiteralPath $state) { Copy-Item -LiteralPath $state -Destination (Join-Path $Tool 'state') -Force }
    else { Remove-Item -LiteralPath (Join-Path $Tool 'state') -Force -ErrorAction SilentlyContinue }
    Add-Content -LiteralPath $manifest -Value "rolled_back=$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" -Encoding ASCII
}

function Get-Backups { @(Get-ChildItem -LiteralPath $Cfg.BACKUP_DIR -Directory -Filter "cosmiocraft-*" -ErrorAction SilentlyContinue | Sort-Object Name) }

function Test-SameTree([string]$A, [string]$B) {
    if (-not (Test-Path -LiteralPath $B)) { return $false }
    $la = @(Get-ChildItem -LiteralPath $A -Recurse -File | ForEach-Object { $_.FullName.Substring($A.Length) } | Sort-Object)
    $lb = @(Get-ChildItem -LiteralPath $B -Recurse -File | ForEach-Object { $_.FullName.Substring($B.Length) } | Sort-Object)
    if (($la -join '|') -ne ($lb -join '|')) { return $false }
    foreach ($f in $la) { if ((Get-FileHash -LiteralPath "$A$f").Hash -ne (Get-FileHash -LiteralPath "$B$f").Hash) { return $false } }
    return $true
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
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $script:ServerDir = (Resolve-Path -LiteralPath $dir).Path.TrimEnd('\')
    $script:Tool = Join-Path $ServerDir 'cosmiocraft'
    if (Test-Path -LiteralPath (Join-Path $Tool 'settings.conf')) { Stop-Script "$ServerDir already has a $PackName server. Update it with its update.bat instead." }
    if (Test-ServerRunning) { Stop-Script "A server is running in $ServerDir. Stop it first." }
    if (@(Get-ChildItem -LiteralPath $ServerDir -Force).Count) {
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
    Write-Note 'The server runs in its own window (run.bat); type stop there to stop it. update.bat asks you to stop it'
    Write-Note 'before an update. It can start it again by itself afterwards.'
    $autoStart = Read-YesNo 'Let update.bat start the server again after an update?' $true
    $startNow = Read-YesNo 'Start the server when the install is done? (The first start makes the world: a few minutes.)' $true

    Write-Step 'Ready to install'
    Write-Note "Folder: $ServerDir"
    if ($memory) { Write-Note "Memory: $memory GB" }
    if ($whitelist) { Write-Note 'Whitelist: on' }
    if (-not (Read-YesNo 'Install now?' $true)) { Stop-Script 'Nothing was changed.' }

    New-Item -ItemType Directory -Force -Path (Join-Path $Tool 'backups') | Out-Null
    $lockDir = Join-Path $Tool 'lock'
    try { New-Item -ItemType Directory -Path $lockDir -ErrorAction Stop | Out-Null } catch { Stop-Script "Another install or update is running in $ServerDir." }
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
    $start = if ($autoStart -or $startNow) { "start `"$PackName server`" /D `"$ServerDir`" run.bat nogui" } else { '' }
    $settings = @(
        "# Settings for update.bat, which keeps this $PackName server up to date. One NAME=value per line.",
        '',
        '# How update.bat stops and starts the server (Windows commands, run in the server folder). Empty STOP_COMMAND:',
        '# it asks you to stop the server and waits. Empty START_COMMAND: it tells you to start it again yourself.',
        'STOP_COMMAND=',
        "START_COMMAND=$(if ($autoStart) { $start })",
        '',
        '# A command that sends one line to the server console, used to warn players before a restart, and how many',
        '# seconds to wait after the warning. Empty: no warning.',
        'CONSOLE_COMMAND=',
        'WARN_SECONDS=60',
        '',
        '# Where backups go (a folder inside the server folder, or a full path), how many updates'' backups to keep, and',
        '# whether each backup also gets a copy of the world (yes or no).',
        'BACKUP_DIR=cosmiocraft\backups',
        'KEEP_BACKUPS=3',
        'BACKUP_WORLD=yes',
        '',
        '# How long to wait for the server to finish starting after an update, in seconds.',
        'START_TIMEOUT=900')
    Write-Text (Join-Path $Tool 'settings.conf') (($settings -join "`r`n") + "`r`n")
    Write-Text (Join-Path $ServerDir 'update.bat') ((@(
        '@echo off',
        'rem Updates this server to the newest release of the pack. "update.bat -Help" lists the options.',
        'rem Settings: cosmiocraft\settings.conf',
        'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0cosmiocraft\release\server\update.ps1" -ServerDir "%~dp0." %*',
        'set result=%errorlevel%',
        'rem Double-clicked: keep the window open to read.',
        'echo %cmdcmdline% | findstr /i /c:"%~nx0" >nul && pause',
        'exit /b %result%') -join "`r`n") + "`r`n")

    $incoming = Join-Path $Tool 'incoming'
    if (Test-Path -LiteralPath $incoming) { Remove-Item -LiteralPath $incoming -Recurse -Force }
    New-Item -ItemType Directory -Path $incoming | Out-Null
    Copy-Item -LiteralPath $ReleaseDir -Destination (Join-Path $incoming $PackName) -Recurse
    $childArgs = @('-Apply', '-HaveLock', '-Yes', '-ServerDir', $ServerDir)
    if ($startNow) { $childArgs += @('-StartAfter', '-StartOnce', $start) }
    $result = Invoke-PowerShellFile (Join-Path $incoming "$PackName\server\update.ps1") $childArgs
    } finally { Remove-Item -LiteralPath $lockDir -Force -ErrorAction SilentlyContinue }
    if ($result -ne 0) { Stop-Script 'The install did not finish (see above). Run it again to retry.' }

    Write-Step 'Installed'
    Write-Note "Server folder: $ServerDir"
    Write-Note 'Start it:      run.bat in that folder (stop it by typing stop in its window)'
    Write-Note 'Update it:     update.bat in that folder'
    Write-Note 'Make yourself an operator: type op <your name> in the server window.'
    if ($whitelist) { Write-Note 'Whitelist:     on. Let players in by typing in the server window: whitelist add <name>' }
    $port = Get-Property 'server-port'; if (-not $port) { $port = 25565 }
    Write-Note "Players connect on port $port (TCP); voice chat also needs UDP port 24454. When Windows asks whether Java"
    Write-Note 'may use the network, allow it. Players outside your home network need those ports forwarded on the router.'
}

# ---------------------------------------------------------------- start

if ($Install -and -not $Apply) { $Cfg = $null; Install-Server; exit 0 }
if (-not $ServerDir) { Stop-Script 'Run this through the update.bat in the server folder.' }
$ServerDir = (Resolve-Path -LiteralPath $ServerDir).Path.TrimEnd('\')
$Tool = Join-Path $ServerDir 'cosmiocraft'
if (-not (Test-Path -LiteralPath $Tool)) { Stop-Script "$ServerDir has no cosmiocraft folder. Install the server first." }
$Cfg = Read-Settings (Join-Path $Tool 'settings.conf')
if ($StartOnce -and -not $Cfg.START_COMMAND) { $Cfg.START_COMMAND = $StartOnce }

$lock = Join-Path $Tool 'lock'
if (-not $HaveLock) {
    try { New-Item -ItemType Directory -Path $lock -ErrorAction Stop | Out-Null }
    catch { Stop-Script "Another update is running. (If one was interrupted, delete the folder $lock and run this again.)" }
}
$work = Join-Path $env:TEMP ('cosmiocraft-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $work | Out-Null
$staging = Join-Path $Tool 'staging'
$incoming = Join-Path $Tool 'incoming'
$code = 0
try { do {

# ---------------------------------------------------------------- rollback

if ($Rollback) {
    $bk = $null
    foreach ($d in Get-Backups) {
        $m = Join-Path $d.FullName 'manifest'
        if ((Test-Path -LiteralPath $m) -and -not ((Read-Text $m) -match '(?m)^rolled_back=')) { $bk = $d.FullName }
    }
    if (-not $bk) { Stop-Script "There is no update to undo in $($Cfg.BACKUP_DIR)." }
    $mtext = Read-Text (Join-Path $bk 'manifest')
    $fromV = if ($mtext -match '(?m)^from=(.*)$') { $Matches[1].Trim() } else { '?' }
    $toV = if ($mtext -match '(?m)^to=(.*)$') { $Matches[1].Trim() } else { '?' }
    Write-Step "Undo the update from $fromV to $toV ($bk)"
    if (-not $Yes -and -not (Read-YesNo "Put the server's files back as they were before that update?" $true)) { Stop-Script 'Nothing was changed.' }
    $running = Test-ServerRunning
    if ($running) { Stop-Server }
    Restore-Backup $bk
    Write-Note "Done: the server has $fromV's files again."
    if (Test-Path -LiteralPath (Join-Path $bk 'world.tar.gz')) { Write-Note "The world as it was before that update is in $bk\world.tar.gz (not put back; see docs/server.md)." }
    if ($running -and $Cfg.START_COMMAND) { if (-not (Start-AndWatch)) { $code = 1 } }
    elseif ($running) { Write-Note 'Start the server again now.' }
    break
}

# ---------------------------------------------------------------- fetch: get the release to apply

if (-not $Apply) {
    $file = $From
    if (-not $file) {
        $info = Get-PackRelease $Release.repository $PackName $Version
        if (-not $info) { Stop-Script "Couldn't get the release from GitHub$(if ($Version) { " (is there a release $Version?)" }). Check the internet connection." }
        if ($info.Version -ne $Release.version) {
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
$oldVersion = ''; $oldMods = @()
if (Test-Path -LiteralPath $statePath) {
    foreach ($l in (Read-Lines $statePath).Lines) {
        if ($l.StartsWith('version=')) { $oldVersion = $l.Substring(8) }
        elseif ($l.StartsWith('mod=')) { $oldMods += $l.Substring(4) }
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
$needNeoForge = -not (Test-Path -LiteralPath (Join-Path $ServerDir "libraries\net\neoforged\neoforge\$($NeoForge.version)\win_args.txt"))

Write-Note ("Mods: {0} up to date, {1} to download ({2} MB), {3} to take out." -f $keep, $get.Count, [math]::Ceiling($bytes / 1MB), $remove.Count)
if ($mirrors.Count) { Write-Note "Pack files to replace: $($mirrors -join ', ')" }
if ($needNeoForge) { Write-Note "NeoForge $($NeoForge.version) to install." }
if ($theirs.Count) { Write-Note 'Not part of the pack, left in place:'; $theirs | ForEach-Object { Write-Note "  $_" } }
if ($Check) {
    $get | ForEach-Object { Write-Note "+ $($_.File)" }
    $remove | ForEach-Object { Write-Note "- $_" }
    Write-Note 'Check only: nothing was changed.'
    break
}

$bk = $null
function Complete-Release {   # the release that was just applied becomes the server's current one
    $current = Join-Path $Tool 'release'
    if ($ReleaseDir -eq (Join-Path $incoming $PackName)) {
        if (Test-Path -LiteralPath $current) {
            if ($bk) { Move-Item -LiteralPath $current -Destination (Join-Path $bk 'release'); Add-Content -LiteralPath (Join-Path $bk 'manifest') -Value 'release=yes' -Encoding ASCII }
            else { Remove-Item -LiteralPath $current -Recurse -Force }
        }
        Move-Item -LiteralPath $ReleaseDir -Destination $current
        Remove-Item -LiteralPath $incoming -Force -ErrorAction SilentlyContinue
    }
    $lines = @("version=$($Release.version)") + @($newNames | ForEach-Object { "mod=$_" })
    Write-Text $statePath (($lines -join "`n") + "`n")
}

if (-not ($get.Count + $remove.Count + $mirrors.Count) -and -not $needNeoForge) {
    Complete-Release
    Write-Note "Nothing to change: the server already matches $PackName $($Release.version)."
    break
}

$running = Test-ServerRunning
if (-not $Yes) {
    $q = if ($running) { 'This stops the server, updates it, and starts it again. Go ahead?' } else { 'Update the server now?' }
    if (-not (Read-YesNo $q $true)) { Stop-Script 'Nothing was changed.' }
}

if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging -Recurse -Force }
New-Item -ItemType Directory -Path $staging | Out-Null
if ($get.Count) {
    Write-Step "Downloading $($get.Count) mod$(if ($get.Count -ne 1) { 's' })"
    $n = 0
    foreach ($m in $get) { $n++; Write-Note "[$n/$($get.Count)] $($m.Name)"; Get-CheckedFile $m.Url (Join-Path $staging $m.File) $m.Sha512 'SHA512' }
}
$java = $null
if ($needNeoForge) {
    $java = Find-Java ([int]$Release.server_java) ''
    if (-not $java) { Stop-Script "NeoForge needs Java $($Release.server_java) or newer, and none was found. Install it and run this again." }
    Write-Note "NeoForge $($NeoForge.version) installer"
    Get-CheckedFile $NeoForge.installer_url (Join-Path $staging 'neoforge-installer.jar') $NeoForge.installer_sha256 'SHA256'
}

if ($running) {
    if ($Cfg.CONSOLE_COMMAND -and $Cfg.WARN_SECONDS -gt 0) {
        if (Send-Console "say The server restarts in $($Cfg.WARN_SECONDS) seconds for an update.") {
            Write-Note "Warned the players; waiting $($Cfg.WARN_SECONDS) seconds."; Start-Sleep -Seconds $Cfg.WARN_SECONDS
        } else { Write-Warn "Couldn't send the warning to the server console (CONSOLE_COMMAND)." }
    }
    Stop-Server
}

$bk = Join-Path $Cfg.BACKUP_DIR "cosmiocraft-$(Get-Stamp)"
New-Item -ItemType Directory -Force -Path $bk | Out-Null
$manifest = Join-Path $bk 'manifest'
Write-Text $manifest "from=$(if ($oldVersion) { $oldVersion } else { 'none' })`nto=$($Release.version)`n"
function Add-Manifest([string]$Line) { Add-Content -LiteralPath $manifest -Value $Line -Encoding ASCII }
if (Test-Path -LiteralPath $statePath) { Copy-Item -LiteralPath $statePath -Destination (Join-Path $bk 'state') }
$level = Get-Property 'level-name'; if (-not $level) { $level = 'world' }
if ($Cfg.BACKUP_WORLD -eq 'yes' -and (Test-Path -LiteralPath (Join-Path $ServerDir $level)) -and -not $Install) {
    Write-Step 'Backing up the world'
    $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
    if (Test-Path -LiteralPath $tar) {
        & $tar -czf (Join-Path $bk 'world.tar.gz') -C $ServerDir $level
        if ($LASTEXITCODE -ne 0) { Stop-Script "Couldn't back up the world. Nothing was changed; start the server again." }
    } else { Compress-Archive -LiteralPath (Join-Path $ServerDir $level) -DestinationPath (Join-Path $bk 'world.zip') }
}

$applied = $false
try {
    Write-Step 'Updating'
    if ($needNeoForge) {
        New-Item -ItemType Directory -Force -Path (Join-Path $bk 'files') | Out-Null
        foreach ($f in 'run.sh', 'run.bat', 'user_jvm_args.txt') {
            $p = Join-Path $ServerDir $f
            if (Test-Path -LiteralPath $p) { Copy-Item -LiteralPath $p -Destination (Join-Path $bk "files\$f"); Add-Manifest "file=$f" }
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
        if ($nfCode -ne 0 -or -not (Test-Path -LiteralPath (Join-Path $ServerDir "libraries\net\neoforged\neoforge\$($NeoForge.version)\win_args.txt"))) {
            Get-Content -LiteralPath (Join-Path $staging 'neoforge.log') -Tail 20 | ForEach-Object { Write-Host "     $_" }
            throw "NeoForge didn't install (exit code $nfCode)."
        }
        Get-ChildItem -LiteralPath $ServerDir -File -Filter '*installer*.log' -ErrorAction SilentlyContinue | Remove-Item -Force
        Write-Note 'NeoForge installed.'
    }
    foreach ($f in $remove) {
        New-Item -ItemType Directory -Force -Path (Join-Path $bk 'mods') | Out-Null
        Move-Item -LiteralPath (Join-Path $modsDir $f) -Destination (Join-Path $bk "mods\$f") -Force; Add-Manifest "moved=$f"
    }
    foreach ($m in $get) {
        Move-Item -LiteralPath (Join-Path $staging $m.File) -Destination (Join-Path $modsDir $m.File) -Force; Add-Manifest "added=$($m.File)"
    }
    if ($get.Count + $remove.Count) { Write-Note "Mods: $($get.Count) added or replaced, $($remove.Count) taken out (kept in the backup)." }
    foreach ($path in $mirrors) {
        Add-Manifest "mirror=$path"
        $target = Join-Path $ServerDir $path
        if (Test-Path -LiteralPath $target) {
            $saved = Join-Path $bk "mirror\$path"
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $saved) | Out-Null
            Move-Item -LiteralPath $target -Destination $saved
        }
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
        Copy-Item -LiteralPath (Join-Path $ReleaseDir "pack\server-files\$path") -Destination $target -Recurse
        Write-Note "Replaced $path"
    }
    Complete-Release
    $applied = $true
} finally {
    if (-not $applied) {
        Write-Warn "Something went wrong part-way. Putting the old files back (what was replaced stays in $bk)."
        Restore-Backup $bk
        if ($running -and $Cfg.START_COMMAND) { $null = Start-AndWatch }
    }
}
$all = @(Get-Backups)
for ($i = 0; $i -lt $all.Count - $Cfg.KEEP_BACKUPS; $i++) { Remove-Item -LiteralPath $all[$i].FullName -Recurse -Force }

if (-not $running -and -not $StartAfter) { Write-Note "Done. The server wasn't running, so it wasn't started."; break }
if (-not $Cfg.START_COMMAND) {
    Write-Note 'Done. Start the server now (run.bat).'
    Write-Note "If it won't start, update.bat -Rollback puts the old files back."
    break
}
if (Start-AndWatch) {
    $null = Send-Console "say Updated to $PackName $($Release.version)."
    Write-Note "Done: $PackName $($Release.version). What was replaced is in $bk."
    break
}
Write-Warn 'Putting the previous files back.'
if (Test-ServerRunning) { Stop-Server }
Restore-Backup $bk
if (Start-AndWatch) { Write-Warn 'The previous version is running again.' } else { Write-Warn "The previous version didn't start either. Look at logs\latest.log." }
Stop-Script "The update to $($Release.version) didn't start, so it was undone. Its backup folder is $bk."

} while ($false) } catch {
    Write-Host ''
    Write-Host "STOPPED: $($_.Exception.Message)" -ForegroundColor Red
    $code = 1
} finally {
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $incoming) { Remove-Item -LiteralPath $incoming -Recurse -Force -ErrorAction SilentlyContinue }
    if (-not $HaveLock) { Remove-Item -LiteralPath $lock -Force -ErrorAction SilentlyContinue }
}
exit $code
