using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using CosmioCraft.Platform;

namespace CosmioCraft.Game;

/// <summary>
/// Is Minecraft, or a launcher, open? Checked before anything in a game folder or launcher file changes:
/// the game writes its options.txt over the new one when it quits, and a launcher rewrites its profiles file.
/// The app never reads other programs' command lines (antiviruses dislike it, and the game's holds the login).
/// </summary>
internal static class Detection
{
    /// <summary>
    /// Process names of the launchers: MinecraftLauncher.exe (the old standalone launcher), Minecraft.exe (the
    /// Microsoft Store launcher, which GameLaunchHelper.exe starts; seen in package 2.6.2.0) and SKlauncher.
    /// GameLaunchHelper itself isn't listed: every Xbox PC game, Bedrock included, has one.
    /// </summary>
    public static readonly IReadOnlyList<string> LauncherProcessNames = new[] { "MinecraftLauncher", "Minecraft", "SKlauncher" };

    /// <summary>
    /// The names of programs that have the game folder's files open (Minecraft keeps logs\latest.log and its mod
    /// jars open while it runs). Empty if the game isn't running there. NeoForge opens the jars through Java's zip
    /// file system, which shares them for delete, so a jar could be replaced under a running game: this check, not
    /// a failing move, is what keeps the game folder safe.
    /// </summary>
    public static IReadOnlyList<string> GameUsing(string gameDir)
    {
        var files = new List<string>();
        var log = Path.Combine(gameDir, "logs", "latest.log");
        if (File.Exists(log)) files.Add(log);
        var mods = Path.Combine(gameDir, "mods");
        if (Directory.Exists(mods))
        {
            files.AddRange(Directory.EnumerateFiles(mods, "*.jar").Where(f => f.EndsWith(".jar", StringComparison.OrdinalIgnoreCase)).Take(5));
        }

        if (files.Count == 0) return Array.Empty<string>();
        var holders = RestartManager.WhoHasOpen(files);
        if (holders != null)
        {
            var me = Process.GetCurrentProcess().Id;
            return holders.Where(h => h.Id != me).Select(h => h.Name.Length > 0 ? h.Name : "process " + h.Id).Distinct().ToList();
        }

        // The Restart Manager didn't answer: a file someone else has open can't be opened with no sharing.
        foreach (var file in files)
        {
            try
            {
                using (new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.None))
                {
                }
            }
            catch (IOException)
            {
                return new[] { "Minecraft" };
            }
            catch (UnauthorizedAccessException)
            {
            }
        }

        return Array.Empty<string>();
    }

    /// <summary>The launchers that are open, including SKlauncher hidden in the system tray.</summary>
    public static IReadOnlyList<string> OpenLaunchers()
    {
        var open = SystemInfo.ProcessesNamed(LauncherProcessNames.ToArray()).Select(p => p.Name).ToList();

        // SKlauncher runs in Java from its own folder; its window may be closed while it sits in the tray.
        var sklauncherDir = Path.Combine(GameFolders.AppData, "sklauncher");
        foreach (var (id, _) in SystemInfo.ProcessesNamed("javaw", "java"))
        {
            var image = SystemInfo.ProcessImagePath(id);
            if (image != null && SystemInfo.IsInside(image, sklauncherDir))
            {
                open.Add("SKlauncher");
                break;
            }
        }

        return open.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
    }
}
