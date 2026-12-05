<#
Takes the pack off this PC, asking before each step:
  1. the pack's installation in the Minecraft Launcher or SKlauncher;
  2. the game folder the installer made (mods, settings, single-player worlds), to the Recycle Bin. What the player
     made in it (worlds, screenshots, maps, schematics, resource and shader packs...) can be kept: it is moved to
     Documents\<pack name> (kept) first, with the copy of the launcher's file;
  3. this menu: its folder, its settings and its Start menu shortcut.
Minecraft, other installations and NeoForge (other packs may use it) are left alone. For another launcher's
instance it only moves the pack's mods out; the instance itself is deleted in that launcher.
The menu runs it with -MenuPid; exit code 2 means the menu removed itself (its folder goes once the menu has closed).
#>
[CmdletBinding()]
param(
    [string]$GameDir,
    [string]$MinecraftDir = (Join-Path $env:APPDATA '.minecraft'),
    [Parameter(Mandatory = $true)] [string]$ToolDir,
    [Parameter(Mandatory = $true)] [string]$DataDir,
    [int]$MenuPid
)
. (Join-Path $PSScriptRoot 'Common.ps1')
Add-Type -AssemblyName Microsoft.VisualBasic
$PackName = (Read-Json (Join-Path (Split-Path -Parent $PSScriptRoot) 'pack\release.json')).name
$ProfileKey = 'cosmiocraft'
# What the player made in the game folder. Xaero's maps are in xaero\ (older versions: Xaero*), Create's and
# Litematica's builds in schematics\, Emotecraft's own emotes in emotes\, Exposure's photos in exposures\.
$KeepItems = @('saves', 'screenshots', 'schematics', 'xaero', 'XaeroWaypoints', 'XaeroWorldMap', 'resourcepacks',
               'shaderpacks', 'emotes', 'exposures', 'servers.dat')
