<#
Makes CosmioCraft run better on a modest PC (8 GB of memory, a laptop, an older graphics card) without making it ugly.
Smooth lighting, Fancy graphics, leaves and the mods' visuals stay as they are. What it changes:
  - video settings, only ever lowered: render distance, entity distance, particles, clouds, biome blend,
    mipmaps, entity shadows, Fabulous -> Fancy
  - Sound Physics (fewer sound rays), 3D Skin Layers (shorter 3D range), Sodium (its speed-ups back on),
    Iris (shaders off if a pack is on; K turns them back on)
  - Distant Horizons: offers to remove it on PCs with 8 GB or less (it needs a lot of memory)
  - memory for the game: the right amount for this PC, in the launcher's CosmioCraft installation
  - laptops with two graphics chips: offers to run Minecraft on the faster one

The menu runs it ("Settings for a low-end PC"), or:
  powershell -ExecutionPolicy Bypass -File Optimize-Game.ps1 [-GameDir <folder>] [-DryRun]
  -DryRun        only show what it would change
  -RamGB <n>     pretend the PC has this much memory (for testing)

Which folder: -GameDir (the menu passes it), or the one where the pack has been played (its options.txt holds the
pack's mod keys); it asks if there are several.

Close Minecraft and the launcher first. Everything it changes is copied first to <game folder>\backups\settings-<date>\
(Distant Horizons goes to backups\mods-<date>\). Run it again any time; it only changes what isn't done yet.
#>
[CmdletBinding()]
param(
    [string]$GameDir,
    [string]$MinecraftDir = (Join-Path $env:APPDATA '.minecraft'),
    [switch]$DryRun,
    [switch]$SkipOpenCheck,
    [ValidateRange(1, 1024)] [int]$RamGB,
    [string]$GpuKey = 'HKCU:\Software\Microsoft\DirectX\UserGpuPreferences'
)
. (Join-Path $PSScriptRoot 'Common.ps1')
$ProfileKey = 'cosmiocraft'

# Every java.exe / javaw.exe the launchers keep for Minecraft (the game runs on one of them).
function Find-GameJavas {
    $roots = @(
        (Join-Path $MinecraftDir 'runtime'),
        (Join-Path $MinecraftDir 'sklauncher'),
        (Join-Path $env:APPDATA 'sklauncher'),
        (Join-Path $env:LOCALAPPDATA 'Packages\Microsoft.4297127D64EC6_8wekyb3d8bbwe\LocalCache\Local\runtime'),
        (Join-Path $env:APPDATA 'PrismLauncher\java'),
        (Join-Path $env:APPDATA 'ModrinthApp\meta\java_versions')
    )
    if (${env:ProgramFiles(x86)}) { $roots += (Join-Path ${env:ProgramFiles(x86)} 'Minecraft Launcher\runtime') }
    foreach ($vendor in 'Java', 'Eclipse Adoptium', 'Microsoft', 'Zulu', 'BellSoft') { $roots += (Join-Path $env:ProgramFiles $vendor) }
    $found = @()
    foreach ($root in $roots) {
        if (-not (Test-Path -LiteralPath $root)) { continue }
        $found += @(Get-ChildItem -LiteralPath $root -Recurse -Depth 6 -Filter 'java*.exe' -File -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -eq 'java.exe' -or $_.Name -eq 'javaw.exe' } | ForEach-Object { $_.FullName })
    }
    return @($found | Select-Object -Unique)
}

