<#
A benchmark: records how the game runs while the player plays, and saves a report for whoever helps tune it.

Start the game and get into the world or server you normally play on, then start this from the menu. Play as usual
(walk, explore, fight, build) for the time you choose; 10 minutes gives a fair picture. Every 2 seconds it notes:
  - how busy the processor is, for the whole PC, for the game, and for the game's busiest thread (the one that
    draws the frames: when it is at 100% of a core, the processor is what limits the frame rate);
  - the game's memory, the PC's free memory, and whether Windows is swapping memory to disk;
  - how busy the graphics card is, and its memory used by the game (Windows' own counters, where available).
At the end it asks what frame rate F3 showed, and saves a zip on the desktop: a summary with what the numbers
suggest, every sample (CSV), the game's video and memory settings, the mod list, and the game's log.
Nothing is sent anywhere. Your Windows user name is replaced with <you> in everything it saves.

  -GameDir <folder>   the game folder (the menu passes it)
  -Minutes <n>        how long to record (asks if not given)
  -ProcessId <id>     the game's process, if it isn't found by its window title (Task Manager > Details shows it)
  -OutDir <folder>    save the zip there instead of on the desktop, and don't open Explorer (for testing)
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)] [string]$GameDir,
    [string]$MinecraftDir = (Join-Path $env:APPDATA '.minecraft'),
    [string]$OutDir,
    [ValidateRange(1, 120)] [int]$Minutes,
    [int]$ProcessId
)
. (Join-Path $PSScriptRoot 'Common.ps1')
$PackDir = Join-Path (Split-Path -Parent $PSScriptRoot) 'pack'
$release = Read-Json (Join-Path $PackDir 'release.json')
$manifest = Read-Json (Join-Path $PackDir 'mods.json')

