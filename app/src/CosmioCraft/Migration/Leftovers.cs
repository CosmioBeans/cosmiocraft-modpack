using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using CosmioCraft.Game;
using CosmioCraft.Launchers;
using CosmioCraft.Platform;

namespace CosmioCraft.Migration;

internal enum LeftoverKind
{
    /// <summary>A downloaded release zip, or an unzipped release folder.</summary>
    ReleaseDownload,

    /// <summary>A one-off helper script (Install-CosmioCraft.ps1, Reinstalar-CosmioCraft.ps1, a loose CosmioCraft.cmd).</summary>
    HelperScript,

    /// <summary>%TEMP%\cosmiocraft-* and %TEMP%\neoforge_installer*.</summary>
    TempFiles,

    /// <summary>The PowerShell menu's files next to the app, and its .old/.new copies.</summary>
    OldMenu,

    /// <summary>A launcher installation the NeoForge installer made on the pack's NeoForge version.</summary>
    NeoForgeProfile,

    /// <summary>Another game folder where the pack was played. Never ticked by default.</summary>
    OtherGameFolder,
}

internal sealed class Leftover
{
    public LeftoverKind Kind { get; init; }

    /// <summary>The file or folder (for <see cref="LeftoverKind.NeoForgeProfile"/>, the profiles file).</summary>
    public string Path { get; init; } = string.Empty;

    /// <summary>The installation's key and name, for <see cref="LeftoverKind.NeoForgeProfile"/>.</summary>
    public string? ProfileKey { get; init; }

    public string? ProfileName { get; init; }

    public long Size { get; init; }

    public bool TickedByDefault { get; init; }

    /// <summary>For a game folder: how many worlds and screenshots are in it.</summary>
    public int Worlds { get; init; }

    public int Screenshots { get; init; }
}

/// <summary>The places the scan looks; tests point them at a throwaway folder.</summary>
internal sealed class LeftoverPlaces
{
    public IReadOnlyList<string> UserFolders { get; init; } = Array.Empty<string>();

    public string Temp { get; init; } = string.Empty;

    /// <summary>%LOCALAPPDATA%\Programs\CosmioCraft, where both the old menu and the app live.</summary>
    public string AppFolder { get; init; } = string.Empty;

    public string MinecraftDir { get; init; } = string.Empty;

    public static LeftoverPlaces ForThisPc()
    {
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData, Environment.SpecialFolderOption.DoNotVerify);
        return new LeftoverPlaces
        {
            UserFolders = new[]
            {
                SystemInfo.DownloadsFolder(),
                Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
                Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),
            }.Where(d => d.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase).ToList(),
            Temp = System.IO.Path.GetTempPath(),
            AppFolder = System.IO.Path.Combine(local, "Programs", AppInfo.PackName),
            MinecraftDir = GameFolders.MinecraftDir,
        };
    }
}

