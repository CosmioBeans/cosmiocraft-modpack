using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using CosmioCraft.Json;
using CosmioCraft.Net;

namespace CosmioCraft.Pack;

/// <summary>
/// Reads the pack's JSON files into typed objects and checks them. The files come from a checked download, but
/// they still decide file names and paths on the player's PC, so anything odd is refused here.
/// </summary>
internal static class PackReader
{
    private static readonly Regex RepositoryPattern = new(@"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", RegexOptions.CultureInvariant);
    private static readonly Regex KeyPattern = new(@"^key\.[a-z]+\.[A-Za-z0-9._-]+$", RegexOptions.CultureInvariant);
    private static readonly Regex KeyNamePattern = new(@"^[A-Za-z0-9._-]+$", RegexOptions.CultureInvariant);
    private static readonly HashSet<string> Modifiers = new(StringComparer.Ordinal) { string.Empty, "ALT", "CONTROL", "SHIFT" };

    private static readonly HashSet<string> ReservedNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "CON", "PRN", "AUX", "NUL",
        "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
        "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
    };

    public static ReleaseInfo ReadRelease(string text)
    {
        const string F = "release.json";
        var root = Root(text, F);
        var neoforge = root.GetObject("neoforge") ?? throw new PackDataException(F, "has no \"neoforge\" section");
        var format = 1;
        if (root["format"] is JsonNode formatNode)
        {
            if (formatNode is not JsonNumber n || !n.TryGetLong(out var value) || value < 1 || value > 1000)
            {
                throw new PackDataException(F, "has a \"format\" that isn't a whole number");
            }

            format = (int)value;
        }

        var repository = Str(root, "repository", F, "the release");
        if (!RepositoryPattern.IsMatch(repository)) throw new PackDataException(F, "has a repository that isn't OWNER/NAME");
        var installerSha = Str(neoforge, "installer_sha256", F, "neoforge").ToLowerInvariant();
        if (installerSha.Length != 64 || !Hashing.IsHex(installerSha)) throw new PackDataException(F, "has a bad NeoForge installer checksum");

        return new ReleaseInfo
        {
            Name = Str(root, "name", F, "the release"),
            Version = Str(root, "version", F, "the release"),
            Repository = repository,
            Minecraft = Str(root, "minecraft", F, "the release"),
            NeoForge = new NeoForgeInfo
            {
                Version = SafeVersion(Str(neoforge, "version", F, "neoforge"), F, "NeoForge version"),
                InstallerUrl = HttpsUrl(Str(neoforge, "installer_url", F, "neoforge"), F, "the NeoForge installer"),
                InstallerSha256 = installerSha,
            },
            ClientJava = root.GetString("client_java") ?? "21",
            Format = format,
            AppMin = root.GetString("app_min"),
        };
    }

    public static ModsManifest ReadMods(string text)
    {
        const string F = "mods.json";
        var root = Root(text, F);
        var list = root.GetArray("mods") ?? throw new PackDataException(F, "has no \"mods\" list");
        var mods = new List<ModEntry>();
        var fileNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var index = 0;
        foreach (var node in list)
        {
            index++;
            var m = node as JsonObject ?? throw new PackDataException(F, $"entry {index} is not an object");
            var name = Str(m, "name", F, $"entry {index}");
            var where = $"mod \"{name}\"";
            var fileName = Str(m, "filename", F, where);
            if (!IsSafeFileName(fileName) || !fileName.EndsWith(".jar", StringComparison.OrdinalIgnoreCase))
            {
                throw new PackDataException(F, $"{where} has a file name the app won't use: {fileName}");
            }

            var sha512 = Str(m, "sha512", F, where).ToLowerInvariant();
            if (sha512.Length != 128 || !Hashing.IsHex(sha512)) throw new PackDataException(F, $"{where} has a bad sha512");
            var size = m.GetLong("size") ?? throw new PackDataException(F, $"{where} has no size");
            if (size < 0) throw new PackDataException(F, $"{where} has a negative size");

            var requires = new List<string>();
            if (m.GetArray("requires") is JsonArray req)
            {
                foreach (var r in req)
                {
                    if (r is JsonString s && s.Value.Length > 0) requires.Add(s.Value);
                }
            }

            var mod = new ModEntry
            {
                Name = name,
                Slug = Str(m, "slug", F, where),
                Version = m.GetString("version") ?? string.Empty,
                FileName = fileName,
                Url = HttpsUrl(Str(m, "url", F, where), F, where),
                Sha512 = sha512,
                Size = size,
                Side = ParseSide(m.GetString("side")),
                Status = ParseStatus(m.GetString("status")),
                Requires = requires,
                Notes = m.GetString("notes") ?? string.Empty,
            };

            if (mod.ForPlayers && (mod.Status == ModStatus.Included || mod.Status == ModStatus.Optional) && !fileNames.Add(fileName))
            {
                throw new PackDataException(F, $"two mods use the file name {fileName}");
            }

            mods.Add(mod);
        }

        return new ModsManifest
        {
            Name = Str(root, "name", F, "the pack"),
            Minecraft = Str(root, "minecraft", F, "the pack"),
            Mods = mods,
        };
    }

    public static KeybindsFile ReadKeybinds(string text)
    {
        const string F = "keybinds.json";
        var root = Root(text, F);
        var version = root.GetLong("options_version") ?? throw new PackDataException(F, "has no options_version");
        var list = root.GetArray("keys") ?? throw new PackDataException(F, "has no \"keys\" list");
        var keys = new List<KeyBinding>();
        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var index = 0;
        foreach (var node in list)
        {
            index++;
            var k = node as JsonObject ?? throw new PackDataException(F, $"entry {index} is not an object");
            var name = Str(k, "name", F, $"entry {index}");
            if (!KeyNamePattern.IsMatch(name)) throw new PackDataException(F, $"key {index} has a bad name: {name}");
            if (!names.Add(name)) throw new PackDataException(F, $"key {name} is listed twice");
            var key = Str(k, "key", F, name);
            if (!KeyPattern.IsMatch(key)) throw new PackDataException(F, $"key {name} has a bad value: {key}");
            var modifier = k.GetString("modifier") ?? string.Empty;
            if (!Modifiers.Contains(modifier)) throw new PackDataException(F, $"key {name} has a bad modifier: {modifier}");
            keys.Add(new KeyBinding
            {
                Name = name,
                Key = key,
                Modifier = modifier,
                Group = k.GetString("group") ?? string.Empty,
                Label = k.GetString("label") ?? string.Empty,
            });
        }

        return new KeybindsFile { OptionsVersion = (int)version, Keys = keys };
    }

    public static SettingsFile ReadSettings(string text)
    {
        const string F = "settings.json";
        var root = Root(text, F);
        return new SettingsFile
        {
            Client = ReadSettingList(root.GetArray("client"), F, "client"),
            Server = ReadSettingList(root.GetArray("server"), F, "server"),
        };
    }

    /// <summary>A plain file name: no folders, nothing Windows treats specially.</summary>
    public static bool IsSafeFileName(string name)
    {
        if (string.IsNullOrEmpty(name) || name.Length > 200) return false;
        if (name == "." || name == "..") return false;
        if (name.EndsWith(".", StringComparison.Ordinal) || name.EndsWith(" ", StringComparison.Ordinal)) return false;
        if (name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0) return false;
        var stem = name.Split('.')[0];
        return !ReservedNames.Contains(stem.TrimEnd(' '));
    }

    /// <summary>A relative path that stays inside the folder it is joined to, such as "config/foo.toml".</summary>
    public static bool IsSafeRelativePath(string path)
    {
        if (string.IsNullOrEmpty(path) || path.Length > 260) return false;
        if (path.StartsWith("/", StringComparison.Ordinal) || path.StartsWith("\\", StringComparison.Ordinal) || path.Contains(":")) return false;
        var parts = path.Split('/', '\\');
        return parts.All(IsSafeFileName);
    }

    private static IReadOnlyList<PackSetting> ReadSettingList(JsonArray? list, string file, string side)
    {
        var result = new List<PackSetting>();
        if (list is null) return result;
        var index = 0;
        foreach (var node in list)
        {
            index++;
            var s = node as JsonObject ?? throw new PackDataException(file, $"{side} entry {index} is not an object");
            var where = $"{side} entry {index}";
            var setting = new PackSetting
            {
                File = Str(s, "file", file, where),
                Section = Str(s, "section", file, where, allowEmpty: true),
                Key = Str(s, "key", file, where),
                Value = Str(s, "value", file, where),
                Why = s.GetString("why") ?? string.Empty,
            };
            if (!IsSafeRelativePath(setting.File) || !setting.File.EndsWith(".toml", StringComparison.OrdinalIgnoreCase))
            {
                throw new PackDataException(file, $"{where} names a file the app won't touch: {setting.File}");
            }

            foreach (var text in new[] { setting.Section, setting.Key, setting.Value })
            {
                if (text.IndexOfAny(new[] { '\r', '\n' }) >= 0) throw new PackDataException(file, $"{where} has a line break in it");
            }

            result.Add(setting);
        }

        return result;
    }

    private static JsonObject Root(string text, string file)
    {
        JsonNode node;
        try
        {
            node = JsonNode.Parse(text);
        }
        catch (JsonException e)
        {
            throw new PackDataException(file, e.Message);
        }

        return node as JsonObject ?? throw new PackDataException(file, "is not a JSON object");
    }

    private static string Str(JsonObject o, string key, string file, string where, bool allowEmpty = false)
    {
        if (o[key] is not JsonString s) throw new PackDataException(file, $"{where} has no \"{key}\"");
        if (!allowEmpty && s.Value.Trim().Length == 0) throw new PackDataException(file, $"{where} has an empty \"{key}\"");
        return s.Value;
    }

    private static Uri HttpsUrl(string text, string file, string where)
    {
        if (!Uri.TryCreate(text, UriKind.Absolute, out var url) || url.Scheme != Uri.UriSchemeHttps)
        {
            throw new PackDataException(file, $"{where} has a download address that isn't https: {text}");
        }

        return url;
    }

    private static string SafeVersion(string text, string file, string what)
    {
        if (!KeyNamePattern.IsMatch(text)) throw new PackDataException(file, $"has a {what} with odd characters: {text}");
        return text;
    }

    private static ModSide ParseSide(string? text) => text?.ToLowerInvariant() switch
    {
        "client" => ModSide.Client,
        "server" => ModSide.Server,
        "both" => ModSide.Both,
        _ => ModSide.Unknown,
    };

    private static ModStatus ParseStatus(string? text) => text?.ToLowerInvariant() switch
    {
        "included" => ModStatus.Included,
        "optional" => ModStatus.Optional,
        "proposed" => ModStatus.Proposed,
        "rejected" => ModStatus.Rejected,
        _ => ModStatus.Unknown,
    };
}
