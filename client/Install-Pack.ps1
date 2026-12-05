<#
Installs or updates the pack in a player's game: Minecraft + NeoForge + every mod in pack\mods.json, then the pack's
keys and settings (Set-PackDefaults.ps1). CosmioCraft.ps1 (the menu) runs it; it can also run on its own.

  1. Asks which launcher the player uses (the first time).
  2. Minecraft Launcher or SKlauncher: installs NeoForge and adds an installation with its own game folder
     (%APPDATA%\.minecraft\instances\<pack name>), so other installs and worlds aren't touched.
     Other launchers: the player makes a NeoForge instance, then picks it here.
  3. Downloads every mod the game needs and checks each file's SHA-512. A file that doesn't match is refused and
     nothing in the game is changed. Mods it replaces, or that left the pack, go to backups\mods-<date>\ in the game
     folder. Mods the player added are left alone.
On later runs it only downloads what changed, and asks only about optional extras that are new. It never asks for a
Minecraft, Microsoft or any other password.

Options (the menu passes the first ones; the rest are for testing):
  -Launcher official|sklauncher|other   skip the launcher question
  -GameDir <folder>         with -Launcher other: the instance's game folder (skips the picker)
  -ChooseExtras             ask about every optional extra again
  -ToolState <file>         where to note the launcher and game folder for the menu
  -MemoryGB <n>             skip the memory question
  -Optional all|none        skip the optional-extras questions
  -MinecraftDir <folder>    another .minecraft folder
  -SkipOpenCheck            don't wait for Minecraft and the launchers to be closed (test folders only)
  -DryRun                   show what would happen, change nothing
#>
[CmdletBinding()]
param(
    [ValidateSet('official', 'sklauncher', 'other')] [string]$Launcher,
    [string]$GameDir,
    [switch]$ChooseExtras,
    [string]$ToolState,
    [ValidateRange(2, 32)] [int]$MemoryGB,
    [ValidateSet('ask', 'all', 'none')] [string]$Optional = 'ask',
    [string]$MinecraftDir = (Join-Path $env:APPDATA '.minecraft'),
    [switch]$SkipOpenCheck,
    [switch]$DryRun
)
. (Join-Path $PSScriptRoot 'Common.ps1')
$PackDir = Join-Path (Split-Path -Parent $PSScriptRoot) 'pack'
$ProfileKey = 'cosmiocraft'

# ---------------------------------------------------------------- the mod list

$manifestPath = Join-Path $PackDir 'mods.json'
if (-not (Test-Path -LiteralPath $manifestPath)) { Stop-Script "pack\mods.json is missing. Unzip the whole release and run it from there." }
$manifest = Read-Json $manifestPath
$release = Read-Json (Join-Path $PackDir 'release.json')
$PackName = $release.name
$loader = $manifest.loader
if ($loader.name -ne 'neoforge') { Stop-Script "The menu only supports NeoForge, but mods.json asks for '$($loader.name)'." }
$VersionId = "neoforge-$($loader.version)"
$InPack = @('included')

$required = @($manifest.mods | Where-Object { ($_.side -eq 'client' -or $_.side -eq 'both') -and $InPack -contains $_.status })
$extras = @($manifest.mods | Where-Object { ($_.side -eq 'client' -or $_.side -eq 'both') -and $_.status -eq 'optional' })
foreach ($m in $required + $extras) {
    if ($m.filename -notmatch '^[^\\/:*?"<>|]+\.jar$' -or $m.sha512 -notmatch '^[0-9a-fA-F]{128}$') { Stop-Script "mods.json has a bad entry for '$($m.name)'." }
}

Write-Host ''
Write-Host "$PackName $($release.version): Minecraft $($manifest.minecraft), NeoForge $($loader.version), $($required.Count) mods" -ForegroundColor Green
if ($DryRun) { Write-Host 'DRY RUN: nothing will be downloaded or changed.' -ForegroundColor Yellow }

# ---------------------------------------------------------------- launcher and game folder

if (-not $Launcher) {
    $pick = Read-Choice 'Which launcher do you play Minecraft with?' @(
        'Minecraft Launcher (the official one from Mojang / Microsoft)',
        'SKlauncher',
        'Another launcher (Prism, MultiMC, CurseForge, Modrinth App, ATLauncher, ...)')
    $Launcher = @('official', 'sklauncher', 'other')[$pick - 1]
}
$LauncherName = @{ official = 'the Minecraft Launcher'; sklauncher = 'SKlauncher'; other = 'your launcher' }[$Launcher]

