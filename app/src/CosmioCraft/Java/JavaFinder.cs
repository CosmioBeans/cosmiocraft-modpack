using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using CosmioCraft.Game;
using CosmioCraft.Logging;
using Microsoft.Win32;

namespace CosmioCraft.Java;

internal sealed class JavaInstall
{
    public JavaInstall(string home, int major, string source)
    {
        Home = home;
        Major = major;
        Source = source;
    }

    public string Home { get; }

    public int Major { get; }

    /// <summary>Where it was found, for the log.</summary>
    public string Source { get; }

    public string JavaExe => Path.Combine(Home, "bin", "java.exe");
}

/// <summary>
/// Finds Java 21 for the NeoForge installer. The Minecraft Launcher's own Java comes first, then installed Java
/// (the registry, JAVA_HOME, PATH, the usual folders), then a copy the app downloaded itself. The version is read
/// from each Java's "release" file, so nothing is run just to ask it.
/// </summary>
internal static class JavaFinder
{
    public const int Wanted = 21;

    private static readonly Regex ReleaseVersion = new(@"^JAVA_VERSION=""?([^""\s]+)""?", RegexOptions.CultureInvariant);
    private static readonly Regex VersionOutput = new(@"version ""(\d+)(?:\.(\d+))?", RegexOptions.CultureInvariant);

    private static readonly string[] RegistryRoots =
    {
        @"SOFTWARE\JavaSoft\JDK",
        @"SOFTWARE\JavaSoft\JRE",
        @"SOFTWARE\JavaSoft\Java Development Kit",
        @"SOFTWARE\JavaSoft\Java Runtime Environment",
        @"SOFTWARE\Eclipse Adoptium\JDK",
        @"SOFTWARE\Eclipse Adoptium\JRE",
        @"SOFTWARE\Eclipse Foundation\JDK",
        @"SOFTWARE\AdoptOpenJDK\JDK",
        @"SOFTWARE\AdoptOpenJDK\JRE",
        @"SOFTWARE\Microsoft\JDK",
        @"SOFTWARE\Azul Systems\Zulu",
        @"SOFTWARE\BellSoft\Liberica",
        @"SOFTWARE\Amazon\Corretto",
    };

    private static readonly string[] RegistryValues = { "JavaHome", "Path", "InstallationPath" };

    private static readonly string[] ProgramFilesVendors = { "Java", "Eclipse Adoptium", "Eclipse Foundation", "Microsoft", "Zulu", "BellSoft", "Amazon Corretto", "Semeru" };

    public static JavaInstall? Find(string minecraftDir, string appJavaDir)
    {
        foreach (var (home, source) in Candidates(minecraftDir, appJavaDir))
        {
            var major = ReadMajor(home);
            Log.Info($"Java {(major?.ToString(CultureInfo.InvariantCulture) ?? "?")} in {home} ({source})");
            if (major == Wanted) return new JavaInstall(home, Wanted, source);
        }

        return null;
    }

    /// <summary>The Java major version of a Java folder, or null if it can't be told.</summary>
    public static int? ReadMajor(string home)
    {
        var release = Path.Combine(home, "release");
        try
        {
            if (File.Exists(release))
            {
                foreach (var line in File.ReadAllLines(release))
                {
                    var m = ReleaseVersion.Match(line.Trim());
                    if (m.Success) return ParseMajor(m.Groups[1].Value);
                }
            }
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
        }

        // The Minecraft Launcher's runtimes are named after their Java version.
        var path = home.ToLowerInvariant();
        if (path.Contains("java-runtime-delta")) return 21;
        if (path.Contains("java-runtime-gamma")) return 17;
        if (path.Contains("java-runtime-beta")) return 17;
        if (path.Contains("java-runtime-alpha")) return 16;
        if (path.Contains("jre-legacy")) return 8;
        return Probe(Path.Combine(home, "bin", "java.exe"));
    }

