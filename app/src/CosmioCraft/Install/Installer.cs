using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Defaults;
using CosmioCraft.Java;
using CosmioCraft.Launchers;
using CosmioCraft.Logging;
using CosmioCraft.NeoForge;
using CosmioCraft.Net;
using CosmioCraft.Pack;

namespace CosmioCraft.Install;

/// <summary>
/// Installs, updates and repairs the pack in one game folder. Ported from Install-Pack, in two steps:
/// <see cref="PlanAsync"/> works out what will happen (the window shows it and asks its questions), then
/// <see cref="ExecuteAsync"/> does it. Every download is fetched and checked into a staging folder first;
/// nothing in the game or the launcher changes until all of them are in.
/// </summary>
internal sealed class Installer
{
    public const string StagingFolder = ".cosmiocraft-staging";

    /// <summary>Room the NeoForge installer needs in .minecraft for its libraries.</summary>
    private const long NeoForgeBytes = 400L * 1024 * 1024;
    private const long SpareBytes = 64L * 1024 * 1024;

    private readonly InstallEnvironment env;

    public Installer(InstallEnvironment env)
    {
        this.env = env;
    }

    /// <summary>The mods the game should have: the core ones and the chosen extras, in mods.json order.</summary>
    public static IReadOnlyList<ModEntry> Wanted(PackData pack, IEnumerable<string> extras)
    {
        var chosen = new HashSet<string>(extras, StringComparer.OrdinalIgnoreCase);
        return pack.Mods.Mods.Where(m => m.IsCore || (m.IsExtra && chosen.Contains(m.Slug))).ToList();
    }

    /// <summary>
    /// Works out what an install would do. This reads the mods folder and checks every pack file there by
    /// SHA-512 (a few seconds), but changes nothing. <paramref name="progress"/> gets files checked.
    /// </summary>
    public Task<InstallPlan> PlanAsync(PackData pack, InstallOptions options, IProgress<InstallStatus>? progress, CancellationToken cancel) =>
        Task.Run(() => Plan(pack, options, progress, cancel), cancel);

