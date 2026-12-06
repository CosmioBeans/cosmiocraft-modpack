using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using CosmioCraft.Install;
using CosmioCraft.Json;
using CosmioCraft.Platform;

namespace CosmioCraft.Launchers;

/// <summary>A launcher profiles file the app won't touch because it can't read it.</summary>
internal sealed class LauncherFileException : Exception
{
    public LauncherFileException(string path, string problem)
        : base(path + ": " + problem)
    {
        Path = path;
    }

    public string Path { get; }
}

/// <summary>
/// The Minecraft Launcher's installations, in launcher_profiles.json (and launcher_profiles_microsoft_store.json,
/// which older Store launchers use). SKlauncher reads the same file. The pack's installation is the profile
/// "cosmiocraft". Every field the app doesn't set is kept as it was.
/// </summary>
internal sealed class LauncherProfiles
{
    public const string ProfileKey = "cosmiocraft";

    public static readonly IReadOnlyList<string> FileNames = new[] { "launcher_profiles.json", "launcher_profiles_microsoft_store.json" };

    private readonly string minecraftDir;

    public LauncherProfiles(string minecraftDir)
    {
        this.minecraftDir = minecraftDir;
    }

    public IReadOnlyList<string> ExistingFiles =>
        FileNames.Select(n => Path.Combine(minecraftDir, n)).Where(File.Exists).ToList();

    public bool AnyExists => ExistingFiles.Count > 0;

    /// <summary>
    /// Makes an empty launcher_profiles.json if there is none (SKlauncher on its first run). The NeoForge installer
    /// refuses to run without one.
    /// </summary>
    public void EnsureExists()
    {
        if (AnyExists) return;
        Directory.CreateDirectory(minecraftDir);
        var empty = new JsonObject().Set("profiles", new JsonObject()).Set("settings", new JsonObject()).Set("version", JsonNumber.From(3));
        AtomicFile.WriteAllText(Path.Combine(minecraftDir, FileNames[0]), empty.ToJson() + "\n");
    }

    /// <summary>
    /// Copies each profiles file into the game folder's backups: "&lt;name&gt;-original.json" the first time only,
    /// "&lt;name&gt;-previous.json" every time. Returns the backups folder.
    /// </summary>
    public string Backup(string gameDir)
    {
        var backups = Path.Combine(gameDir, "backups");
        Directory.CreateDirectory(backups);
        foreach (var file in ExistingFiles)
        {
            var stem = Path.GetFileNameWithoutExtension(file);
            var original = Path.Combine(backups, stem + "-original.json");
            if (!File.Exists(original)) File.Copy(file, original);
            File.Copy(file, Path.Combine(backups, stem + "-previous.json"), overwrite: true);
        }

        return backups;
    }

    /// <summary>Every file's profiles as they are now, to put back after the NeoForge installer has run.</summary>
    public IReadOnlyDictionary<string, JsonObject> Snapshot()
    {
        var snapshot = new Dictionary<string, JsonObject>(StringComparer.OrdinalIgnoreCase);
        foreach (var file in ExistingFiles)
        {
            snapshot[file] = (JsonObject)(Read(file).GetObject("profiles") ?? new JsonObject()).DeepClone();
        }

        return snapshot;
    }

    /// <summary>
    /// Undoes what the NeoForge installer did to other installations: each one goes back to how it was, and one it
    /// added for <paramref name="versionId"/> is removed (the pack's own installation replaces it).
    /// </summary>
    public void RevertOthers(IReadOnlyDictionary<string, JsonObject> before, string versionId)
    {
        foreach (var file in ExistingFiles)
        {
            var root = Read(file);
            var profiles = root.GetObject("profiles");
            if (profiles is null) continue;
            before.TryGetValue(file, out var old);
            var changed = false;
            foreach (var key in profiles.Keys.ToList())
            {
                if (string.Equals(key, ProfileKey, StringComparison.OrdinalIgnoreCase)) continue;
                var then = old?[key];
                if (then != null)
                {
                    if (then.ToJson(indented: false) != profiles[key]!.ToJson(indented: false))
                    {
                        profiles.Set(key, then.DeepClone());
                        changed = true;
                    }
                }
                else if ((profiles[key] as JsonObject)?.GetString("lastVersionId") == versionId)
                {
                    profiles.Remove(key);
                    changed = true;
                }
            }

            if (changed) Write(file, root);
        }
    }

    /// <summary>The memory the pack's installation has now, in GB, or null if it has none.</summary>
    public int? ReadMemoryGB()
    {
        foreach (var file in ExistingFiles)
        {
            var profiles = Read(file).GetObject("profiles");
            var key = profiles?.FindKeyIgnoreCase(ProfileKey);
            if (key is null) continue;
            var gb = Memory.ReadGB((profiles![key] as JsonObject)?.GetString("javaArgs"));
            if (gb != null) return gb;
        }

        return null;
    }

