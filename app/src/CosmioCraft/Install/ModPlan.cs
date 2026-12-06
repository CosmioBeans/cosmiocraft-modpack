using System;
using System.Collections.Generic;
using System.Linq;
using CosmioCraft.Pack;

namespace CosmioCraft.Install;

internal enum LauncherKind
{
    /// <summary>The Minecraft Launcher (either the Microsoft Store one or the older installer one).</summary>
    Official,
    SKlauncher,

    /// <summary>Prism, MultiMC, CurseForge, Modrinth App, ATLauncher...: the app only manages the mods and settings.</summary>
    Other,
}

internal static class LauncherKinds
{
    /// <summary>The name cosmiocraft-installer.json and the menu's state.json use.</summary>
    public static string ToId(this LauncherKind kind) => kind switch
    {
        LauncherKind.Official => "official",
        LauncherKind.SKlauncher => "sklauncher",
        _ => "other",
    };

    public static LauncherKind? FromId(string? id) => id?.ToLowerInvariant() switch
    {
        "official" => LauncherKind.Official,
        "sklauncher" => LauncherKind.SKlauncher,
        "other" => LauncherKind.Other,
        _ => null,
    };
}

/// <summary>
/// What an install or update does in a mods folder. Ported from Install-Pack: the pack's own old files go to a
/// backup folder, files the player added are left alone, and nothing is ever deleted.
/// </summary>
internal sealed class ModPlan
{
    private ModPlan(
        IReadOnlyList<ModEntry> wanted,
        IReadOnlyList<ModEntry> keep,
        IReadOnlyList<ModEntry> toGet,
        IReadOnlyList<string> toMove,
        IReadOnlyList<string> theirs,
        IReadOnlyList<string> foreign)
    {
        Wanted = wanted;
        Keep = keep;
        ToGet = toGet;
        ToMove = toMove;
        Theirs = theirs;
        Foreign = foreign;
    }

    /// <summary>Every mod the game should have after this, in mods.json order.</summary>
    public IReadOnlyList<ModEntry> Wanted { get; }

    /// <summary>Already there and intact.</summary>
    public IReadOnlyList<ModEntry> Keep { get; }

    /// <summary>To download: missing, or there but damaged.</summary>
    public IReadOnlyList<ModEntry> ToGet { get; }

    /// <summary>Files to move to backups\mods-&lt;stamp&gt;: old pack files, and damaged copies of wanted ones.</summary>
    public IReadOnlyList<string> ToMove { get; }

    /// <summary>The player's own files, left where they are.</summary>
    public IReadOnlyList<string> Theirs { get; }

    /// <summary>
    /// On a first install into another launcher's instance: files that were already there. The player decides
    /// whether they are moved (<see cref="WithForeign"/>).
    /// </summary>
    public IReadOnlyList<string> Foreign { get; }

    public long DownloadBytes => ToGet.Sum(m => m.Size);

    public bool ChangesNothing => ToGet.Count == 0 && ToMove.Count == 0;