    /// <summary>"21.0.5" is 21, "1.8.0_392" is 8, "17-ea" is 17.</summary>
    public static int? ParseMajor(string version)
    {
        var m = Regex.Match(version, @"^(\d+)(?:\.(\d+))?");
        if (!m.Success) return null;
        var major = int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture);
        if (major == 1 && m.Groups[2].Success) major = int.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture);
        return major;
    }

    /// <summary>Java folders (with bin\java.exe) under <paramref name="root"/>, at most <paramref name="depth"/> levels down.</summary>
    public static IEnumerable<string> FindHomes(string root, int depth)
    {
        var queue = new Queue<(string Dir, int Level)>();
        if (Directory.Exists(root)) queue.Enqueue((root, 0));
        var visited = 0;
        while (queue.Count > 0 && visited++ < 3000)
        {
            var (dir, level) = queue.Dequeue();
            if (File.Exists(Path.Combine(dir, "bin", "java.exe")))
            {
                yield return dir;
                continue;
            }

            if (level >= depth) continue;
            string[] subs;
            try
            {
                subs = Directory.GetDirectories(dir);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
                continue;
            }

            foreach (var sub in subs.OrderBy(s => s, StringComparer.OrdinalIgnoreCase)) queue.Enqueue((sub, level + 1));
        }
    }

    internal static IEnumerable<(string Home, string Source)> Candidates(string minecraftDir, string appJavaDir)
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData, Environment.SpecialFolderOption.DoNotVerify);
        var x86 = Environment.GetEnvironmentVariable("ProgramFiles(x86)");
        var launcherRoots = new List<string>
        {
            Path.Combine(local, "Packages", "Microsoft.4297127D64EC6_8wekyb3d8bbwe", "LocalCache", "Local", "runtime"),
            Path.Combine(minecraftDir, "runtime"),
        };
        if (!string.IsNullOrEmpty(x86)) launcherRoots.Insert(1, Path.Combine(x86, "Minecraft Launcher", "runtime"));
        launcherRoots.Add(Path.Combine(GameFolders.AppData, "sklauncher"));

        foreach (var root in launcherRoots)
        {
            foreach (var home in FindHomes(root, 5))
            {
                if (seen.Add(Norm(home))) yield return (home, "a Minecraft launcher's Java");
            }
        }

        foreach (var home in RegistryHomes())
        {
            if (seen.Add(Norm(home))) yield return (home, "the registry");
        }

        var javaHome = Environment.GetEnvironmentVariable("JAVA_HOME");
        if (!string.IsNullOrWhiteSpace(javaHome) && IsHome(javaHome!.Trim('"')) && seen.Add(Norm(javaHome.Trim('"')))) yield return (javaHome.Trim('"'), "JAVA_HOME");

        foreach (var dir in (Environment.GetEnvironmentVariable("PATH") ?? string.Empty).Split(';'))
        {
            var bin = dir.Trim().Trim('"');
            if (bin.Length == 0) continue;
            string? home;
            try
            {
                if (!File.Exists(Path.Combine(bin, "java.exe"))) continue;
                home = Path.GetDirectoryName(Path.GetFullPath(bin).TrimEnd('\\'));
            }
            catch (Exception e) when (e is ArgumentException || e is NotSupportedException || e is PathTooLongException)
            {
                continue;
            }

            if (home != null && IsHome(home) && seen.Add(Norm(home))) yield return (home, "PATH");
        }

        foreach (var programFiles in new[] { Environment.GetEnvironmentVariable("ProgramFiles"), x86 })
        {
            if (string.IsNullOrEmpty(programFiles)) continue;
            foreach (var vendor in ProgramFilesVendors)
            {
                foreach (var home in FindHomes(Path.Combine(programFiles, vendor), 2))
                {
                    if (seen.Add(Norm(home))) yield return (home, "Program Files");
                }
            }
        }

        foreach (var home in FindHomes(appJavaDir, 2))
        {
            if (seen.Add(Norm(home))) yield return (home, "the app's own download");
        }
    }

    private static IEnumerable<string> RegistryHomes()
    {
        var found = new List<string>();
        foreach (var hive in new[] { RegistryHive.LocalMachine, RegistryHive.CurrentUser })
        {
            foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
            {
                try
                {
                    using var baseKey = RegistryKey.OpenBaseKey(hive, view);
                    foreach (var rootPath in RegistryRoots)
                    {
                        using var root = baseKey.OpenSubKey(rootPath);
                        if (root != null) CollectRegistry(root, 0, found);
                    }
                }
                catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is System.Security.SecurityException)
                {
                }
            }
        }

        return found;
    }

    private static void CollectRegistry(RegistryKey key, int level, List<string> found)
    {
        foreach (var name in RegistryValues)
        {
            if (key.GetValue(name) is string value && value.Length > 0 && IsHome(value.Trim('"'))) found.Add(value.Trim('"'));
        }

        if (level >= 3) return;
        foreach (var subName in key.GetSubKeyNames())
        {
            try
            {
                using var sub = key.OpenSubKey(subName);
                if (sub != null) CollectRegistry(sub, level + 1, found);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is System.Security.SecurityException)
            {
            }
        }
    }

    private static bool IsHome(string dir)
    {
        try
        {
            return File.Exists(Path.Combine(dir, "bin", "java.exe"));
        }
        catch (Exception e) when (e is ArgumentException || e is NotSupportedException || e is PathTooLongException)
        {
            return false;
        }
    }

    private static string Norm(string dir) => Path.GetFullPath(dir).TrimEnd('\\');

    /// <summary>The last resort for a Java with no "release" file: ask it, with a time limit.</summary>
    private static int? Probe(string javaExe)
    {
        if (!File.Exists(javaExe)) return null;
        try
        {
            var info = new ProcessStartInfo(javaExe, "-version")
            {
                UseShellExecute = false,
                RedirectStandardError = true,
                RedirectStandardOutput = true,
                CreateNoWindow = true,
            };
            using var process = Process.Start(info)!;
            var stderr = process.StandardError.ReadToEndAsync();
            var stdout = process.StandardOutput.ReadToEndAsync();
            if (!process.WaitForExit(10000))
            {
                try
                {
                    process.Kill();
                }
                catch (InvalidOperationException)
                {
                }

                return null;
            }

            var m = VersionOutput.Match(stderr.Result + stdout.Result);
            if (!m.Success) return null;
            var major = int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture);
            return major == 1 && m.Groups[2].Success ? int.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture) : major;
        }
        catch (Exception e) when (e is Win32Exception || e is IOException || e is InvalidOperationException)
        {
            return null;
        }
    }
}
