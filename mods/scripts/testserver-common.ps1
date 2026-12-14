# Shared functions for setup-testserver.ps1 and testserver.ps1. Windows PowerShell 5.1, ASCII only.
# Dot-source it: . (Join-Path $PSScriptRoot 'testserver-common.ps1')

$script:ScriptsFolder = $PSScriptRoot

function Get-TestServerPaths {
    param([string]$Tools, [string]$Java, [string]$Pack)

    # $repo is the mods folder (the Gradle project); the pack repository around it is the default pack.
    $repo = Split-Path -Parent $script:ScriptsFolder
    $packRoot = Split-Path -Parent $repo
    if (-not $Tools) { $Tools = $env:COSMIOCRAFT_MODS_TOOLS }
    if (-not $Tools) { $Tools = Join-Path (Split-Path -Parent $packRoot) 'cosmiocraft-mods-tools' }
    if (-not $Pack) { $Pack = $env:COSMIOCRAFT_PACK }
    if (-not $Pack) { $Pack = $packRoot }
    $jdk = Join-Path $Tools 'jdk-21'
    if (-not $Java) { $Java = Join-Path $jdk 'bin\java.exe' }
    if (-not (Test-Path -LiteralPath $Java)) {
        throw "No Java at $Java. Put Temurin JDK 21 in $jdk or pass -Java."
    }

    $neo = Get-GradleProperty -Path (Join-Path $repo 'gradle.properties') -Name 'neo_version'
    $server = Join-Path $Tools 'testserver'
    return [pscustomobject]@{
        Repo       = $repo
        Tools      = $Tools
        Pack       = $Pack
        Jdk        = $jdk
        Java       = $Java
        NeoVersion = $neo
        Server     = $server
        ArgsFile   = Join-Path $server "libraries\net\neoforged\neoforge\$neo\win_args.txt"
    }
}

function Get-GradleProperty {
    param([string]$Path, [string]$Name)
    foreach ($line in Get-Content -LiteralPath $Path) {
        if ($line -match ('^\s*' + [regex]::Escape($Name) + '\s*=\s*(.*?)\s*$')) { return $Matches[1] }
    }
    throw "$Name is not set in $Path"
}

function Get-ServerProperty {
    param([string]$Path, [string]$Name)
    foreach ($line in Get-Content -LiteralPath $Path) {
        if ($line -match ('^' + [regex]::Escape($Name) + '=(.*)$')) { return $Matches[1] }
    }
    return $null
}

function Set-ServerProperties {
    param([string]$Path, [System.Collections.IDictionary]$Values)
    $lines = New-Object System.Collections.Generic.List[string]
    if (Test-Path -LiteralPath $Path) {
        foreach ($line in Get-Content -LiteralPath $Path) { $lines.Add($line) }
    }
    foreach ($key in $Values.Keys) {
        $entry = "$key=$($Values[$key])"
        $found = $false
        for ($i = 0; $i -lt $lines.Count; $i++) {
            if ($lines[$i] -match ('^' + [regex]::Escape($key) + '=')) {
                $lines[$i] = $entry
                $found = $true
            }
        }
        if (-not $found) { $lines.Add($entry) }
    }
    Set-Content -LiteralPath $Path -Encoding ASCII -Value $lines.ToArray()
}

# RCON, as Minecraft implements it: little-endian length, request id and type, then an ASCII or UTF-8 body
# ending in two zero bytes. Type 3 signs in, type 2 runs a command, type 0 is an answer.

function Read-Exactly {
    param([System.IO.Stream]$Stream, [int]$Count)
    $buffer = New-Object byte[] $Count
    $offset = 0
    while ($offset -lt $Count) {
        $read = $Stream.Read($buffer, $offset, $Count - $offset)
        if ($read -le 0) { throw 'RCON connection closed' }
        $offset += $read
    }
    return , $buffer
}

function Send-RconPacket {
    param([System.IO.Stream]$Stream, [int]$Id, [int]$Type, [string]$Body)
    $payload = [System.Text.Encoding]::UTF8.GetBytes($Body)
    $length = 10 + $payload.Length
    $packet = New-Object byte[] (4 + $length)
    [BitConverter]::GetBytes([int]$length).CopyTo($packet, 0)
    [BitConverter]::GetBytes([int]$Id).CopyTo($packet, 4)
    [BitConverter]::GetBytes([int]$Type).CopyTo($packet, 8)
    $payload.CopyTo($packet, 12)
    $Stream.Write($packet, 0, $packet.Length)
    $Stream.Flush()
}

function Receive-RconPacket {
    param([System.IO.Stream]$Stream)
    $length = [BitConverter]::ToInt32((Read-Exactly -Stream $Stream -Count 4), 0)
    if ($length -lt 10 -or $length -gt 1048576) { throw "Unexpected RCON packet length $length" }
    $data = Read-Exactly -Stream $Stream -Count $length
    return [pscustomobject]@{
        Id   = [BitConverter]::ToInt32($data, 0)
        Type = [BitConverter]::ToInt32($data, 4)
        Body = [System.Text.Encoding]::UTF8.GetString($data, 8, $length - 10)
    }
}

function Connect-Rcon {
    param([int]$Port, [string]$Password, [int]$TimeoutMilliseconds = 60000)
    $client = New-Object System.Net.Sockets.TcpClient
    $client.Connect('127.0.0.1', $Port)
    $client.ReceiveTimeout = $TimeoutMilliseconds
    $client.SendTimeout = $TimeoutMilliseconds
    $stream = $client.GetStream()
    Send-RconPacket -Stream $stream -Id 1 -Type 3 -Body $Password
    $answer = Receive-RconPacket -Stream $stream
    if ($answer.Id -eq -1) {
        $client.Close()
        throw 'RCON refused the password in server.properties'
    }
    return [pscustomobject]@{ Client = $client; Stream = $stream; NextId = 10 }
}

function Invoke-RconCommand {
    param($Connection, [string]$Command)
    if ([System.Text.Encoding]::UTF8.GetByteCount($Command) -gt 1400) {
        throw 'RCON commands must be shorter than 1400 bytes'
    }
    $id = $Connection.NextId
    $Connection.NextId = $id + 1
    # The game reads each request in a single read, so requests are never sent back to back: one command, then
    # its answer.
    Send-RconPacket -Stream $Connection.Stream -Id $id -Type 2 -Body $Command
    $text = New-Object System.Text.StringBuilder
    while ($true) {
        $packet = Receive-RconPacket -Stream $Connection.Stream
        if ($packet.Id -eq $id) { [void]$text.Append($packet.Body) }
        # The game splits answers into parts of 4096 bytes. A full part may be followed by another one, which
        # arrives right away; there is no end marker.
        if ([System.Text.Encoding]::UTF8.GetByteCount($packet.Body) -lt 4096) { break }
        $waited = 0
        while ($Connection.Client.Available -eq 0 -and $waited -lt 1000) {
            Start-Sleep -Milliseconds 50
            $waited += 50
        }
        if ($Connection.Client.Available -eq 0) { break }
    }
    return $text.ToString()
}

function Disconnect-Rcon {
    param($Connection)
    if ($Connection) { $Connection.Client.Close() }
}
