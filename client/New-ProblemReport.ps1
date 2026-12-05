<#
Makes a zip on the desktop with what's needed to work out why the game won't start or crashes: the game's latest log,
its newest crash reports, the list of mods in the game folder, the pack version and the PC's Windows, memory,
processor and graphics card. Nothing is sent anywhere: the player decides who gets the file.

Your Windows user name is replaced with <you> in everything it copies, and login details (the values after
--accessToken, --uuid, --xuid, --clientId) with <hidden>. Of a Java crash file (hs_err_pid*.log) only the top part
is kept: the rest holds the game's whole command line. The log still holds your Minecraft name and the servers you
joined.

  -GameDir <folder>   the game folder (the menu passes it)
  -OutDir <folder>    save the zip there instead of on the desktop, and don't open Explorer (for testing)
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)] [string]$GameDir,
    [string]$MinecraftDir = (Join-Path $env:APPDATA '.minecraft'),
    [string]$OutDir
)
. (Join-Path $PSScriptRoot 'Common.ps1')
$PackDir = Join-Path (Split-Path -Parent $PSScriptRoot) 'pack'
$release = Read-Json (Join-Path $PackDir 'release.json')
$manifest = Read-Json (Join-Path $PackDir 'mods.json')

$stamp = Get-Stamp
$name = "$($release.name)-problem-report-$stamp"
$work = Join-Path $env:TEMP $name
New-Item -ItemType Directory -Path $work | Out-Null

