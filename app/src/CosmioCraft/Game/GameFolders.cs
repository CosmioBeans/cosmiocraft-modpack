using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using CosmioCraft.Json;
using CosmioCraft.Logging;
using CosmioCraft.Platform;

namespace CosmioCraft.Game;

/// <summary>An instance made by another launcher, offered when the player plays the pack there.</summary>
internal sealed class OtherInstance
{
    public OtherInstance(string launcher, string name, string gameDir)
    {
        Launcher = launcher;
        Name = name;
        GameDir = gameDir;
    }

    /// <summary>"Prism Launcher", "CurseForge" or "Modrinth App".</summary>
    public string Launcher { get; }

    public string Name { get; }

    public string GameDir { get; }
}

/// <summary>Where Minecraft and the pack's game folders are. Ported from the menu's Common.ps1.</summary>
internal static class GameFolders
{
    /// <summary>Key names only the pack's mods add. options.txt with 4 or more of them is a folder the pack was played in.</summary>
    public static readonly IReadOnlyList<string> PackMarkers = new[]
    {
        "key_key.pingwheel.", "key_gui.xaero_pac_", "key_key.sophisticatedbackpacks.", "key_key.cataclysm.",
        "key_key.simplyswords.", "key_key.deeperdarker.", "key_key.aether.",
    };

    public static string AppData => Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData, Environment.SpecialFolderOption.DoNotVerify);

    public static string UserProfile => Environment.GetFolderPath(Environment.SpecialFolder.UserProfile, Environment.SpecialFolderOption.DoNotVerify);

    /// <summary>%APPDATA%\.minecraft, which both the Minecraft Launcher and SKlauncher use.</summary>
    public static string MinecraftDir => Path.Combine(AppData, ".minecraft");

    /// <summary>The pack's game folder for the Minecraft Launcher and SKlauncher (the same as the menu's).</summary>
    public static string PackInstance(string minecraftDir) => Path.Combine(minecraftDir, "instances", AppInfo.PackName);

    /// <summary>A full path without a trailing backslash; a "mods" folder means the game folder above it.</summary>
    public static string Normalize(string dir)
    {
        var full = Path.GetFullPath(dir.Trim().Trim('"'));
        if (full.Length > 3) full = full.TrimEnd('\\', '/');
        if (string.Equals(Path.GetFileName(full), "mods", StringComparison.OrdinalIgnoreCase))
        {
            full = Path.GetDirectoryName(full) ?? full;
        }

        return full;
    }

    /// <summary>The pack has been played in this folder: its options.txt has at least 4 of the pack's key names.</summary>
    public static bool LooksLikePackFolder(string dir)
    {
        try
        {
            var options = Path.Combine(dir, "options.txt");
            if (!File.Exists(options)) return false;
            var text = File.ReadAllText(options);
            return PackMarkers.Count(m => text.Contains(m)) >= 4;
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            return false;
        }
    }

    /// <summary>Every folder on this PC where the pack has been played (the menu's Find-GameDirs).</summary>
    public static IReadOnlyList<string> FindPlayedFolders(string minecraftDir)
    {
        var candidates = new List<string> { minecraftDir, PackInstance(minecraftDir) };
        candidates.AddRange(ProfileGameDirs(minecraftDir));
        foreach (var parent in new[]
        {
            minecraftDir,
            Path.Combine(minecraftDir, "instances"),
            Path.Combine(UserProfile, "curseforge", "minecraft", "Instances"),
            Path.Combine(AppData, "ModrinthApp", "profiles"),
        })
        {
            candidates.AddRange(SubFolders(parent));
        }

        foreach (var prism in SubFolders(Path.Combine(AppData, "PrismLauncher", "instances")))
        {
            candidates.Add(Path.Combine(prism, "minecraft"));
            candidates.Add(Path.Combine(prism, ".minecraft"));
        }

        var found = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var candidate in candidates)
        {
            try
            {
                if (!Directory.Exists(candidate) || !LooksLikePackFolder(candidate)) continue;
                var full = Normalize(candidate);
                if (seen.Add(full)) found.Add(full);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is ArgumentException || e is NotSupportedException)
            {
                // A launcher entry pointing at a folder that is gone or can't be read.
            }
        }

        return found;
    }

    /// <summary>Instances of Prism Launcher, CurseForge and the Modrinth App (the menu's Find-Instances).</summary>
    public static IReadOnlyList<OtherInstance> FindOtherInstances()
    {
        var list = new List<OtherInstance>();
        foreach (var dir in SubFolders(Path.Combine(AppData, "PrismLauncher", "instances")))
        {
            if (!File.Exists(Path.Combine(dir, "instance.cfg"))) continue;
            var game = Path.Combine(dir, "minecraft");
            if (!Directory.Exists(game) && Directory.Exists(Path.Combine(dir, ".minecraft"))) game = Path.Combine(dir, ".minecraft");
            list.Add(new OtherInstance("Prism Launcher", Path.GetFileName(dir), game));
        }

        foreach (var dir in SubFolders(Path.Combine(UserProfile, "curseforge", "minecraft", "Instances")))
        {
            list.Add(new OtherInstance("CurseForge", Path.GetFileName(dir), dir));
        }

        foreach (var dir in SubFolders(Path.Combine(AppData, "ModrinthApp", "profiles")))
        {
            list.Add(new OtherInstance("Modrinth App", Path.GetFileName(dir), dir));
        }

        return list;
    }

    /// <summary>
    /// For a Prism or MultiMC instance: the NeoForge version in mmc-pack.json next to the game folder, "" if the
    /// instance has no NeoForge, or null if there is no such file.
    /// </summary>
    public static string? NeoForgeOfMmcInstance(string gameDir)
    {
        var parent = Path.GetDirectoryName(Normalize(gameDir));
        if (parent is null) return null;
        var file = Path.Combine(parent, "mmc-pack.json");
        if (!File.Exists(file)) return null;
        try
        {
            if (JsonNode.Parse(AtomicFile.ReadAllText(file)) is not JsonObject root) return null;
            foreach (var component in root.GetArray("components")?.OfType<JsonObject>() ?? Enumerable.Empty<JsonObject>())
            {
                if (component.GetString("uid") == "net.neoforged") return component.GetString("version") ?? string.Empty;
            }

            return string.Empty;
        }
        catch (Exception e) when (e is JsonException || e is IOException || e is UnauthorizedAccessException)
        {
            Log.Warn("Couldn't read " + file + ": " + e.Message);
            return null;
        }
    }

    private static IEnumerable<string> ProfileGameDirs(string minecraftDir)
    {
        foreach (var name in new[] { "launcher_profiles.json", "launcher_profiles_microsoft_store.json" })
        {
            var path = Path.Combine(minecraftDir, name);
            JsonObject? profiles = null;
            try
            {
                if (File.Exists(path)) profiles = (JsonNode.Parse(AtomicFile.ReadAllText(path)) as JsonObject)?.GetObject("profiles");
            }
            catch (Exception e) when (e is JsonException || e is IOException || e is UnauthorizedAccessException)
            {
                continue;
            }

            if (profiles is null) continue;
            foreach (var pair in profiles)
            {
                var dir = (pair.Value as JsonObject)?.GetString("gameDir");
                if (!string.IsNullOrWhiteSpace(dir)) yield return dir!;
            }
        }
    }

    private static IEnumerable<string> SubFolders(string parent)
    {
        try
        {
            return Directory.Exists(parent) ? Directory.GetDirectories(parent) : Array.Empty<string>();
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            return Array.Empty<string>();
        }
    }
}
