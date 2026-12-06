using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using CosmioCraft.Platform;
using CosmioCraft.Versions;

namespace CosmioCraft.Pack;

/// <summary>Everything the app needs to know about one pack release.</summary>
internal sealed class PackData
{
    /// <summary>The newest release format this app understands.</summary>
    public const int SupportedFormat = 2;

    public static readonly IReadOnlyList<string> FileNames = new[] { "release.json", "mods.json", "keybinds.json", "settings.json" };

    private const long MaxFileBytes = 8 * 1024 * 1024;

    private PackData(IReadOnlyDictionary<string, string> texts)
    {
        Texts = texts;
        Release = PackReader.ReadRelease(texts["release.json"]);
        Mods = PackReader.ReadMods(texts["mods.json"]);
        Keybinds = PackReader.ReadKeybinds(texts["keybinds.json"]);
        Settings = PackReader.ReadSettings(texts["settings.json"]);
    }

    public ReleaseInfo Release { get; }

    public ModsManifest Mods { get; }

    public KeybindsFile Keybinds { get; }

    public SettingsFile Settings { get; }

    public string Version => Release.Version;

    /// <summary>The files' text exactly as released, so the cache holds the same bytes.</summary>
    public IReadOnlyDictionary<string, string> Texts { get; }

    public IEnumerable<ModEntry> CoreMods => Mods.Mods.Where(m => m.IsCore);

    public IEnumerable<ModEntry> Extras => Mods.Mods.Where(m => m.IsExtra);

    /// <summary>Reads the four files. Throws <see cref="NeedsNewerAppException"/> for a release made for a newer app.</summary>
    public static PackData FromTexts(IReadOnlyDictionary<string, string> texts)
    {
        foreach (var name in FileNames)
        {
            if (!texts.ContainsKey(name)) throw new PackDataException(name, "is missing from the release");
        }

        // Check the format before anything else: a newer format may not even parse the way this app expects.
        var release = PackReader.ReadRelease(texts["release.json"]);
        if (release.Format > SupportedFormat || (release.AppMin != null && VersionCompare.Compare(AppInfo.Version, release.AppMin) < 0))
        {
            throw new NeedsNewerAppException(release.Version, release.AppMin);
        }

        return new PackData(texts);
    }

    /// <summary>Reads the files from a release zip, where they are "&lt;packName&gt;/pack/&lt;file&gt;".</summary>
    public static PackData FromZip(string zipPath, string packName)
    {
        var texts = new Dictionary<string, string>(StringComparer.Ordinal);
        using (var zip = ZipFile.OpenRead(zipPath))
        {
            foreach (var name in FileNames)
            {
                var wanted = packName + "/pack/" + name;
                var entry = zip.Entries.FirstOrDefault(e => string.Equals(e.FullName.Replace('\\', '/'), wanted, StringComparison.Ordinal))
                    ?? throw new PackDataException(name, "is missing from the release zip");
                if (entry.Length > MaxFileBytes) throw new PackDataException(name, "is too big");
                using var reader = new StreamReader(entry.Open(), new UTF8Encoding(false), detectEncodingFromByteOrderMarks: true);
                texts[name] = reader.ReadToEnd();
            }
        }

        return FromTexts(texts);
    }

    public static PackData FromFolder(string folder)
    {
        var texts = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var name in FileNames)
        {
            var path = Path.Combine(folder, name);
            if (!File.Exists(path)) throw new PackDataException(name, "is missing from " + folder);
            texts[name] = AtomicFile.ReadAllText(path);
        }

        return FromTexts(texts);
    }

    public void SaveTo(string folder)
    {
        Directory.CreateDirectory(folder);
        foreach (var name in FileNames) AtomicFile.WriteAllText(Path.Combine(folder, name), Texts[name]);
    }
}
