using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using CosmioCraft.Install;
using CosmioCraft.Pack;
using CosmioCraft.Text;

namespace CosmioCraft.Defaults;

/// <summary>Two or more actions on the same key.</summary>
internal sealed class KeyClash
{
    public KeyClash(string key, IReadOnlyList<string> names)
    {
        Key = key;
        Names = names;
    }

    /// <summary>The key without "key.keyboard." or "key.mouse.", for example "z:ALT".</summary>
    public string Key { get; }

    public IReadOnlyList<string> Names { get; }
}

/// <summary>What setting the pack's keys and settings did in one game folder.</summary>
internal sealed class DefaultsReport
{
    public string GameDir { get; init; } = string.Empty;

    public int KeysChanged { get; set; }

    public int KeysSame { get; set; }

    /// <summary>Labels of keys the player changed themselves, which were kept.</summary>
    public List<string> KeptKeys { get; } = new();

    /// <summary>The reason text of each setting that was applied.</summary>
    public List<string> SettingsApplied { get; } = new();

    public List<KeyClash> Clashes { get; } = new();

    /// <summary>Where copies of the changed files went, or null if nothing changed.</summary>
    public string? BackupFolder { get; set; }

    /// <summary>Layout keys that weren't in options.txt when it was read back (0 when all is well).</summary>
    public int KeysMissingAfter { get; set; }
}

/// <summary>
/// Puts the pack's key layout in options.txt and its settings in mods' TOML files, in one game folder.
/// Ported from Set-PackDefaults: a key or setting the player changed themselves is kept (keys only until they
/// choose "Reset keys"), and the values set are recorded in cosmiocraft-installer.json for next time.
/// </summary>
internal static class PackDefaults
{
    /// <summary>
    /// Menu keys (JEI's, the quest book's...) only work inside their own screens, so sharing a key with an in-game
    /// action is fine. Must match $NotClashes in client/Set-PackDefaults.ps1 (a test checks).
    /// </summary>
    public const string NotClashesPattern = @"^(key\.)?(jei|sophisticatedcore|ponder|simplytooltips|ftbquests\.gui)|xaero_quick_confirm|quark\.keybind\.back";

    /// <summary>Keys every player knows, shared on purpose by the layout. Must match $SharedKeys in the script.</summary>
    public static readonly IReadOnlyList<string> SharedKeys = new[]
    {
        "key.keyboard.c", "key.keyboard.left.alt", "key.keyboard.left.control", "key.keyboard.left.shift", "key.keyboard.space",
    };

