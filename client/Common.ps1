# Helpers shared by the CosmioCraft scripts. Each script loads it first:  . (Join-Path $PSScriptRoot 'Common.ps1')
# Rules for every script here: Windows PowerShell 5.1 (built into Windows 10 and 11), plain ASCII (5.1 misreads
# UTF-8 scripts without a BOM), CRLF line endings. Nothing here asks for or stores a password.

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # Invoke-WebRequest is very slow with its progress bar on
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
try { Remove-TypeData System.Array -ErrorAction Stop } catch { }   # keeps ConvertTo-Json from mangling arrays

$Utf8 = New-Object System.Text.UTF8Encoding($false)
$UserAgent = 'cosmiocraft-tool'
# The only sites anything is downloaded from: GitHub (the pack's own releases) and the mods' and NeoForge's hosts.
$AllowedHosts = @('github.com', 'api.github.com', 'cdn.modrinth.com', 'maven.neoforged.net', 'maven.ftb.dev')
# Names of keys that only this pack's mods write into options.txt: a game folder whose options.txt has several of
# them is one where the pack has been played.
$PackMarkers = @('key_key.pingwheel.', 'key_gui.xaero_pac_', 'key_key.sophisticatedbackpacks.', 'key_key.cataclysm.',
                 'key_key.simplyswords.', 'key_key.deeperdarker.', 'key_key.aether.')

# ---------------------------------------------------------------- output and questions

function Write-Step([string]$Text) { Write-Host ''; Write-Host "== $Text" -ForegroundColor Cyan }
function Write-Note([string]$Text) { Write-Host "   $Text" }
function Write-Warn([string]$Text) { Write-Host "   ! $Text" -ForegroundColor Yellow }
function Stop-Script([string]$Text) {
    Write-Host ''
    Write-Host "STOPPED: $Text" -ForegroundColor Red
    exit 1
}