    /// <param name="wanted">The core mods plus the chosen extras, in mods.json order.</param>
    /// <param name="presentJars">The names of the *.jar files in the mods folder.</param>
    /// <param name="isIntact">Whether mods\&lt;file&gt; matches the mod's SHA-512 (only asked for files that are there).</param>
    public static ModPlan Make(
        IReadOnlyList<ModEntry> wanted,
        IEnumerable<string> presentJars,
        Func<ModEntry, bool> isIntact,
        InstallerState? state,
        LauncherKind launcher)
    {
        var isUpdate = state?.HasModList == true;
        var ours = new HashSet<string>(state?.Installed ?? Array.Empty<string>(), StringComparer.OrdinalIgnoreCase);
        var present = presentJars
            .Where(f => f.EndsWith(".jar", StringComparison.OrdinalIgnoreCase))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(f => f, StringComparer.OrdinalIgnoreCase)
            .ToList();
        var presentSet = new HashSet<string>(present, StringComparer.OrdinalIgnoreCase);

        var keep = new List<ModEntry>();
        var toGet = new List<ModEntry>();
        foreach (var mod in wanted)
        {
            if (presentSet.Contains(mod.FileName) && isIntact(mod)) keep.Add(mod);
            else toGet.Add(mod);
        }

        var getNames = new HashSet<string>(toGet.Select(m => m.FileName), StringComparer.OrdinalIgnoreCase);
        var wantedNames = new HashSet<string>(wanted.Select(m => m.FileName), StringComparer.OrdinalIgnoreCase);
        var toMove = new List<string>();
        var theirs = new List<string>();
        var foreign = new List<string>();
        foreach (var file in present)
        {
            if (getNames.Contains(file)) toMove.Add(file);
            else if (wantedNames.Contains(file)) continue;
            else if (isUpdate && !ours.Contains(file)) theirs.Add(file);
            else if (!isUpdate && launcher == LauncherKind.Other) foreign.Add(file);
            else toMove.Add(file);
        }

        return new ModPlan(wanted, keep, toGet, toMove, theirs, foreign);
    }

    /// <summary>The plan after the player answered whether to move the files that were already there.</summary>
    public ModPlan WithForeign(bool move)
    {
        if (Foreign.Count == 0) return this;
        return move
            ? new ModPlan(Wanted, Keep, ToGet, ToMove.Concat(Foreign).ToList(), Theirs, Array.Empty<string>())
            : new ModPlan(Wanted, Keep, ToGet, ToMove, Theirs.Concat(Foreign).ToList(), Array.Empty<string>());
    }
}

/// <summary>One optional extra, and whether to ask the player about it.</summary>
internal sealed class ExtraChoice
{
    public ExtraChoice(ModEntry mod, bool ask, bool chosenBefore)
    {
        Mod = mod;
        Ask = ask;
        ChosenBefore = chosenBefore;
    }

    public ModEntry Mod { get; }

    /// <summary>Show the question (otherwise the last answer stands).</summary>
    public bool Ask { get; }

    /// <summary>The last answer, which is also the question's default. No on a first install.</summary>
    public bool ChosenBefore { get; }
}

internal static class Extras
{
    /// <summary>
    /// Which extras to ask about. On a first install (or when the player asks to choose again) every one; on an
    /// update only those the player has never been offered.
    /// </summary>
    public static IReadOnlyList<ExtraChoice> Plan(IEnumerable<ModEntry> extras, InstallerState? state, bool chooseAgain)
    {
        var list = extras.ToList();
        var isUpdate = state?.HasModList == true;
        var last = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (isUpdate)
        {
            var installed = new HashSet<string>(state!.Installed, StringComparer.OrdinalIgnoreCase);
            last.UnionWith(state.Extras ?? list.Where(e => installed.Contains(e.FileName)).Select(e => e.Slug));
            seen.UnionWith(state.ExtrasOffered ?? list.Select(e => e.Slug));
        }

        return list.Select(e => new ExtraChoice(e, chooseAgain || !isUpdate || !seen.Contains(e.Slug), last.Contains(e.Slug))).ToList();
    }

    /// <summary>"&lt;name&gt; needs '&lt;slug&gt;', which isn't in the list." for every requirement that is missing.</summary>
    public static IReadOnlyList<(ModEntry Mod, string Needs)> MissingRequirements(IReadOnlyList<ModEntry> wanted)
    {
        var slugs = new HashSet<string>(wanted.Select(m => m.Slug), StringComparer.OrdinalIgnoreCase);
        var missing = new List<(ModEntry, string)>();
        foreach (var mod in wanted)
        {
            foreach (var needed in mod.Requires)
            {
                if (!slugs.Contains(needed)) missing.Add((mod, needed));
            }
        }

        return missing;
    }
}