/// <summary>
/// Finds what older ways of installing the pack left behind, for "Clean up leftovers". What the player ticks
/// goes to the Recycle Bin; nothing is deleted outright. The rules come from the one-off Reinstalar script.
/// </summary>
internal static class Leftovers
{
    private static readonly Regex ReleaseZip = new(@"^CosmioCraft-\d[\w.+-]*\.zip$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    private static readonly Regex OldMenuCopy = new(@"^CosmioCraft\.(old|new)(-[0-9_-]+)?$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    private static readonly string[] HelperScripts = { "Install-CosmioCraft.ps1", "Reinstalar-CosmioCraft.ps1", "CosmioCraft.cmd" };
    private static readonly string[] OldMenuParts = { "client", "server", "pack", "CosmioCraft.cmd" };

    public static IReadOnlyList<Leftover> Scan(LeftoverPlaces places, string? currentGameDir, string neoForgeVersionId)
    {
        var list = new List<Leftover>();
        var listed = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        void Add(LeftoverKind kind, string path, bool ticked)
        {
            var full = System.IO.Path.GetFullPath(path);
            if (!listed.Add(full)) return;
            if (currentGameDir != null && SystemInfo.IsInside(currentGameDir, full)) return;
            list.Add(new Leftover { Kind = kind, Path = full, Size = SizeOf(full), TickedByDefault = ticked });
        }

        foreach (var root in places.UserFolders.Where(Directory.Exists))
        {
            foreach (var file in Files(root).Where(f => ReleaseZip.IsMatch(System.IO.Path.GetFileName(f)))) Add(LeftoverKind.ReleaseDownload, file, true);
            var subfolders = Folders(root);
            foreach (var dir in subfolders.Where(IsUnzippedRelease)) Add(LeftoverKind.ReleaseDownload, dir, true);
            foreach (var dir in new[] { root }.Concat(subfolders.Where(d => !listed.Contains(System.IO.Path.GetFullPath(d)))))
            {
                foreach (var name in HelperScripts)
                {
                    var script = System.IO.Path.Combine(dir, name);
                    if (File.Exists(script)) Add(LeftoverKind.HelperScript, script, true);
                }
            }
        }

        if (Directory.Exists(places.Temp))
        {
            foreach (var entry in Files(places.Temp).Concat(Folders(places.Temp)))
            {
                var name = System.IO.Path.GetFileName(entry);
                if (name.StartsWith("cosmiocraft-", StringComparison.OrdinalIgnoreCase) || name.StartsWith("neoforge_installer", StringComparison.OrdinalIgnoreCase))
                {
                    Add(LeftoverKind.TempFiles, entry, true);
                }
            }
        }

        if (places.AppFolder.Length > 0)
        {
            foreach (var part in OldMenuParts)
            {
                var path = System.IO.Path.Combine(places.AppFolder, part);
                if (Directory.Exists(path) || File.Exists(path)) Add(LeftoverKind.OldMenu, path, true);
            }

            var parent = System.IO.Path.GetDirectoryName(places.AppFolder.TrimEnd('\\'));
            if (parent != null && Directory.Exists(parent))
            {
                foreach (var dir in Folders(parent).Where(d => OldMenuCopy.IsMatch(System.IO.Path.GetFileName(d)))) Add(LeftoverKind.OldMenu, dir, true);
            }
        }

        if (places.MinecraftDir.Length > 0)
        {
            foreach (var (file, key, name) in new LauncherProfiles(places.MinecraftDir).ProfilesOnVersion(neoForgeVersionId))
            {
                list.Add(new Leftover { Kind = LeftoverKind.NeoForgeProfile, Path = file, ProfileKey = key, ProfileName = name, TickedByDefault = true });
            }

            foreach (var dir in GameFolders.FindPlayedFolders(places.MinecraftDir))
            {
                if (currentGameDir != null && string.Equals(dir.TrimEnd('\\'), System.IO.Path.GetFullPath(currentGameDir).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase)) continue;
                if (string.Equals(dir.TrimEnd('\\'), System.IO.Path.GetFullPath(places.MinecraftDir).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase)) continue;
                if (!listed.Add(dir)) continue;
                list.Add(new Leftover
                {
                    Kind = LeftoverKind.OtherGameFolder,
                    Path = dir,
                    Size = SizeOf(dir),
                    TickedByDefault = false,
                    Worlds = Folders(System.IO.Path.Combine(dir, "saves")).Count,
                    Screenshots = Files(System.IO.Path.Combine(dir, "screenshots")).Count,
                });
            }
        }

        return list;
    }

    /// <summary>Removes one leftover: an installation from its profiles file, anything else to the Recycle Bin.</summary>
    public static bool Remove(Leftover item, Func<string, bool> recycle)
    {
        if (item.Kind == LeftoverKind.NeoForgeProfile) return LauncherProfiles.RemoveProfile(item.Path, item.ProfileKey!);
        return recycle(item.Path);
    }

    /// <summary>An unzipped release: the old menu's files, at the top or one folder down.</summary>
    public static bool IsUnzippedRelease(string dir)
    {
        foreach (var root in new[] { dir, System.IO.Path.Combine(dir, AppInfo.PackName) })
        {
            if (File.Exists(System.IO.Path.Combine(root, "client", "CosmioCraft.ps1"))) return true;
            if (File.Exists(System.IO.Path.Combine(root, "CosmioCraft.cmd")) && Directory.Exists(System.IO.Path.Combine(root, "pack"))) return true;
        }

        return false;
    }

    public static long SizeOf(string path)
    {
        try
        {
            if (File.Exists(path)) return new FileInfo(path).Length;
            if (!Directory.Exists(path)) return 0;
            long total = 0;
            var count = 0;
            foreach (var file in Directory.EnumerateFiles(path, "*", SearchOption.AllDirectories))
            {
                total += new FileInfo(file).Length;
                if (++count > 200000) break;
            }

            return total;
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            return 0;
        }
    }

    private static List<string> Files(string dir)
    {
        try
        {
            return Directory.Exists(dir) ? Directory.GetFiles(dir).ToList() : new List<string>();
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            return new List<string>();
        }
    }

    private static List<string> Folders(string dir)
    {
        try
        {
            return Directory.Exists(dir) ? Directory.GetDirectories(dir).ToList() : new List<string>();
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            return new List<string>();
        }
    }
}
