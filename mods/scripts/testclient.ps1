<#
.SYNOPSIS
Runs a development game out of sight, for a run that plays a steps file.

.DESCRIPTION
A game that plays cosmiocraft-dev-steps.txt needs nobody at the keyboard, and whoever works at the computer
meanwhile needs their keyboard and pointer. A game's window takes the focus as it opens, and one that plays the
step "focused" holds the pointer whenever it has the focus. This script runs Gradle, and with it the game, on a
Windows desktop of its own (CosmioCraftTests) that is never shown: the window opens there, so it never comes on
the screen, never has the focus of the desktop someone works on, and gets no key and no click of theirs. The game
draws all the same: screenshots and the steps' measurements read what the game drew, not the screen.

Gradle runs without its daemon here, since a daemon that is already running would start the game on the desktop
it was started on. Everything Gradle and the game print goes to the log file. The script waits for Gradle and
exits with its exit code. The game's sound is not on a desktop: DevSteps turns a hidden game's volume down.

With -Shown the script only runs gradlew.ps1 with the arguments, on the desktop in use; the window shows when the
steps file begins with the step "shown" (mods/README.md, "The Development Client").

.PARAMETER Shown
Runs Gradle on the desktop in use, as gradlew.ps1 does.

.PARAMETER Log
The file for what Gradle and the game print. As it comes, testclient.log in the tools folder.

.PARAMETER Gradle
Every other argument goes to Gradle.

.EXAMPLE
.\scripts\testclient.ps1 -Pbinary_minecraft=true :cosmiocraft:runClientPack

.EXAMPLE
.\scripts\testclient.ps1 -Shown :cosmiocraft:runClient

.NOTES
Windows PowerShell 5.1 or later, ASCII only. The tools folder is COSMIOCRAFT_MODS_TOOLS, else
cosmiocraft-mods-tools next to the pack repository.
#>
param(
    [switch]$Shown,
    [string]$Log,
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$Gradle = @()
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'testserver-common.ps1')

if ($Shown) {
    & (Join-Path $PSScriptRoot 'gradlew.ps1') @Gradle
    exit $LASTEXITCODE
}
if ($Gradle.Count -eq 0) {
    throw 'Name the Gradle task to run, for example :cosmiocraft:runClientPack.'
}

Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;

public static class OtherDesktop
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct STARTUPINFO
    {
        public int cb;
        public string lpReserved;
        public string lpDesktop;
        public string lpTitle;
        public int dwX, dwY, dwXSize, dwYSize, dwXCountChars, dwYCountChars, dwFillAttribute, dwFlags;
        public short wShowWindow, cbReserved2;
        public IntPtr lpReserved2, hStdInput, hStdOutput, hStdError;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct PROCESS_INFORMATION
    {
        public IntPtr hProcess, hThread;
        public int dwProcessId, dwThreadId;
    }

    [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern IntPtr CreateDesktop(string name, IntPtr device, IntPtr mode, int flags, uint access, IntPtr security);

    [DllImport("user32.dll")]
    static extern bool CloseDesktop(IntPtr desktop);

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool CreateProcess(string application, StringBuilder commandLine, IntPtr processSecurity,
        IntPtr threadSecurity, bool inheritHandles, uint flags, IntPtr environment, string directory,
        ref STARTUPINFO startup, out PROCESS_INFORMATION process);

    [DllImport("kernel32.dll")]
    static extern uint WaitForSingleObject(IntPtr handle, uint milliseconds);

    [DllImport("kernel32.dll")]
    static extern bool GetExitCodeProcess(IntPtr process, out uint code);

    [DllImport("kernel32.dll")]
    static extern bool CloseHandle(IntPtr handle);

    const uint GENERIC_ALL = 0x10000000;
    const uint CREATE_NO_WINDOW = 0x08000000;
    const uint INFINITE = 0xFFFFFFFF;

    // Runs a command line on the desktop of that name in the window station in use, made if it is not there,
    // waits for it and returns its exit code. The desktop goes when its last process has ended.
    public static int Run(string desktop, string commandLine, string directory)
    {
        IntPtr handle = CreateDesktop(desktop, IntPtr.Zero, IntPtr.Zero, 0, GENERIC_ALL, IntPtr.Zero);
        if (handle == IntPtr.Zero)
        {
            throw new Win32Exception(Marshal.GetLastWin32Error(), "The desktop " + desktop + " could not be made");
        }
        try
        {
            STARTUPINFO startup = new STARTUPINFO();
            startup.cb = Marshal.SizeOf(typeof(STARTUPINFO));
            startup.lpDesktop = "WinSta0\\" + desktop;
            PROCESS_INFORMATION process;
            if (!CreateProcess(null, new StringBuilder(commandLine), IntPtr.Zero, IntPtr.Zero, false,
                    CREATE_NO_WINDOW, IntPtr.Zero, directory, ref startup, out process))
            {
                throw new Win32Exception(Marshal.GetLastWin32Error(), "The command could not be started");
            }
            try
            {
                WaitForSingleObject(process.hProcess, INFINITE);
                uint code;
                GetExitCodeProcess(process.hProcess, out code);
                return (int)code;
            }
            finally
            {
                CloseHandle(process.hThread);
                CloseHandle(process.hProcess);
            }
        }
        finally
        {
            CloseDesktop(handle);
        }
    }
}
'@

function Format-Argument([string]$Value) {
    # For cmd.exe and the batch file after it: quoted where it has a space or one of cmd's own characters.
    if ($Value -match '"') {
        throw "An argument with a quotation mark can't be handed on: $Value"
    }
    if ($Value -match '[\s&|<>^()%!]') {
        return '"' + $Value + '"'
    }
    return $Value
}

$paths = Get-TestServerPaths
if (-not $Log) {
    $Log = Join-Path $paths.Tools 'testclient.log'
}
$Log = [System.IO.Path]::GetFullPath($Log)
$wrapper = Join-Path $paths.Repo 'gradlew.bat'
$arguments = @('--no-daemon', '-p', $paths.Repo) + $Gradle | ForEach-Object { Format-Argument $_ }
# cmd /s /c takes the outer pair of quotation marks off and runs what is between them.
$commandLine = 'cmd.exe /d /s /c ""' + $wrapper + '" ' + ($arguments -join ' ') + ' > "' + $Log + '" 2>&1"'

$previousJavaHome = $env:JAVA_HOME
$code = 1
try {
    $env:JAVA_HOME = $paths.Jdk
    Write-Host "The game runs out of sight, on the desktop CosmioCraftTests. Log: $Log"
    $code = [OtherDesktop]::Run('CosmioCraftTests', $commandLine, $paths.Repo)
} finally {
    $env:JAVA_HOME = $previousJavaHome
}
Write-Host "Gradle ended with exit code $code."
exit $code