$totalGB = [int][math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)
$suggestGB = if ($totalGB -ge 16) { 6 } elseif ($totalGB -ge 12) { 5 } elseif ($totalGB -ge 8) { 4 } else { 3 }

# Instances other launchers keep in their usual places: Prism, CurseForge, Modrinth App.
function Find-Instances {
    $list = @()
    $prism = Join-Path $env:APPDATA 'PrismLauncher\instances'
    if (Test-Path -LiteralPath $prism) {
        foreach ($d in Get-ChildItem -LiteralPath $prism -Directory) {
            if (-not (Test-Path -LiteralPath (Join-Path $d.FullName 'instance.cfg'))) { continue }
            $game = Join-Path $d.FullName 'minecraft'
            if (-not (Test-Path -LiteralPath $game)) { $game = Join-Path $d.FullName '.minecraft' }
            $list += [pscustomobject]@{ Label = "Prism Launcher: $($d.Name)"; Path = $game }
        }
    }
    $curse = Join-Path $env:USERPROFILE 'curseforge\minecraft\Instances'
    if (Test-Path -LiteralPath $curse) {
        foreach ($d in Get-ChildItem -LiteralPath $curse -Directory) { $list += [pscustomobject]@{ Label = "CurseForge: $($d.Name)"; Path = $d.FullName } }
    }
    $modrinth = Join-Path $env:APPDATA 'ModrinthApp\profiles'
    if (Test-Path -LiteralPath $modrinth) {
        foreach ($d in Get-ChildItem -LiteralPath $modrinth -Directory) { $list += [pscustomobject]@{ Label = "Modrinth App: $($d.Name)"; Path = $d.FullName } }
    }
    return $list
}

if ($Launcher -eq 'other') {
    if ($GameDir -and -not (Test-Path -LiteralPath $GameDir)) {
        Write-Warn "The game folder used last time isn't there any more ($GameDir): choose it again."
        $GameDir = ''
    }
    if (-not $GameDir) {
        Write-Step 'Make the instance in your launcher first'
        Write-Note "1. Create a new instance (profile) for Minecraft $($manifest.minecraft) with NeoForge $($loader.version)."
        Write-Note "2. Give it about $suggestGB GB of memory (this PC has $totalGB GB)."
        Write-Note '3. Start it once until the main menu appears, then quit the game.'
        $null = Read-Host 'Press Enter when that is done'
        $instances = @(Find-Instances)
        $labels = @($instances | ForEach-Object { $_.Label }) + 'Choose the folder myself'
        $pick = Read-Choice 'Which instance is it?' $labels
        if ($pick -le $instances.Count) { $GameDir = $instances[$pick - 1].Path }
        else { $GameDir = Select-Folder "Choose the instance's game folder (the one with, or for, the 'mods' folder)" }
        if (-not $GameDir) { Stop-Script 'No folder chosen.' }
    }
    if (-not (Test-Path -LiteralPath $GameDir -PathType Container)) { Stop-Script "The folder $GameDir doesn't exist." }
    $GameDir = Get-FullPath $GameDir
    if ((Split-Path -Leaf $GameDir) -eq 'mods') { $GameDir = Split-Path -Parent $GameDir }
    $pack = Join-Path (Split-Path -Parent $GameDir) 'mmc-pack.json'   # Prism / MultiMC say which loader they use
    if (Test-Path -LiteralPath $pack) {
        $nf = @((Read-Json $pack).components | Where-Object { $_.uid -eq 'net.neoforged' })
        if ($nf.Count -eq 0) { Write-Warn "That instance doesn't have NeoForge. Add NeoForge $($loader.version) to it in your launcher." }
        elseif ($nf[0].version -ne $loader.version) { Write-Warn "That instance has NeoForge $($nf[0].version). The pack uses $($loader.version); change it in your launcher." }
    }
} else {
    $GameDir = Join-Path $MinecraftDir "instances\$PackName"
    if (-not (Test-Path -LiteralPath $MinecraftDir)) {
        Stop-Script "There's no Minecraft folder at $MinecraftDir. Start $LauncherName once, sign in, and close it. Then run this again."
    }
}
Write-Note "Game folder: $GameDir"

