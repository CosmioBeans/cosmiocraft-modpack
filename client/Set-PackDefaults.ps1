<#
Gives a player's game the pack's keys (pack\keybinds.json) and its settings fixes (pack\settings.json).
Install-Pack.ps1 runs it after every install or update; the menu runs it with -ResetKeys for "Reset keys".

A key or setting the player changed themselves is kept: the game folder's cosmiocraft-installer.json remembers what
the pack last set, and only a value still equal to that (or missing) is changed. -ResetKeys puts every key back to
the pack's layout. Keys the layout doesn't list are never touched.

  -GameDir <folder>   the game folder (default: every folder on this PC where the pack has been played)
  -ResetKeys          set every key to the pack's layout, including ones the player changed
  -DryRun             show what would change, change nothing
  -SkipOpenCheck      don't wait for Minecraft to be closed

Minecraft must be closed: it saves its own copy of options.txt (whenever a setting changes) over the new one.
Before changing a file it copies it to <game folder>\backups\, and afterwards it reads the keys back to check them.
#>
[CmdletBinding()]
param(
    [string]$GameDir,
    [string]$MinecraftDir = (Join-Path $env:APPDATA '.minecraft'),
    [switch]$ResetKeys,
    [switch]$DryRun,
    [switch]$SkipOpenCheck
)
. (Join-Path $PSScriptRoot 'Common.ps1')
$PackDir = Join-Path (Split-Path -Parent $PSScriptRoot) 'pack'
$keyFile = Read-Json (Join-Path $PackDir 'keybinds.json')
$layout = @($keyFile.keys)
$settings = @((Read-Json (Join-Path $PackDir 'settings.json')).client)
$Release = Read-Json (Join-Path $PackDir 'release.json')
$PackName = $Release.name
# Menu keys (JEI's, the quest book's, ...) only work inside their own screens, so sharing a key with an in-game
# action is fine; keys every player knows (C, Shift, Space...) are shared on purpose by the layout.
$NotClashes = '^(key\.)?(jei|sophisticatedcore|ponder|simplytooltips|ftbquests\.gui)|xaero_quick_confirm|quark\.keybind\.back'
$SharedKeys = @('key.keyboard.c', 'key.keyboard.left.alt', 'key.keyboard.left.control', 'key.keyboard.left.shift', 'key.keyboard.space')

function Get-KeyValue($k) { if ($k.modifier) { "$($k.key):$($k.modifier)" } else { $k.key } }
function Get-Defaults($State) {
    $d = @{ keys = @{}; settings = @{} }
    if ($State -and $State.PSObject.Properties['defaults']) {
        foreach ($p in $State.defaults.keys.PSObject.Properties) { $d.keys[$p.Name] = $p.Value }
        foreach ($p in $State.defaults.settings.PSObject.Properties) { $d.settings[$p.Name] = $p.Value }
    }
    return $d
}

# ---------------------------------------------------------------- TOML (one key in one [section])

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

# ---------------------------------------------------------------- one game folder