function Hide-User([string]$Text) {
    $Text = $Text.Replace($env:USERPROFILE, '%USERPROFILE%').Replace($env:USERPROFILE.Replace('\', '/'), '%USERPROFILE%')
    return [regex]::Replace($Text, '(?i)\b' + [regex]::Escape($env:USERNAME) + '\b', '<you>')
}
function Get-Percentile([double[]]$Values, [double]$P) {
    if (-not $Values.Count) { return $null }
    $sorted = @($Values | Sort-Object)
    $i = [math]::Min($sorted.Count - 1, [math]::Max(0, [int][math]::Ceiling($P / 100 * $sorted.Count) - 1))
    return [double]$sorted[$i]
}
function Get-GameProcess {
    if ($ProcessId) { return Get-Process -Id $ProcessId -ErrorAction SilentlyContinue }
    @(Get-Process -Name java, javaw -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -match '(?i)minecraft' } |
        Sort-Object WorkingSet64 -Descending) | Select-Object -First 1
}

# Q stops the recording early. (No console to read keys from, as when the input is redirected: never.)
function Test-QuitKey {
    try { return [Console]::KeyAvailable -and [Console]::ReadKey($true).Key -eq 'Q' } catch { return $false }
}

Write-Step "Benchmark: how $($release.name) runs on this PC"
$game = Get-GameProcess
while (-not $game) {
    Write-Note 'Start the game and get into the world or server you usually play on. Then come back here.'
    if ("$(Read-Host 'Press Enter when you are in the game (or type q to go back)')".Trim() -eq 'q') { exit 0 }
    $game = Get-GameProcess
}
if (-not $Minutes) { $Minutes = Read-Number 'How many minutes should it record? (10 gives a fair picture)' 10 1 120 }

$cores = [Environment]::ProcessorCount
$counterPaths = @('\Processor(_Total)\% Processor Time', '\Memory\Pages Input/sec',
                  "\GPU Engine(pid_$($game.Id)_*engtype_3D)\Utilization Percentage", "\GPU Process Memory(pid_$($game.Id)_*)\Dedicated Usage")
$useCounters = $true
try { $null = Get-Counter -Counter $counterPaths[0] -MaxSamples 1 -ErrorAction Stop } catch { $useCounters = $false }

Write-Host ''
Write-Host "Recording for $Minutes minutes. Go back to the game and play as you normally do." -ForegroundColor Green
Write-Host 'To stop early, come back to this window and press Q.' -ForegroundColor DarkGray
$samples = New-Object System.Collections.Generic.List[object]
$start = Get-Date
$end = $start.AddMinutes($Minutes)
$lastCpu = $game.TotalProcessorTime.TotalMilliseconds
$lastThreads = @{}
foreach ($t in $game.Threads) { try { $lastThreads[$t.Id] = $t.TotalProcessorTime.TotalMilliseconds } catch { } }
$lastTime = Get-Date
$closed = $false; $stoppedEarly = $false
while ((Get-Date) -lt $end) {
    if (Test-QuitKey) { $stoppedEarly = $true; break }
    $sys = @{ cpu = $null; pagesIn = $null; gpu = $null; gpuMem = $null }
    if ($useCounters) {
        try {
            $c = Get-Counter -Counter $counterPaths -MaxSamples 1 -ErrorAction SilentlyContinue
            foreach ($s in $c.CounterSamples) {
                if ($s.Path -like '*\processor(_total)\*') { $sys.cpu = $s.CookedValue }
                elseif ($s.Path -like '*\memory\pages input/sec') { $sys.pagesIn = $s.CookedValue }
                elseif ($s.Path -like '*\gpu engine(*') { $sys.gpu = [double]$sys.gpu + $s.CookedValue }
                elseif ($s.Path -like '*\gpu process memory(*') { $sys.gpuMem = [double]$sys.gpuMem + $s.CookedValue }
            }
        } catch { }
    } else { Start-Sleep -Seconds 1 }
    Start-Sleep -Milliseconds 1000
    try { $game.Refresh(); if ($game.HasExited) { throw 'closed' } } catch { $closed = $true; break }
    $now = Get-Date
    $ms = ($now - $lastTime).TotalMilliseconds
    $cpu = $game.TotalProcessorTime.TotalMilliseconds
    $busiest = 0.0
    foreach ($t in $game.Threads) {
        try {
            $tt = $t.TotalProcessorTime.TotalMilliseconds
            if ($lastThreads.ContainsKey($t.Id)) { $busiest = [math]::Max($busiest, ($tt - $lastThreads[$t.Id]) / $ms * 100) }
            $lastThreads[$t.Id] = $tt
        } catch { }
    }
    $freeMB = [math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1024)
    $samples.Add([pscustomobject]@{
        Seconds = [int]($now - $start).TotalSeconds
        PcCpuPercent = if ($null -ne $sys.cpu) { [math]::Round($sys.cpu, 1) } else { '' }
        GameCpuPercent = [math]::Round(($cpu - $lastCpu) / $ms * 100 / $cores, 1)
        BusiestThreadPercentOfCore = [math]::Round([math]::Min(100, $busiest), 1)
        GameMemoryMB = [math]::Round($game.WorkingSet64 / 1MB)
        FreeMemoryMB = $freeMB
        SwapInPerSecond = if ($null -ne $sys.pagesIn) { [math]::Round($sys.pagesIn, 1) } else { '' }
        GpuPercent = if ($null -ne $sys.gpu) { [math]::Round([math]::Min(100, $sys.gpu), 1) } else { '' }
        GpuMemoryMB = if ($null -ne $sys.gpuMem) { [math]::Round($sys.gpuMem / 1MB) } else { '' }
    })
    $lastCpu = $cpu; $lastTime = $now
    $left = [math]::Max(0, [int]($end - $now).TotalSeconds)
    Write-Host ("`r   {0}:{1:00} left, {2} samples   " -f [int][math]::Floor($left / 60), ($left % 60), $samples.Count) -NoNewline
}
Write-Host ''
if ($samples.Count -lt 5) { Stop-Script 'Too few samples to say anything (the game closed, or it was stopped right away). Try again.' }
if ($closed) { Write-Warn "The game closed after $([int]($samples[$samples.Count - 1].Seconds / 60)) minutes; the report covers the time until then." }

Write-Step 'A few questions'
$fps = "$(Read-Host 'What frame rate did F3 show most of the time? (a number, or Enter to skip)')".Trim()
$stutter = Read-YesNo 'Did it stutter or freeze for a moment now and then?' $false
$comment = "$(Read-Host 'Anything else worth knowing? (one line, or Enter to skip)')".Trim()

# ---------------------------------------------------------------- what the numbers say

# A column's numbers. Missing readings are '' (compared as text: 0 -ne '' is false in PowerShell).
function Get-Column([string]$Name) { @($samples | ForEach-Object { $_.$Name } | Where-Object { "$_" -ne '' } | ForEach-Object { [double]$_ }) }
$stats = [ordered]@{}
foreach ($col in 'PcCpuPercent', 'GameCpuPercent', 'BusiestThreadPercentOfCore', 'GameMemoryMB', 'FreeMemoryMB', 'SwapInPerSecond', 'GpuPercent', 'GpuMemoryMB') {
    $v = @(Get-Column $col)
    if ($v.Count) {
        $stats[$col] = [pscustomobject]@{ Avg = [math]::Round(($v | Measure-Object -Average).Average, 1); Median = Get-Percentile $v 50; P95 = Get-Percentile $v 95
                                          Min = ($v | Measure-Object -Minimum).Minimum; Max = ($v | Measure-Object -Maximum).Maximum }
    }
}
$findings = @()
if ($stats.Contains('BusiestThreadPercentOfCore') -and $stats.BusiestThreadPercentOfCore.Median -ge 85) {
    $findings += 'The processor limits the frame rate: the game''s main thread was at or near a full core most of the time. Lower Render Distance and Simulation Distance, Entity Distance, and Max Shadow Distance with shaders; Distant Horizons adds load too.'
}
if ($stats.Contains('GpuPercent') -and $stats.GpuPercent.Median -ge 90) {
    $findings += 'The graphics card limits the frame rate: it was busy almost all the time. Turn shaders off (K), lower Render Distance, set Graphics to Fast or lower the window size, and leave clouds off.'
}
if (($stats.Contains('FreeMemoryMB') -and $stats.FreeMemoryMB.Min -lt 700) -or ($stats.Contains('SwapInPerSecond') -and $stats.SwapInPerSecond.Median -gt 30)) {
    $findings += 'The PC ran short of memory and Windows swapped to disk, which causes stutters. Close other programs (browsers, Discord''s overlay), and on an 8 GB PC give the game no more than 4 GB and remove Distant Horizons.'
}
if ($stats.Contains('PcCpuPercent') -and $stats.Contains('GameCpuPercent') -and ($stats.PcCpuPercent.Median - $stats.GameCpuPercent.Median) -ge 30) {
    $findings += 'Other programs used a lot of the processor while the game ran. Check Task Manager for what else is busy.'
}
if (-not $findings.Count) { $findings += 'Nothing stands out as the limit: the processor, graphics card and memory all had room to spare. If the frame rate still feels low, compare it with Max Framerate and VSync in Video Settings.' }

# ---------------------------------------------------------------- the report

$stamp = Get-Stamp
$name = "$($release.name)-benchmark-$stamp"
$work = Join-Path $env:TEMP $name
New-Item -ItemType Directory -Path $work | Out-Null
try {
    $os = Get-CimInstance Win32_OperatingSystem
    $cs = Get-CimInstance Win32_ComputerSystem
    $cpuInfo = @(Get-CimInstance Win32_Processor)[0]
    $gpus = @(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name) (driver $($_.DriverVersion))" })
    $state = Join-Path $GameDir 'cosmiocraft-installer.json'
    $st = if (Test-Path -LiteralPath $state) { Read-Json $state } else { $null }
    $javaArgs = ''
    $profiles = Join-Path $MinecraftDir 'launcher_profiles.json'
    if (Test-Path -LiteralPath $profiles) {
        $p = (Read-Json $profiles).profiles.PSObject.Properties['cosmiocraft']
        if ($p -and $p.Value.PSObject.Properties['javaArgs']) { $javaArgs = $p.Value.javaArgs }
    }

    $s = @("$($release.name) benchmark, $(Get-Date -Format 'yyyy-MM-dd HH:mm'), menu version $($release.version)",
           "Recorded $('{0:N1}' -f ($samples[$samples.Count - 1].Seconds / 60)) minutes, $($samples.Count) samples$(if ($stoppedEarly) { ' (stopped early)' })$(if ($closed) { ' (the game closed)' })",
           '',
           "PC:        $($os.Caption), $([math]::Round($cs.TotalPhysicalMemory / 1GB, 1)) GB memory, $($cpuInfo.Name.Trim()) ($cores threads)",
           "Graphics:  $($gpus -join '; ')",
           "Pack:      $(if ($st -and $st.PSObject.Properties['version']) { $st.version } else { 'unknown' }), extras: $(if ($st -and $st.PSObject.Properties['extras']) { @($st.extras) -join ', ' } else { 'none recorded' })",
           "Memory for the game: $(if ($javaArgs -match '-Xmx(\S+)') { $Matches[1] } else { 'not found (set in the launcher)' })",
           '',
           'The player says:',
           "  F3 frame rate: $(if ($fps) { $fps } else { '(not given)' })",
           "  Stutters:      $(if ($stutter) { 'yes' } else { 'no' })",
           "  Notes:         $(if ($comment) { $comment } else { '(none)' })",
           '',
           'What the numbers suggest:')
    foreach ($f in $findings) { $s += "  - $f" }
    $s += ''
    $s += 'Numbers (Avg / Median / 95th percentile / Min / Max):'
    $labels = @{ PcCpuPercent = 'Whole PC processor %'; GameCpuPercent = 'Game processor % (all cores)'; BusiestThreadPercentOfCore = 'Busiest game thread, % of one core'
                 GameMemoryMB = 'Game memory MB'; FreeMemoryMB = 'Free PC memory MB'; SwapInPerSecond = 'Swapped in from disk, pages/s'
                 GpuPercent = 'Graphics card busy %'; GpuMemoryMB = 'Graphics memory used by the game MB' }
    foreach ($k in $stats.Keys) { $x = $stats[$k]; $s += ('  {0,-38} {1,8} {2,8} {3,8} {4,8} {5,8}' -f $labels[$k], $x.Avg, $x.Median, $x.P95, $x.Min, $x.Max) }
    if (-not $useCounters) { $s += '  (Windows'' performance counters were not available, so the graphics card and swapping were not measured.)' }
    Write-Text (Join-Path $work 'summary.txt') (Hide-User (($s -join "`r`n") + "`r`n"))
    $samples | Export-Csv -LiteralPath (Join-Path $work 'samples.csv') -NoTypeInformation -Encoding ASCII

    # The game's settings that matter for speed.
    $set = @('options.txt (video):')
    $wantOpts = 'renderDistance', 'simulationDistance', 'graphicsMode', 'maxFps', 'enableVsync', 'biomeBlendRadius', 'entityDistanceScaling',
                'mipmapLevels', 'particles', 'renderClouds', 'entityShadows', 'ao', 'fullscreen', 'guiScale', 'fov'
    $opt = Join-Path $GameDir 'options.txt'
    if (Test-Path -LiteralPath $opt) {
        foreach ($l in (Read-Lines $opt).Lines) { $k = ($l -split ':', 2)[0]; if ($wantOpts -contains $k) { $set += "  $l" } }
    }
    foreach ($f in 'config\sodium-options.json', 'config\iris.properties', 'config\DistantHorizons.toml') {
        $path = Join-Path $GameDir $f
        if (Test-Path -LiteralPath $path) {
            $text = Read-Text $path
            if ($text.Length -gt 20000) { $text = $text.Substring(0, 20000) + "`r`n(cut)" }
            $set += ''; $set += "$($f):"; $set += $text
        }
    }
    Write-Text (Join-Path $work 'settings.txt') (Hide-User (($set -join "`r`n") + "`r`n"))

    $modsDir = Join-Path $GameDir 'mods'
    $packFiles = @($manifest.mods | Where-Object { $_.side -ne 'server' -and $_.status -ne 'rejected' } | ForEach-Object { $_.filename })
    $m = @(Get-ChildItem -LiteralPath $modsDir -File -Filter *.jar -ErrorAction SilentlyContinue | Sort-Object Name |
        ForEach-Object { '{0,-70} {1,6:N1} MB{2}' -f $_.Name, ($_.Length / 1MB), $(if ($packFiles -notcontains $_.Name) { '   <- not part of the pack' }) })
    Write-Text (Join-Path $work 'mods.txt') ((@("$($m.Count) mods in the game folder:") + $m) -join "`r`n")

    $log = Join-Path $GameDir 'logs\latest.log'
    if (Test-Path -LiteralPath $log) {
        $fs = [IO.File]::Open($log, 'Open', 'Read', 'ReadWrite')
        try { $text = (New-Object IO.StreamReader($fs)).ReadToEnd() } finally { $fs.Close() }
        if ($text.Length -gt 8MB) { $text = $text.Substring($text.Length - 8MB) }
        Write-Text (Join-Path $work 'latest.log') (Hide-User (Hide-Secrets $text))
    }

    $zip = Join-Path $(if ($OutDir) { $OutDir } else { [Environment]::GetFolderPath('Desktop') }) "$name.zip"
    Compress-Archive -Path (Join-Path $work '*') -DestinationPath $zip
} finally {
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Step 'What the numbers suggest'
foreach ($f in $findings) { Write-Note "- $f" }
Write-Step 'Saved'
Write-Note "$(if ($OutDir) { "In $($OutDir)" } else { 'On your desktop' }): $name.zip"
Write-Note 'Send it to whoever helps you tune the game. It holds no passwords; your Windows user name is hidden in it.'
if (-not $OutDir) { Start-Process explorer.exe -ArgumentList "/select,`"$zip`"" }
exit 0
