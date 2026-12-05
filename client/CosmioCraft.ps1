<#
The pack's menu for players: install and update the pack, extras, keys, low-end PC settings, a problem report,
a benchmark, installing a server, uninstalling. CosmioCraft.cmd starts it.

The first time it runs from a downloaded release it copies itself to %LOCALAPPDATA%\Programs\<pack name> and adds
itself to the Start menu. Each time it starts it asks GitHub whether there is a newer release, and offers to update
itself (and then the pack). What it remembers (the launcher and the game folder) is in %LOCALAPPDATA%\<pack name>.

  -Portable        run from where it is, without copying itself, and keep what it remembers in that folder's
                   data\ (for testing)
  -NoUpdateCheck   don't ask GitHub for a newer release
  -UpdatePack      start by updating the pack in the game (used right after the menu updated itself)
#>
[CmdletBinding()]
param(
    [switch]$Portable,
    [switch]$NoUpdateCheck,
    [switch]$UpdatePack,
    [string]$MinecraftDir = (Join-Path $env:APPDATA '.minecraft')
)
. (Join-Path $PSScriptRoot 'Common.ps1')
# The menu's window closes when it ends, so it waits for Enter before stopping on a problem.
function Stop-Script([string]$Text) {
    Write-Host ''
    Write-Host "STOPPED: $Text" -ForegroundColor Red
    $null = Read-Host 'Press Enter to close'
    exit 1
}
trap {
    Write-Host ''
    Write-Host "Something went wrong: $($_.Exception.Message)" -ForegroundColor Red
    $null = Read-Host 'Press Enter to close'
    exit 1
}
$Root = Split-Path -Parent $PSScriptRoot
$Release = Read-Json (Join-Path $Root 'pack\release.json')
$PackName = $Release.name
$InstallDir = Join-Path $env:LOCALAPPDATA "Programs\$PackName"
$DataDir = if ($Portable) { Join-Path $Root 'data' } else { Join-Path $env:LOCALAPPDATA $PackName }
$StatePath = Join-Path $DataDir 'state.json'
$Items = @('CosmioCraft.cmd', 'README.txt', 'KEYBINDS.txt', 'LICENSE.txt', 'client', 'server', 'pack')
try { $Host.UI.RawUI.WindowTitle = "$PackName $($Release.version)" } catch { }

function Read-State {
    if (Test-Path -LiteralPath $StatePath) { try { return Read-Json $StatePath } catch { } }
    return [pscustomobject]@{ launcher = ''; gameDir = ''; minecraftDir = $MinecraftDir }
}

function Wait-Key { $null = Read-Host 'Press Enter to go back to the menu' }