    public async Task<InstallResult> ExecuteAsync(InstallPlan plan, IProgress<InstallStatus>? progress, CancellationToken cancel)
    {
        var o = plan.Options;
        var pack = plan.Pack;
        var version = pack.Release.NeoForge.Version;
        var versionId = NeoForgeInstaller.VersionId(version);
        var stamp = env.Now().ToString("yyyy-MM-dd_HH-mm-ss", CultureInfo.InvariantCulture);
        var result = new InstallResult();
        var usesLauncher = o.Launcher != LauncherKind.Other;
        Log.Info($"Installing pack {pack.Version} in {o.GameDir} ({o.Launcher.ToId()}): {plan.Mods.ToGet.Count} to download, {plan.Mods.ToMove.Count} to move aside.");

        progress?.Report(new InstallStatus(InstallStage.Checking));
        if (usesLauncher && !Directory.Exists(o.MinecraftDir))
        {
            throw new InstallProblem(InstallProblemKind.NoMinecraftFolder, "There's no Minecraft folder at " + o.MinecraftDir + ".", o.MinecraftDir);
        }

        var profiles = new LauncherProfiles(o.MinecraftDir);
        if (o.Launcher == LauncherKind.Official && !profiles.AnyExists)
        {
            throw new InstallProblem(InstallProblemKind.LauncherNotSetUp, "The Minecraft Launcher hasn't been set up on this PC yet.");
        }

        EnsureClosed(o);
        Directory.CreateDirectory(o.GameDir);
        var need = plan.Mods.DownloadBytes + (plan.NeedNeoForge ? NeoForgeBytes : 0) + SpareBytes;
        var free = env.FreeBytes(o.GameDir);
        if (free != null && free < need)
        {
            throw new InstallProblem(InstallProblemKind.NotEnoughSpace, $"The drive needs {need} bytes free but has {free}.", (need, free.Value));
        }

        var staging = Path.Combine(o.GameDir, StagingFolder);
        DeleteFolder(staging);
        try
        {
            // 1. Everything is downloaded and checked first.
            var total = plan.Mods.DownloadBytes;
            long done = 0;
            progress?.Report(new InstallStatus(InstallStage.Downloading, 0, total));
            var bytes = new Progress<long>(n => progress?.Report(new InstallStatus(InstallStage.Downloading, Interlocked.Add(ref done, n), total)));
            var requests = plan.Mods.ToGet
                .Select(m => new DownloadRequest(m.Url, Path.Combine(staging, m.FileName), ExpectedHash.Sha512(m.Sha512), m.Size))
                .ToList();
            await env.Downloader.DownloadAllAsync(requests, bytes, cancel).ConfigureAwait(false);

            JavaInstall? java = null;
            string? installerJar = null;
            if (plan.NeedNeoForge)
            {
                progress?.Report(new InstallStatus(InstallStage.GettingJava));
                installerJar = await NeoForgeInstaller.GetInstallerAsync(env.Downloader, pack.Release.NeoForge, env.CacheRoot, cancel).ConfigureAwait(false);
                java = env.FindJava(o.MinecraftDir);
                if (java is null)
                {
                    if (!o.AllowJavaDownload) throw new InstallProblem(InstallProblemKind.NoJava, "Java 21 wasn't found.");
                    java = await Temurin.DownloadJre21Async(env.Downloader, env.AppJavaDir, null, cancel).ConfigureAwait(false);
                }

                Log.Info("Java for the NeoForge installer: " + java.Home + " (" + java.Source + ")");
            }

            cancel.ThrowIfCancellationRequested();
            EnsureClosed(o);

            // From here on the install runs to the end: stopping half-way would leave the game half-updated.
            // 2. The launcher installation (and NeoForge).
            if (usesLauncher)
            {
                progress?.Report(new InstallStatus(plan.NeedNeoForge ? InstallStage.InstallingNeoForge : InstallStage.UpdatingLauncher));
                if (o.Launcher == LauncherKind.SKlauncher) profiles.EnsureExists();
                profiles.Backup(o.GameDir);
                if (plan.NeedNeoForge)
                {
                    var before = profiles.Snapshot();
                    NeoForgeRun run;
                    try
                    {
                        run = await env.RunNeoForgeInstaller(java!.JavaExe, installerJar!, o.MinecraftDir, version).ConfigureAwait(false);
                    }
                    finally
                    {
                        profiles.EnsureExists();
                        profiles.RevertOthers(before, versionId);
                    }

                    if (!run.Succeeded)
                    {
                        throw new InstallProblem(InstallProblemKind.NeoForgeFailed, $"NeoForge didn't install (exit code {run.ExitCode}). The log is {run.LogFile}", run);
                    }

                    result.InstalledNeoForge = true;
                }

                progress?.Report(new InstallStatus(InstallStage.UpdatingLauncher));
                result.MemoryGB = MemoryFor(plan);
                profiles.SetPackProfile(pack.Release.Name, versionId, o.GameDir, result.MemoryGB, env.Now().ToUniversalTime());
                result.UpdatedLauncher = true;
            }

            // 3. The mods.
            progress?.Report(new InstallStatus(InstallStage.PlacingMods));
            PlaceMods(plan, staging, stamp, result);

            // 4. The record, then keys and settings.
            var state = plan.State ?? InstallerState.New(pack.Release.Name);
            var chosen = new HashSet<string>(o.Extras, StringComparer.OrdinalIgnoreCase);
            state.RecordInstall(
                pack.Release.Name,
                pack.Version,
                o.Launcher.ToId(),
                plan.Mods.Wanted.Select(m => m.FileName),
                pack.Extras.Where(e => chosen.Contains(e.Slug)).Select(e => e.Slug),
                pack.Extras.Select(e => e.Slug),
                env.Now());
            state.Save(o.GameDir);

            progress?.Report(new InstallStatus(InstallStage.ApplyingSettings));
            result.Defaults = PackDefaults.Apply(o.GameDir, pack, resetKeys: false, stamp);
            progress?.Report(new InstallStatus(InstallStage.Done));
            Log.Info($"Installed pack {pack.Version}: {result.Added} added or updated, {result.AlreadyRight} already right, {result.Moved.Count} moved aside.");
            return result;
        }
        finally
        {
            DeleteFolder(staging);
        }
    }

    /// <summary>The memory the installation gets: the player's choice, else what it has, else the suggestion.</summary>
    public int MemoryFor(InstallPlan plan)
    {
        if (plan.Options.MemoryGB is int chosen) return Memory.Clamp(chosen);
        if (plan.ProfileMemoryGB is int current) return Memory.Clamp(current);
        return Memory.SuggestGB(Memory.TotalGB(env.TotalMemoryBytes()));
    }

