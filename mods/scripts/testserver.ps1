<#
.SYNOPSIS
    Runs this repository's mods on the local NeoForge test server, sends console commands through RCON, keeps the
    logs and stops the server.

.DESCRIPTION
    1. Installs the test server first if needed (setup-testserver.ps1).
    2. Builds the jars with Gradle (gradlew assemble), unless -SkipBuild.
    3. Empties the server's mods folder and copies in the built jars, plus any -Extras from the CosmioCraft pack's
       downloads folder, each checked against the SHA-512 in the pack's pack/mods.json. With FTB Quests among them,
       the quest book is built from pack/quests and put in place of the server's.
    4. Starts the server, waits for "Done", runs each -Commands entry through RCON and prints the answers.
    5. Waits -HoldSeconds (for example to join with gradlew :cosmiocraft:runClient), then stops the server.
    6. Copies the console output, latest.log, debug.log, any new crash report and the RCON answers into
       <Tools>\testserver-runs\<date-time>\ and prints the CosmioCraft log lines.

    Exit code 0 when the server started and stopped cleanly; 1 when it did not start, crashed or a command failed.
    Windows PowerShell 5.1 or later.

.PARAMETER Commands
    Console commands to run once the server is up, without the leading slash. Example: 'neoforge tps','list'.
    An entry such as 'wait 15' pauses that many seconds before the next command.

.PARAMETER Extras
    Mods from the pack to add, by their slug in pack/mods.json. Mods they require are added too, so 'ftb-quests'
    brings FTB Library, FTB Teams and Architectury API. Client-only mods are skipped.

.PARAMETER ServerSet
    Add every mod a CosmioCraft server runs: the entries of pack/mods.json that are included and not for players'
    games only. The pack's own two mods come from this repository's build. The server set needs the Java that
    pack/mods.json names for servers, which is newer than the JDK the mods are built with: pass -Java.

.PARAMETER Mods
    Which of this repository's mods to install. Default: both.

.PARAMETER SkipBuild
    Use the jars already in <mod>\build\libs.

.PARAMETER FreshWorld
    Delete the test world first, so the server makes a new one.

.PARAMETER Dashboard
    After the commands, try the server dashboard on the running server: tools/build-dashboard.py --live. It needs
    Python and a JDK 21 or newer; the one in -Tools is used.

.PARAMETER HoldSeconds
    Seconds to keep the server running after the commands. Default 0.

.PARAMETER TimeoutSeconds
    How long to wait for "Done". Default 600.

.PARAMETER Tools
    The tools folder. Default: COSMIOCRAFT_MODS_TOOLS, else cosmiocraft-mods-tools next to the pack repository.

.PARAMETER Pack
    The CosmioCraft pack repository, for -Extras. Default: COSMIOCRAFT_PACK, else the repository this mods folder
    is in.

.PARAMETER Java
    java.exe for the server. Default: <Tools>\jdk-21\bin\java.exe.

.EXAMPLE
    .\scripts\testserver.ps1

.EXAMPLE
    .\scripts\testserver.ps1 -Extras chunky,ftb-quests -Commands 'neoforge tps','chunky radius 64'

.EXAMPLE
    .\scripts\testserver.ps1 -SkipBuild -Mods cosmiocraft_server -FreshWorld

.EXAMPLE
    .\scripts\testserver.ps1 -Extras chunky,ftb-quests -Dashboard

.EXAMPLE
    .\scripts\testserver.ps1 -ServerSet -Java 'C:\Program Files\Java\jdk-25\bin\java.exe' -TimeoutSeconds 1500
#>
[CmdletBinding()]
param(
    [string[]]$Commands = @(),
    [string[]]$Extras = @(),
    [switch]$ServerSet,
    [string[]]$Mods = @('cosmiocraft_server', 'cosmiocraft'),
    [switch]$SkipBuild,
    [switch]$FreshWorld,
    [switch]$Dashboard,
    [int]$HoldSeconds = 0,
    [int]$TimeoutSeconds = 600,
    [string]$Tools,
    [string]$Pack,
    [string]$Java
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

. (Join-Path $PSScriptRoot 'testserver-common.ps1')

function Read-NewText {
    # Reads what was added to a file since the last call, while another process still writes to it.
    param([string]$Path, [ref]$Position)
    if (-not (Test-Path -LiteralPath $Path)) { return '' }
    $stream = [System.IO.File]::Open($Path, 'Open', 'Read', 'ReadWrite')
    try {
        if ($stream.Length -le $Position.Value) { return '' }
        [void]$stream.Seek($Position.Value, 'Begin')
        $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::UTF8)
        $text = $reader.ReadToEnd()
        $Position.Value = $stream.Length
        return $text
    } finally {
        $stream.Dispose()
    }
}