# Puts the release in folder $From into the install folder (keeping nothing of the old one) and adds the Start menu
# shortcut.
function Install-Tool([string]$From) {
    New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
    foreach ($item in $Items) {
        $target = Join-Path $InstallDir $item
        if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Recurse -Force }
        Copy-Item -LiteralPath (Join-Path $From $item) -Destination $target -Recurse
    }
    $programs = [Environment]::GetFolderPath('Programs')
    $shell = New-Object -ComObject WScript.Shell
    $link = $shell.CreateShortcut((Join-Path $programs "$PackName.lnk"))
    $link.TargetPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $link.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$InstallDir\client\CosmioCraft.ps1`""
    $link.WorkingDirectory = $InstallDir
    $link.Description = "${PackName}: install, update and set up the Minecraft mod pack"
    $icon = Join-Path $InstallDir 'pack\icon.ico'
    if (Test-Path -LiteralPath $icon) { $link.IconLocation = $icon }
    $link.Save()
}

function Restart-Installed([string[]]$Arguments) {
    exit (Invoke-PowerShellFile (Join-Path $InstallDir 'client\CosmioCraft.ps1') $Arguments)
}

# ---------------------------------------------------------------- copy to its own folder, then look for updates

$here = $Root.TrimEnd('\')
if (-not $Portable -and $here -ne $InstallDir) {
    $installed = Join-Path $InstallDir 'pack\release.json'
    $newer = $false
    if (Test-Path -LiteralPath $installed) { $newer = (Compare-Version (Read-Json $installed).version $Release.version) -gt 0 }
    if (-not $newer) {
        Write-Step "Setting up $PackName $($Release.version)"
        Install-Tool $here
        Write-Note "It's now in the Start menu as '$PackName': open it from there next time. (This downloaded folder"
        Write-Note 'can be deleted.)'
    }
    Restart-Installed @()
}

if (-not $NoUpdateCheck -and -not $Portable) {
    Write-Host "Looking for a newer $PackName..." -ForegroundColor DarkGray
    $latest = Get-PackRelease $Release.repository $PackName ''
    if (-not $latest) {
        Write-Host "Couldn't reach GitHub to look for updates; carrying on." -ForegroundColor DarkGray
    } elseif ((Compare-Version $latest.Version $Release.version) -gt 0) {
        Write-Step "$PackName $($latest.Version) is out (this is $($Release.version))"
        Write-Note "What changed: https://github.com/$($Release.repository)/releases/tag/$($latest.Tag)"
        if (Read-YesNo 'Update now?' $true) {
            $tmp = Join-Path $env:TEMP ('cosmiocraft-update-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
            New-Item -ItemType Directory -Path $tmp | Out-Null
            try {
                $zip = Join-Path $tmp 'release.zip'
                Get-CheckedFile $latest.Zip $zip $latest.ZipSha256 'SHA256'
                Expand-Archive -LiteralPath $zip -DestinationPath $tmp
                $new = Join-Path $tmp $PackName
                if (-not (Test-Path -LiteralPath (Join-Path $new 'client\CosmioCraft.ps1'))) { Stop-Script 'The download is not a release of this pack.' }
                Install-Tool $new
            } finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
            Write-Note "Updated to $($latest.Version)."
            Restart-Installed @('-NoUpdateCheck', '-UpdatePack')
        }
    }
}

# ---------------------------------------------------------------- the menu

function Show-Header {
    $state = Read-State
    $dir = Resolve-GameDir '' $MinecraftDir $state.gameDir
    if ($dir -and $dir -ne $state.gameDir) {   # remember the folder found (or picked), so the menu asks only once
        New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
        Save-Json $StatePath ([pscustomobject]@{ launcher = $state.launcher; gameDir = $dir; minecraftDir = $MinecraftDir })
    }
    Clear-Host
    Write-Host ''
    Write-Host "  $PackName $($Release.version)" -ForegroundColor Green -NoNewline
    Write-Host "   Minecraft $($Release.minecraft), NeoForge $($Release.neoforge.version)"
    if ($dir) {
        $packState = Join-Path $dir 'cosmiocraft-installer.json'
        $inGame = ''
        if (Test-Path -LiteralPath $packState) { $ps = Read-Json $packState; if ($ps.PSObject.Properties['version']) { $inGame = $ps.version } }
        Write-Host "  Game folder: $dir" -ForegroundColor DarkGray
        if (-not $inGame -or (Compare-Version $inGame $Release.version) -lt 0) {
            Write-Host "  The game has $(if ($inGame) { "pack $inGame" } else { 'an earlier version of the pack' }): choose 1 to update it to $($Release.version)." -ForegroundColor Yellow
        }
    } else {
        Write-Host '  Not installed in a game on this PC yet: choose 1.' -ForegroundColor DarkGray
    }
    return $dir
}

function Get-LauncherArgs {
    $state = Read-State
    $a = @('-MinecraftDir', $MinecraftDir, '-ToolState', $StatePath)
    if ($state.launcher) {
        $a += @('-Launcher', $state.launcher)
        if ($state.launcher -eq 'other' -and $state.gameDir) { $a += @('-GameDir', $state.gameDir) }
    }
    return $a
}

function Test-GameInstalled([string]$Dir) {
    if ($Dir) { return $true }
    Write-Warn 'Install the pack first (1).'
    Wait-Key
    return $false
}

function Install-RemoteServer {
    if (-not (Get-Command ssh.exe -ErrorAction SilentlyContinue)) {
        Write-Warn "Windows' SSH client isn't installed. Add it in Settings > System > Optional features > OpenSSH Client."
        return
    }
    Write-Note 'The Linux machine needs bash, curl or wget, tar, and Java 25 or newer. You sign in to it with your own'
    Write-Note 'SSH password or key; this tool never sees it. The installer then runs there and asks its questions here.'
    $target = "$(Read-Host 'The machine, as user@address (for example you@192.168.1.50)')".Trim()
    if ($target -notmatch '^[A-Za-z0-9._-]+@[A-Za-z0-9.:_-]+$') { Write-Warn 'That should look like user@address.'; return }
    $info = Get-PackRelease $Release.repository $PackName $Release.version
    if (-not $info -or -not $info.TarGzSha256) { Write-Warn "Couldn't get $PackName $($Release.version) from GitHub; check the internet connection."; return }
    # Runs in the remote user's shell. No double quotes in it: Windows PowerShell 5.1 passes them to ssh.exe badly.
    $remote = ('t=$(mktemp -d) || exit 1; cd $t && {{ curl -fsSL -o p.tgz {0} || wget -qO p.tgz {0}; }} && ' +
               'h=$(sha256sum p.tgz 2>/dev/null || shasum -a 256 p.tgz) && [ ${{h%% *}} = {1} ] && tar xzf p.tgz && ' +
               'bash ./{2}/server/install.sh; s=$?; cd /; rm -rf $t; exit $s') -f $info.TarGz, $info.TarGzSha256.ToLower(), $PackName
    & ssh.exe -t $target $remote
    if ($LASTEXITCODE -ne 0) { Write-Warn "The install on $target stopped (exit code $LASTEXITCODE); see above." }
}

if ($UpdatePack -and (Resolve-GameDir '' $MinecraftDir (Read-State).gameDir)) {
    Write-Step "Updating the pack in your game to $($Release.version)"
    $null = Invoke-PowerShellFile (Join-Path $PSScriptRoot 'Install-Pack.ps1') (Get-LauncherArgs)
    Wait-Key
}

while ($true) {
    $gameDir = Show-Header
    Write-Host ''
    Write-Host '  1  Install or update the pack'
    Write-Host '  2  Optional extras (shaders, distant terrain, more video settings)'
    Write-Host "  3  Reset keys to the pack's layout"
    Write-Host '  4  Settings for a low-end PC'
    Write-Host '  5  Open the game folder'
    Write-Host '  6  Make a problem report (the game crashes or won''t start)'
    Write-Host '  7  Benchmark: record how the game runs, for tuning'
    Write-Host '  8  Install a server'
    Write-Host '  9  Uninstall'
    Write-Host '  0  Exit'
    Write-Host ''
    $choice = "$(Read-Host 'Choose')".Trim()
    switch ($choice) {
        '1' { $null = Invoke-PowerShellFile (Join-Path $PSScriptRoot 'Install-Pack.ps1') (Get-LauncherArgs); Wait-Key }
        '2' { $null = Invoke-PowerShellFile (Join-Path $PSScriptRoot 'Install-Pack.ps1') ((Get-LauncherArgs) + '-ChooseExtras'); Wait-Key }
        '3' { if (Test-GameInstalled $gameDir) { $null = Invoke-PowerShellFile (Join-Path $PSScriptRoot 'Set-PackDefaults.ps1') @('-GameDir', $gameDir, '-ResetKeys'); Wait-Key } }
        '4' { if (Test-GameInstalled $gameDir) { $null = Invoke-PowerShellFile (Join-Path $PSScriptRoot 'Optimize-Game.ps1') @('-GameDir', $gameDir, '-MinecraftDir', $MinecraftDir); Wait-Key } }
        '5' { if (Test-GameInstalled $gameDir) { Start-Process explorer.exe -ArgumentList "`"$gameDir`"" } }
        '6' { if (Test-GameInstalled $gameDir) { $null = Invoke-PowerShellFile (Join-Path $PSScriptRoot 'New-ProblemReport.ps1') @('-GameDir', $gameDir, '-MinecraftDir', $MinecraftDir); Wait-Key } }
        '7' { if (Test-GameInstalled $gameDir) { $null = Invoke-PowerShellFile (Join-Path $PSScriptRoot 'Measure-Game.ps1') @('-GameDir', $gameDir, '-MinecraftDir', $MinecraftDir); Wait-Key } }
        '8' {
            $where = Read-Choice 'Where should the server run?' @('On this PC', 'On a Linux machine, over SSH', 'Back to the menu')
            if ($where -eq 1) { $null = Invoke-PowerShellFile (Join-Path $Root 'server\update.ps1') @('-Install') }
            elseif ($where -eq 2) { Install-RemoteServer }
            if ($where -ne 3) { Wait-Key }
        }
        '9' {
            $args9 = @('-MinecraftDir', $MinecraftDir, '-ToolDir', $(if ($Portable) { $Root } else { $InstallDir }), '-DataDir', $DataDir)
            if ($gameDir) { $args9 += @('-GameDir', $gameDir) }
            $code = Invoke-PowerShellFile (Join-Path $PSScriptRoot 'Uninstall-Pack.ps1') $args9
            if ($code -eq 2) { exit 0 }   # the tool removed itself
            Wait-Key
        }
        '0' { exit 0 }
        'q' { exit 0 }
        default { }
    }
}