    private InstallPlan Plan(PackData pack, InstallOptions options, IProgress<InstallStatus>? progress, CancellationToken cancel)
    {
        var wanted = Wanted(pack, options.Extras);
        var missing = Extras.MissingRequirements(wanted);
        if (missing.Count > 0)
        {
            throw new InstallProblem(
                InstallProblemKind.MissingRequirement,
                string.Join(" ", missing.Select(p => $"{p.Mod.Name} needs '{p.Needs}', which isn't in the list.")),
                missing);
        }

        var state = InstallerState.Load(options.GameDir);
        var modsDir = Path.Combine(options.GameDir, "mods");
        var present = Directory.Exists(modsDir)
            ? Directory.GetFiles(modsDir, "*.jar").Select(Path.GetFileName).Where(n => n != null).Cast<string>().ToList()
            : new List<string>();
        var presentSet = new HashSet<string>(present, StringComparer.OrdinalIgnoreCase);
        var toCheck = wanted.Count(m => presentSet.Contains(m.FileName));
        var checkedCount = 0;

        bool IsIntact(ModEntry mod)
        {
            cancel.ThrowIfCancellationRequested();
            var path = Path.Combine(modsDir, mod.FileName);
            var ok = new FileInfo(path).Length == mod.Size && Hashing.FileMatches(path, ExpectedHash.Sha512(mod.Sha512));
            progress?.Report(new InstallStatus(InstallStage.Checking, ++checkedCount, toCheck));
            if (!ok) Log.Info(mod.FileName + " is damaged or a different build; it will be downloaded again.");
            return ok;
        }

        var mods = ModPlan.Make(wanted, present, IsIntact, state, options.Launcher);
        var usesLauncher = options.Launcher != LauncherKind.Other;
        var needNeoForge = usesLauncher && !NeoForgeInstaller.IsInstalled(options.MinecraftDir, pack.Release.NeoForge.Version);
        int? memory = null;
        if (usesLauncher)
        {
            try
            {
                memory = new LauncherProfiles(options.MinecraftDir).ReadMemoryGB();
            }
            catch (LauncherFileException e)
            {
                Log.Warn(e.Message);
            }
        }

        return new InstallPlan(pack, options, state, mods, needNeoForge, memory);
    }

    /// <summary>Throws <see cref="GameOpenException"/> if the game uses the folder, or (if asked) a launcher is open.</summary>
    public void EnsureClosed(string? gameDir, bool launchers)
    {
        if (gameDir != null && Directory.Exists(gameDir))
        {
            var game = env.GameUsing(gameDir);
            if (game.Count > 0) throw new GameOpenException(game, game: true);
        }

        if (!launchers) return;
        var open = env.OpenLaunchers();
        if (open.Count > 0) throw new GameOpenException(open, game: false);
    }

    private void EnsureClosed(InstallOptions o) => EnsureClosed(o.GameDir, o.Launcher != LauncherKind.Other);

    private static void PlaceMods(InstallPlan plan, string staging, string stamp, InstallResult result)
    {
        var gameDir = plan.Options.GameDir;
        var mods = Path.Combine(gameDir, "mods");
        Directory.CreateDirectory(mods);
        var moved = new List<string>();
        if (plan.Mods.ToMove.Count > 0)
        {
            var aside = Path.Combine(gameDir, "backups", "mods-" + stamp);
            Directory.CreateDirectory(aside);
            foreach (var file in plan.Mods.ToMove)
            {
                var from = Path.Combine(mods, file);
                if (!File.Exists(from)) continue;
                var to = Path.Combine(aside, file);
                if (File.Exists(to)) File.Delete(to);
                File.Move(from, to);
                moved.Add(file);
            }

            result.MovedTo = aside;
        }

        foreach (var mod in plan.Mods.ToGet)
        {
            var to = Path.Combine(mods, mod.FileName);
            if (File.Exists(to)) File.Delete(to);
            File.Move(Path.Combine(staging, mod.FileName), to);
        }

        result.Added = plan.Mods.ToGet.Count;
        result.AlreadyRight = plan.Mods.Keep.Count;
        result.Moved = moved;
        result.Theirs = plan.Mods.Theirs;
    }

    private static void DeleteFolder(string dir)
    {
        try
        {
            if (Directory.Exists(dir)) Directory.Delete(dir, recursive: true);
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            Log.Warn("Couldn't remove " + dir + ": " + e.Message);
        }
    }
}