function Show-Tips {
    Write-Step 'Tips'
    Write-Note "- Memory: give CosmioCraft $targetHeap GB ($($targetHeap * 1024) MB) on this PC, no more. SKlauncher: edit the CosmioCraft"
    Write-Note '  installation > More Options. Prism, CurseForge, Modrinth App: the instance''s memory setting.'
    Write-Note '- Laptops: plug in the charger, and set Windows power mode to Best performance.'
    Write-Note '- Close Chrome, Discord''s overlay and other big programs while playing; 8 GB is tight with mods.'
    Write-Note '- Still choppy? Lower Render Distance to 6 in Options > Video Settings. F3 shows FPS and memory use.'
    Write-Note '- The first minutes after joining are always slower while the world loads around you.'
    if ($hybrid -and -not $javas.Count) {
        Write-Note '- Two graphics chips: in Windows Settings > System > Display > Graphics, add javaw.exe from your'
        Write-Note '  launcher''s Java folder and set it to High performance.'
    }
}
function Get-GpuPref([string]$Exe) {
    if (-not (Test-Path -LiteralPath $GpuKey)) { return $null }
    return (Get-Item -LiteralPath $GpuKey).GetValue($Exe)
}

# A "key:value" line of options.txt (or a .properties file).
function Get-Setting($Lines, [string]$Name, [string]$Sep) {
    foreach ($l in $Lines) { if ($l.StartsWith("$Name$Sep")) { return $l.Substring($Name.Length + $Sep.Length) } }
    return $null
}
function Set-Setting($Lines, [string]$Name, [string]$Sep, [string]$Value) {
    for ($i = 0; $i -lt $Lines.Count; $i++) { if ($Lines[$i].StartsWith("$Name$Sep")) { $Lines[$i] = "$Name$Sep$Value"; return } }
    $Lines.Add("$Name$Sep$Value")
}
function ConvertTo-Number([string]$Text) {
    $n = 0.0
    if ($Text -ne $null -and [double]::TryParse($Text.Trim('"'), [Globalization.NumberStyles]::Float, [Globalization.CultureInfo]::InvariantCulture, [ref]$n)) { return $n }
    return $null
}


# ---------------------------------------------------------------- where, and what PC

$GameDir = Resolve-GameDir $GameDir $MinecraftDir ''
if (-not $GameDir) { Stop-Script "Couldn't find a folder where the pack has been played. Install it first, start it once, then run this again." }
$optionsPath = Join-Path $GameDir 'options.txt'
$configDir = Join-Path $GameDir 'config'
Write-Step "Optimizing CosmioCraft in $GameDir"
if ($DryRun) { Write-Host '   DRY RUN: nothing will be changed.' -ForegroundColor Yellow }
if (-not (Test-Path -LiteralPath $optionsPath)) {
    Stop-Script "There's no options.txt yet. Start CosmioCraft once (to the title screen), quit, then run this again."
}

$realRam = [int][math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)
if (-not $RamGB) { $RamGB = $realRam }
$cpu = @(Get-CimInstance Win32_Processor)[0]
$gpus = @(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notmatch '(?i)basic (display|render)|remote|virtual|parsec|citrix|displaylink|mirage|indirect|meta virtual|vmware|hyper-v' } |
    ForEach-Object { $_.Name.Trim() })
Write-Note ("This PC: {0} GB of memory{1}, {2} ({3} threads)" -f $RamGB, $(if ($RamGB -ne $realRam) { " (pretend; really $realRam)" } else { '' }), $cpu.Name.Trim(), $cpu.NumberOfLogicalProcessors)
Write-Note ("Graphics: {0}" -f $(if ($gpus.Count) { $gpus -join ' + ' } else { 'unknown' }))

$lowRam = $RamGB -le 9   # "8 GB" PCs report 7-8 GB
$targetView = if ($lowRam) { 8 } else { 10 }
$targetHeap = if ($RamGB -le 6) { 3 } elseif ($RamGB -le 9) { 4 } elseif ($RamGB -le 13) { 5 } else { 6 }

# Each change: a line for the list, and the file it is in. Files are only written after the question.
$changes = New-Object System.Collections.Generic.List[object]
$touched = @{}   # path -> loaded file object, saved once at the end
function Add-Change([string]$Text, [string]$Path) { $changes.Add([pscustomobject]@{ Text = $Text; Path = $Path }) }

