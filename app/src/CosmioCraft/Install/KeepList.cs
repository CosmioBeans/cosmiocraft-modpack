using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using CosmioCraft.Defaults;
using CosmioCraft.Logging;
using CosmioCraft.Pack;
using CosmioCraft.Platform;

namespace CosmioCraft.Install;

/// <summary>
/// The player's own things in a game folder: what a clean reinstall copies back and what an uninstall offers to
/// keep. Paths are relative to the game folder, with '/'.
/// </summary>
internal static class KeepList
{
    public static readonly IReadOnlyList<string> Items = new[]
    {
        // Whole folders
        "saves", "screenshots", "schematics", "resourcepacks", "shaderpacks", "xaero", "XaeroWaypoints", "XaeroWorldMap",
        "Distant_Horizons_server_data", "exposures", "emotes", "paintings",

        // Files
        "options.txt", "servers.dat", "hotbar.nbt", "command_history.txt",

        // Settings that belong to the player, not the pack. Checked in December 2026 against the pack's jars and a real
        // install: JEI 19 keeps its settings in config/jei/client and bookmarks under config/jei/world; Xaero's maps
        // keep theirs in config/xaero, plus the HUD layout in xaerohud.txt; emotecraft_emote_map.json is the emote wheel.
        "config/voicechat", "config/jei/client", "config/jei/world", "config/iris.properties", "config/sodium-options.json",
        "config/sodium-extra-options.json", "config/xaero", "config/xaerohud.txt", "config/pingwheel.json",
        "config/MouseTweaks.cfg", "config/ftbquests-client.snbt", "config/jade", "config/emotecraft.json",
        "config/emotecraft_emote_map.json",
    };

    /// <summary>The items that exist in <paramref name="gameDir"/> and aren't empty.</summary>
    public static IReadOnlyList<string> Present(string gameDir) => Items.Where(item => HasContent(Path.Combine(gameDir, ToWindows(item)))).ToList();

    /// <summary>Copies the player's things from an old game folder into a new one, replacing what's there.</summary>
    public static IReadOnlyList<string> CopyBack(string fromDir, string toDir)
    {
        var copied = new List<string>();
        foreach (var item in Present(fromDir))
        {
            var from = Path.Combine(fromDir, ToWindows(item));
            var to = Path.Combine(toDir, ToWindows(item));
            if (Directory.Exists(from)) CopyFolder(from, to);
            else
            {
                Directory.CreateDirectory(Path.GetDirectoryName(to)!);
                File.Copy(from, to, overwrite: true);
            }

            copied.Add(item);
        }

        return copied;
    }

    /// <summary>
    /// After a clean reinstall: the player's things come back from the old folder, with the pack's record of the
    /// keys it set, and the keys and settings are applied again on top (keeping the player's own changes).
    /// </summary>
    public static IReadOnlyList<string> RestoreAfterReinstall(string oldDir, string newDir, PackData pack, string stamp)
    {
        var copied = CopyBack(oldDir, newDir);
        var old = InstallerState.Load(oldDir);
        var now = InstallerState.Load(newDir);
        if (old != null && now != null)
        {
            now.SetDefaults(old.DefaultKeys, old.DefaultSettings);
            now.Save(newDir);
        }

        PackDefaults.Apply(newDir, pack, resetKeys: false, stamp);
        return copied;
    }

    /// <summary>
    /// Moves the game folder aside as "&lt;name&gt; (before reinstall &lt;date&gt;)" next to it. Instant on the same
    /// drive, and nothing is lost. Returns the new path.
    /// </summary>
    public static string MoveAside(string gameDir, DateTime now)
    {
        var parent = Path.GetDirectoryName(gameDir.TrimEnd('\\'))!;
        var name = Path.GetFileName(gameDir.TrimEnd('\\'));
        var target = FreePath(parent, name + " (before reinstall " + now.ToString("yyyy-MM-dd HH-mm", CultureInfo.InvariantCulture) + ")");
        Directory.Move(gameDir, target);
        Log.Info("Moved " + gameDir + " aside to " + target);
        return target;
    }

    /// <summary>
    /// For an uninstall: moves the player's things to Documents\CosmioCraft (kept). Returns the folder and the
    /// items that couldn't be moved.
    /// </summary>
    public static (string Folder, IReadOnlyList<string> Failed) MoveToKept(string gameDir, string keptRoot)
    {
        var failed = new List<string>();
        Directory.CreateDirectory(keptRoot);
        foreach (var item in Present(gameDir))
        {
            var from = Path.Combine(gameDir, ToWindows(item));
            var to = Path.Combine(keptRoot, ToWindows(item));
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(to)!);
                if (Directory.Exists(to) || File.Exists(to)) to = FreePath(Path.GetDirectoryName(to)!, Path.GetFileName(to));
                RecycleBin.Move(from, to);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
                Log.Warn("Couldn't move " + from + " to " + to + ": " + e.Message);
                failed.Add(item);
            }
        }

        return (keptRoot, failed);
    }

    /// <summary>"dir\name", or "dir\name (2)" and so on if that is taken.</summary>
    public static string FreePath(string dir, string name)
    {
        var path = Path.Combine(dir, name);
        var ext = File.Exists(path) ? Path.GetExtension(name) : string.Empty;
        var stem = ext.Length > 0 ? name.Substring(0, name.Length - ext.Length) : name;
        for (var n = 2; Directory.Exists(path) || File.Exists(path); n++)
        {
            path = Path.Combine(dir, stem + " (" + n.ToString(CultureInfo.InvariantCulture) + ")" + ext);
        }

        return path;
    }

    private static string ToWindows(string item) => item.Replace('/', '\\');

    private static bool HasContent(string path)
    {
        if (File.Exists(path)) return true;
        return Directory.Exists(path) && Directory.EnumerateFileSystemEntries(path).Any();
    }

    private static void CopyFolder(string from, string to)
    {
        Directory.CreateDirectory(to);
        foreach (var file in Directory.GetFiles(from)) File.Copy(file, Path.Combine(to, Path.GetFileName(file)), overwrite: true);
        foreach (var dir in Directory.GetDirectories(from)) CopyFolder(dir, Path.Combine(to, Path.GetFileName(dir)));
    }
}
