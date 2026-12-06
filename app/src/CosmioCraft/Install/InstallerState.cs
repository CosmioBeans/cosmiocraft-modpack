using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using CosmioCraft.Json;
using CosmioCraft.Logging;
using CosmioCraft.Platform;

namespace CosmioCraft.Install;

/// <summary>
/// cosmiocraft-installer.json in a game folder: which mod files the pack put there, which extras the player chose,
/// and the key and setting values the pack set last time. The PowerShell menu wrote the same file, so the
/// format must not change. Fields this app doesn't know are kept.
/// </summary>
internal sealed class InstallerState
{
    public const string FileName = "cosmiocraft-installer.json";

    private static readonly string[] KnownFields = { "pack", "version", "launcher", "updated", "installed", "extras", "extras_offered", "defaults" };

    private JsonObject root;

    private InstallerState(JsonObject root)
    {
        this.root = root;
    }

    /// <summary>True when the pack's mods were installed here before (a state written only for keys has no mod list).</summary>
    public bool HasModList => root["installed"] is JsonArray;

    public string? Pack => root.GetString("pack");

    public string? Version => root.GetString("version");

    public string? Launcher => root.GetString("launcher");

    public IReadOnlyList<string> Installed => Strings(root["installed"]) ?? new List<string>();

    /// <summary>The extras chosen last time, or null if the file doesn't say.</summary>
    public IReadOnlyList<string>? Extras => Strings(root["extras"]);

    /// <summary>Every extra the player has been asked about, or null if the file doesn't say.</summary>
    public IReadOnlyList<string>? ExtrasOffered => Strings(root["extras_offered"]);

    /// <summary>Key name to the value the pack set last time (case-insensitive names).</summary>
    public IReadOnlyDictionary<string, string> DefaultKeys => Map(root.GetObject("defaults")?.GetObject("keys"));

    /// <summary>"file|section|key" to the value the pack set last time.</summary>
    public IReadOnlyDictionary<string, string> DefaultSettings => Map(root.GetObject("defaults")?.GetObject("settings"));

    public static string PathIn(string gameDir) => Path.Combine(gameDir, FileName);

    public static InstallerState New(string packName) => new(new JsonObject().Set("pack", packName));

    /// <summary>The state in a game folder, or null if there is none (or it can't be read, which is logged).</summary>
    public static InstallerState? Load(string gameDir)
    {
        var path = PathIn(gameDir);
        if (!File.Exists(path)) return null;
        try
        {
            if (JsonNode.Parse(AtomicFile.ReadAllText(path)) is JsonObject obj) return new InstallerState(obj);
            Log.Warn(path + " isn't a JSON object; it is treated as missing.");
        }
        catch (JsonException e)
        {
            Log.Warn(path + " can't be read (" + e.Message + "); it is treated as missing.");
        }

        return null;
    }

    public void SetDefaults(IEnumerable<KeyValuePair<string, string>> keys, IEnumerable<KeyValuePair<string, string>> settings)
    {
        var defaults = new JsonObject();
        var k = new JsonObject();
        foreach (var pair in keys) k.Set(pair.Key, pair.Value);
        var s = new JsonObject();
        foreach (var pair in settings) s.Set(pair.Key, pair.Value);
        defaults.Set("keys", k);
        defaults.Set("settings", s);
        root.Set("defaults", defaults);
    }

    /// <summary>
    /// Records an install, as the menu did: the old key and setting record is kept only if this was an update
    /// (a state with a mod list); a first install starts it again.
    /// </summary>
    public void RecordInstall(string pack, string version, string launcher, IEnumerable<string> installed, IEnumerable<string> extras, IEnumerable<string> extrasOffered, DateTime localNow)
    {
        var fresh = new JsonObject()
            .Set("pack", pack)
            .Set("version", version)
            .Set("launcher", launcher)
            .Set("updated", localNow.ToString("yyyy-MM-dd'T'HH:mm:ss", CultureInfo.InvariantCulture))
            .Set("installed", new JsonArray(installed.Select(f => (JsonNode)new JsonString(f))))
            .Set("extras", new JsonArray(extras.Select(f => (JsonNode)new JsonString(f))))
            .Set("extras_offered", new JsonArray(extrasOffered.Select(f => (JsonNode)new JsonString(f))));
        if (HasModList && root["defaults"] is JsonNode defaults) fresh.Set("defaults", defaults);
        foreach (var pair in root)
        {
            if (!KnownFields.Contains(pair.Key)) fresh.Set(pair.Key, pair.Value);
        }

        root = fresh;
    }

    public void Save(string gameDir) => AtomicFile.WriteAllText(PathIn(gameDir), root.ToJson() + "\n");

    public string ToJson() => root.ToJson();

    private static List<string>? Strings(JsonNode? node)
    {
        switch (node)
        {
            case JsonArray array:
                return array.OfType<JsonString>().Select(s => s.Value).ToList();
            case JsonString single:
                // Windows PowerShell could write a one-item list as a plain string.
                return new List<string> { single.Value };
            default:
                return null;
        }
    }

    private static IReadOnlyDictionary<string, string> Map(JsonObject? obj)
    {
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        if (obj is null) return map;
        foreach (var pair in obj)
        {
            if (pair.Value is JsonString s) map[pair.Key] = s.Value;
        }

        return map;
    }
}