# ---------------------------------------------------------------- options.txt (video settings; never raised)

$opt = Read-Lines $optionsPath
$lowerTo = @(
    @{ Key = 'renderDistance'; To = $targetView; Label = 'Render distance'; Unit = ' chunks' },
    @{ Key = 'entityDistanceScaling'; To = 0.75; Label = 'Entity distance'; Unit = ''; Pct = $true },
    @{ Key = 'biomeBlendRadius'; To = 1; Label = 'Biome blend'; Unit = '' },
    @{ Key = 'mipmapLevels'; To = 2; Label = 'Mipmap levels'; Unit = '' }
)
foreach ($s in $lowerTo) {
    $cur = ConvertTo-Number (Get-Setting $opt.Lines $s.Key ':')
    if ($cur -ne $null -and $cur -gt $s.To) {
        $to = [string]$s.To
        if ($s.ContainsKey('Pct')) { $text = "{0}: {1}% -> {2}%" -f $s.Label, ($cur * 100), ($s.To * 100); $to = $s.To.ToString('0.0#', [Globalization.CultureInfo]::InvariantCulture) }
        else { $text = "{0}: {1} -> {2}{3}" -f $s.Label, $cur, $s.To, $s.Unit }
        Set-Setting $opt.Lines $s.Key ':' $to
        Add-Change $text $optionsPath
    }
}
# particles: 0 all, 1 decreased, 2 minimal (a higher number is fewer)
$cur = ConvertTo-Number (Get-Setting $opt.Lines 'particles' ':')
if ($cur -ne $null -and $cur -lt 1) { Set-Setting $opt.Lines 'particles' ':' '1'; Add-Change 'Particles: All -> Decreased' $optionsPath }
# graphicsMode: 0 fast, 1 fancy, 2 fabulous (Fabulous costs a lot; Fancy looks almost the same)
$cur = ConvertTo-Number (Get-Setting $opt.Lines 'graphicsMode' ':')
if ($cur -ne $null -and $cur -gt 1) { Set-Setting $opt.Lines 'graphicsMode' ':' '1'; Add-Change 'Graphics: Fabulous -> Fancy' $optionsPath }
if ((Get-Setting $opt.Lines 'renderClouds' ':') -eq '"true"') { Set-Setting $opt.Lines 'renderClouds' ':' '"fast"'; Add-Change 'Clouds: Fancy -> Fast' $optionsPath }
if ((Get-Setting $opt.Lines 'entityShadows' ':') -eq 'true') { Set-Setting $opt.Lines 'entityShadows' ':' 'false'; Add-Change 'Entity shadows: off' $optionsPath }
$touched[$optionsPath] = $opt

# ---------------------------------------------------------------- mod settings

$soundPath = Join-Path $configDir 'sound_physics_remastered\soundphysics.properties'
if (Test-Path -LiteralPath $soundPath) {
    $f = Read-Lines $soundPath
    $parts = @()
    foreach ($s in @(@{ Key = 'environment_evaluation_ray_count'; To = 16; Label = 'reverb rays' },
                     @{ Key = 'environment_evaluation_ray_bounces'; To = 2; Label = 'bounces' },
                     @{ Key = 'max_occlusion_rays'; To = 8; Label = 'occlusion rays' })) {
        $cur = ConvertTo-Number (Get-Setting $f.Lines $s.Key '=')
        if ($cur -ne $null -and $cur -gt $s.To) { Set-Setting $f.Lines $s.Key '=' ([string]$s.To); $parts += "$($s.Label) $cur -> $($s.To)" }
    }
    if ($parts.Count) { Add-Change ('Sound Physics: ' + ($parts -join ', ')) $soundPath; $touched[$soundPath] = $f }
}

