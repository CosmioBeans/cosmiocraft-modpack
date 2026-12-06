using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Logging;
using CosmioCraft.Net;
using CosmioCraft.Pack;
using CosmioCraft.Platform;
using CosmioCraft.Text;

namespace CosmioCraft.NeoForge;

internal sealed class NeoForgeRun
{
    public NeoForgeRun(bool succeeded, int exitCode, string logFile, IReadOnlyList<string> lastLines)
    {
        Succeeded = succeeded;
        ExitCode = exitCode;
        LogFile = logFile;
        LastLines = lastLines;
    }

    public bool Succeeded { get; }

    public int ExitCode { get; }

    public string LogFile { get; }

    public IReadOnlyList<string> LastLines { get; }
}

/// <summary>Installs NeoForge into .minecraft with NeoForge's own installer, as the menu did.</summary>
internal static class NeoForgeInstaller
{
    public static string VersionId(string version) => "neoforge-" + version;

    public static string VersionJson(string minecraftDir, string version) =>
        Path.Combine(minecraftDir, "versions", VersionId(version), VersionId(version) + ".json");

    public static string ClientJar(string minecraftDir, string version) =>
        Path.Combine(minecraftDir, "libraries", "net", "neoforged", "neoforge", version, "neoforge-" + version + "-client.jar");

    /// <summary>NeoForge counts as installed when both its version file and its client jar are there.</summary>
    public static bool IsInstalled(string minecraftDir, string version) =>
        File.Exists(VersionJson(minecraftDir, version)) && File.Exists(ClientJar(minecraftDir, version));

    /// <summary>The installer jar from the app's cache, downloaded and checked if it isn't there yet.</summary>
    public static async Task<string> GetInstallerAsync(Downloader downloader, NeoForgeInfo info, string cacheRoot, CancellationToken cancel)
    {
        var path = Path.Combine(cacheRoot, "neoforge", "neoforge-" + info.Version + "-installer.jar");
        var hash = ExpectedHash.Sha256(info.InstallerSha256);
        if (Hashing.FileMatches(path, hash)) return path;
        await downloader.DownloadFileAsync(new DownloadRequest(info.InstallerUrl, path, hash), null, cancel).ConfigureAwait(false);
        return path;
    }

    /// <summary>
    /// Runs "java -jar &lt;installer&gt; --install-client &lt;.minecraft&gt;" and waits. Its output goes to the log as it
    /// comes. The temp folders it leaves behind are removed. Cancelling stops it.
    /// </summary>
    public static async Task<NeoForgeRun> InstallClientAsync(string javaExe, string installerJar, string minecraftDir, string version, string logFolder, CancellationToken cancel)
    {
        var tempBefore = new HashSet<string>(TempFolders(), StringComparer.OrdinalIgnoreCase);
        Directory.CreateDirectory(logFolder);
        var logFile = Path.Combine(logFolder, "neoforge-install-" + DateTime.Now.ToString("yyyy-MM-dd_HH-mm-ss", CultureInfo.InvariantCulture) + ".log");
        var tail = new Queue<string>();
        var gate = new object();
        var arguments = SystemInfo.JoinArguments(new[]
        {
            "-Dstdout.encoding=UTF-8", "-Dstderr.encoding=UTF-8", "-jar", installerJar, "--install-client", minecraftDir,
        });

        int exitCode;
        using (var log = new StreamWriter(logFile, append: false, new UTF8Encoding(false)) { AutoFlush = true })
        using (var process = new Process())
        {
            process.StartInfo = new ProcessStartInfo(javaExe, arguments)
            {
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                CreateNoWindow = true,
                WorkingDirectory = Path.GetDirectoryName(installerJar) ?? Environment.CurrentDirectory,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8,
            };

            void OnLine(object sender, DataReceivedEventArgs e)
            {
                if (e.Data is null) return;
                var line = Redact.Secrets(e.Data);
                lock (gate)
                {
                    log.WriteLine(line);
                    tail.Enqueue(line);
                    if (tail.Count > 15) tail.Dequeue();
                }

                Log.Info("NeoForge: " + line);
            }

            process.OutputDataReceived += OnLine;
            process.ErrorDataReceived += OnLine;
            Log.Info("Running " + javaExe + " " + arguments);
            process.Start();
            process.BeginOutputReadLine();
            process.BeginErrorReadLine();
            using (cancel.Register(() => Stop(process)))
            {
                await Task.Run(() => process.WaitForExit()).ConfigureAwait(false);
            }

            exitCode = process.ExitCode;
        }

        foreach (var dir in TempFolders().Where(d => !tempBefore.Contains(d)))
        {
            try
            {
                Directory.Delete(dir, recursive: true);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
                Log.Warn("Couldn't remove " + dir + ": " + e.Message);
            }
        }

        cancel.ThrowIfCancellationRequested();
        var ok = exitCode == 0 && IsInstalled(minecraftDir, version);
        Log.Info($"The NeoForge installer finished with exit code {exitCode}; NeoForge {version} is {(IsInstalled(minecraftDir, version) ? "installed" : "not installed")}.");
        List<string> last;
        lock (gate) last = tail.ToList();
        return new NeoForgeRun(ok, exitCode, logFile, last);
    }

    private static IEnumerable<string> TempFolders()
    {
        try
        {
            return Directory.GetDirectories(Path.GetTempPath(), "neoforge_installer*");
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            return Array.Empty<string>();
        }
    }

    private static void Stop(Process process)
    {
        try
        {
            if (!process.HasExited) process.Kill();
        }
        catch (Exception e) when (e is InvalidOperationException || e is Win32Exception)
        {
        }
    }
}