    /// <summary>
    /// Adds or updates the pack's installation in every profiles file: version, game folder and memory. Anything
    /// else the player changed in it (name, icon, their own Java arguments) stays.
    /// </summary>
    public void SetPackProfile(string packName, string versionId, string gameDir, int memoryGB, DateTime utcNow)
    {
        var files = ExistingFiles;
        if (files.Count == 0) throw new LauncherFileException(Path.Combine(minecraftDir, FileNames[0]), "doesn't exist");
        var now = utcNow.ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture);
        foreach (var file in files)
        {
            var root = Read(file);
            var profiles = root.GetOrAddObject("profiles");
            var key = profiles.FindKeyIgnoreCase(ProfileKey) ?? ProfileKey;
            if (profiles[key] is not JsonObject profile)
            {
                profile = new JsonObject()
                    .Set("name", packName)
                    .Set("created", now)
                    .Set("icon", "Crafting_Table");
                profiles.Set(key, profile);
            }

            profile.Set("type", "custom");
            profile.Set("lastVersionId", versionId);
            profile.Set("gameDir", gameDir);
            profile.Set("lastUsed", now);
            profile.Set("javaArgs", Memory.WithGB(profile.GetString("javaArgs"), memoryGB));
            Write(file, root);
        }
    }

    /// <summary>True if some profiles file has the pack's installation.</summary>
    public bool HasPackProfile => ExistingFiles.Any(file => Read(file).GetObject("profiles")?.FindKeyIgnoreCase(ProfileKey) != null);

    /// <summary>Changes only the memory of the pack's installation, in every file that has it. True if one was there.</summary>
    public bool SetPackMemory(int memoryGB)
    {
        var changed = false;
        foreach (var file in ExistingFiles)
        {
            var root = Read(file);
            var profiles = root.GetObject("profiles");
            var key = profiles?.FindKeyIgnoreCase(ProfileKey);
            if (key is null || profiles![key] is not JsonObject profile) continue;
            profile.Set("javaArgs", Memory.WithGB(profile.GetString("javaArgs"), memoryGB));
            Write(file, root);
            changed = true;
        }

        return changed;
    }

    /// <summary>Removes the pack's installation from every profiles file. True if one was there.</summary>
    public bool RemovePackProfile()
    {
        var removed = false;
        foreach (var file in ExistingFiles)
        {
            var root = Read(file);
            var profiles = root.GetObject("profiles");
            var key = profiles?.FindKeyIgnoreCase(ProfileKey);
            if (key is null) continue;
            profiles!.Remove(key);
            Write(file, root);
            removed = true;
        }

        return removed;
    }

    /// <summary>Other installations on a given version, as (file, key, name): a "NeoForge" one the installer left.</summary>
    public IReadOnlyList<(string File, string Key, string Name)> ProfilesOnVersion(string versionId)
    {
        var found = new List<(string, string, string)>();
        foreach (var file in ExistingFiles)
        {
            JsonObject? profiles;
            try
            {
                profiles = Read(file).GetObject("profiles");
            }
            catch (LauncherFileException)
            {
                continue;
            }

            if (profiles is null) continue;
            foreach (var pair in profiles)
            {
                if (string.Equals(pair.Key, ProfileKey, StringComparison.OrdinalIgnoreCase)) continue;
                if (pair.Value is JsonObject p && p.GetString("lastVersionId") == versionId) found.Add((file, pair.Key, p.GetString("name") ?? pair.Key));
            }
        }

        return found;
    }

    /// <summary>Removes one installation from one profiles file.</summary>
    public static bool RemoveProfile(string file, string key)
    {
        var root = Read(file);
        if (root.GetObject("profiles")?.Remove(key) != true) return false;
        Write(file, root);
        return true;
    }

    private static JsonObject Read(string file)
    {
        string text;
        try
        {
            text = AtomicFile.ReadAllText(file);
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            throw new LauncherFileException(file, "can't be read (" + e.Message + ")");
        }

        try
        {
            return JsonNode.Parse(text) as JsonObject ?? throw new LauncherFileException(file, "isn't a JSON object");
        }
        catch (JsonException e)
        {
            throw new LauncherFileException(file, "is damaged (" + e.Message + ")");
        }
    }

    private static void Write(string file, JsonObject root)
    {
        var newline = AtomicFile.ReadAllText(file).Contains("\r\n") ? "\r\n" : "\n";
        AtomicFile.WriteAllText(file, root.ToJson(indented: true, newline: newline) + newline);

        // Read it back: a launcher file the app broke would lose every installation.
        Read(file);
    }
}
