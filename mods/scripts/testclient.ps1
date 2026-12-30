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

A desktop of its own does not keep the pointer free: Windows confines the pointer for every desktop of the session
when a program on any of them asks for it, as a game does when it takes the pointer. DevSteps keeps a hidden game
from ever asking. This script watches that it holds: ten times a second it looks whether the pointer is confined to
the place of a window on the hidden desktop. If it is, the script frees the pointer, stops Gradle and the game, says
so and exits with code 3. -SelfTest tries the watch itself, with a window that confines the pointer for a moment.

With -Shown the script only runs gradlew.ps1 with the arguments, on the desktop in use; the window shows when the
steps file begins with the step "shown" (mods/README.md, "The Development Client").

.PARAMETER Shown
Runs Gradle on the desktop in use, as gradlew.ps1 does.

.PARAMETER SelfTest
Tries the watch on the pointer: a window on the hidden desktop confines the pointer to all of the screen but its
outermost 3 pixels, and the script says whether it saw that from the desktop in use and freed it. No game runs.

.PARAMETER Log
The file for what Gradle and the game print. As it comes, testclient.log in the tools folder.

.PARAMETER Gradle
Every other argument goes to Gradle.

.EXAMPLE
.\scripts\testclient.ps1 -Pbinary_minecraft=true :cosmiocraft:runClientPack

.EXAMPLE
.\scripts\testclient.ps1 -Shown :cosmiocraft:runClient

.EXAMPLE
.\scripts\testclient.ps1 -SelfTest