function Set-Defaults([string]$Dir) {
    Write-Step "Pack keys and settings in $Dir"
    $statePath = Join-Path $Dir 'cosmiocraft-installer.json'
    $state = if (Test-Path -LiteralPath $statePath) { Read-Json $statePath } else { $null }
    $last = Get-Defaults $state
    $stamp = Get-Stamp
    $backups = Join-Path $Dir 'backups'

    # Keys, in options.txt. A new game has none yet: the file is started with the game's own data version.
    $optionsPath = Join-Path $Dir 'options.txt'
    $opt = Read-Lines $optionsPath
    if (-not $opt.Lines.Count) { $opt.Lines.Add("version:$($keyFile.options_version)") }
    $index = @{}
    for ($i = 0; $i -lt $opt.Lines.Count; $i++) { if ($opt.Lines[$i] -match '^key_([^:]+):(.*)$') { $index[$Matches[1]] = $i } }
    $changed = 0; $same = 0; $kept = @(); $record = @{}
    foreach ($k in $layout) {
        $want = Get-KeyValue $k
        $record[$k.name] = $want
        $line = "key_$($k.name):$want"
        if (-not $index.ContainsKey($k.name)) { $opt.Lines.Add($line); $index[$k.name] = $opt.Lines.Count - 1; $changed++; continue }
        $now = ($opt.Lines[$index[$k.name]] -split ':', 2)[1] -replace ':NONE$', ''
        if ($now -eq $want) { $same++; continue }
        $packSetIt = $last.keys.ContainsKey($k.name)
        if ($ResetKeys -or -not $packSetIt -or $now -eq $last.keys[$k.name]) { $opt.Lines[$index[$k.name]] = $line; $changed++ }
        else { $kept += $k.label }
    }
    Write-Note "Keys: $changed set, $same already right$(if ($kept.Count) { ", $($kept.Count) of your own kept" })."
    if ($kept.Count) { Write-Note "  Yours: $(($kept | Select-Object -First 8) -join '; ')$(if ($kept.Count -gt 8) { '; ...' }). (Reset keys in the menu puts them back.)" }

    # Settings fixes, in the mods' config files.
    $files = @{}; $setRecord = @{}; $setChanged = @()
    foreach ($s in $settings) {
        $id = "$($s.file)|$($s.section)|$($s.key)"
        $setRecord[$id] = [string]$s.value
        $path = Join-Path $Dir ($s.file -replace '/', '\')
        if (-not $files.ContainsKey($path)) { $files[$path] = Read-Lines $path }
        $lines = $files[$path].Lines
        $now = Get-TomlValue $lines ([string]$s.section) $s.key
        if ($now -eq [string]$s.value) { continue }
        if ($null -ne $now -and $last.settings.ContainsKey($id) -and $now -ne $last.settings[$id]) { continue }   # the player's own choice
        Set-TomlValue $lines ([string]$s.section) $s.key ([string]$s.value)
        $files[$path].Changed = $true
        $setChanged += $s.why
    }
    foreach ($why in $setChanged) { Write-Note "Setting: $why" }

    # Clashes left in this game's keys (probably the player's own changes to vanilla keys).
    $byKey = @{}
    foreach ($name in $index.Keys) {
        if ($name -match $NotClashes) { continue }
        $v = ($opt.Lines[$index[$name]] -split ':', 2)[1] -replace ':NONE$', ''
        if ($v -like 'key.keyboard.unknown*') { continue }
        if (-not $byKey.ContainsKey($v)) { $byKey[$v] = @() }
        $byKey[$v] += $name
    }
    $clashes = @($byKey.Keys | Where-Object { $byKey[$_].Count -gt 1 -and $SharedKeys -notcontains $_ } | Sort-Object)
    if ($clashes.Count) {
        Write-Warn 'These keys do more than one thing:'
        foreach ($c in $clashes) { Write-Warn ("  {0}: {1}" -f ($c -replace '^key\.(keyboard|mouse)\.', ''), ($byKey[$c] -join ', ')) }
    }
    if ($DryRun) { Write-Note 'Dry run: nothing was changed.'; return $true }

    if ($changed -or @($files.Values | Where-Object { $_['Changed'] }).Count) { New-Item -ItemType Directory -Force -Path $backups | Out-Null }
    if ($changed) {
        if (Test-Path -LiteralPath $optionsPath) { Copy-Item -LiteralPath $optionsPath -Destination (Join-Path $backups "options-$stamp.txt") }
        Save-Lines $optionsPath $opt
    }
    foreach ($path in @($files.Keys)) {
        if (-not $files[$path]['Changed']) { continue }
        if (Test-Path -LiteralPath $path) {
            $copy = Join-Path $backups ("settings-$stamp\" + $path.Substring($Dir.Length).TrimStart('\'))
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $copy) | Out-Null
            Copy-Item -LiteralPath $path -Destination $copy
        } else {
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $path) | Out-Null
        }
        Save-Lines $path $files[$path]
    }

    # What the pack has now set, so next time a change the player makes can be told apart from the pack's.
    $defaults = [pscustomobject]@{ keys = [pscustomobject]$record; settings = [pscustomobject]$setRecord }
    if (-not $state) { $state = [pscustomobject]@{ pack = $PackName } }
    if ($state.PSObject.Properties['defaults']) { $state.defaults = $defaults } else { $state | Add-Member -NotePropertyName defaults -NotePropertyValue $defaults }
    Save-Json $statePath $state

    # Read the keys back: every one must be in the file now (as the pack's or as the player's own).
    $now = @{}
    foreach ($l in (Read-Lines $optionsPath).Lines) { if ($l -match '^key_([^:]+):') { $now[$Matches[1]] = $true } }
    $missing = @($layout | Where-Object { -not $now.ContainsKey($_.name) })
    if ($missing.Count) { Write-Warn "Checked options.txt: $($missing.Count) keys didn't stick. Is the file read-only?"; return $false }
    if ($changed -or $setChanged.Count) { Write-Note "Checked. Copies of the old files are in $backups" }
    return $true
}

# ---------------------------------------------------------------- which folders

if ($GameDir) {
    $dirs = @(Resolve-GameDir $GameDir $MinecraftDir '')
} else {
    $dirs = @(Find-GameDirs $MinecraftDir)
    if (-not $dirs.Count) {
        Write-Warn "Couldn't find a folder where the pack has been played. Install it first (menu option 1), or choose"
        Write-Warn "its game folder in the window that opens (SKlauncher: right-click the installation > 'Open installation directory')."
        $pick = Select-Folder "Choose the game folder (the one with 'mods' and 'options.txt' in it)."
        if (-not $pick) { Stop-Script 'No folder chosen.' }
        $dirs = @($pick.TrimEnd('\'))
    } elseif ($dirs.Count -gt 1) {
        Write-Note "The pack has been played from $($dirs.Count) folders on this PC; setting the keys in all of them."
    }
}
if (-not $DryRun -and -not $SkipOpenCheck) { Wait-GameClosed }

$ok = $true
foreach ($d in $dirs) { if (-not (Set-Defaults $d)) { $ok = $false } }
if ($ResetKeys -and $ok -and -not $DryRun) {
    Write-Note 'Check in game: Options > Controls > Key Binds. The full list of the pack''s keys:'
    Write-Note "  https://github.com/$($Release.repository)/blob/main/docs/keys.md"
}
if (-not $ok) { exit 1 }
exit 0