$irisPath = Join-Path $configDir 'iris.properties'
if (Test-Path -LiteralPath $irisPath) {
    $f = Read-Lines $irisPath
    $pack = Get-Setting $f.Lines 'shaderPack' '='
    if ((Get-Setting $f.Lines 'enableShaders' '=') -eq 'true' -and $pack) {
        Set-Setting $f.Lines 'enableShaders' '=' 'false'
        Add-Change "Shaders: off (the pack stays chosen; press K in game to turn them back on)" $irisPath
        $touched[$irisPath] = $f
    }
}

# JSON settings files: edited as text so the file keeps its layout.
function Set-JsonValue([string]$Path, [string]$Key, [string]$Value, [scriptblock]$Wanted) {
    if (-not $touched.ContainsKey($Path)) { $t0 = Read-Text $Path; $touched[$Path] = @{ Json = $t0; Orig = $t0 } }
    $t = $touched[$Path].Json
    $m = [regex]::Match($t, '("' + [regex]::Escape($Key) + '"\s*:\s*)([^,\r\n}]+)')
    if (-not $m.Success) { return $false }
    $cur = $m.Groups[2].Value.Trim()
    if (& $Wanted $cur) { return $false }
    $touched[$Path].Json = $t.Substring(0, $m.Groups[2].Index) + $Value + $t.Substring($m.Groups[2].Index + $m.Groups[2].Length)
    return $true
}

$skinPath = Join-Path $configDir 'skinlayers.json'
if (Test-Path -LiteralPath $skinPath) {
    $lodBefore = ConvertTo-Number ([regex]::Match((Read-Text $skinPath), '"renderDistanceLOD"\s*:\s*([0-9.]+)').Groups[1].Value)
    if (Set-JsonValue $skinPath 'renderDistanceLOD' '8' { param($v) (ConvertTo-Number $v) -le 8 }) { Add-Change "3D Skin Layers: full 3D skins within 8 blocks (was $lodBefore)" $skinPath }
}

$sodiumPath = Join-Path $configDir 'sodium-options.json'
if (Test-Path -LiteralPath $sodiumPath) {
    $fixed = @()
    foreach ($k in 'animate_only_visible_textures', 'use_entity_culling', 'use_fog_occlusion', 'use_block_face_culling') {
        if (Set-JsonValue $sodiumPath $k 'true' { param($v) $v -eq 'true' }) { $fixed += $k }
    }
    if (Set-JsonValue $sodiumPath 'chunk_build_defer_mode' '"ALWAYS"' { param($v) $v -eq '"ALWAYS"' }) { $fixed += 'chunk_build_defer_mode' }
    if ($fixed.Count) { Add-Change ("Sodium: speed-ups back on ({0})" -f ($fixed -join ', ')) $sodiumPath }
}

# ---------------------------------------------------------------- memory (the launcher's CosmioCraft installation)

$profilesPath = Join-Path $MinecraftDir 'launcher_profiles.json'
$profiles = $null; $heapNow = 0
if (Test-Path -LiteralPath $profilesPath) {
    $profilesText = Read-Text $profilesPath
    $profiles = $profilesText | ConvertFrom-Json
    $p = $null
    if ($profiles.PSObject.Properties['profiles']) { $p = $profiles.profiles.PSObject.Properties[$ProfileKey] }
    if ($p) {
        $args0 = if ($p.Value.PSObject.Properties['javaArgs']) { [string]$p.Value.javaArgs } else { '' }
        if ($args0 -match '-Xmx(\d+)([GgMm])') { $heapNow = [int]$Matches[1]; if ($Matches[2] -match '[Mm]') { $heapNow = [math]::Round($heapNow / 1024) } }
        # Too little memory makes the game stutter; too much starves Windows on a small PC.
        if ($heapNow -lt $targetHeap -or ($heapNow -gt $targetHeap -and $RamGB -le 13)) {
            $newArgs = if ($args0 -match '-Xmx\d+[GgMm]') { $args0 -replace '-Xmx\d+[GgMm]', "-Xmx${targetHeap}G" } else { ("-Xmx${targetHeap}G " + $args0).Trim() }
            $p.Value | Add-Member -NotePropertyName javaArgs -NotePropertyValue $newArgs -Force
            $was = if ($heapNow) { "$heapNow GB" } else { 'not set' }
            Add-Change "Memory for the game: $was -> $targetHeap GB (this PC has $RamGB GB)" $profilesPath
            $touched[$profilesPath] = @{ Profiles = $profiles; Orig = $profilesText }
        }
    } else { $profiles = $null }
}

