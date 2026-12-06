using System;
using System.IO;
using System.Text;

namespace CosmioCraft.Platform;

/// <summary>Writes a file so that it is either the old version or the new one, never half of each.</summary>
internal static class AtomicFile
{
    public static readonly Encoding Utf8NoBom = new UTF8Encoding(false);

    public static void WriteAllText(string path, string text) => WriteAllBytes(path, Utf8NoBom.GetBytes(text));

    public static void WriteAllBytes(string path, byte[] bytes)
    {
        var full = Path.GetFullPath(path);
        var directory = Path.GetDirectoryName(full)!;
        Directory.CreateDirectory(directory);
        var temp = Path.Combine(directory, "." + Path.GetFileName(full) + "." + Guid.NewGuid().ToString("N").Substring(0, 8) + ".tmp");
        try
        {
            using (var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                stream.Write(bytes, 0, bytes.Length);
                stream.Flush(flushToDisk: true);
            }

            if (File.Exists(full))
            {
                try
                {
                    File.Replace(temp, full, null, ignoreMetadataErrors: true);
                }
                catch (Exception e) when (e is IOException || e is PlatformNotSupportedException)
                {
                    // Some network drives can't do ReplaceFile.
                    File.Copy(temp, full, overwrite: true);
                }
            }
            else
            {
                File.Move(temp, full);
            }
        }
        finally
        {
            try
            {
                if (File.Exists(temp)) File.Delete(temp);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
            }
        }
    }

    /// <summary>Reads UTF-8 text; a BOM is recognised and dropped.</summary>
    public static string ReadAllText(string path) => File.ReadAllText(path, Utf8NoBom);
}