# The Windows user name shows up in every path; it is replaced before anything is copied in.
function Hide-User([string]$Text) {
    $Text = $Text.Replace($env:USERPROFILE, '%USERPROFILE%').Replace($env:USERPROFILE.Replace('\', '/'), '%USERPROFILE%')
    return [regex]::Replace($Text, '(?i)\b' + [regex]::Escape($env:USERNAME) + '\b', '<you>')
}
function Add-Text([string]$File, [string]$Text) { Write-Text (Join-Path $work $File) (Hide-User (Hide-Secrets $Text)) }
# -JavaCrash: a Java crash file (hs_err_pid*.log). Only what comes before its first section ("---  S U M M A R Y ---",
# or on old Javas "---  T H R E A D ---") is kept: the error and the problematic frame. The sections hold the game's
# command line, with the player's login token, and the PC's environment variables.
function Add-Log([string]$Path, [string]$As, [switch]$JavaCrash) {
    if (-not (Test-Path -LiteralPath $Path)) { return }
    $fs = [IO.File]::Open($Path, 'Open', 'Read', 'ReadWrite')   # the game may still have it open
    try { $text = (New-Object IO.StreamReader($fs)).ReadToEnd() } finally { $fs.Close() }
    if ($JavaCrash) {
        $section = [regex]::Match($text, '(?m)^-{3,}\s+[A-Z](?: [A-Z])+\s+-{3,}')
        if ($section.Success) { $text = $text.Substring(0, $section.Index) }
        else { $text = (@($text -split "`r?`n" | Where-Object { $_.StartsWith('#') }) -join "`r`n") + "`r`n" }
        $text += "(The rest of the file is left out: it holds the game's command line and login details.)`r`n"
    }
    if ($text.Length -gt 8MB) { $text = $text.Substring($text.Length - 8MB) }
    Add-Text $As $text
}

Write-Step 'Collecting'
try {
    # The PC and the pack.
    $os = Get-CimInstance Win32_OperatingSystem
    $cs = Get-CimInstance Win32_ComputerSystem
    $cpu = @(Get-CimInstance Win32_Processor)[0]
    $gpus = @(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name) (driver $($_.DriverVersion))" })
    $lines = @(
        "Report made $(Get-Date -Format 'yyyy-MM-dd HH:mm') by the $($release.name) $($release.version) menu",
        "Windows:  $($os.Caption) $($os.Version)",
        "Memory:   $([math]::Round($cs.TotalPhysicalMemory / 1GB, 1)) GB",
        "CPU:      $($cpu.Name.Trim())",
        "Graphics: $($gpus -join '; ')",
        "Game folder: $GameDir")
    $state = Join-Path $GameDir 'cosmiocraft-installer.json'
    if (Test-Path -LiteralPath $state) {
        $st = Read-Json $state
        foreach ($p in 'version', 'launcher', 'updated') { if ($st.PSObject.Properties[$p]) { $lines += "Pack $($p): $($st.$p)" } }
        if ($st.PSObject.Properties['extras']) { $lines += "Optional extras: $(@($st.extras) -join ', ')" }
    }
    $profiles = Join-Path $MinecraftDir 'launcher_profiles.json'
    if (Test-Path -LiteralPath $profiles) {
        $p = (Read-Json $profiles).profiles.PSObject.Properties['cosmiocraft']
        if ($p -and $p.Value.PSObject.Properties['javaArgs']) { $lines += "Launcher Java settings: $($p.Value.javaArgs)" }
    }
    Add-Text 'about.txt' (($lines -join "`r`n") + "`r`n")

    # The mods in the game folder, and how they differ from the pack.
    $modsDir = Join-Path $GameDir 'mods'
    $present = @()
    if (Test-Path -LiteralPath $modsDir) { $present = @(Get-ChildItem -LiteralPath $modsDir -File | Sort-Object Name) }
    $packFiles = @($manifest.mods | Where-Object { $_.side -ne 'server' -and ($_.status -eq 'included' -or $_.status -eq 'optional') } | ForEach-Object { $_.filename })
    $required = @($manifest.mods | Where-Object { $_.side -ne 'server' -and $_.status -eq 'included' })
    $m = @("Files in mods\ ($($present.Count)):")
    foreach ($f in $present) { $m += ('  {0,-70} {1,10:N0} bytes{2}' -f $f.Name, $f.Length, $(if ($packFiles -notcontains $f.Name) { '   <- not part of the pack' })) }
    $missing = @($required | Where-Object { @($present | ForEach-Object { $_.Name }) -notcontains $_.filename })
    $m += ''; $m += "Pack mods missing from the folder ($($missing.Count)):"
    foreach ($x in $missing) { $m += "  $($x.filename)" }
    Add-Text 'mods.txt' (($m -join "`r`n") + "`r`n")

    # Logs and crash reports: the newest of each.
    Add-Log (Join-Path $GameDir 'logs\latest.log') 'latest.log'
    $crashes = Join-Path $GameDir 'crash-reports'
    if (Test-Path -LiteralPath $crashes) {
        Get-ChildItem -LiteralPath $crashes -File -Filter *.txt | Sort-Object LastWriteTime -Descending | Select-Object -First 2 |
            ForEach-Object { Add-Log $_.FullName "crash-report-$($_.Name)" }
    }
    Get-ChildItem -LiteralPath $GameDir -File -Filter 'hs_err_pid*.log' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending |
        Select-Object -First 1 | ForEach-Object { Add-Log $_.FullName "java-crash-$($_.Name)" -JavaCrash }

    $zip = Join-Path $(if ($OutDir) { $OutDir } else { [Environment]::GetFolderPath('Desktop') }) "$name.zip"
    Compress-Archive -Path (Join-Path $work '*') -DestinationPath $zip
} finally {
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Step 'Done'
Write-Note "Saved $(if ($OutDir) { "in $($OutDir)" } else { 'on your desktop' }): $name.zip"
Write-Note 'Send it to whoever helps you (your server owner, or attach it to an issue on the pack''s GitHub page).'
Write-Note 'Your Windows user name and login details are hidden in it; the log still shows your Minecraft name and the'
Write-Note 'servers you joined.'
if (-not $OutDir) { Start-Process explorer.exe -ArgumentList "/select,`"$zip`"" }
exit 0
