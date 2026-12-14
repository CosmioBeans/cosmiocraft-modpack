# Helpers for server/update.ps1, which loads it first. Windows PowerShell 5.1 (built into Windows 10 and 11), plain
# ASCII (5.1 misreads UTF-8 scripts without a BOM), CRLF line endings. Nothing here asks for or stores a password.

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # Invoke-WebRequest is very slow with its progress bar on
# Started through cmd.exe from a PowerShell 7 window (update.bat and dashboard.bat are), Windows PowerShell inherits
# PowerShell 7's module folders and loads its modules instead of its own; PowerShell 7's Expand-Archive needs .NET Core
# and fails here. Windows PowerShell uses only its own folders, as it does when started any other way.
if ($PSVersionTable.PSEdition -ne 'Core') {
    $env:PSModulePath = (@($env:PSModulePath -split ';') |
        Where-Object { $_ -and $_ -notmatch '\\PowerShell\\|\\Microsoft\.PowerShell_' }) -join ';'
}
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
try { Remove-TypeData System.Array -ErrorAction Stop } catch { }   # keeps ConvertTo-Json from mangling arrays

$Utf8 = New-Object System.Text.UTF8Encoding($false)
$UserAgent = 'cosmiocraft-tool'
# The only sites anything is downloaded from: GitHub (the pack's own releases) and the mods' and NeoForge's hosts.
$AllowedHosts = @('github.com', 'api.github.com', 'cdn.modrinth.com', 'maven.neoforged.net', 'maven.ftb.dev')
# The pack's repository (OWNER/NAME, from release.json; update.ps1 sets it). On github.com only its release files are
# downloaded: the release itself and the pack's own mods.
$PackRepository = ''

# ---------------------------------------------------------------- output and questions

function Write-Step([string]$Text) { Write-Host ''; Write-Host "== $Text" -ForegroundColor Cyan }
function Write-Note([string]$Text) { Write-Host "   $Text" }
function Write-Warn([string]$Text) { Write-Host "   ! $Text" -ForegroundColor Yellow }
function Stop-Script([string]$Text) {
    Write-Host ''
    Write-Host "STOPPED: $Text" -ForegroundColor Red
    exit 1
}