function Test-PortOpen {
    param([int]$Port)
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $result = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
        if ($result.AsyncWaitHandle.WaitOne(500) -and $client.Connected) { return $true }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

# The Java version a java.exe reports, as a number: 21 for "21.0.5", 8 for "1.8.0_402".
function Get-JavaMajor {
    param([string]$Path)
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { $text = (& $Path -version 2>&1 | Out-String) } finally { $ErrorActionPreference = $previous }
    if ($text -match 'version "1\.(\d+)') { return [int]$Matches[1] }
    if ($text -match 'version "(\d+)') { return [int]$Matches[1] }
    throw "$Path did not say which Java version it is."
}

$paths = Get-TestServerPaths -Tools $Tools -Java $Java -Pack $Pack
$server = $paths.Server
$propertiesFile = Join-Path $server 'server.properties'

if (-not (Test-Path -LiteralPath $paths.ArgsFile) -or -not (Test-Path -LiteralPath $propertiesFile) -or
    -not (Test-Path -LiteralPath (Join-Path $server 'eula.txt'))) {
    & (Join-Path $PSScriptRoot 'setup-testserver.ps1') -Tools $paths.Tools -Java $paths.Java
}

$gamePort = [int](Get-ServerProperty -Path $propertiesFile -Name 'server-port')
$rconPort = [int](Get-ServerProperty -Path $propertiesFile -Name 'rcon.port')
$rconPassword = Get-ServerProperty -Path $propertiesFile -Name 'rcon.password'
if ((Test-PortOpen -Port $gamePort) -or (Test-PortOpen -Port $rconPort)) {
    throw "Something already listens on 127.0.0.1:$gamePort or :$rconPort. Is the test server still running?"
}

if (-not $SkipBuild) {
    Write-Host 'Building the jars (gradlew assemble)'
    $previousJavaHome = $env:JAVA_HOME
    try {
        if (Test-Path -LiteralPath (Join-Path $paths.Jdk 'bin\java.exe')) { $env:JAVA_HOME = $paths.Jdk }
        & (Join-Path $paths.Repo 'gradlew.bat') -p $paths.Repo --console=plain --quiet assemble
        if ($LASTEXITCODE -ne 0) { throw 'The build failed.' }
    } finally {
        $env:JAVA_HOME = $previousJavaHome
    }
}

$modsFolder = Join-Path $server 'mods'
New-Item -ItemType Directory -Force -Path $modsFolder | Out-Null
Get-ChildItem -LiteralPath $modsFolder -Filter '*.jar' | Remove-Item -Force
$installed = New-Object System.Collections.Generic.List[string]

foreach ($mod in $Mods) {
    $version = Get-GradleProperty -Path (Join-Path $paths.Repo "$mod\gradle.properties") -Name 'mod_version'
    $jar = Join-Path $paths.Repo "$mod\build\libs\$mod-$version.jar"
    if (-not (Test-Path -LiteralPath $jar)) { throw "$jar does not exist; run without -SkipBuild." }
    Copy-Item -LiteralPath $jar -Destination $modsFolder
    $installed.Add((Split-Path -Leaf $jar))
}

if ($Extras.Count -gt 0 -or $ServerSet) {
    $manifestFile = Join-Path $paths.Pack 'pack\mods.json'
    if (-not (Test-Path -LiteralPath $manifestFile)) { throw "No $manifestFile; pass -Pack with the pack repository." }
    $manifest = Get-Content -LiteralPath $manifestFile -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($manifest.loader.version -ne $paths.NeoVersion) {
        Write-Warning "The pack pins NeoForge $($manifest.loader.version); this repository builds for $($paths.NeoVersion)."
    }
    $named = @()
    if ($ServerSet) {
        $needed = [int]$manifest.java.server
        $found = Get-JavaMajor -Path $paths.Java
        if ($found -lt $needed) {
            throw "The pack's server set needs Java $needed or newer, and $($paths.Java) is Java $found. Pass -Java."
        }
        # What the caller named is still warned about below; what the server set brings along is not.
        $named = @($Extras)
        $Extras = @($Extras) + @($manifest.mods |
            Where-Object { $_.status -eq 'included' -and $_.side -ne 'client' } | ForEach-Object { $_.slug })
    }
    $bySlug = @{}
    foreach ($entry in $manifest.mods) { $bySlug[$entry.slug] = $entry }
    $queue = New-Object System.Collections.Generic.Queue[string]
    foreach ($slug in $Extras) { $queue.Enqueue($slug) }
    $chosen = [ordered]@{}
    while ($queue.Count -gt 0) {
        $slug = $queue.Dequeue()
        if ($chosen.Contains($slug)) { continue }
        if (-not $bySlug.ContainsKey($slug)) { throw "pack/mods.json has no mod with the slug '$slug'." }
        $entry = $bySlug[$slug]
        $chosen[$slug] = $entry
        if ($entry.PSObject.Properties['requires']) {
            foreach ($required in @($entry.requires)) { if ($required) { $queue.Enqueue($required) } }
        }
    }
    foreach ($entry in $chosen.Values) {
        # With the server set, a library for players' games that a mod requires and the pack's own mods are every
        # run's case, not a mistake in the list of extras.
        $warn = -not $ServerSet -or ($named -contains $entry.slug)
        if ($entry.side -eq 'client') {
            if ($warn) { Write-Warning "$($entry.name) runs only in players' games; not added." }
            continue
        }
        if (@('cosmiocraft', 'cosmiocraft-server') -contains $entry.slug) {
            if ($warn) {
                Write-Warning "$($entry.name) comes from this repository's build (-Mods); the pack's copy is not added."
            }
            continue
        }
        $file = Join-Path $paths.Pack "downloads\$($entry.filename)"
        if (-not (Test-Path -LiteralPath $file)) { throw "$file is missing; the pack's tools download it." }
        $hash = (Get-FileHash -LiteralPath $file -Algorithm SHA512).Hash.ToLowerInvariant()
        if ($hash -ne $entry.sha512) { throw "$file does not match the SHA-512 in pack/mods.json." }
        Copy-Item -LiteralPath $file -Destination $modsFolder
        $installed.Add($entry.filename)
    }
    if ($chosen.Contains('ftb-quests')) {
        # The quest book of this checkout, as an update would put it there.
        & python (Join-Path $paths.Pack 'tools\build-quests.py')
        if ($LASTEXITCODE -ne 0) { throw 'The quest book was not built.' }
        $book = Join-Path $server 'config\ftbquests\quests'
        if (Test-Path -LiteralPath $book) { Remove-Item -LiteralPath $book -Recurse -Force }
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $book) | Out-Null
        Copy-Item -LiteralPath (Join-Path $paths.Pack 'dist\quests') -Destination $book -Recurse
    }
}
Write-Host ('Mods: ' + ($installed -join ', '))

