<#
.SYNOPSIS
    Installs a local NeoForge test server for these mods, outside the repository.

.DESCRIPTION
    Downloads NeoForge's installer for the version in gradle.properties (neo_version) from maven.neoforged.net,
    checks it against the SHA-256 that Maven publishes, and installs a dedicated server into <Tools>\testserver.
    It then writes eula.txt (eula=true: running it means accepting the Minecraft EULA,
    https://aka.ms/MinecraftEULA) and a server.properties that binds the game and RCON to 127.0.0.1 only, with a
    random RCON password that stays in that folder.

    Running it again keeps an existing installation, world and password. testserver.ps1 runs it when needed.

.PARAMETER Tools
    The tools folder. Default: COSMIOCRAFT_MODS_TOOLS, else cosmiocraft-mods-tools next to the pack repository.

.PARAMETER Java
    java.exe used to run the installer. Default: <Tools>\jdk-21\bin\java.exe.

.PARAMETER Port
    The game port on 127.0.0.1. Default 25590.

.PARAMETER RconPort
    The RCON port on 127.0.0.1. Default 25591.
#>
[CmdletBinding()]
param(
    [string]$Tools,
    [string]$Java,
    [int]$Port = 25590,
    [int]$RconPort = 25591
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

. (Join-Path $PSScriptRoot 'testserver-common.ps1')

$paths = Get-TestServerPaths -Tools $Tools -Java $Java
$neo = $paths.NeoVersion
$server = $paths.Server

[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12

if (-not (Test-Path -LiteralPath $paths.ArgsFile)) {
    $downloads = Join-Path $paths.Tools 'downloads\neoforge'
    New-Item -ItemType Directory -Force -Path $downloads | Out-Null
    $name = "neoforge-$neo-installer.jar"
    $url = "https://maven.neoforged.net/releases/net/neoforged/neoforge/$neo/$name"
    $installer = Join-Path $downloads $name

    Write-Host "Downloading $url"
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $installer
    $published = (Invoke-WebRequest -UseBasicParsing -Uri "$url.sha256").Content
    if ($published -is [byte[]]) { $published = [System.Text.Encoding]::ASCII.GetString($published) }
    $published = $published.Trim().Split(' ')[0].ToLowerInvariant()
    $actual = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -ne $published) {
        Remove-Item -LiteralPath $installer -Force
        throw "The installer's SHA-256 is $actual, but Maven publishes $published. Download removed."
    }
    Write-Host "SHA-256 matches Maven's published value: $actual"

    New-Item -ItemType Directory -Force -Path $server | Out-Null
    Write-Host "Installing the NeoForge $neo server into $server"
    $installLog = Join-Path $downloads "install-$neo.log"
    $process = Start-Process -FilePath $paths.Java -ArgumentList @('-jar', "`"$installer`"", '--install-server', "`"$server`"") `
        -WorkingDirectory $downloads -NoNewWindow -Wait -PassThru -RedirectStandardOutput $installLog
    if ($process.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $paths.ArgsFile)) {
        throw "The NeoForge installer failed (exit code $($process.ExitCode)); see $installLog"
    }
    Write-Host 'Installed.'
} else {
    Write-Host "NeoForge $neo is already installed in $server"
}

# Accepting the EULA is needed to run any Minecraft server; this one is local and for testing only.
Set-Content -LiteralPath (Join-Path $server 'eula.txt') -Encoding ASCII -Value @(
    '# Accepted for this local test server: https://aka.ms/MinecraftEULA',
    'eula=true'
)

$properties = Join-Path $server 'server.properties'
$password = $null
if (Test-Path -LiteralPath $properties) {
    $password = Get-ServerProperty -Path $properties -Name 'rcon.password'
}
if (-not $password) {
    $bytes = New-Object byte[] 24
    $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $random.GetBytes($bytes)
    $random.Dispose()
    $password = ([Convert]::ToBase64String($bytes) -replace '[^A-Za-z0-9]', '')
}

# Only these keys are set; the server adds every other key with its default value at first start.
$wanted = [ordered]@{
    'server-ip'               = '127.0.0.1'
    'server-port'             = "$Port"
    'enable-rcon'             = 'true'
    'rcon.port'               = "$RconPort"
    'rcon.password'           = $password
    'broadcast-rcon-to-ops'   = 'false'
    'enable-query'            = 'false'
    # Offline mode lets the development client (player Dev, no sign-in) join; the server listens on 127.0.0.1 only.
    'online-mode'             = 'false'
    'enforce-secure-profile'  = 'false'
    'motd'                    = 'CosmioCraft mods test server'
    'max-players'             = '4'
    'view-distance'           = '6'
    'simulation-distance'     = '6'
    'spawn-protection'        = '0'
}
Set-ServerProperties -Path $properties -Values $wanted

$jvmArgs = Join-Path $server 'user_jvm_args.txt'
$existing = @()
if (Test-Path -LiteralPath $jvmArgs) { $existing = @(Get-Content -LiteralPath $jvmArgs | Where-Object { $_ -match '^\s*-' }) }
if ($existing.Count -eq 0) {
    Set-Content -LiteralPath $jvmArgs -Encoding ASCII -Value @(
        '# JVM arguments for the test server; edit as needed.',
        '-Xms1G',
        '-Xmx4G'
    )
}

Write-Host "Test server ready in $server (game 127.0.0.1:$Port, RCON 127.0.0.1:$RconPort; the RCON password is in server.properties)."
