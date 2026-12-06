using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;

namespace CosmioCraft.Platform;

internal static class SystemInfo
{
    /// <summary>The memory Windows can use, in bytes (what the menu read from Win32_ComputerSystem), or 0 if unknown.</summary>
    public static ulong TotalMemoryBytes()
    {
        var status = new NativeMethods.MemoryStatusEx();
        return NativeMethods.GlobalMemoryStatusEx(status) ? status.TotalPhys : 0;
    }

    /// <summary>
    /// A process's program file, or null if Windows won't say. This asks only for the image path, which any
    /// process of the same user may read; it never reads a command line.
    /// </summary>
    public static string? ProcessImagePath(int processId)
    {
        var handle = NativeMethods.OpenProcess(NativeMethods.ProcessQueryLimitedInformation, false, processId);
        if (handle == IntPtr.Zero) return null;
        try
        {
            var size = 1024;
            var buffer = new StringBuilder(size);
            return NativeMethods.QueryFullProcessImageName(handle, 0, buffer, ref size) ? buffer.ToString(0, size) : null;
        }
        finally
        {
            NativeMethods.CloseHandle(handle);
        }
    }

    /// <summary>The processes with these names (without ".exe"). The Process objects are disposed.</summary>
    public static IReadOnlyList<(int Id, string Name)> ProcessesNamed(params string[] names)
    {
        var found = new List<(int, string)>();
        foreach (var name in names)
        {
            foreach (var p in Process.GetProcessesByName(name))
            {
                using (p) found.Add((p.Id, p.ProcessName));
            }
        }

        return found;
    }

    /// <summary>The player's Downloads folder (wherever they moved it).</summary>
    public static string DownloadsFolder()
    {
        var downloads = new Guid("374DE290-123F-4565-9164-39C4925E467B");
        if (NativeMethods.SHGetKnownFolderPath(downloads, 0, IntPtr.Zero, out var pointer) == 0)
        {
            try
            {
                var path = System.Runtime.InteropServices.Marshal.PtrToStringUni(pointer);
                if (!string.IsNullOrEmpty(path)) return path!;
            }
            finally
            {
                System.Runtime.InteropServices.Marshal.FreeCoTaskMem(pointer);
            }
        }

        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads");
    }

    /// <summary>True if <paramref name="path"/> is <paramref name="folder"/> or inside it.</summary>
    public static bool IsInside(string path, string folder)
    {
        var full = Path.GetFullPath(path).TrimEnd('\\');
        var root = Path.GetFullPath(folder).TrimEnd('\\');
        return full.Equals(root, StringComparison.OrdinalIgnoreCase)
            || full.StartsWith(root + "\\", StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>Quotes one command-line argument the way CommandLineToArgvW and the C runtime read it back.</summary>
    public static string QuoteArgument(string argument)
    {
        if (argument.Length > 0 && argument.IndexOfAny(new[] { ' ', '\t', '\n', '\v', '"' }) < 0) return argument;
        var sb = new StringBuilder("\"");
        var backslashes = 0;
        foreach (var c in argument)
        {
            if (c == '\\')
            {
                backslashes++;
                continue;
            }

            if (c == '"')
            {
                sb.Append('\\', (backslashes * 2) + 1);
            }
            else
            {
                sb.Append('\\', backslashes);
            }

            backslashes = 0;
            sb.Append(c);
        }

        sb.Append('\\', backslashes * 2);
        sb.Append('"');
        return sb.ToString();
    }

    public static string JoinArguments(IEnumerable<string> arguments) => string.Join(" ", arguments.Select(QuoteArgument));
}