# ---------------------------------------------------------------- questions

$statePath = Join-Path $GameDir 'cosmiocraft-installer.json'   # which files in mods\ this installer put there, and more
$state = $null
if (Test-Path -LiteralPath $statePath) { $state = Read-Json $statePath }
# A state file with no mod list (Set-PackDefaults.ps1 makes one in a folder it found) means a first install here.
$isUpdate = $null -ne $state -and $null -ne $state.PSObject.Properties['installed']

$profilesPath = Join-Path $MinecraftDir 'launcher_profiles.json'
# Older Microsoft Store versions of the launcher kept their installations in a file of their own.
$storeProfiles = Join-Path $MinecraftDir 'launcher_profiles_microsoft_store.json'
if ($Launcher -eq 'official' -and -not (Test-Path -LiteralPath $profilesPath) -and (Test-Path -LiteralPath $storeProfiles)) { $profilesPath = $storeProfiles }
if ($Launcher -ne 'other' -and -not $MemoryGB) {
    $current = 0
    if (Test-Path -LiteralPath $profilesPath) {
        $old = (Read-Json $profilesPath).profiles.PSObject.Properties[$ProfileKey]
        if ($old -and $old.Value.PSObject.Properties['javaArgs'] -and $old.Value.javaArgs -match '-Xmx(\d+)G') { $current = [int]$Matches[1] }
    }
    # $MemoryGB only takes 2 to 32 (anything else stops the script), so the values are kept in that range.
    $maxGB = [math]::Min(32, [math]::Max(2, $totalGB - 2))
    if ($isUpdate -and $current) {
        $MemoryGB = [math]::Min(32, [math]::Max(2, $current))   # an update keeps the player's memory setting
    } else {
        $default = [math]::Min($maxGB, [math]::Max(2, $(if ($current) { $current } else { $suggestGB })))
        Write-Host ''
        Write-Host "Memory for Minecraft: this PC has $totalGB GB. $suggestGB GB suits this pack; leave the rest for Windows." -ForegroundColor Cyan
        $MemoryGB = Read-Number 'How many GB?' $default 2 $maxGB
    }
}

# Optional extras: the first time (and with -ChooseExtras) every one is offered, defaulting to the last choice;
# on an update only the extras that are new since the last run.
$lastExtras = @(); $seen = @()
if ($isUpdate) {
    if ($state.PSObject.Properties['extras']) { $lastExtras = @($state.extras) }
    else { $lastExtras = @($extras | Where-Object { @($state.installed) -contains $_.filename } | ForEach-Object { $_.slug }) }
    $seen = if ($state.PSObject.Properties['extras_offered']) { @($state.extras_offered) } else { @($extras | ForEach-Object { $_.slug }) }
}
$chosenExtras = @()
foreach ($m in $extras) {
    $ask = $ChooseExtras -or -not $isUpdate -or $seen -notcontains $m.slug
    $want = switch ($Optional) {
        'all' { $true }
        'none' { $false }
        default { if ($ask) { Read-YesNo "Optional: $($m.name). $($m.notes) Install it?" ($lastExtras -contains $m.slug) } else { $lastExtras -contains $m.slug } }
    }
    if ($want) { $chosenExtras += $m }
}
$wanted = @($required + $chosenExtras)
$wantedSlugs = @($wanted | ForEach-Object { $_.slug })
foreach ($m in $wanted) { foreach ($r in @($m.requires)) { if ($r -and $wantedSlugs -notcontains $r) { Stop-Script "$($m.name) needs '$r', which isn't in the list." } } }

# ---------------------------------------------------------------- launcher closed, Java, NeoForge

$needNeoForge = $false
if ($Launcher -ne 'other') {
    $versionJson = Join-Path $MinecraftDir "versions\$VersionId\$VersionId.json"
    $clientJar = Join-Path $MinecraftDir "libraries\net\neoforged\neoforge\$($loader.version)\neoforge-$($loader.version)-client.jar"
    $needNeoForge = -not ((Test-Path -LiteralPath $versionJson) -and (Test-Path -LiteralPath $clientJar))
    if (-not (Test-Path -LiteralPath $profilesPath) -and $Launcher -eq 'official') {
        Stop-Script "The Minecraft Launcher hasn't been set up on this PC yet. Start it once, sign in, and close it. Then run this again."
    }
}

