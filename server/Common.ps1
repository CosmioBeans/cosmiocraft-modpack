# Helpers for server/update.ps1, uninstall.ps1 and dashboard.ps1, which load it first. Windows PowerShell 5.1 (built
# into Windows 10 and 11), plain ASCII (5.1 misreads UTF-8 scripts without a BOM), CRLF line endings. Nothing here asks
# for or stores a password.

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
# Started through cmd.exe from a PowerShell 7 window (update.bat and dashboard.bat are), Windows PowerShell inherits
# PowerShell 7's module folders and loads its modules instead of its own, which need .NET Core and can fail here.
# Windows PowerShell uses only its own folders, as it does when started any other way.
if ($PSVersionTable.PSEdition -ne 'Core') {
    $env:PSModulePath = (@($env:PSModulePath -split ';') |
        Where-Object { $_ -and $_ -notmatch '\\PowerShell\\|\\Microsoft\.PowerShell_' }) -join ';'
}

$Utf8 = New-Object System.Text.UTF8Encoding($false)

# ---------------------------------------------------------------- output and questions

# A step cyan, a warning yellow, a stop red, as in the bash scripts and the updater; no colors with NO_COLOR set
# (no-color.org).
function Write-Colored([string]$Text, [ConsoleColor]$Color) {
    if ($env:NO_COLOR) { Write-Host $Text } else { Write-Host $Text -ForegroundColor $Color }
}
function Write-Step([string]$Text) { Write-Host ''; Write-Colored "== $Text" Cyan }
function Write-Note([string]$Text) { Write-Host "   $Text" }
function Write-Warn([string]$Text) { Write-Colored "   ! $Text" Yellow }
function Stop-Script([string]$Text) {
    Write-Host ''
    Write-Colored "STOPPED: $Text" Red
    exit 1
}

# An error that nothing else handles stops the script like Stop-Script, naming where it happened, rather than with
# PowerShell's own error block. A trap holds only in the script that has it, so each one sets it after loading this
# file: trap { Stop-Unexpected $_ }
function Stop-Unexpected($Record) {
    $where = ''
    $info = $Record.InvocationInfo
    if ($info -and $info.ScriptName) { $where = " ($(Split-Path -Leaf $info.ScriptName) line $($info.ScriptLineNumber))" }
    Stop-Script "$($Record.Exception.Message)$where"
}

# The release's pack\release.json, which tools/build-release.py makes: the scripts in the repository have none.
function Read-Release([string]$ReleaseDir) {
    $path = Join-Path $ReleaseDir 'pack\release.json'
    if (-not (Test-Path -LiteralPath $path)) {
        Stop-Script "There's no $path. Run this from a release (the .zip on the pack's GitHub releases page), not from the repository."
    }
    return Read-Json $path
}

function Read-YesNo([string]$Question, [bool]$Default) {
    $hint = if ($Default) { '[Y/n]' } else { '[y/N]' }
    while ($true) {
        $answer = "$(Read-Host "$Question $hint")".Trim().ToLower()
        if ($answer -eq '') { return $Default }
        if ($answer -eq 'y' -or $answer -eq 'yes') { return $true }
        if ($answer -eq 'n' -or $answer -eq 'no') { return $false }
        Write-Warn "Answer y or n (Enter: $(if ($Default) { 'y' } else { 'n' }))."
    }
}

function Read-Number([string]$Question, [int]$Default, [int]$Min, [int]$Max) {
    $Default = [math]::Max($Min, [math]::Min($Max, $Default))
    while ($true) {
        $answer = "$(Read-Host "$Question [$Default]")".Trim()
        if ($answer -eq '') { return $Default }
        $n = 0
        if ([int]::TryParse($answer, [ref]$n) -and $n -ge $Min -and $n -le $Max) { return $n }
        Write-Warn "Type a whole number from $Min to $Max."
    }
}

# ---------------------------------------------------------------- files

function Read-Text([string]$Path) { [IO.File]::ReadAllText($Path, $Utf8) }   # also reads files with a BOM
function Write-Text([string]$Path, [string]$Text) { [IO.File]::WriteAllText($Path, $Text, $Utf8) }
function Read-Json([string]$Path) { Read-Text $Path | ConvertFrom-Json }

# A text file as a list of lines, remembering its line endings and its original text.
function Read-Lines([string]$Path) {
    $text = if (Test-Path -LiteralPath $Path) { Read-Text $Path } else { '' }
    $list = New-Object System.Collections.Generic.List[string]
    foreach ($l in ($text -split "`r?`n")) { $list.Add($l) }
    while ($list.Count -gt 0 -and $list[$list.Count - 1] -eq '') { $list.RemoveAt($list.Count - 1) }
    $nl = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
    return @{ Lines = $list; Nl = $nl; Orig = $text }
}

