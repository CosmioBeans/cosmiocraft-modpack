using System;
using System.IO;
using System.IO.Compression;

namespace CosmioCraft.Platform;

internal static class SafeZip
{
    /// <summary>Unpacks a zip, refusing any entry that would land outside <paramref name="destination"/>.</summary>
    public static void ExtractAll(string zipPath, string destination)
    {
        var root = Path.GetFullPath(destination);
        Directory.CreateDirectory(root);
        using var zip = ZipFile.OpenRead(zipPath);
        foreach (var entry in zip.Entries)
        {
            var target = Path.GetFullPath(Path.Combine(root, entry.FullName.Replace('/', '\\')));
            var isRoot = string.Equals(target.TrimEnd('\\'), root.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase);
            if (!SystemInfo.IsInside(target, root) || (isRoot && entry.Name.Length > 0))
            {
                throw new InvalidDataException("The zip has a file that would go outside its folder: " + entry.FullName);
            }

            if (entry.Name.Length == 0)
            {
                Directory.CreateDirectory(target);
                continue;
            }

            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            entry.ExtractToFile(target, overwrite: false);
        }
    }
}
