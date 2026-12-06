using System.IO;
using System.Runtime.InteropServices;

namespace CosmioCraft.Platform;

internal static class DiskSpace
{
    /// <summary>Free bytes the current user may use on the drive that holds <paramref name="path"/>, or null if unknown.</summary>
    public static long? FreeBytes(string path)
    {
        var folder = Path.GetFullPath(path);
        while (!Directory.Exists(folder))
        {
            var parent = Path.GetDirectoryName(folder);
            if (string.IsNullOrEmpty(parent)) return null;
            folder = parent!;
        }

        // Works for drive letters, mounted folders and \\server\share paths alike (DriveInfo doesn't).
        if (!GetDiskFreeSpaceEx(folder.EndsWith("\\") ? folder : folder + "\\", out var available, out _, out _)) return null;
        return available > long.MaxValue ? long.MaxValue : (long)available;
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GetDiskFreeSpaceEx(string directoryName, out ulong freeBytesAvailable, out ulong totalNumberOfBytes, out ulong totalNumberOfFreeBytes);
}