# Run hidden once this window is done: <ids> are the processes to wait for, <dirs> the folders to remove.
$RemoveScript = @'
Wait-Process -Id <ids> -ErrorAction SilentlyContinue
foreach ($i in 1..20) {
    $left = @(@(<dirs>) | Where-Object { Test-Path -LiteralPath $_ })
    if (-not $left.Count) { break }
    $left | ForEach-Object { Remove-Item -LiteralPath $_ -Recurse -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 500
}
Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue
'@

function Get-ErrorText($Record) {
    $e = $Record.Exception
    if ($e.InnerException) { $e = $e.InnerException }
    return $e.Message
}

# With Windows' own dialogs, so something too big for the Recycle Bin is asked about instead of being deleted
# outright. Returns $false if it is still there (the player said no in Windows' dialog, or it failed).
function Send-ToRecycleBin([string]$Path) {
    try {
        if (Test-Path -LiteralPath $Path -PathType Container) {
            [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($Path, 'AllDialogs', 'SendToRecycleBin')
        } else {
            [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($Path, 'AllDialogs', 'SendToRecycleBin')
        }
    } catch [OperationCanceledException] {
    } catch { Write-Warn "Couldn't move $Path to the Recycle Bin: $(Get-ErrorText $_)" }
    return -not (Test-Path -LiteralPath $Path)
}

# Where $Name goes in $Dir: name-<date>.ext if $Name is taken there.
function Get-FreePath([string]$Dir, [string]$Name) {
    $p = Join-Path $Dir $Name
    if (Test-Path -LiteralPath $p) { $p = Join-Path $Dir ([IO.Path]::GetFileNameWithoutExtension($Name) + "-$(Get-Stamp)" + [IO.Path]::GetExtension($Name)) }
    return $p
}

Write-Step "Uninstall $PackName"
Wait-GameClosed -Launchers
$did = @()

# 1. The launcher's installation. A copy of the launcher's file goes into the game folder's backups first.
$launcherCopies = @()
foreach ($f in 'launcher_profiles.json', 'launcher_profiles_microsoft_store.json') {
    $path = Join-Path $MinecraftDir $f
    if (-not (Test-Path -LiteralPath $path)) { continue }
    $data = Read-Json $path
    if (-not ($data.PSObject.Properties['profiles'] -and $data.profiles.PSObject.Properties[$ProfileKey])) { continue }
    if (-not (Read-YesNo "Remove the '$PackName' installation from the launcher?" $true)) { break }
    if ($GameDir -and (Test-Path -LiteralPath $GameDir)) {
        $copy = Join-Path $GameDir 'backups'
        New-Item -ItemType Directory -Force -Path $copy | Out-Null
        $copy = Join-Path $copy "$f-before-uninstall"
        Copy-Item -LiteralPath $path -Destination $copy
        $launcherCopies += $copy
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
            $keep = @($KeepItems | Where-Object { @(Get-ChildItem -LiteralPath (Join-Path $GameDir $_) -Force -ErrorAction SilentlyContinue).Count })
            $failed = 0
            if ($keep.Count) { Write-Note "Yours in it: $($keep -join ', ')" }
            if ($keep.Count -and (Read-YesNo "Keep them? (They go to Documents\$PackName (kept).)" $true)) {
                $kept = Join-Path ([Environment]::GetFolderPath('MyDocuments')) "$PackName (kept)"
                New-Item -ItemType Directory -Force -Path $kept | Out-Null
                $moved = @()
                foreach ($k in $keep) {
                    $from = Join-Path $GameDir $k; $to = Get-FreePath $kept $k
                    # Not Move-Item: it can't move a folder to another drive, and Documents can be on one.
                    try {
                        if (Test-Path -LiteralPath $from -PathType Container) { [Microsoft.VisualBasic.FileIO.FileSystem]::MoveDirectory($from, $to) }
                        else { [Microsoft.VisualBasic.FileIO.FileSystem]::MoveFile($from, $to) }
                        $moved += $k
                    } catch { $failed++; Write-Warn "Couldn't move $from to $($to): $(Get-ErrorText $_)" }
                }
                foreach ($c in $launcherCopies) { Copy-Item -LiteralPath $c -Destination (Get-FreePath $kept (Split-Path -Leaf $c)) }
                if ($moved.Count) { $did += "Kept your $($moved -join ', ') in $kept" }
            }
            if ($failed) {
                Write-Warn "So the game folder was left where it is: $GameDir"
                $did += "The game folder was not removed (not all of your things could be moved out): $GameDir"
            } elseif (Send-ToRecycleBin $GameDir) {
                $did += 'Moved the game folder to the Recycle Bin.'
            } else {
                $did += "The game folder was not removed: $GameDir"
            }
        }
    } else {
        $state = Join-Path $GameDir 'cosmiocraft-installer.json'
        Write-Note "The pack is in $GameDir, which belongs to another launcher (or to Minecraft itself)."
        if ((Test-Path -LiteralPath $state) -and (Read-Json $state).PSObject.Properties['installed'] -and
            (Read-YesNo "Move the pack's mods out of its mods folder (to the Recycle Bin)?" $true)) {
            # Into one folder first: one trip to the Recycle Bin, and at most one question from Windows.
            $out = Join-Path $GameDir "$PackName mods (uninstalled)"
            New-Item -ItemType Directory -Force -Path $out | Out-Null
            $n = 0; $stuck = 0
            foreach ($f in @((Read-Json $state).installed)) {
                $p = Join-Path $GameDir "mods\$f"
                if (-not (Test-Path -LiteralPath $p)) { continue }
                try { Move-Item -LiteralPath $p -Destination (Join-Path $out $f) -Force; $n++ }
                catch { $stuck++; Write-Warn "Couldn't move $($p): $(Get-ErrorText $_)" }
            }
            Move-Item -LiteralPath $state -Destination (Join-Path $out (Split-Path -Leaf $state)) -Force
            if (Send-ToRecycleBin $out) { $did += "Moved the pack's $n mods to the Recycle Bin. Delete the instance itself in its launcher." }
            else { $did += "Took the pack's $n mods out of the mods folder, but they were not removed: they are in $out" }
            if ($stuck) { $did += "$stuck of the pack's mods are still in $(Join-Path $GameDir 'mods') (see above)." }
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
    $did += 'Removed this menu (its folder goes once this window is closed).'
}

Write-Step 'Done'
if ($did.Count) { $did | ForEach-Object { Write-Note $_ } } else { Write-Note 'Nothing was changed.' }
Write-Note "Minecraft, your other installations and NeoForge $((Read-Json (Join-Path (Split-Path -Parent $PSScriptRoot) 'pack\release.json')).neoforge.version) were left alone."
if ($removeTool) {
    # The menu runs from its folder, so the folder can only go after the menu has closed (by Enter below or by the
    # window's X): a hidden PowerShell waits for this script and the menu to end, then removes it, and any copy an
    # update left next to it.
    $dirs = @($ToolDir)
    $installDir = Join-Path $env:LOCALAPPDATA "Programs\$PackName"
    if ($ToolDir.TrimEnd('\') -eq $installDir) {
        $leftover = '^' + [regex]::Escape($PackName) + '\.(old|new)(-[0-9_-]+)?$'
        $dirs += @(Get-ChildItem -LiteralPath (Split-Path -Parent $installDir) -Directory -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -match $leftover } | ForEach-Object { $_.FullName })
    }
    $dirs = @($dirs | Where-Object { Test-Path -LiteralPath $_ })
    if ($dirs.Count) {
        $ids = @($PID) + @(@($MenuPid) | Where-Object { $_ -gt 0 })
        $code = $RemoveScript.Replace('<ids>', ($ids -join ', ')).Replace('<dirs>', (@($dirs | ForEach-Object { "'" + $_.Replace("'", "''") + "'" }) -join ', '))
        $file = Join-Path $env:TEMP ('cosmiocraft-remove-' + [Guid]::NewGuid().ToString('N').Substring(0, 8) + '.ps1')
        [IO.File]::WriteAllText($file, $code, (New-Object Text.UTF8Encoding($true)))   # with a BOM: the paths may not be ASCII
        Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File $(ConvertTo-Argument $file)" -WorkingDirectory $env:TEMP -WindowStyle Hidden
    }
    $null = Read-Host 'Press Enter to close'
    exit 2
}
exit 0