# ---------------------------------------------------------------- show the list, ask once

$modsDir = Join-Path $GameDir 'mods'
$dh = @()
if (Test-Path -LiteralPath $modsDir) { $dh = @(Get-ChildItem -LiteralPath $modsDir -Filter '*.jar' | Where-Object { $_.Name -match '(?i)^distant.?horizons' }) }
$hybrid = $gpus.Count -ge 2 -and @($gpus | Where-Object { $_ -match '(?i)nvidia|geforce|rtx|gtx|radeon|amd|arc' }).Count -ge 1 -and
          @($gpus | Where-Object { $_ -match '(?i)intel|uhd|iris|vega|radeon\(tm\) graphics|amd radeon graphics' }).Count -ge 1
$javas = @(); $gpuTodo = @()
if ($hybrid) {
    $javas = @(Find-GameJavas)
    $gpuTodo = @($javas | Where-Object { (Get-GpuPref $_) -ne 'GpuPreference=2;' })
}

Write-Step 'Changes'
if ($changes.Count -eq 0) { Write-Note 'The game settings are already optimized.' }
foreach ($c in $changes) { Write-Note "- $($c.Text)" }
if ($dh.Count) { Write-Note '- Distant Horizons is installed: you will be asked about it next.' }
if ($hybrid -and $gpuTodo.Count) { Write-Note '- This PC has two graphics chips: you will be asked about it next.' }
elseif ($hybrid -and $javas.Count) { Write-Note '- Graphics chip: Minecraft already runs on the faster one.' }
elseif ($hybrid) { Write-Note '- Two graphics chips, but Minecraft''s Java wasn''t found: see the tips at the end.' }
Write-Note 'Kept: smooth lighting, Fancy graphics, leaves, the mods'' visuals, your keys and your own other settings.'

if ($DryRun) { Write-Host ''; Write-Note 'Dry run: nothing was changed.'; exit 0 }
if ($changes.Count -eq 0 -and $dh.Count -eq 0 -and $gpuTodo.Count -eq 0) { Show-Tips; exit 0 }

if (-not $SkipOpenCheck) { Wait-GameClosed -Launchers }

$doSettings = $false
if ($changes.Count) { Write-Host ''; $doSettings = Read-YesNo 'Make these changes?' $true }
$removeDh = $false
if ($dh.Count) {
    Write-Host ''
    Write-Note 'Distant Horizons draws land far past the normal view distance. It looks great but needs a lot of memory,'
    Write-Note 'and on an 8 GB PC it is often the reason the game stutters. Removing it changes nothing else.'
    $removeDh = Read-YesNo 'Remove Distant Horizons? (option 2, Optional extras, can put it back)' $lowRam
}
$doGpu = $false
if ($gpuTodo.Count) {
    Write-Host ''
    Write-Note "This PC has two graphics chips ($($gpus -join ' + ')). Laptops often run Minecraft on the slower one."
    $doGpu = Read-YesNo 'Tell Windows to run Minecraft on the faster one?' $true
}

$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$backupDir = Join-Path $GameDir "backups\settings-$stamp"
function Backup-File([string]$Path) {
    New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
    $name = Split-Path -Leaf $Path
    Copy-Item -LiteralPath $Path -Destination (Join-Path $backupDir $name) -Force
}

# ---------------------------------------------------------------- do it

