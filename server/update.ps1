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

The update itself is done by the dashboard's jar (java -jar dashboard.jar update), the same program on every system:
this script asks the install's questions, finds Java and runs it.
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
trap { Stop-Unexpected $_ }
$Release = Read-Release $ReleaseDir
$PackName = $Release.name
$NeoForge = $Release.neoforge
if ($Help) { (Get-Content -LiteralPath $PSCommandPath -TotalCount 13 | Select-Object -Skip 1) | ForEach-Object { Write-Host $_ }; exit 0 }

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

# How the server is started: start.bat, in a window of its own. (The installer of 1.2.1 and earlier wrote this with
# run.bat; the updater changes that one.)
function Get-StartCommand { "start `"$PackName server`" /D `"$ServerDir`" start.bat nogui" }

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
        if (-not (Read-YesNo 'Agree to the EULA?' $false)) { Stop-Script "A Minecraft server can't run without agreeing to the EULA. Nothing was installed." }
        $eula = $true
    }

    $memory = 0
    $jvmPath = Join-Path $ServerDir 'user_jvm_args.txt'
    if (-not ((Test-Path -LiteralPath $jvmPath) -and ((Read-Text $jvmPath) -match '(?m)^-Xmx'))) {
        $total = [int][math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)
        $suggest = [math]::Max(4, [math]::Min(10, $total - 4))
        Write-Step 'Memory'
        Write-Note "This PC has $total GB. The pack runs well with 6 to 8 GB for a few players; leave enough for Windows"
        Write-Note '(and for Minecraft itself, when it is also played on this PC).'
        $most = [math]::Max(2, $total - 2)
        $memory = Read-Number 'GB of memory for the server:' ([math]::Min($suggest, $most)) 2 $most
    }

    $whitelist = $false
    if (-not (Test-Path -LiteralPath (Join-Path $ServerDir 'server.properties'))) {
        Write-Step 'Who can join'
        Write-Note 'Bots scan the internet for Minecraft servers all day long. With the whitelist on, only players on it can'
        Write-Note 'join (typing whitelist add <name> in the server window adds one).'
        $whitelist = Read-YesNo 'Turn the whitelist on?' $true
    }

    Write-Step 'Starting and stopping'
    Write-Note 'The server runs in its own window, started with start.bat; typing stop there stops it. update.bat never'
    Write-Note 'stops it: an update downloaded while the server runs goes in at its next start.'
    $startNow = Read-YesNo 'Start the server when the install is done? (The first start makes the world: a few minutes.)' $true

    $dashboard = $false
    if (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'dashboard.jar')) {
        Write-Step 'The dashboard'
        Write-Note 'A web page for running the server from any computer or phone on the local network: what happened and who'
        Write-Note "couldn't get in, who's playing and where, letting players in, the console, backups and health. Its password"
        Write-Note 'is set afterwards. It talks to the game through RCON (port 25575), which this turns on with a long random'
        Write-Note 'password. Keep both ports closed to the internet.'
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
    Write-Note 'Remove it:     powershell -ExecutionPolicy Bypass -File cosmiocraft\release\server\uninstall.ps1, in that folder'
    Write-Note 'Operators:     op <player name>, typed in the server window'
    if ($whitelist) { Write-Note 'Whitelist:     on. Let players in by typing in the server window: whitelist add <name>' }
    if ($dashboard) {
        Write-Note 'Dashboard:     dashboard.bat password, then dashboard.bat, in that folder; then'
        Write-Note "               https://$($env:COMPUTERNAME.ToLower()):8443 (the browser warns about its certificate the first time;"
        Write-Note "               accept it for this address). RCON starts with the server's next start. Don't forward ports"
        Write-Note '               8443 or 25575 on the router.'
    }
    $port = Get-Property 'server-port'; if (-not $port) { $port = 25565 }
    Write-Note "Players connect on port $port (TCP); voice chat also needs UDP port 24454. When Windows asks whether Java"
    Write-Note 'may use the network, allow it. Players outside the home network need those ports forwarded on the router.'
}

# ---------------------------------------------------------------- update: the dashboard's jar