if ($FreshWorld) {
    $levelName = Get-ServerProperty -Path $propertiesFile -Name 'level-name'
    if (-not $levelName) { $levelName = 'world' }
    $world = Join-Path $server $levelName
    if (Test-Path -LiteralPath $world) {
        Write-Host "Deleting the test world $world"
        Remove-Item -LiteralPath $world -Recurse -Force
    }
}

$runFolder = Join-Path $paths.Tools ('testserver-runs\' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Force -Path $runFolder | Out-Null
$consoleLog = Join-Path $runFolder 'console.log'
$consoleErrors = Join-Path $runFolder 'console-errors.log'
$rconLog = Join-Path $runFolder 'rcon.log'
New-Item -ItemType File -Force -Path $rconLog | Out-Null

$failures = New-Object System.Collections.Generic.List[string]
$started = Get-Date
$process = $null
$rcon = $null
try {
    $javaArguments = @('@user_jvm_args.txt', "@libraries/net/neoforged/neoforge/$($paths.NeoVersion)/win_args.txt", 'nogui')
    Write-Host "Starting the server on 127.0.0.1:$gamePort with $($paths.Java)"
    $process = Start-Process -FilePath $paths.Java -ArgumentList $javaArguments -WorkingDirectory $server `
        -RedirectStandardOutput $consoleLog -RedirectStandardError $consoleErrors -WindowStyle Hidden -PassThru
    $null = $process.Handle # keeps the exit code readable after the process ends

    $position = 0L
    $seen = New-Object System.Text.StringBuilder
    $done = $false
    $deadline = $started.AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        [void]$seen.Append((Read-NewText -Path $consoleLog -Position ([ref]$position)))
        if ($seen.ToString() -match 'Done \([^)]*\)! For help') { $done = $true; break }
        if ($process.HasExited) { break }
        Start-Sleep -Seconds 1
    }

    if (-not $done) {
        if ($process.HasExited) {
            $failures.Add("The server stopped before it finished starting (exit code $($process.ExitCode)).")
        } else {
            $failures.Add("The server did not finish starting within $TimeoutSeconds s.")
        }
    } else {
        $seconds = [int]((Get-Date) - $started).TotalSeconds
        Write-Host "Server started in about $seconds s."

        # RCON opens right after "Done".
        $rconDeadline = (Get-Date).AddSeconds(30)
        while (-not $rcon) {
            try {
                $rcon = Connect-Rcon -Port $rconPort -Password $rconPassword
            } catch {
                if ((Get-Date) -gt $rconDeadline) { throw }
                Start-Sleep -Milliseconds 500
            }
        }

        foreach ($command in $Commands) {
            $line = $command.Trim().TrimStart('/')
            if (-not $line) { continue }
            if ($line -match '^wait (\d+)$') {
                Start-Sleep -Seconds ([int]$Matches[1])
                continue
            }
            $answer = Invoke-RconCommand -Connection $rcon -Command $line
            $text = "> $line" + [Environment]::NewLine + $answer
            Add-Content -LiteralPath $rconLog -Value $text -Encoding UTF8
            Write-Host $text
            if ($answer -match '^(Unknown or incomplete command|Error executing)') {
                $failures.Add("The command '$line' failed.")
            }
        }

        if ($Dashboard) {
            $previousJavaHome = $env:JAVA_HOME
            $previousPreference = $ErrorActionPreference
            $ErrorActionPreference = 'Continue'
            try {
                if (Test-Path -LiteralPath (Join-Path $paths.Jdk 'bin\java.exe')) { $env:JAVA_HOME = $paths.Jdk }
                & python (Join-Path $paths.Pack 'tools\build-dashboard.py') --live $server 2>&1 |
                    ForEach-Object { "$_" } | Tee-Object -FilePath (Join-Path $runFolder 'dashboard.log') |
                    ForEach-Object { Write-Host $_ }
                if ($LASTEXITCODE -ne 0) { $failures.Add('The dashboard on the running server failed a check.') }
            } finally {
                $env:JAVA_HOME = $previousJavaHome
                $ErrorActionPreference = $previousPreference
            }
        }

        if ($HoldSeconds -gt 0) {
            Write-Host "Keeping the server running for $HoldSeconds s (127.0.0.1:$gamePort)."
            Start-Sleep -Seconds $HoldSeconds
        }
    }
} catch {
    $failures.Add("The script stopped: $($_.Exception.Message)")
} finally {
    if ($process -and -not $process.HasExited) {
        Write-Host 'Stopping the server'
        try {
            if (-not $rcon) { $rcon = Connect-Rcon -Port $rconPort -Password $rconPassword }
            [void](Invoke-RconCommand -Connection $rcon -Command 'stop')
        } catch {
            # The server closes RCON while it stops; that is expected.
        }
        if (-not $process.WaitForExit(120000)) {
            $failures.Add('The server did not stop within 120 s and was ended.')
            Stop-Process -Id $process.Id -Force
        }
    }
    Disconnect-Rcon -Connection $rcon
}

foreach ($name in @('latest.log', 'debug.log')) {
    $log = Join-Path $server "logs\$name"
    if ((Test-Path -LiteralPath $log) -and (Get-Item -LiteralPath $log).LastWriteTime -ge $started) {
        Copy-Item -LiteralPath $log -Destination $runFolder
    }
}
$crashFolder = Join-Path $server 'crash-reports'
if (Test-Path -LiteralPath $crashFolder) {
    foreach ($crash in Get-ChildItem -LiteralPath $crashFolder -File | Where-Object { $_.LastWriteTime -ge $started }) {
        Copy-Item -LiteralPath $crash.FullName -Destination $runFolder
        $failures.Add("Crash report: $($crash.Name)")
    }
}

$latest = Join-Path $runFolder 'latest.log'
if (Test-Path -LiteralPath $latest) {
    Write-Host ''
    Write-Host 'CosmioCraft lines in latest.log:'
    $ours = 'io\.github\.cosmiobeans|\((cosmiocraft|cosmiocraft_server)\)\s*$|Found mod file "cosmiocraft'
    Get-Content -LiteralPath $latest -Encoding UTF8 | Where-Object { $_ -match $ours } | ForEach-Object { Write-Host "  $_" }
    $errorCount = @(Get-Content -LiteralPath $latest -Encoding UTF8 | Where-Object { $_ -match '/ERROR\]' }).Count
    Write-Host "Error lines in latest.log: $errorCount"
}

Write-Host ''
Write-Host "Logs: $runFolder"
if ($failures.Count -gt 0) {
    foreach ($failure in $failures) { Write-Host "Problem: $failure" }
    exit 1
}
Write-Host 'The server started and stopped cleanly.'
exit 0