if ($doSettings) {
    foreach ($path in $touched.Keys) {
        if (-not @($changes | Where-Object { $_.Path -eq $path }).Count) { continue }   # loaded but nothing to change
        $f = $touched[$path]
        if ((Read-Text $path) -ne $f.Orig) {   # the game, or another script, changed it while the question was up
            Write-Warn "$path changed while this was running, so it was left alone. Close everything and run this again."
            continue
        }
        Backup-File $path
        if ($f.ContainsKey('Lines')) { Save-Lines $path $f }
        elseif ($f.ContainsKey('Json')) { [IO.File]::WriteAllText($path, $f.Json, $Utf8); $null = Read-Json $path }   # still valid JSON?
        elseif ($f.ContainsKey('Profiles')) { Save-Json $path $f.Profiles; $null = Read-Json $path }
    }
    Write-Step 'Settings changed'
    if (Test-Path -LiteralPath $backupDir) { Write-Note "Copies of the old files are in $backupDir" }
    if ($touched.ContainsKey($profilesPath) -and @($changes | Where-Object { $_.Path -eq $profilesPath }).Count) {
        Write-Note "Memory is set in the launcher's CosmioCraft installation. Check it there too (see the tips)."
    }
}

if ($removeDh) {
    $modsBackup = Join-Path $GameDir "backups\mods-$stamp"
    New-Item -ItemType Directory -Force -Path $modsBackup | Out-Null
    foreach ($j in $dh) { Move-Item -LiteralPath $j.FullName -Destination (Join-Path $modsBackup $j.Name) -Force }
    # Tell the installer it's gone, so its next run doesn't count it as ours and offers it with "no" as the answer.
    $statePath = Join-Path $GameDir 'cosmiocraft-installer.json'
    if (Test-Path -LiteralPath $statePath) {
        Backup-File $statePath
        $st = Read-Json $statePath
        $names = @($dh | ForEach-Object { $_.Name })
        if ($st.PSObject.Properties['installed']) { $st.installed = @($st.installed | Where-Object { $names -notcontains $_ }) }
        if ($st.PSObject.Properties['extras']) { $st.extras = @($st.extras | Where-Object { $_ -ne 'distanthorizons' }) }
        Save-Json $statePath $st
    }
    Write-Step 'Distant Horizons removed'
    Write-Note "The file is in $modsBackup. To put it back, choose 2 (Optional extras) in the menu."
    $dhData = Join-Path $GameDir 'Distant_Horizons_server_data'
    if (Test-Path -LiteralPath $dhData) { Write-Note "Its saved far-away land is in $dhData; delete that folder if you want the disk space back." }
}

if ($doGpu) {
    Write-Step 'Graphics chip'
    if (-not (Test-Path -LiteralPath $GpuKey)) { New-Item -Path $GpuKey -Force | Out-Null }
    $before = @()
    foreach ($j in $gpuTodo) {
        $old = Get-GpuPref $j
        $before += ('{0} = {1}' -f $j, $(if ($old) { $old } else { '(not set)' }))
        New-ItemProperty -LiteralPath $GpuKey -Name $j -Value 'GpuPreference=2;' -PropertyType String -Force | Out-Null
    }
    New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
    [IO.File]::WriteAllText((Join-Path $backupDir 'graphics-preference-before.txt'), ("Windows graphics preference ($GpuKey) before:`r`n" + ($before -join "`r`n") + "`r`n"), $Utf8)
    Write-Note "Set $($gpuTodo.Count) Java program(s) to High performance (Windows Settings > System > Display > Graphics lists them)."
    Write-Note 'Check in game: press F3; the right side should name the faster chip under "Display".'
    Write-Note 'NVIDIA laptops: if it still names the Intel/AMD chip, set javaw.exe to the NVIDIA processor in NVIDIA Control Panel.'
}
if (-not ($doSettings -or $removeDh -or $doGpu)) { Write-Host ''; Write-Note 'Nothing was changed.' }

Show-Tips
Write-Host ''
Write-Note 'Done. Start CosmioCraft from the launcher as usual.'
