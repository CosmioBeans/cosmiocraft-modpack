using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using CosmioCraft.Game;
using CosmioCraft.Install;
using CosmioCraft.Launchers;
using CosmioCraft.Logging;

namespace CosmioCraft.Uninstall;

/// <summary>What the player chose on the Remove page.</summary>
internal sealed class UninstallChoices
{
    public bool RemoveLauncherInstallation { get; init; }

    /// <summary>For the app's own game folder: send it to the Recycle Bin.</summary>
    public bool RemoveGameFolder { get; init; }

    /// <summary>Move worlds, screenshots, settings and the like to Documents\CosmioCraft (kept) first.</summary>
    public bool KeepPlayersThings { get; init; } = true;

    /// <summary>For another launcher's instance: take the pack's mods out (to the Recycle Bin).</summary>
    public bool RemovePackMods { get; init; }
}

internal sealed class UninstallResult
{
    public bool RemovedInstallation { get; set; }

    public string? KeptIn { get; set; }

    public IReadOnlyList<string> Kept { get; set; } = Array.Empty<string>();

    public bool GameFolderRemoved { get; set; }

    /// <summary>Set when the game folder had to stay (something couldn't be moved out, or the Recycle Bin said no).</summary>
    public string? GameFolderLeft { get; set; }

    public int ModsRemoved { get; set; }

    /// <summary>Where the pack's mods are if they couldn't go to the Recycle Bin.</summary>
    public string? ModsLeftIn { get; set; }
}

/// <summary>
/// Removes the pack from the game side, as the menu's Uninstall did: the launcher installation, then the game
/// folder (its own) or the pack's mods (another launcher's). Minecraft, other installations and NeoForge stay.
/// The app itself is removed from Apps &amp; features.
/// </summary>
internal static class Uninstaller
{
    /// <summary>The game folder is .minecraft\instances\CosmioCraft, which the app made and may remove whole.</summary>
    public static bool IsOwnFolder(string gameDir, string minecraftDir) =>
        string.Equals(Path.GetFullPath(gameDir).TrimEnd('\\'), Path.GetFullPath(GameFolders.PackInstance(minecraftDir)).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase);

    public static UninstallResult Run(string minecraftDir, string gameDir, UninstallChoices choices, string keptRoot, Func<string, bool> recycle)
    {
        var result = new UninstallResult();
        var exists = Directory.Exists(gameDir);
        var launcherCopies = new List<string>();

        if (choices.RemoveLauncherInstallation)
        {
            var profiles = new LauncherProfiles(minecraftDir);
            if (exists)
            {
                var backups = Path.Combine(gameDir, "backups");
                Directory.CreateDirectory(backups);
                foreach (var file in profiles.ExistingFiles)
                {
                    var copy = Path.Combine(backups, Path.GetFileName(file) + "-before-uninstall");
                    File.Copy(file, copy, overwrite: true);
                    launcherCopies.Add(copy);
                }
            }

            result.RemovedInstallation = profiles.RemovePackProfile();
        }

        if (!exists) return result;

        if (IsOwnFolder(gameDir, minecraftDir))
        {
            if (!choices.RemoveGameFolder) return result;
            if (choices.KeepPlayersThings)
            {
                var present = KeepList.Present(gameDir);
                var (folder, failed) = KeepList.MoveToKept(gameDir, keptRoot);
                result.Kept = present.Where(i => !failed.Contains(i)).ToList();
                foreach (var copy in launcherCopies) File.Copy(copy, Path.Combine(folder, Path.GetFileName(copy)), overwrite: true);
                result.KeptIn = folder;
                if (failed.Count > 0)
                {
                    result.GameFolderLeft = gameDir;
                    return result;
                }
            }

            result.GameFolderRemoved = recycle(gameDir);
            if (!result.GameFolderRemoved) result.GameFolderLeft = gameDir;
            return result;
        }

        // Another launcher's instance, or .minecraft itself: only the pack's own mods go.
        var state = InstallerState.Load(gameDir);
        if (!choices.RemovePackMods || state?.HasModList != true) return result;
        var outDir = KeepList.FreePath(gameDir, AppInfo.PackName + " mods (uninstalled)");
        Directory.CreateDirectory(outDir);
        var moved = 0;
        foreach (var file in state.Installed)
        {
            var from = Path.Combine(gameDir, "mods", file);
            if (!File.Exists(from)) continue;
            try
            {
                File.Move(from, Path.Combine(outDir, file));
                moved++;
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
                Log.Warn("Couldn't move " + from + ": " + e.Message);
            }
        }

        File.Move(InstallerState.PathIn(gameDir), Path.Combine(outDir, InstallerState.FileName));
        if (recycle(outDir)) result.ModsRemoved = moved;
        else result.ModsLeftIn = outDir;
        return result;
    }
}