function Read-YesNo([string]$Question, [bool]$Default) {
    $hint = if ($Default) { '[Y/n]' } else { '[y/N]' }
    while ($true) {
        $answer = "$(Read-Host "$Question $hint")".Trim().ToLower()
        if ($answer -eq '') { return $Default }
        if ($answer -eq 'y' -or $answer -eq 'yes') { return $true }
        if ($answer -eq 'n' -or $answer -eq 'no') { return $false }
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
function Save-Lines([string]$Path, $File) { Write-Text $Path (($File.Lines -join $File.Nl) + $File.Nl) }

function Get-Stamp { Get-Date -Format 'yyyy-MM-dd_HH-mm-ss' }

# One install or update at a time: the folder cosmiocraft\lock, with this process's id in lock\pid so that the
# dashboard knows an update is at work. A lock whose process has gone (an update that was killed) is taken over; one
# without a pid (an older updater) stands. Returns whether the lock is now this process's.
function Enter-UpdateLock([string]$Path) {
    try { New-Item -ItemType Directory -Path $Path -ErrorAction Stop | Out-Null }
    catch {
        $pidFile = Join-Path $Path 'pid'
        if (-not (Test-Path -LiteralPath $pidFile)) { return $false }
        $old = [string](Get-Content -LiteralPath $pidFile -TotalCount 1) -replace '[^0-9]', ''
        $holder = 0
        if (-not [int]::TryParse($old, [ref]$holder)) { return $false }
        if (Get-Process -Id $holder -ErrorAction SilentlyContinue) { return $false }
        Write-Warn "Took over the lock of an update that was stopped part-way (process $holder is gone)."
        Exit-UpdateLock $Path
        try { New-Item -ItemType Directory -Path $Path -ErrorAction Stop | Out-Null } catch { return $false }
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
    return Invoke-Program (Join-Path $PSHOME 'powershell.exe') ($list -join ' ') ''
}

# One argument for a command line, quoted by Windows' rules when needed: backslashes before a quote (or before the
# closing quote) are doubled and the quote is written \".
function ConvertTo-Argument([string]$Arg) {
    if ($Arg -ne '' -and $Arg -notmatch '[\s"]') { return $Arg }
    return '"' + (($Arg -replace '(\\*)"', '$1$1\"') -replace '(\\+)$', '$1$1') + '"'
}

# ---------------------------------------------------------------- downloads

function Test-FileHash([string]$Path, [string]$Expected, [string]$Algorithm) {
    (Get-FileHash -LiteralPath $Path -Algorithm $Algorithm).Hash -eq $Expected   # -eq ignores case
}

# Downloads $Url to $Dest and checks it against $Hash; tries 3 times, then stops the script. With -NoStop it returns
# $true or $false instead (after a warning).
function Test-AllowedUrl([string]$Url) {
    $uri = $null
    if (-not [Uri]::TryCreate($Url, [UriKind]::Absolute, [ref]$uri)) { return $false }
    if ($uri.Scheme -ne 'https' -or $AllowedHosts -notcontains $uri.Host) { return $false }
    if ($uri.Host -ne 'github.com') { return $true }
    $pattern = '^/' + [regex]::Escape($PackRepository) + '/releases/download/[^/]+/[^/]+$'
    return ($PackRepository -ne '' -and $uri.Query -eq '' -and $uri.Fragment -eq '' -and $uri.AbsolutePath -match $pattern)
}

function Get-CheckedFile([string]$Url, [string]$Dest, [string]$Hash, [string]$Algorithm, [switch]$NoStop) {
    if (-not (Test-AllowedUrl $Url)) {
        if ($NoStop) { Write-Warn "Refusing to download from $Url (not an allowed site)."; return $false }
        Stop-Script "Refusing to download from $Url (not an allowed site)."
    }
    # Invoke-WebRequest -OutFile reads [ and ] as wildcards, and some mods' file names have them, so the download goes to
    # a plain name beside $Dest and is moved to $Dest once its checksum matches.
    $partName = 'download-' + [Guid]::NewGuid().ToString('N').Substring(0, 8) + '.part'
    $part = Join-Path ([IO.Path]::GetDirectoryName($Dest)) $partName
    $problem = ''
    for ($try = 1; $try -le 3; $try++) {
        try {
            Invoke-WebRequest -Uri $Url -OutFile $part -UseBasicParsing -UserAgent $UserAgent -TimeoutSec 300
            if (Test-FileHash $part $Hash $Algorithm) {
                Move-Item -LiteralPath $part -Destination $Dest -Force
                if ($NoStop) { return $true }; return
            }
            $problem = "the file doesn't match its $Algorithm checksum"
        } catch {
            $problem = $_.Exception.Message
        }
        if (Test-Path -LiteralPath $part) { Remove-Item -LiteralPath $part -Force }
        Start-Sleep -Seconds (2 * $try)
    }
    if ($NoStop) { Write-Warn "Couldn't download $Url ($problem)."; return $false }
    Stop-Script "Couldn't download $Url ($problem). Nothing was changed. Check the internet connection and run this again."
}

# The pack's newest release on GitHub (or the one asked for): version, the zip's address and its SHA-256.
# Returns $null when GitHub can't be reached.
function Get-PackRelease([string]$Repository, [string]$PackName, [string]$Version) {
    try {
        if ($Version) { $tag = 'v' + $Version.TrimStart('v') }
        else {
            $api = "https://api.github.com/repos/$Repository/releases/latest"
            $tag = (Invoke-RestMethod -Uri $api -UseBasicParsing -UserAgent $UserAgent -TimeoutSec 15).tag_name
        }
        $ver = $tag.TrimStart('v')
        $base = "https://github.com/$Repository/releases/download/$tag"
        $sums = (Invoke-WebRequest -Uri "$base/SHA256SUMS" -UseBasicParsing -UserAgent $UserAgent -TimeoutSec 30).Content
        if ($sums -is [byte[]]) { $sums = [Text.Encoding]::ASCII.GetString($sums) }
        $zip = "$PackName-$ver.zip"; $tgz = "$PackName-$ver.tar.gz"
        $info = [pscustomobject]@{ Version = $ver; Tag = $tag; Zip = "$base/$zip"; ZipSha256 = $null; TarGz = "$base/$tgz"; TarGzSha256 = $null }
        foreach ($line in ($sums -split "`r?`n")) {
            if ($line -match '^([0-9a-fA-F]{64})\s+\*?(.+)$') {
                if ($Matches[2] -eq $zip) { $info.ZipSha256 = $Matches[1] }
                if ($Matches[2] -eq $tgz) { $info.TarGzSha256 = $Matches[1] }
            }
        }
        if (-not $info.ZipSha256) { return $null }
        return $info
    } catch {
        return $null
    }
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
