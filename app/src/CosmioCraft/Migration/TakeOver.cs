using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using CosmioCraft.Game;
using CosmioCraft.Install;
using CosmioCraft.Json;
using CosmioCraft.Launchers;
using CosmioCraft.Logging;
using CosmioCraft.Platform;

namespace CosmioCraft.Migration;

/// <summary>Where the pack is already installed on this PC, if anywhere.</summary>
internal sealed class ExistingInstall
{
    /// <summary>The game folder the app will look after, or null if the player has to pick from <see cref="Choices"/>.</summary>
    public string? GameDir { get; init; }

    /// <summary>Several folders where the pack has been played, when it isn't clear which one is current.</summary>
    public IReadOnlyList<string> Choices { get; init; } = Array.Empty<string>();

    public LauncherKind? Launcher { get; init; }

    /// <summary>The pack version cosmiocraft-installer.json records, if any.</summary>
    public string? PackVersion { get; init; }

    /// <summary>How it was found, for the log.</summary>
    public string FoundBy { get; init; } = string.Empty;

    public bool Found => GameDir != null || Choices.Count > 0;
}

/// <summary>
/// Takes over a pack installed by the PowerShell menu (or by hand) in place: nothing is uninstalled first.
/// See docs/windows-app/plan.md section 5.
/// </summary>
internal static class TakeOver
{
    /// <summary>
    /// Finds the game folder, trying in order: the app's own settings, the old menu's state.json, the launcher
    /// installation's game folder, .minecraft\instances\CosmioCraft, then every folder the pack was played in.
    /// </summary>
    public static ExistingInstall Find(string minecraftDir, string? settingsGameDir, string oldMenuStateFile)
    {
        var oldState = ReadOldMenuState(oldMenuStateFile);
        var tries = new List<(string? Dir, string How)>
        {
            (settingsGameDir, "the app's settings"),
            (oldState.GameDir, "the old menu's state.json"),
            (ProfileGameDir(minecraftDir), "the launcher installation"),
            (GameFolders.PackInstance(minecraftDir), ".minecraft\\instances\\" + AppInfo.PackName),
        };

        foreach (var (dir, how) in tries)
        {
            if (string.IsNullOrWhiteSpace(dir)) continue;
            string full;
            try
            {
                full = GameFolders.Normalize(dir!);
            }
            catch (Exception e) when (e is ArgumentException || e is NotSupportedException || e is PathTooLongException)
            {
                continue;
            }

            if (IsPackFolder(full)) return Describe(full, how, oldState.Launcher, minecraftDir);
        }

        var played = GameFolders.FindPlayedFolders(minecraftDir);
        if (played.Count == 1) return Describe(played[0], "the pack's keys in options.txt", oldState.Launcher, minecraftDir);
        if (played.Count > 1) return new ExistingInstall { Choices = played, FoundBy = "several folders with the pack's keys" };
        return new ExistingInstall();
    }

    /// <summary>The launcher a game folder is played with, from the records in it, or by where it is.</summary>
    public static LauncherKind GuessLauncher(string gameDir, string minecraftDir, LauncherKind? fromOldMenu)
    {
        if (fromOldMenu is LauncherKind known) return known;
        if (LauncherKinds.FromId(InstallerState.Load(gameDir)?.Launcher) is LauncherKind recorded) return recorded;
        return SameFolder(gameDir, GameFolders.PackInstance(minecraftDir)) ? LauncherKind.Official : LauncherKind.Other;
    }

    /// <summary>The old menu's portable copy keeps state.json in a "data" folder next to its "client" folder.</summary>
    public static (string? GameDir, LauncherKind? Launcher) ReadOldMenuState(string stateFile)
    {
        try
        {
            if (File.Exists(stateFile) && JsonNode.Parse(AtomicFile.ReadAllText(stateFile)) is JsonObject obj)
            {
                return (obj.GetString("gameDir"), LauncherKinds.FromId(obj.GetString("launcher")));
            }
        }
        catch (Exception e) when (e is JsonException || e is IOException || e is UnauthorizedAccessException)
        {
            Log.Warn("Couldn't read " + stateFile + ": " + e.Message);
        }

        return (null, null);
    }

    private static ExistingInstall Describe(string dir, string how, LauncherKind? fromOldMenu, string minecraftDir)
    {
        Log.Info("Found the pack in " + dir + " (from " + how + ").");
        return new ExistingInstall
        {
            GameDir = dir,
            Launcher = GuessLauncher(dir, minecraftDir, fromOldMenu),
            PackVersion = InstallerState.Load(dir)?.Version,
            FoundBy = how,
        };
    }

    /// <summary>A folder with the pack's record, its mods, or its keys in options.txt.</summary>
    private static bool IsPackFolder(string dir)
    {
        if (!Directory.Exists(dir)) return false;
        if (File.Exists(InstallerState.PathIn(dir)) && InstallerState.Load(dir)?.HasModList == true) return true;
        return GameFolders.LooksLikePackFolder(dir);
    }

    private static string? ProfileGameDir(string minecraftDir)
    {
        foreach (var file in new LauncherProfiles(minecraftDir).ExistingFiles)
        {
            try
            {
                var profiles = (JsonNode.Parse(AtomicFile.ReadAllText(file)) as JsonObject)?.GetObject("profiles");
                var key = profiles?.FindKeyIgnoreCase(LauncherProfiles.ProfileKey);
                var dir = key is null ? null : (profiles![key] as JsonObject)?.GetString("gameDir");
                if (!string.IsNullOrWhiteSpace(dir)) return dir;
            }
            catch (Exception e) when (e is JsonException || e is IOException || e is UnauthorizedAccessException)
            {
            }
        }

        return null;
    }

    private static bool SameFolder(string a, string b) =>
        string.Equals(Path.GetFullPath(a).TrimEnd('\\'), Path.GetFullPath(b).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase);
}