# Whether a program has the file open (opening it with no sharing fails then): the game keeps world\session.lock and
# logs\latest.log open while it runs, and the dashboard its copy of dashboard.jar.
function Test-FileInUse([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { return $false }
    try { $fs = [IO.File]::Open($Path, 'Open', 'Read', 'None'); $fs.Close(); return $false } catch { return $true }
}

# Makes a folder: false when it is there already (or can't be made).
function New-LockFolder([string]$Path) {
    try { New-Item -ItemType Directory -Path $Path -ErrorAction Stop | Out-Null; return $true } catch { return $false }
}
# The process id in the lock when that process has gone, else 0 (a running holder, or no pid: an installer).
function Get-StaleLockHolder([string]$Path) {
    $pidFile = Join-Path $Path 'pid'
    if (-not (Test-Path -LiteralPath $pidFile)) { return 0 }
    $lines = @(Get-Content -LiteralPath $pidFile -TotalCount 2 -ErrorAction SilentlyContinue)
    if ($lines.Count -eq 0) { return 0 }
    $old = [string]$lines[0] -replace '[^0-9]', ''
    $holder = 0
    if (-not [int]::TryParse($old, [ref]$holder)) { return 0 }
    $process = Get-Process -Id $holder -ErrorAction SilentlyContinue
    if (-not $process) { return $holder }
    # A process id names a process only until the machine restarts: after a power cut during an update another program
    # has that id. The updater writes the moment its process started under its id (start:<milliseconds since 1970>),
    # and a process that runs under the id but started at another moment is that other program. Without the line (a
    # script's lock), or where the start can't be read (another account's process), the id alone decides.
    if ($lines.Count -gt 1 -and [string]$lines[1] -match '^start:(\d+)$') {
        $written = [long]$Matches[1]
        try {
            $started = ([DateTimeOffset]$process.StartTime).ToUnixTimeMilliseconds()
            if ([Math]::Abs($started - $written) -gt 1000) { return $holder }
        } catch { }
    }
    return 0
}
# One install or update at a time: the folder cosmiocraft\lock, with this process's id in lock\pid so that the
# dashboard knows an update is at work. A lock whose process has gone (an update that was killed) is taken over; one
# without a pid (an older updater) stands. Only one taker at a time takes over: the one that makes lock.takeover
# beside it, which looks at the lock again once it has, as the updater and install.sh do (a lock.takeover older than
# a minute was left by a run that was killed). Returns whether the lock is now this process's.
function Enter-UpdateLock([string]$Path) {
    if (-not (New-LockFolder $Path)) {
        if ((Get-StaleLockHolder $Path) -eq 0) { return $false }
        $guard = "$Path.takeover"
        if (-not (New-LockFolder $guard)) {
            $item = Get-Item -LiteralPath $guard -ErrorAction SilentlyContinue
            if ($item -and $item.LastWriteTime -gt (Get-Date).AddMinutes(-1)) { return $false }
            Remove-Item -LiteralPath $guard -Force -ErrorAction SilentlyContinue
            if (-not (New-LockFolder $guard)) { return $false }
        }
        try {
            if (-not (New-LockFolder $Path)) {
                $holder = Get-StaleLockHolder $Path
                if ($holder -eq 0) { return $false }
                Write-Warn "Took over the lock of an update that was stopped part-way (process $holder is gone)."
                Exit-UpdateLock $Path
                if (-not (New-LockFolder $Path)) { return $false }
            }
        } finally { Remove-Item -LiteralPath $guard -Force -ErrorAction SilentlyContinue }
    }
    [IO.File]::WriteAllText((Join-Path $Path 'pid'), "$PID`n")
    return $true
}
function Exit-UpdateLock([string]$Path) {
    Remove-Item -LiteralPath (Join-Path $Path 'pid') -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
}

# Runs a program in this window, waits for it and returns its exit code. It doesn't wait for programs it leaves
# running, as Start-Process -Wait would: a server started that way would hold everything up until it stopped.
function Invoke-Program([string]$File, [string]$Arguments, [string]$WorkingDirectory) {
    $info = New-Object Diagnostics.ProcessStartInfo
    $info.FileName = $File
    $info.Arguments = $Arguments
    $info.UseShellExecute = $false
    if ($WorkingDirectory) { $info.WorkingDirectory = $WorkingDirectory }
    $p = [Diagnostics.Process]::Start($info)
    $p.WaitForExit()
    return $p.ExitCode
}

# Runs another of these scripts in this same window and returns its exit code. (A new powershell.exe rather than
# "&", so its output goes straight to the screen instead of into the caller's return value.)
function Invoke-PowerShellFile([string]$Script, [string[]]$Arguments) {
    $list = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (ConvertTo-Argument $Script))
    foreach ($a in @($Arguments)) { $list += ConvertTo-Argument $a }
    # Windows PowerShell's own path: under PowerShell 7, $PSHOME has no powershell.exe.
    return Invoke-Program (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') ($list -join ' ') ''
}

# Java's launcher reads its command line in the system's ANSI code page, so a character outside it (in a user name in
# another alphabet, for example) reaches Java as "?". Whether a text has none: it comes back the same from that code
# page.
function Test-AnsiText([string]$Text) {
    $ansi = [Text.Encoding]::Default
    return $ansi.GetString($ansi.GetBytes($Text)) -ceq $Text
}

# A path for Java's command line, for Java working in $Base: relative to $Base when it is inside it, which leaves out
# the characters of the folders above (a user name). A path elsewhere that Java can't be given stops the script.
function ConvertTo-JavaPath([string]$Path, [string]$Base) {
    if ($Path.StartsWith($Base + '\', [StringComparison]::OrdinalIgnoreCase)) { return $Path.Substring($Base.Length + 1) }
    if (-not (Test-AnsiText $Path)) {
        Stop-Script ("Java can't be given the path $Path on this PC: it has characters outside the code page Windows " +
            'uses for programs that are not Unicode (ANSI). Use a folder whose path has none.')
    }
    return $Path
}

# One argument for a command line, quoted by Windows' rules when needed: backslashes before a quote (or before the
# closing quote) are doubled and the quote is written \".
function ConvertTo-Argument([string]$Arg) {
    if ($Arg -ne '' -and $Arg -notmatch '[\s"]') { return $Arg }
    return '"' + (($Arg -replace '(\\*)"', '$1$1\"') -replace '(\\+)$', '$1$1') + '"'
}

# ---------------------------------------------------------------- Java

function Get-JavaMajor([string]$Java) {
    $ErrorActionPreference = 'Continue'   # java -version writes to stderr
    $text = (& $Java -version 2>&1 | Out-String)
    if ($text -match 'version "(\d+)(\.(\d+))?') {
        $major = [int]$Matches[1]
        if ($major -eq 1 -and $Matches[3]) { $major = [int]$Matches[3] }   # 1.8 -> 8
        return $major
    }
    return 0
}

# A java.exe of at least version $Min: the ones the launchers download for Minecraft, or one installed on the PC.
function Find-Java([int]$Min, [string]$MinecraftDir) {
    $found = New-Object System.Collections.Generic.List[string]
    if ($env:JAVA_HOME) { $found.Add((Join-Path $env:JAVA_HOME 'bin\java.exe')) }
    $onPath = Get-Command java.exe -ErrorAction SilentlyContinue
    if ($onPath) { $found.Add($onPath.Source) }
    $roots = @(
        (Join-Path $env:LOCALAPPDATA 'Packages\Microsoft.4297127D64EC6_8wekyb3d8bbwe\LocalCache\Local\runtime'),
        (Join-Path $env:APPDATA 'sklauncher')
    )
    if ($MinecraftDir) { $roots += (Join-Path $MinecraftDir 'runtime') }
    if (${env:ProgramFiles(x86)}) { $roots += (Join-Path ${env:ProgramFiles(x86)} 'Minecraft Launcher\runtime') }
    foreach ($vendor in 'Java', 'Eclipse Adoptium', 'Microsoft', 'Zulu', 'BellSoft', 'Amazon Corretto') { $roots += (Join-Path $env:ProgramFiles $vendor) }
    foreach ($root in $roots) {
        if (Test-Path -LiteralPath $root) {
            Get-ChildItem -LiteralPath $root -Recurse -Depth 6 -Filter java.exe -File -ErrorAction SilentlyContinue | ForEach-Object { $found.Add($_.FullName) }
        }
    }
    $best = $null; $bestMajor = 0
    foreach ($java in ($found | Select-Object -Unique)) {
        if (-not (Test-Path -LiteralPath $java)) { continue }
        $major = Get-JavaMajor $java
        if ($major -ge $Min -and $major -gt $bestMajor) { $best = $java; $bestMajor = $major }
    }
    return $best
}
