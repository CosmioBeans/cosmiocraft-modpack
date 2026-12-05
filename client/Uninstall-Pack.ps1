<#
Takes the pack off this PC, asking before each step:
  1. the pack's installation in the Minecraft Launcher or SKlauncher;
  2. the game folder the installer made (mods, settings, single-player worlds), to the Recycle Bin. Worlds and
     screenshots can be kept: they are moved to Documents\<pack name> (kept) first;
  3. this menu: its folder, its settings and its Start menu shortcut.
Minecraft, other installations and NeoForge (other packs may use it) are left alone. For another launcher's
instance it only moves the pack's mods out; the instance itself is deleted in that launcher.
The menu runs it; exit code 2 means the menu removed itself.
#>
[CmdletBinding()]
param(
    [string]$GameDir,
    [string]$MinecraftDir = (Join-Path $env:APPDATA '.minecraft'),
    [Parameter(Mandatory = $true)] [string]$ToolDir,
    [Parameter(Mandatory = $true)] [string]$DataDir
)
. (Join-Path $PSScriptRoot 'Common.ps1')
Add-Type -AssemblyName Microsoft.VisualBasic
$PackName = (Read-Json (Join-Path (Split-Path -Parent $PSScriptRoot) 'pack\release.json')).name
$ProfileKey = 'cosmiocraft'

function Send-ToRecycleBin([string]$Path) {
    if (Test-Path -LiteralPath $Path -PathType Container) {
        [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($Path, 'OnlyErrorDialogs', 'SendToRecycleBin')
    } else {
        [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($Path, 'OnlyErrorDialogs', 'SendToRecycleBin')
    }
}

Write-Step "Uninstall $PackName"
Wait-GameClosed -Launchers
$did = @()

# 1. The launcher's installation. A copy of the launcher's file goes into the game folder's backups first.
foreach ($f in 'launcher_profiles.json', 'launcher_profiles_microsoft_store.json') {
    $path = Join-Path $MinecraftDir $f
    if (-not (Test-Path -LiteralPath $path)) { continue }
    $data = Read-Json $path
    if (-not ($data.PSObject.Properties['profiles'] -and $data.profiles.PSObject.Properties[$ProfileKey])) { continue }
    if (-not (Read-YesNo "Remove the '$PackName' installation from the launcher?" $true)) { break }
    if ($GameDir -and (Test-Path -LiteralPath $GameDir)) {
        $copy = Join-Path $GameDir 'backups'
        New-Item -ItemType Directory -Force -Path $copy | Out-Null
        Copy-Item -LiteralPath $path -Destination (Join-Path $copy "$f-before-uninstall")
    }
    $data.profiles.PSObject.Properties.Remove($ProfileKey)
    Save-Json $path $data
    $did += "Removed the '$PackName' installation from the launcher."
}

# 2. The game folder.
$ownFolder = $GameDir -and ($GameDir.TrimEnd('\') -eq (Join-Path $MinecraftDir "instances\$PackName").TrimEnd('\'))
if ($GameDir -and (Test-Path -LiteralPath $GameDir)) {
    if ($ownFolder) {
        Write-Note "Game folder: $GameDir"
        Write-Note '(the mods, your settings, and any single-player worlds made with the pack)'
        if (Read-YesNo 'Move the game folder to the Recycle Bin?' $true) {
            $keep = @(@('saves', 'screenshots') | Where-Object { (Test-Path -LiteralPath (Join-Path $GameDir $_)) -and @(Get-ChildItem -LiteralPath (Join-Path $GameDir $_)).Count })
            if ($keep.Count -and (Read-YesNo "Keep your single-player worlds and screenshots? (They go to Documents\$PackName (kept).)" $true)) {
                $kept = Join-Path ([Environment]::GetFolderPath('MyDocuments')) "$PackName (kept)"
                New-Item -ItemType Directory -Force -Path $kept | Out-Null
                foreach ($k in $keep) {
                    $to = Join-Path $kept $k
                    if (Test-Path -LiteralPath $to) { $to = Join-Path $kept "$k-$(Get-Stamp)" }
                    Move-Item -LiteralPath (Join-Path $GameDir $k) -Destination $to
                }
                $did += "Kept your worlds and screenshots in $kept"
            }
            Send-ToRecycleBin $GameDir
            $did += 'Moved the game folder to the Recycle Bin.'
        }
    } else {
        $state = Join-Path $GameDir 'cosmiocraft-installer.json'
        Write-Note "The pack is in $GameDir, which belongs to another launcher (or to Minecraft itself)."
        if ((Test-Path -LiteralPath $state) -and (Read-Json $state).PSObject.Properties['installed'] -and
            (Read-YesNo "Move the pack's mods out of its mods folder (to the Recycle Bin)?" $true)) {
            $n = 0
            foreach ($f in @((Read-Json $state).installed)) {
                $p = Join-Path $GameDir "mods\$f"
                if (Test-Path -LiteralPath $p) { Send-ToRecycleBin $p; $n++ }
            }
            Send-ToRecycleBin $state
            $did += "Moved the pack's $n mods to the Recycle Bin. Delete the instance itself in its launcher."
        } else {
            Write-Note 'Delete that instance in its launcher.'
        }
    }
}

# 3. This menu.
$removeTool = Read-YesNo "Remove this $PackName menu too (its Start menu shortcut and its folder)?" $true
if ($removeTool) {
    $link = Join-Path ([Environment]::GetFolderPath('Programs')) "$PackName.lnk"
    if (Test-Path -LiteralPath $link) { Remove-Item -LiteralPath $link -Force }
    if (Test-Path -LiteralPath $DataDir) { Remove-Item -LiteralPath $DataDir -Recurse -Force }
    # The menu is still running from its folder, so the folder goes a few seconds after it closes.
    if (Test-Path -LiteralPath $ToolDir) {
        Start-Process -FilePath cmd.exe -ArgumentList "/c ping -n 4 127.0.0.1 >nul & rmdir /s /q `"$ToolDir`"" -WorkingDirectory $env:TEMP -WindowStyle Hidden
    }
    $did += 'Removed this menu.'
}

Write-Step 'Done'
if ($did.Count) { $did | ForEach-Object { Write-Note $_ } } else { Write-Note 'Nothing was changed.' }
Write-Note "Minecraft, your other installations and NeoForge $((Read-Json (Join-Path (Split-Path -Parent $PSScriptRoot) 'pack\release.json')).neoforge.version) were left alone."
if ($removeTool) {
    $null = Read-Host 'Press Enter to close'
    exit 2
}
exit 0