    private static readonly Regex NotClashes = new(NotClashesPattern, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    private static readonly Regex KeyLine = new(@"^key_([^:]+):(.*)$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

    public static string KeyValue(KeyBinding key) => key.Modifier.Length > 0 ? key.Key + ":" + key.Modifier : key.Key;

    /// <summary>
    /// Applies the keys and settings to <paramref name="gameDir"/>. The caller makes sure the game is closed.
    /// <paramref name="stamp"/> names the backup copies (yyyy-MM-dd_HH-mm-ss).
    /// </summary>
    public static DefaultsReport Apply(string gameDir, PackData pack, bool resetKeys, string stamp)
    {
        var report = new DefaultsReport { GameDir = gameDir };
        var state = InstallerState.Load(gameDir);
        var lastKeys = state?.DefaultKeys ?? new Dictionary<string, string>();
        var lastSettings = state?.DefaultSettings ?? new Dictionary<string, string>();

        // 1. Keys
        var optionsPath = Path.Combine(gameDir, "options.txt");
        var options = LinesFile.Read(optionsPath);
        if (options.Lines.Count == 0) options.Lines.Add("version:" + pack.Keybinds.OptionsVersion);
        var index = IndexKeys(options.Lines);
        var keyRecord = new List<KeyValuePair<string, string>>();
        var keysChanged = false;
        foreach (var key in pack.Keybinds.Keys)
        {
            var want = KeyValue(key);
            keyRecord.Add(new KeyValuePair<string, string>(key.Name, want));
            var line = "key_" + key.Name + ":" + want;
            if (!index.TryGetValue(key.Name, out var at))
            {
                options.Lines.Add(line);
                index[key.Name] = options.Lines.Count - 1;
                report.KeysChanged++;
                keysChanged = true;
                continue;
            }

            var now = StripNone(KeyLine.Match(options.Lines[at]).Groups[2].Value);
            if (string.Equals(now, want, StringComparison.OrdinalIgnoreCase))
            {
                report.KeysSame++;
                continue;
            }

            if (resetKeys || !lastKeys.TryGetValue(key.Name, out var before) || string.Equals(now, before, StringComparison.OrdinalIgnoreCase))
            {
                options.Lines[at] = line;
                report.KeysChanged++;
                keysChanged = true;
            }
            else
            {
                report.KeptKeys.Add(key.Label.Length > 0 ? key.Label : key.Name);
            }
        }

        // 2. Settings (Reset keys doesn't touch these)
        var files = new Dictionary<string, LinesFile>(StringComparer.OrdinalIgnoreCase);
        var changedFiles = new List<(string Relative, LinesFile File)>();
        var settingRecord = new List<KeyValuePair<string, string>>();
        foreach (var setting in pack.Settings.Client)
        {
            var id = setting.File + "|" + setting.Section + "|" + setting.Key;
            settingRecord.Add(new KeyValuePair<string, string>(id, setting.Value));
            var relative = setting.File.Replace('/', '\\');
            if (!files.TryGetValue(relative, out var file))
            {
                file = LinesFile.Read(Path.Combine(gameDir, relative));
                files[relative] = file;
            }

            var now = Toml.GetValue(file.Lines, setting.Section, setting.Key);
            if (string.Equals(now, setting.Value, StringComparison.OrdinalIgnoreCase)) continue;
            if (now != null && lastSettings.TryGetValue(id, out var recorded) && !string.Equals(now, recorded, StringComparison.OrdinalIgnoreCase)) continue;
            Toml.SetValue(file.Lines, setting.Section, setting.Key, setting.Value);
            if (!changedFiles.Any(c => ReferenceEquals(c.File, file))) changedFiles.Add((relative, file));
            report.SettingsApplied.Add(setting.Why.Length > 0 ? setting.Why : setting.Key);
        }

        // 3. Clashes, across every key in options.txt (vanilla's too)
        report.Clashes.AddRange(FindClashes(options.Lines));

        // 4. Write, with copies of the old files
        if (keysChanged || changedFiles.Count > 0)
        {
            var backups = Path.Combine(gameDir, "backups");
            Directory.CreateDirectory(backups);
            if (keysChanged)
            {
                if (options.Existed) File.Copy(optionsPath, Path.Combine(backups, "options-" + stamp + ".txt"), overwrite: true);
                options.Save();
            }

            foreach (var (relative, file) in changedFiles)
            {
                if (file.Existed)
                {
                    var copy = Path.Combine(backups, "settings-" + stamp, relative);
                    Directory.CreateDirectory(Path.GetDirectoryName(copy)!);
                    File.Copy(file.Path, copy, overwrite: true);
                }

                file.Save();
            }

            report.BackupFolder = backups;
        }

        // 5. Record what the pack set, for every key and setting (including the ones kept as the player's).
        state ??= InstallerState.New(pack.Release.Name);
        state.SetDefaults(keyRecord, settingRecord);
        state.Save(gameDir);

        // 6. Read options.txt back: a read-only file or a game still running would lose the keys.
        var check = IndexKeys(LinesFile.Read(optionsPath).Lines);
        report.KeysMissingAfter = pack.Keybinds.Keys.Count(k => !check.ContainsKey(k.Name));
        return report;
    }

    /// <summary>Keys bound to the same thing, ignoring menu-only keys, unbound ones and the shared ones.</summary>
    public static IReadOnlyList<KeyClash> FindClashes(IReadOnlyList<string> optionLines)
    {
        var groups = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
        foreach (var line in optionLines)
        {
            var m = KeyLine.Match(line);
            if (!m.Success) continue;
            var name = m.Groups[1].Value;
            var value = StripNone(m.Groups[2].Value);
            if (NotClashes.IsMatch(name) || value.StartsWith("key.keyboard.unknown", StringComparison.OrdinalIgnoreCase)) continue;
            if (!groups.TryGetValue(value, out var names)) groups[value] = names = new List<string>();
            names.Add(name);
        }

        return groups
            .Where(g => g.Value.Count > 1 && !SharedKeys.Contains(g.Key, StringComparer.OrdinalIgnoreCase))
            .OrderBy(g => g.Key, StringComparer.OrdinalIgnoreCase)
            .Select(g => new KeyClash(ShortKey(g.Key), g.Value))
            .ToList();
    }

    private static Dictionary<string, int> IndexKeys(IReadOnlyList<string> lines)
    {
        var index = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < lines.Count; i++)
        {
            var m = KeyLine.Match(lines[i]);
            if (m.Success) index[m.Groups[1].Value] = i;
        }

        return index;
    }

    private static string StripNone(string value) =>
        value.EndsWith(":NONE", StringComparison.OrdinalIgnoreCase) ? value.Substring(0, value.Length - 5) : value;

    private static string ShortKey(string value)
    {
        foreach (var prefix in new[] { "key.keyboard.", "key.mouse." })
        {
            if (value.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) return value.Substring(prefix.Length);
        }

        return value;
    }
}