function Read-Choice([string]$Question, [string[]]$Options) {
    Write-Host ''
    Write-Host $Question -ForegroundColor Cyan
    for ($i = 0; $i -lt $Options.Count; $i++) { Write-Host ('  {0}) {1}' -f ($i + 1), $Options[$i]) }
    while ($true) {
        $answer = Read-Host "Type a number from 1 to $($Options.Count)"
        $n = 0
        if ([int]::TryParse("$answer".Trim(), [ref]$n) -and $n -ge 1 -and $n -le $Options.Count) { return $n }
    }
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

function Select-Folder([string]$Description) {
    try {
        Add-Type -AssemblyName System.Windows.Forms
        $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
        $dialog.Description = $Description
        $owner = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true }   # else it can open behind this window
        try { $ok = $dialog.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK } finally { $owner.Dispose() }
        if ($ok) { return $dialog.SelectedPath }
        return $null
    } catch {
        $typed = "$(Read-Host 'Paste the folder path')".Trim().Trim('"').Trim()
        if ($typed.Length -gt 3) { $typed = $typed.TrimEnd('\', '/') }
        return $typed
    }
}

# ---------------------------------------------------------------- files

function Read-Text([string]$Path) { [IO.File]::ReadAllText($Path, $Utf8) }   # also reads files with a BOM
function Write-Text([string]$Path, [string]$Text) { [IO.File]::WriteAllText($Path, $Text, $Utf8) }
function Read-Json([string]$Path) { Read-Text $Path | ConvertFrom-Json }
function Save-Json([string]$Path, $Data) { Write-Text $Path ($Data | ConvertTo-Json -Depth 32) }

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
function Get-CheckedFile([string]$Url, [string]$Dest, [string]$Hash, [string]$Algorithm, [switch]$NoStop) {
    $uri = [Uri]$Url
    if ($uri.Scheme -ne 'https' -or $AllowedHosts -notcontains $uri.Host) {
        if ($NoStop) { Write-Warn "Refusing to download from $Url (not an allowed site)."; return $false }
        Stop-Script "Refusing to download from $Url (not an allowed site)."
    }
    $problem = ''
    for ($try = 1; $try -le 3; $try++) {
        try {
            Invoke-WebRequest -Uri $Url -OutFile $Dest -UseBasicParsing -UserAgent $UserAgent -TimeoutSec 300
            if (Test-FileHash $Dest $Hash $Algorithm) { if ($NoStop) { return $true }; return }
            $problem = "the file doesn't match its $Algorithm checksum"
        } catch {
            $problem = $_.Exception.Message
        }
        if (Test-Path -LiteralPath $Dest) { Remove-Item -LiteralPath $Dest -Force }
        Start-Sleep -Seconds (2 * $try)
    }
    if ($NoStop) { Write-Warn "Couldn't download $Url ($problem)."; return $false }
    Stop-Script "Couldn't download $Url ($problem). Nothing was changed. Check the internet connection and run this again."
}

# Login details a log or crash file can hold: the values after --accessToken, --uuid, --xuid and --clientId (as on a
# command line or in a [--name, value, ...] list) and any accessToken: / "accessToken": / accessToken= value.
function Hide-Secrets([string]$Text) {
    $Text = [regex]::Replace($Text, '(?i)(--(?:accessToken|uuid|xuid|clientId)["'']?[\s,=:"'']+)[^\s,\]"'']+', '${1}<hidden>')
    return [regex]::Replace($Text, '(?i)(["'']?access_?token["'']?\s*[:=]\s*["'']?)[^\s,}\]"'']+', '${1}<hidden>')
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

function Compare-Version([string]$A, [string]$B) {   # -1, 0 or 1; "dev" builds count as older than any release
    $va = $null; $vb = $null
    $okA = [Version]::TryParse(($A -replace '[-+].*$', ''), [ref]$va)
    $okB = [Version]::TryParse(($B -replace '[-+].*$', ''), [ref]$vb)
    if (-not $okA -and -not $okB) { return 0 }
    if (-not $okA) { return -1 }
    if (-not $okB) { return 1 }
    return $va.CompareTo($vb)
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

# ---------------------------------------------------------------- the game

# The Javas running the game: a Minecraft window, or the game's graphics libraries (LWJGL, GLFW) loaded, which a server
# never loads. (A server started without nogui has a window called "Minecraft server".) The game's command line is
# never read: it holds the player's login token.
function Get-GameJava {
    @(Get-Process -Name java, javaw -ErrorAction SilentlyContinue | Where-Object {
        if ($_.MainWindowTitle -match '(?i)minecraft' -and $_.MainWindowTitle -notmatch '(?i)^minecraft server$') { return $true }
        try { return @($_.Modules | Where-Object { $_.ModuleName -match '(?i)^(lwjgl|glfw)' }).Count -gt 0 } catch { return $false }
    })
}
function Test-GameOpen { return @(Get-GameJava).Count -gt 0 }

# The game, or a launcher that could start it or rewrite its settings. SKlauncher is a Java program: found by its
# window, its Java's folder, or (for one hidden in the system tray) the words in its command line. Only the Javas
# that aren't the game are looked at, and only a yes/no is kept.
function Test-LauncherOpen {
    if (Test-GameOpen) { return $true }
    if (@(Get-Process -ErrorAction SilentlyContinue | Where-Object { @('MinecraftLauncher', 'Minecraft', 'SKlauncher') -contains $_.ProcessName }).Count) { return $true }
    $javas = @(Get-Process -Name java, javaw -ErrorAction SilentlyContinue)
    foreach ($p in $javas) {
        $path = ''; try { $path = [string]$p.Path } catch { }
        if ("$($p.MainWindowTitle) $path" -match '(?i)sklauncher') { return $true }
    }
    if (-not $javas.Count) { return $false }
    $hits = @(Get-CimInstance Win32_Process -Filter "Name='java.exe' OR Name='javaw.exe'" -Property ProcessId, CommandLine -ErrorAction SilentlyContinue |
        ForEach-Object { [bool]("$($_.CommandLine)" -match '(?i)sklauncher') })
    return $hits -contains $true
}

function Wait-GameClosed([switch]$Launchers) {
    while ($true) {
        $open = if ($Launchers) { Test-LauncherOpen } else { Test-GameOpen }
        if (-not $open) { return }
        if ($Launchers) { Write-Warn 'Minecraft or a launcher is still open. Close the game and the launcher completely (check the system tray too).' }
        else { Write-Warn 'Minecraft is still running. Quit the game first: it saves its own settings over the new ones.' }
        if ("$(Read-Host 'Press Enter once they are closed (or type skip if they really are)')".Trim() -eq 'skip') { return }
    }
}

function Test-PackOptions([string]$Dir) {
    $opt = Join-Path $Dir 'options.txt'
    if (-not (Test-Path -LiteralPath $opt -PathType Leaf)) { return $false }
    $text = Read-Text $opt
    return @($PackMarkers | Where-Object { $text.Contains($_) }).Count -ge 4
}

# Every folder on this PC where the pack has been played: the installer's folder, every launcher installation's
# game folder (SKlauncher can run one from another folder, or from .minecraft itself), and the usual instance folders.
function Find-GameDirs([string]$MinecraftDir) {
    $try = @($MinecraftDir, (Join-Path $MinecraftDir 'instances\CosmioCraft'))
    foreach ($f in 'launcher_profiles.json', 'launcher_profiles_microsoft_store.json') {
        $path = Join-Path $MinecraftDir $f
        if (-not (Test-Path -LiteralPath $path)) { continue }
        try { $data = Read-Json $path } catch { continue }
        if (-not $data.PSObject.Properties['profiles']) { continue }
        foreach ($p in $data.profiles.PSObject.Properties) {
            if ($p.Value -and $p.Value.PSObject.Properties['gameDir'] -and $p.Value.gameDir) { $try += [string]$p.Value.gameDir }
        }
    }
    foreach ($root in @($MinecraftDir, (Join-Path $MinecraftDir 'instances'), (Join-Path $env:USERPROFILE 'curseforge\minecraft\Instances'),
                        (Join-Path $env:APPDATA 'ModrinthApp\profiles'))) {
        if (Test-Path -LiteralPath $root) { $try += @(Get-ChildItem -LiteralPath $root -Directory -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) }
    }
    $prism = Join-Path $env:APPDATA 'PrismLauncher\instances'
    if (Test-Path -LiteralPath $prism) {
        foreach ($d in Get-ChildItem -LiteralPath $prism -Directory) { $try += (Join-Path $d.FullName 'minecraft'), (Join-Path $d.FullName '.minecraft') }
    }
    $found = @()
    foreach ($d in $try) {
        try {
            if (-not (Test-PackOptions $d)) { continue }
            $full = Get-FullPath $d
            if ($found -notcontains $full) { $found += $full }
        } catch { }   # a launcher entry pointing at a folder that's gone or unreadable
    }
    return $found
}

# A folder's full path as Windows writes it: no "Microsoft.PowerShell.Core\FileSystem::" in front of a \\server path,
# no \ at the end (except for a drive, D:\).
function Get-FullPath([string]$Path) {
    $full = (Resolve-Path -LiteralPath $Path).ProviderPath
    if ($full.Length -gt 3) { $full = $full.TrimEnd('\') }
    return $full
}

# The game folder to work on: the one given, the one the pack was installed into, the only one found, or the
# player's pick. Returns $null if there is none.
function Resolve-GameDir([string]$GameDir, [string]$MinecraftDir, [string]$Known) {
    if ($GameDir) {
        $dir = Get-FullPath $GameDir
        if ((Split-Path -Leaf $dir) -eq 'mods') { $dir = Split-Path -Parent $dir }
        return $dir
    }
    if ($Known -and (Test-Path -LiteralPath (Join-Path $Known 'mods'))) { return $Known }
    $found = @(Find-GameDirs $MinecraftDir)
    if ($found.Count -eq 1) { return $found[0] }
    if ($found.Count -gt 1) {
        $n = Read-Choice 'The pack has been played from more than one folder on this PC. Which one do you play from now?' $found
        return $found[$n - 1]
    }
    return $null
}
