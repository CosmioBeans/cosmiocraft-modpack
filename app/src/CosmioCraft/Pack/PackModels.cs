using System;
using System.Collections.Generic;

namespace CosmioCraft.Pack;

internal enum ModSide
{
    Unknown,
    Client,
    Server,
    Both,
}

internal enum ModStatus
{
    Unknown,
    Included,
    Optional,
    Proposed,
    Rejected,
}

/// <summary>One entry of mods.json.</summary>
internal sealed class ModEntry
{
    public string Name { get; init; } = string.Empty;

    public string Slug { get; init; } = string.Empty;

    public string Version { get; init; } = string.Empty;

    public string FileName { get; init; } = string.Empty;

    public Uri Url { get; init; } = null!;

    /// <summary>128 lower-case hex characters.</summary>
    public string Sha512 { get; init; } = string.Empty;

    public long Size { get; init; }

    public ModSide Side { get; init; }

    public ModStatus Status { get; init; }

    public IReadOnlyList<string> Requires { get; init; } = Array.Empty<string>();

    public string Notes { get; init; } = string.Empty;

    /// <summary>Players have it in their game (it is not a server-only mod).</summary>
    public bool ForPlayers => Side == ModSide.Client || Side == ModSide.Both;

    /// <summary>Every player gets it.</summary>
    public bool IsCore => ForPlayers && Status == ModStatus.Included;

    /// <summary>An extra the player may choose.</summary>
    public bool IsExtra => ForPlayers && Status == ModStatus.Optional;
}

/// <summary>mods.json.</summary>
internal sealed class ModsManifest
{
    public string Name { get; init; } = string.Empty;

    public string Minecraft { get; init; } = string.Empty;

    public IReadOnlyList<ModEntry> Mods { get; init; } = Array.Empty<ModEntry>();
}

/// <summary>The NeoForge version a release uses, and where its installer comes from.</summary>
internal sealed class NeoForgeInfo
{
    public string Version { get; init; } = string.Empty;

    public Uri InstallerUrl { get; init; } = null!;

    /// <summary>64 lower-case hex characters.</summary>
    public string InstallerSha256 { get; init; } = string.Empty;
}

/// <summary>pack/release.json, which the release build writes.</summary>
internal sealed class ReleaseInfo
{
    public string Name { get; init; } = string.Empty;

    /// <summary>The pack version, for example "1.0.2". A build from a working copy says "dev".</summary>
    public string Version { get; init; } = string.Empty;

    public string Repository { get; init; } = string.Empty;

    public string Minecraft { get; init; } = string.Empty;

    public NeoForgeInfo NeoForge { get; init; } = null!;

    public string ClientJava { get; init; } = "21";

    /// <summary>The release's data format. Releases from before the app have none, which counts as 1.</summary>
    public int Format { get; init; } = 1;

    /// <summary>The oldest app version that understands this release, if the release says.</summary>
    public string? AppMin { get; init; }
}

/// <summary>One key of keybinds.json.</summary>
internal sealed class KeyBinding
{
    /// <summary>The options.txt name without "key_", for example "key.jump".</summary>
    public string Name { get; init; } = string.Empty;

    /// <summary>"key.keyboard.*" or "key.mouse.*"; "key.keyboard.unknown" means not bound.</summary>
    public string Key { get; init; } = string.Empty;

    /// <summary>"", "ALT", "CONTROL" or "SHIFT".</summary>
    public string Modifier { get; init; } = string.Empty;

    public string Group { get; init; } = string.Empty;

    public string Label { get; init; } = string.Empty;
}

/// <summary>keybinds.json.</summary>
internal sealed class KeybindsFile
{
    public int OptionsVersion { get; init; }

    public IReadOnlyList<KeyBinding> Keys { get; init; } = Array.Empty<KeyBinding>();
}

/// <summary>One entry of settings.json: one key in one [section] of a TOML file.</summary>
internal sealed class PackSetting
{
    /// <summary>A path inside the game folder, with forward slashes, for example "config/foo.toml".</summary>
    public string File { get; init; } = string.Empty;

    public string Section { get; init; } = string.Empty;

    public string Key { get; init; } = string.Empty;

    /// <summary>The value as TOML text, for example "true" or "\"ftb_teams\"".</summary>
    public string Value { get; init; } = string.Empty;

    /// <summary>Why the pack sets it, in a sentence the player can read.</summary>
    public string Why { get; init; } = string.Empty;
}

/// <summary>settings.json.</summary>
internal sealed class SettingsFile
{
    public IReadOnlyList<PackSetting> Client { get; init; } = Array.Empty<PackSetting>();

    public IReadOnlyList<PackSetting> Server { get; init; } = Array.Empty<PackSetting>();
}

/// <summary>The pack's data files are missing something or hold something the app won't accept.</summary>
internal sealed class PackDataException : Exception
{
    public PackDataException(string file, string problem)
        : base(file + ": " + problem)
    {
    }
}

/// <summary>This pack version was made for a newer version of the app.</summary>
internal sealed class NeedsNewerAppException : Exception
{
    public NeedsNewerAppException(string packVersion, string? appMin)
        : base($"Pack {packVersion} needs a newer version of the CosmioCraft app" + (appMin is null ? "." : $" ({appMin} or later)."))
    {
        PackVersion = packVersion;
        AppMin = appMin;
    }

    public string PackVersion { get; }

    public string? AppMin { get; }
}