if ($Install -and -not $Apply) { Install-Server; exit 0 }
if (-not $ServerDir) { Stop-Script 'Run this through the update.bat in the server folder.' }
$ServerDir = (Resolve-Path -LiteralPath $ServerDir).ProviderPath.TrimEnd('\')
$Tool = Join-Path $ServerDir 'cosmiocraft'
if (-not (Test-Path -LiteralPath $Tool)) { Stop-Script "$ServerDir has no cosmiocraft folder. Install the server first." }
$jar = Join-Path $PSScriptRoot 'dashboard.jar'
if (-not (Test-Path -LiteralPath $jar)) {
    Stop-Script ("This copy of $PackName $($Release.version) has no dashboard.jar, which does the update (a development build " +
        'made without a JDK). Use a published release.')
}
$java = Find-Java ([int]$Release.server_java) ''
if (-not $java) {
    Stop-Script ("The updater runs on the server's Java ($($Release.server_java) or newer), and none was found. Install it (Eclipse " +
        "Temurin: https://adoptium.net/temurin/releases/?version=$($Release.server_java) - Windows, JRE, .msi), then run this again.")
}
# Java works in the server's cosmiocraft folder, not in the server folder: the updater tells the game's own process by
# the folder it runs in. The paths inside it are given relative to it (ConvertTo-JavaPath), so that a user name Java's
# launcher can't read is never on its command line.
$options = @('--server', '..', '--release', (ConvertTo-JavaPath $ReleaseDir $Tool))
if ($Check) { $options += '--check' }
if ($Yes) { $options += '--yes' }
if ($Version) { $options += @('--version', $Version) }
$fromPath = $null
if ($From) {
    if (-not (Test-Path -LiteralPath $From -PathType Leaf)) { Stop-Script "There's no file $From." }
    $fromPath = (Resolve-Path -LiteralPath $From).ProviderPath
}
if ($Rollback) { $options += '--rollback' }
if ($Apply) { $options += '--apply' }
if ($Install) { $options += '--install' }
if ($HaveLock) { $options += '--have-lock' }
if ($AtStart) { $options += '--at-start' }
if ($StartAfter) { $options += '--start-after' }

# Java keeps the jar it runs locked, and an update replaces this release's folder: the updater runs from a copy, in the
# cosmiocraft folder. A copy that an updater stopped part-way left there (its window closed) goes once a day old.
Get-ChildItem -LiteralPath $Tool -Directory -Filter 'updater-*' -ErrorAction SilentlyContinue |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-1) } |
    ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
$copy = Join-Path $Tool ('updater-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $copy | Out-Null
Copy-Item -LiteralPath $jar -Destination $copy
if ($fromPath) {
    # A release file whose path Java can't be given goes to the copy's folder first.
    if (-not (Test-AnsiText $fromPath)) {
        $name = if ($fromPath -match '\.zip$') { 'release.zip' } else { 'release.tar.gz' }
        Copy-Item -LiteralPath $fromPath -Destination (Join-Path $copy $name)
        $fromPath = Join-Path $copy $name
    }
    $options += @('--from', (ConvertTo-JavaPath $fromPath $Tool))
}
# On a console, the updater shows how far each download is on one line, with the console's width, and colors when the
# console shows them (it does once PowerShell has turned them on) and NO_COLOR isn't set (no-color.org).
$env:COSMIOCRAFT_TERMINAL = $null
$env:COSMIOCRAFT_COLOR = $null
try {
    if (-not [Console]::IsOutputRedirected) {
        $env:COSMIOCRAFT_TERMINAL = "$([Console]::WindowWidth)"
        if (-not $env:NO_COLOR -and $Host.UI.SupportsVirtualTerminal) { $env:COSMIOCRAFT_COLOR = '1' }
    }
} catch { $env:COSMIOCRAFT_TERMINAL = $null }
# The window says what runs in it while this does; its own title comes back at the end.
$windowTitle = $null
try { $windowTitle = $Host.UI.RawUI.WindowTitle; $Host.UI.RawUI.WindowTitle = "$PackName server (updater)" } catch { $windowTitle = $null }
$code = 1
try {
    $list = @('-Xmx256m', '-jar', (ConvertTo-Argument (ConvertTo-JavaPath (Join-Path $copy 'dashboard.jar') $Tool)), 'update') +
        @($options | ForEach-Object { ConvertTo-Argument $_ })
    $code = Invoke-Program $java ($list -join ' ') $Tool
} finally {
    if ($null -ne $windowTitle) { try { $Host.UI.RawUI.WindowTitle = $windowTitle } catch { $windowTitle = $null } }
    Remove-Item -LiteralPath $copy -Recurse -Force -ErrorAction SilentlyContinue
}
exit $code