.NOTES
Windows PowerShell 5.1 or later, ASCII only. The tools folder is COSMIOCRAFT_MODS_TOOLS, else
cosmiocraft-mods-tools next to the pack repository.
#>
param(
    [switch]$Shown,
    [switch]$SelfTest,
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
if ($Gradle.Count -eq 0 -and -not $SelfTest) {
    throw 'Name the Gradle task to run, for example :cosmiocraft:runClientPack.'
}

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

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

    [StructLayout(LayoutKind.Sequential)]
    struct RECT
    {
        public int Left, Top, Right, Bottom;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct POINT
    {
        public int X, Y;
    }

    delegate bool EachWindow(IntPtr window, IntPtr parameter);

    [DllImport("user32.dll")]
    static extern bool GetClipCursor(out RECT place);

    [DllImport("user32.dll")]
    static extern bool ClipCursor(IntPtr place);

    [DllImport("user32.dll")]
    static extern int GetSystemMetrics(int index);

    [DllImport("user32.dll")]
    static extern bool SetThreadDesktop(IntPtr desktop);

    [DllImport("user32.dll")]
    static extern bool EnumDesktopWindows(IntPtr desktop, EachWindow each, IntPtr parameter);

    [DllImport("user32.dll")]
    static extern bool GetClientRect(IntPtr window, out RECT place);

    [DllImport("user32.dll")]
    static extern bool ClientToScreen(IntPtr window, ref POINT point);

    const uint GENERIC_ALL = 0x10000000;
    const uint CREATE_NO_WINDOW = 0x08000000;
    const uint WAIT_TIMEOUT = 0x102;
    const uint LOOK_MILLISECONDS = 100;

    // What the watch on the pointer found in the last Run: whether the pointer was confined to the place of a
    // window on the hidden desktop, where, and how often it looked.
    public static bool Held;
    public static string HeldPlace = "";
    public static int Looks;

    static readonly object Gate = new object();
    static List<RECT> places = new List<RECT>();
    static List<RECT> found;
    static volatile bool watching;

    // The whole of the screens, as Windows cuts a place the pointer is confined to.
    static RECT Screens()
    {
        RECT all = new RECT();
        all.Left = GetSystemMetrics(76);
        all.Top = GetSystemMetrics(77);
        all.Right = all.Left + GetSystemMetrics(78);
        all.Bottom = all.Top + GetSystemMetrics(79);
        return all;
    }

    // Keeps the list of where the hidden desktop's windows are. Only a thread on a desktop may ask about its
    // windows, and a thread without windows of its own may move to another desktop.
    static void WatchPlaces(object desktop)
    {
        IntPtr handle = (IntPtr)desktop;
        if (!SetThreadDesktop(handle))
        {
            return;
        }
        EachWindow each = delegate(IntPtr window, IntPtr parameter)
        {
            RECT client;
            POINT origin = new POINT();
            if (GetClientRect(window, out client) && client.Right > 0 && client.Bottom > 0
                    && ClientToScreen(window, ref origin))
            {
                RECT place = new RECT();
                place.Left = origin.X;
                place.Top = origin.Y;
                place.Right = origin.X + client.Right;
                place.Bottom = origin.Y + client.Bottom;
                found.Add(place);
            }
            return true;
        };
        while (watching)
        {
            found = new List<RECT>();
            EnumDesktopWindows(handle, each, IntPtr.Zero);
            lock (Gate)
            {
                places = found;
            }
            Thread.Sleep((int)LOOK_MILLISECONDS);
        }
    }

    static bool Near(int one, int other)
    {
        return Math.Abs(one - other) <= 1;
    }

    // True while the pointer is confined to the place of a window on the hidden desktop: the part of the
    // window's inside that lies on the screens. A place someone's own game confines the pointer to is another one.
    static bool HeldByHidden(out RECT clip)
    {
        if (!GetClipCursor(out clip))
        {
            return false;
        }
        RECT all = Screens();
        if (clip.Left <= all.Left && clip.Top <= all.Top && clip.Right >= all.Right && clip.Bottom >= all.Bottom)
        {
            return false;
        }
        lock (Gate)
        {
            foreach (RECT place in places)
            {
                if (Near(clip.Left, Math.Max(place.Left, all.Left)) && Near(clip.Top, Math.Max(place.Top, all.Top))
                        && Near(clip.Right, Math.Min(place.Right, all.Right))
                        && Near(clip.Bottom, Math.Min(place.Bottom, all.Bottom)))
                {
                    return true;
                }
            }
        }
        return false;
    }

    static void StopTree(int processId)
    {
        ProcessStartInfo info = new ProcessStartInfo("taskkill.exe", "/PID " + processId + " /T /F");
        info.CreateNoWindow = true;
        info.UseShellExecute = false;
        using (Process kill = Process.Start(info))
        {
            kill.WaitForExit(15000);
        }
    }

    // Looks once. A pointer the hidden desktop holds is freed, and at the first time everything started is stopped.
    static void Look(int processId)
    {
        Looks++;
        RECT clip;
        if (!HeldByHidden(out clip))
        {
            return;
        }
        ClipCursor(IntPtr.Zero);
        if (!Held)
        {
            Held = true;
            HeldPlace = clip.Left + "," + clip.Top + " to " + clip.Right + "," + clip.Bottom;
            StopTree(processId);
        }
    }

    // Runs a command line on the desktop of that name in the window station in use, made if it is not there,
    // waits for it and returns its exit code. The desktop goes when its last process has ended. While it waits,
    // it watches the pointer (Held, HeldPlace, Looks).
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
            Held = false;
            HeldPlace = "";
            Looks = 0;
            watching = true;
            Thread watch = new Thread(WatchPlaces);
            watch.IsBackground = true;
            watch.Start(handle);
            try
            {
                while (WaitForSingleObject(process.hProcess, LOOK_MILLISECONDS) == WAIT_TIMEOUT)
                {
                    Look(process.dwProcessId);
                }
                Look(process.dwProcessId);
                uint code;
                GetExitCodeProcess(process.hProcess, out code);
                return (int)code;
            }
            finally
            {
                watching = false;
                watch.Join(2000);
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
if ($SelfTest) {
    # A window without a frame, 3 pixels inside the screens on every side, that confines the pointer to itself for
    # 3 seconds at most. The watch is to see it from here and free the pointer within a few looks.
    $inside = @'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$all = [System.Windows.Forms.SystemInformation]::VirtualScreen
$form = New-Object System.Windows.Forms.Form
$form.FormBorderStyle = 'None'
$form.StartPosition = 'Manual'
$form.Bounds = New-Object System.Drawing.Rectangle ($all.X + 3), ($all.Y + 3), ($all.Width - 6), ($all.Height - 6)
$form.Show()
[System.Windows.Forms.Application]::DoEvents()
Start-Sleep -Milliseconds 800
[System.Windows.Forms.Cursor]::Clip = $form.Bounds
Start-Sleep -Seconds 3
[System.Windows.Forms.Cursor]::Clip = [System.Drawing.Rectangle]::Empty
'@
    $encoded = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($inside))
    $code = [OtherDesktop]::Run('CosmioCraftTests',
        "powershell.exe -NoProfile -ExecutionPolicy Bypass -EncodedCommand $encoded", $paths.Repo)
    if ([OtherDesktop]::Held) {
        Write-Host "The watch works: the pointer, confined from the hidden desktop to $([OtherDesktop]::HeldPlace), was seen from the desktop in use, freed, and what confined it stopped."
        exit 0
    }
    Write-Host "The watch saw nothing in $([OtherDesktop]::Looks) looks (the window's exit code: $code). Either this Windows does not confine the pointer across desktops, or the watch is blind."
    exit 1
}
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
if ([OtherDesktop]::Held) {
    Write-Host "The hidden game confined the pointer to its window's place ($([OtherDesktop]::HeldPlace)). The pointer was freed and Gradle and the game were stopped. A hidden game must never take the pointer: see DevSteps.guardPointer."
    exit 3
}
Write-Host "Gradle ended with exit code $code. The hidden game never confined the pointer ($([OtherDesktop]::Looks) looks)."
exit $code