if (-not $DryRun -and -not $SkipOpenCheck) { Wait-GameClosed -Launchers }

$work = Join-Path $env:TEMP ("cosmiocraft-install-" + [Guid]::NewGuid().ToString('N').Substring(0, 8))
$oldMods = Join-Path $GameDir "backups\mods-$(Get-Stamp)"
if (-not $DryRun) {
    # Downloads left behind by a run whose window was closed part-way.
    Get-ChildItem -LiteralPath $env:TEMP -Directory -Filter 'cosmiocraft-install-*' -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
    New-Item -ItemType Directory -Path $work | Out-Null
}

try {
    # ------------------------------------------------------------ downloads: NeoForge's installer and every mod are
    # fetched and checked first; nothing in the game or the launcher changes until all of them are here.

    if ($Launcher -ne 'other') {
        Write-Step "NeoForge $($loader.version)"
        if (-not $needNeoForge) {
            Write-Note 'Already installed.'
        } elseif ($DryRun) {
            Write-Note 'Would download the NeoForge installer and install it.'
        } else {
            $java = Find-Java 21 $MinecraftDir
            if (-not $java) {
                Stop-Script "Java 21 wasn't found. In $LauncherName, play plain Minecraft $($manifest.minecraft) once (it downloads Java), close it, then run this again."
            }
            $jar = Join-Path $work "neoforge-$($loader.version)-installer.jar"
            Write-Note 'Downloading the installer...'
            Get-CheckedFile $loader.installer_url $jar $loader.installer_sha256 'SHA256'
        }
    }

    Write-Step 'Mods'
    $modsDir = Join-Path $GameDir 'mods'
    $ours = @()
    if ($isUpdate) { $ours = @($state.installed) }

    $toGet = @(); $keep = 0
    foreach ($m in $wanted) {
        $dest = Join-Path $modsDir $m.filename
        if ((Test-Path -LiteralPath $dest) -and (Test-FileHash $dest $m.sha512 'SHA512')) { $keep++ } else { $toGet += $m }
    }
    $wantedNames = @($wanted | ForEach-Object { $_.filename })
    $present = @()
    if (Test-Path -LiteralPath $modsDir) { $present = @(Get-ChildItem -LiteralPath $modsDir -File -Filter *.jar | ForEach-Object { $_.Name }) }
    $toMove = @(); $theirs = @(); $foreign = @()
    foreach ($f in $present) {
        $replaced = $toGet | Where-Object { $_.filename -eq $f }
        if ($replaced) { $toMove += $f }                                           # wrong copy of a file we need
        elseif ($wantedNames -contains $f) { continue }
        elseif ($isUpdate -and $ours -notcontains $f) { $theirs += $f }           # added by the player after we installed: leave it
        elseif (-not $isUpdate -and $Launcher -eq 'other') { $foreign += $f }     # first run in another launcher's instance: ask
        else { $toMove += $f }                                                    # first run in our own folder: clear it; later: our old versions
    }
    if ($foreign.Count) {
        Write-Note "The mods folder already has $($foreign.Count) mods that aren't part of $PackName (another pack's, or ones you added)."
        if (-not $DryRun -and (Read-YesNo "Move them to the game folder's backups folder? (Mods from another pack can make the game crash.)" $false)) { $toMove += $foreign }
        else { $theirs += $foreign }
    }
    $bytesToGet = 0
    foreach ($m in $toGet) { $bytesToGet += $m.size }
    $mb = [math]::Round($bytesToGet / 1MB)
    Write-Note "$keep already up to date, $($toGet.Count) to download ($mb MB), $($toMove.Count) to move to the backup folder."

    if ($DryRun) {
        $toGet | ForEach-Object { Write-Note "  + $($_.filename)" }
        $toMove | ForEach-Object { Write-Note "  - $_" }
    } else {
        $i = 0
        foreach ($m in $toGet) {
            $i++
            Write-Note ("[{0}/{1}] {2} {3}" -f $i, $toGet.Count, $m.name, $m.version)
            Get-CheckedFile $m.url (Join-Path $work "$i.jar") $m.sha512 'SHA512'
        }
    }

    # ------------------------------------------------------------ install: NeoForge, the launcher's installation, the mods

    if ($Launcher -ne 'other') {
        # Before anything (the NeoForge installer included) changes the launcher's file, keep two copies of it:
        # as it was before this installer's first run, and as it was before this run.
        $profileBackups = Join-Path $GameDir 'backups'
        $before = $null
        if (-not $DryRun) {
            if (-not (Test-Path -LiteralPath $profilesPath)) { Save-Json $profilesPath ([pscustomobject]@{ profiles = [pscustomobject]@{} }) }   # SKlauncher, first time
            New-Item -ItemType Directory -Force -Path $profileBackups | Out-Null
            $firstCopy = Join-Path $profileBackups 'launcher_profiles-original.json'
            if (-not (Test-Path -LiteralPath $firstCopy)) { Copy-Item -LiteralPath $profilesPath -Destination $firstCopy }
            $lastCopy = Join-Path $profileBackups 'launcher_profiles-previous.json'
            Copy-Item -LiteralPath $profilesPath -Destination $lastCopy -Force
            $before = Read-Json $lastCopy
        }

        if ($needNeoForge -and -not $DryRun) {
            Write-Step "Installing NeoForge $($loader.version)"
            Write-Note 'This takes a minute or two...'
            $log = Join-Path $work 'neoforge-install.log'
            $tempBefore = @(Get-ChildItem -LiteralPath $env:TEMP -Directory -Filter 'neoforge_installer*' -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
            Push-Location $work
            try {
                $ErrorActionPreference = 'Continue'
                & $java -jar $jar --install-client $MinecraftDir *> $log
                $code = $LASTEXITCODE
                $ErrorActionPreference = 'Stop'
            } finally { Pop-Location }
            # The NeoForge installer leaves a temp folder behind each time; remove the one it just made.
            Get-ChildItem -LiteralPath $env:TEMP -Directory -Filter 'neoforge_installer*' -ErrorAction SilentlyContinue |
                Where-Object { $tempBefore -notcontains $_.FullName } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
            if ($code -ne 0 -or -not (Test-Path -LiteralPath $versionJson)) {
                Get-Content -LiteralPath $log -Tail 15 | ForEach-Object { Write-Host "     $_" }
                $kept = Join-Path $env:TEMP 'cosmiocraft-neoforge-install.log'
                Copy-Item -LiteralPath $log -Destination $kept -Force
                Stop-Script "NeoForge didn't install (exit code $code). The full log is $kept"
            }
            Write-Note 'Installed.'
        }

        Write-Step "The '$PackName' installation in $LauncherName"
        if ($DryRun) {
            Write-Note "Would add/update it: version $VersionId, game folder above, $MemoryGB GB of memory."
        } else {
            $data = Read-Json $profilesPath
            if (-not $data.PSObject.Properties['profiles']) { $data | Add-Member -NotePropertyName profiles -NotePropertyValue ([pscustomobject]@{}) }
            # The NeoForge installer adds its own "NeoForge" installation, or points one the player already had at its
            # version. Every installation but ours goes back to what it was before this run; one it added is removed
            # (ours replaces it).
            $earlier = if ($before -and $before.PSObject.Properties['profiles']) { $before.profiles } else { [pscustomobject]@{} }
            foreach ($p in @($data.profiles.PSObject.Properties)) {
                if ($p.Name -eq $ProfileKey) { continue }
                $was = $earlier.PSObject.Properties[$p.Name]
                if ($was) { $p.Value = $was.Value }
                elseif ($p.Value -and $p.Value.PSObject.Properties['lastVersionId'] -and $p.Value.lastVersionId -eq $VersionId) { $data.profiles.PSObject.Properties.Remove($p.Name) }
            }
            # Ours: only the version, the game folder and the memory (-Xmx in its Java settings) are set; whatever else
            # the player changed in it (name, icon, Java, resolution, other Java settings) stays.
            $now = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
            $old = $data.profiles.PSObject.Properties[$ProfileKey]
            if ($old -and $old.Value) { $entry = $old.Value }
            else {
                $entry = [pscustomobject]@{ name = $PackName; created = $now; icon = 'Crafting_Table' }
                if ($old) { $old.Value = $entry } else { $data.profiles | Add-Member -NotePropertyName $ProfileKey -NotePropertyValue $entry }
            }
            $javaArgs = if ($entry.PSObject.Properties['javaArgs']) { "$($entry.javaArgs)".Trim() } else { '' }
            if ($javaArgs -match '-Xmx\d+[KkMmGg]?') { $javaArgs = $javaArgs -replace '-Xmx\d+[KkMmGg]?', "-Xmx${MemoryGB}G" }
            elseif ($javaArgs) { $javaArgs = "-Xmx${MemoryGB}G $javaArgs" }
            else { $javaArgs = "-Xmx${MemoryGB}G -XX:+UnlockExperimentalVMOptions -XX:+UseG1GC -XX:G1NewSizePercent=20 -XX:G1ReservePercent=20 -XX:MaxGCPauseMillis=50 -XX:G1HeapRegionSize=32M" }
            foreach ($f in @(@('type', 'custom'), @('lastVersionId', $VersionId), @('gameDir', $GameDir), @('lastUsed', $now), @('javaArgs', $javaArgs))) {
                $entry | Add-Member -NotePropertyName $f[0] -NotePropertyValue $f[1] -Force
            }
            Save-Json $profilesPath $data
            $null = Read-Json $profilesPath   # still valid JSON?
            Write-Note "Done: version $VersionId, $MemoryGB GB of memory. Copies of the launcher's old settings are in $profileBackups"
        }
    }

    if (-not $DryRun) {
        Write-Step 'Putting the mods in place'
        New-Item -ItemType Directory -Force -Path $modsDir | Out-Null
        if ($toMove.Count) {
            New-Item -ItemType Directory -Force -Path $oldMods | Out-Null
            foreach ($f in $toMove) { Move-Item -LiteralPath (Join-Path $modsDir $f) -Destination (Join-Path $oldMods $f) -Force }
            Write-Note "Old mods moved to $oldMods"
        }
        $i = 0
        foreach ($m in $toGet) { $i++; Move-Item -LiteralPath (Join-Path $work "$i.jar") -Destination (Join-Path $modsDir $m.filename) -Force }
        Write-Note "$($toGet.Count) added or updated, $keep already up to date."

        $newState = [pscustomobject]@{
            pack = $PackName; version = $release.version; launcher = $Launcher; updated = (Get-Date -Format s)
            installed = @($wantedNames); extras = @($chosenExtras | ForEach-Object { $_.slug }); extras_offered = @($extras | ForEach-Object { $_.slug })
        }
        if ($isUpdate -and $state.PSObject.Properties['defaults']) { $newState | Add-Member -NotePropertyName defaults -NotePropertyValue $state.defaults }
        Save-Json $statePath $newState
    }
    if ($theirs.Count) {
        Write-Warn "These mods aren't part of $PackName; they were left in place. If the game crashes, remove them first:"
        $theirs | ForEach-Object { Write-Note "  $_" }
    }
} finally {
    if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
}

if ($ToolState -and -not $DryRun) {
    $dir = Split-Path -Parent $ToolState
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
    Save-Json $ToolState ([pscustomobject]@{ launcher = $Launcher; gameDir = $GameDir; minecraftDir = $MinecraftDir })
}

# ---------------------------------------------------------------- the pack's keys and settings

$defaultsArgs = @('-GameDir', $GameDir, '-SkipOpenCheck')
if ($DryRun) { $defaultsArgs += '-DryRun' }
$defaultsOk = (Invoke-PowerShellFile (Join-Path $PSScriptRoot 'Set-PackDefaults.ps1') $defaultsArgs) -eq 0

# ---------------------------------------------------------------- what next

Write-Step 'Finished'
if ($DryRun) { Write-Note 'Dry run: nothing was changed.'; exit 0 }
switch ($Launcher) {
    'official' {
        Write-Note "Open the Minecraft Launcher, pick the '$PackName' installation next to the Play button, and press Play."
    }
    'sklauncher' {
        Write-Note "Open SKlauncher and pick the '$PackName' installation."
        Write-Note "If it isn't listed, add one: version 'NeoForge $($manifest.minecraft) $($loader.version)', and set Game Directory to"
        Write-Note "  $GameDir"
        Write-Note "Check its memory in Edit installation > More Options: $MemoryGB GB."
    }
    'other' {
        Write-Note "Start the instance in your launcher. Make sure it has NeoForge $($loader.version) and about $suggestGB GB of memory."
    }
}
if (-not $isUpdate) { Write-Note 'The first start takes a few minutes because of the number of mods.' }
if (-not $defaultsOk) { Write-Warn "The pack's keys and settings weren't all applied (see above). The mods are installed." ; exit 1 }
exit 0
