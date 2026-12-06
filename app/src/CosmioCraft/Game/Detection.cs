using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading;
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
    public static IReadOnlyList<string> GameUsing(string gameDir) => GameUsing(gameDir, RestartManager.WhoHasOpen);

    /// <summary>
    /// <see cref="GameUsing(string)"/> with the Restart Manager query passed in, for tests. The Restart Manager
    /// names the program when it can see it. It can't see a game started by the Microsoft Store launcher (package
    /// 2.6.2.0, December 2026): Windows lists no process at all for the game's files, though they are held. So
    /// unless the Restart Manager names a program, the files are also opened with no sharing, which fails while
    /// anything holds them.
    /// </summary>
    internal static IReadOnlyList<string> GameUsing(string gameDir, Func<IReadOnlyCollection<string>, IReadOnlyList<(int Id, string Name)>?> whoHasOpen)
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
        var holders = whoHasOpen(files);
        if (holders != null && holders.Count > 0)
        {
            // The app's own handles never count as the game.
            var me = Process.GetCurrentProcess().Id;
            return holders.Where(h => h.Id != me).Select(h => h.Name.Length > 0 ? h.Name : "process " + h.Id).Distinct().ToList();
        }

        return files.Any(IsHeld) ? new[] { "Minecraft" } : Array.Empty<string>();
    }

    /// <summary>
    /// Whether something holds the file open, so that an open with no sharing fails. A virus scanner can hold a
    /// file for a moment, so it counts only if it is still held after two more tries.
    /// </summary>
    private static bool IsHeld(string file)
    {
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                using (new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.None))
                {
                }

                return false;
            }
            catch (IOException e) when (IsSharingViolation(e))
            {
                if (attempt == 3) return true;
                Thread.Sleep(200);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
                // Gone since it was listed, or not readable: nothing the game holds.
                return false;
            }
        }
    }

    /// <summary>ERROR_SHARING_VIOLATION (32) or ERROR_LOCK_VIOLATION (33).</summary>
    private static bool IsSharingViolation(IOException e) => (e.HResult & 0xFFFF) is 32 or 33;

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
