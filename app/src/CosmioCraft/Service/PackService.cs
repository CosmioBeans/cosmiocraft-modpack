using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Defaults;
using CosmioCraft.Game;
using CosmioCraft.Install;
using CosmioCraft.Launchers;
using CosmioCraft.Logging;
using CosmioCraft.Migration;
using CosmioCraft.NeoForge;
using CosmioCraft.Net;
using CosmioCraft.Pack;
using CosmioCraft.Settings;
using CosmioCraft.Text;
using CosmioCraft.Uninstall;
using CosmioCraft.Versions;

namespace CosmioCraft.Service;

/// <summary>What the big button on the home page does.</summary>
internal enum MainAction
{
    Install,
    Update,
    Repair,
    UpToDate,
}

/// <summary>Everything the window shows about the pack on this PC, from one check.</summary>
internal sealed class PackStatus
{
    public string MinecraftDir { get; init; } = string.Empty;

    public string? GameDir { get; init; }

    public LauncherKind? Launcher { get; init; }

    /// <summary>The pack's record in the game folder, or null.</summary>
    public InstallerState? State { get; init; }

    /// <summary>The newest pack data this PC has: from GitHub, or from the cache when GitHub can't be reached.</summary>
    public PackData? Pack { get; init; }

    /// <summary>The newest release on GitHub, or null when GitHub couldn't be reached.</summary>
    public ReleaseRef? Latest { get; init; }

    /// <summary>Why GitHub couldn't be reached, or null.</summary>
    public Exception? Offline { get; init; }

    /// <summary>Set when the newest pack release needs a newer app.</summary>
    public NeedsNewerAppException? NeedsNewerApp { get; init; }

    /// <summary>What an install with the current extras would do: the file check.</summary>
    public InstallPlan? Check { get; init; }

    public int? MemoryGB { get; set; }

    /// <summary>The launcher has no CosmioCraft installation, though the pack is installed for it.</summary>
    public bool ProfileMissing { get; init; }

    public bool Installed => GameDir != null && State?.HasModList == true;

    public string? InstalledVersion => Installed ? State!.Version : null;

    /// <summary>The installed version is newer than any pack data this PC has (for example offline with an old cache).</summary>
    public bool AheadOfPack => Installed && Pack != null && VersionCompare.IsNewer(State!.Version, Pack.Version);

    public MainAction Action
    {
        get
        {
            if (!Installed) return MainAction.Install;
            if (Pack is null || AheadOfPack) return MainAction.UpToDate;
            if (VersionCompare.IsNewer(Pack.Version, State!.Version)) return MainAction.Update;
            if (ProfileMissing || (Check != null && (!Check.Mods.ChangesNothing || Check.NeedNeoForge))) return MainAction.Repair;
            return MainAction.UpToDate;
        }
    }

    /// <summary>The extras installed now (older records have no list, so they come from the installed files).</summary>
    public IReadOnlyList<string> CurrentExtras => Pack is null ? Array.Empty<string>() : PackService.CurrentExtras(State, Pack);
}

internal sealed class CleanReinstallResult
{
    public CleanReinstallResult(string oldFolder, IReadOnlyList<string> copied)
    {
        OldFolder = oldFolder;
        Copied = copied;
    }

    public string OldFolder { get; }

    public IReadOnlyList<string> Copied { get; }
}

/// <summary>A clean reinstall failed. <see cref="Exception.InnerException"/> says why.</summary>
internal sealed class CleanReinstallFailedException : Exception
{
    public CleanReinstallFailedException(Exception inner, bool putBack, string oldFolder)
        : base("The clean reinstall failed: " + inner.Message, inner)
    {
        PutBack = putBack;
        OldFolder = oldFolder;
    }

    /// <summary>The old game folder is back where it was.</summary>
    public bool PutBack { get; }

    public string OldFolder { get; }
}

/// <summary>
/// The app's operations, between the window and the install code. Nothing here shows UI; questions for the
/// player (which launcher, which extras, may Java be downloaded) are asked by the window between the steps.
/// </summary>
internal sealed class PackService
{
    public PackService(AppSettings settings, InstallEnvironment env, ReleaseSource releases)
    {
        Settings = settings;
        Env = env;
        Releases = releases;
    }

    public AppSettings Settings { get; }

    public InstallEnvironment Env { get; }

    public ReleaseSource Releases { get; }

    public string OldMenuStateFile { get; init; } = AppPaths.OldMenuState;

    public string MinecraftDir => Settings.MinecraftDir ?? GameFolders.MinecraftDir;

    public int TotalMemoryGB => Memory.TotalGB(Env.TotalMemoryBytes());

    public static PackService ForThisPc(AppSettings settings, Downloader downloader) =>
        new(settings, new InstallEnvironment(downloader), new ReleaseSource(downloader, AppInfo.Repository, AppPaths.Cache, AppInfo.PackName));

    /// <summary>The extras installed now (older records have no list, so they come from the installed files).</summary>
    public static IReadOnlyList<string> CurrentExtras(InstallerState? state, PackData pack)
    {
        if (state?.HasModList != true) return Array.Empty<string>();
        if (state.Extras != null) return state.Extras;
        var installed = new HashSet<string>(state.Installed, StringComparer.OrdinalIgnoreCase);
        return pack.Extras.Where(e => installed.Contains(e.FileName)).Select(e => e.Slug).ToList();
    }

    /// <summary>
    /// The first start: where the pack is already installed (section 5.1 of the plan). The old menu's state.json
    /// is read, imported into the settings and removed. Nothing else changes.
    /// </summary>
    public ExistingInstall FindExisting()
    {
        var found = TakeOver.Find(MinecraftDir, Settings.GameDir, OldMenuStateFile);
        if (Settings.ImportOldMenuState(OldMenuStateFile) && Settings.GameDir != null && !Directory.Exists(Settings.GameDir))
        {
            Settings.GameDir = null;
            Settings.Save();
        }

        Log.Info(found.Found ? $"Existing install: {found.GameDir ?? string.Join(", ", found.Choices)} (found by {found.FoundBy})." : "No existing install found.");
        return found;
    }

    /// <summary>Takes over an install: the app looks after this game folder from now on.</summary>
    public void Adopt(string gameDir, LauncherKind? launcher)
    {
        var dir = GameFolders.Normalize(gameDir);
        Settings.GameDir = dir;
        Settings.Launcher = launcher ?? TakeOver.GuessLauncher(dir, MinecraftDir, Settings.Launcher);
        Settings.Save();
        Log.Info($"Taking over the install in {dir} ({Settings.Launcher?.ToId()}).");
    }

    /// <summary>Where the pack goes for a launcher: its own folder for the two launchers, the instance for others.</summary>
    public string GameDirFor(LauncherKind launcher, string? otherFolder) =>
        launcher == LauncherKind.Other ? GameFolders.Normalize(otherFolder ?? throw new ArgumentNullException(nameof(otherFolder))) : GameFolders.PackInstance(MinecraftDir);

    /// <summary>Fetches the newest release (or uses the cache), reads the record and checks every pack file.</summary>
    public async Task<PackStatus> RefreshAsync(IProgress<InstallStatus>? progress, CancellationToken cancel)
    {
        PackData? pack = null;
        ReleaseRef? latest = null;
        Exception? offline = null;
        NeedsNewerAppException? newer = null;
        try
        {
            latest = await Releases.FindLatestAsync(cancel).ConfigureAwait(false);
            pack = await Releases.LoadAsync(latest, cancel).ConfigureAwait(false);
        }
        catch (NeedsNewerAppException e)
        {
            Log.Warn(e.Message);
            newer = e;
            pack = Releases.LoadNewestCached();
        }
        catch (Exception e) when (e is DownloadException || e is PackDataException || e is HttpRequestException || e is IOException || e is UnauthorizedAccessException)
        {
            Log.Warn("Couldn't get the newest release: " + e.Message);
            offline = e;
            pack = Releases.LoadNewestCached();
        }

        var gameDir = Settings.GameDir;
        var launcher = Settings.Launcher;
        InstallerState? state = null;
        InstallPlan? check = null;
        int? memory = null;
        var profileMissing = false;
        if (gameDir != null && Directory.Exists(gameDir))
        {
            state = InstallerState.Load(gameDir);
            if (launcher is LauncherKind kind && kind != LauncherKind.Other && state?.HasModList == true)
            {
                try
                {
                    var profiles = new LauncherProfiles(MinecraftDir);
                    memory = profiles.ReadMemoryGB();
                    profileMissing = !profiles.HasPackProfile;
                }
                catch (LauncherFileException e)
                {
                    Log.Warn(e.Message);
                }
            }

            if (pack != null && launcher is LauncherKind l && state?.HasModList == true && !VersionCompare.IsNewer(state.Version, pack.Version))
            {
                check = await new Installer(Env).PlanAsync(pack, Options(l, gameDir, CurrentExtras(state, pack)), progress, cancel).ConfigureAwait(false);
            }
        }

        return new PackStatus
        {
            MinecraftDir = MinecraftDir,
            GameDir = gameDir,
            Launcher = launcher,
            State = state,
            Pack = pack,
            Latest = latest,
            Offline = offline,
            NeedsNewerApp = newer,
            Check = check,
            MemoryGB = memory,
            ProfileMissing = profileMissing,
        };
    }

    public InstallOptions Options(LauncherKind launcher, string gameDir, IEnumerable<string> extras, int? memoryGB = null) => new()
    {
        Launcher = launcher,
        MinecraftDir = MinecraftDir,
        GameDir = gameDir,
        Extras = extras.ToList(),
        MemoryGB = memoryGB,
    };

    public Task<InstallPlan> PlanAsync(PackData pack, InstallOptions options, IProgress<InstallStatus>? progress, CancellationToken cancel) =>
        new Installer(Env).PlanAsync(pack, options, progress, cancel);

    /// <summary>True if the install needs NeoForge but this PC has no Java 21 for its installer (asks before downloading one).</summary>
    public Task<bool> JavaMissingAsync(InstallPlan plan) =>
        plan.NeedNeoForge ? Task.Run(() => Env.FindJava(plan.Options.MinecraftDir) is null) : Task.FromResult(false);

    /// <summary>Installs, updates or repairs, then remembers the launcher and folder.</summary>
    public async Task<InstallResult> InstallAsync(InstallPlan plan, IProgress<InstallStatus>? progress, CancellationToken cancel)
    {
        var result = await new Installer(Env).ExecuteAsync(plan, progress, cancel).ConfigureAwait(false);
        Settings.GameDir = plan.Options.GameDir;
        Settings.Launcher = plan.Options.Launcher;
        Settings.Save();
        return result;
    }

    /// <summary>Sets every key to the pack's layout (the menu's "Reset keys"). The game must be closed.</summary>
    public DefaultsReport ResetKeys(PackData pack)
    {
        var dir = RequireGameDir();
        new Installer(Env).EnsureClosed(dir, launchers: false);
        var report = PackDefaults.Apply(dir, pack, resetKeys: true, Stamp());
        Log.Info($"Keys reset to the pack's layout: {report.KeysChanged} changed.");
        return report;
    }

    /// <summary>Keys bound to more than one action, from the game's options.txt.</summary>
    public IReadOnlyList<KeyClash> Clashes()
    {
        var dir = Settings.GameDir;
        var file = dir is null ? null : Path.Combine(dir, "options.txt");
        if (file is null || !File.Exists(file)) return Array.Empty<KeyClash>();
        return PackDefaults.FindClashes(LinesFile.Read(file).Lines);
    }

    /// <summary>Changes the memory of the launcher installation. The launchers must be closed.</summary>
    public bool SetMemory(int gb)
    {
        new Installer(Env).EnsureClosed(null, launchers: true);
        var done = new LauncherProfiles(MinecraftDir).SetPackMemory(Memory.Clamp(gb));
        if (done) Log.Info($"Memory set to {Memory.Clamp(gb)} GB.");
        return done;
    }

    /// <summary>
    /// Section 5.3 of the plan: the game folder is renamed, the pack installed fresh, and the player's things copied
    /// back. The old folder stays (in <see cref="AppSettings.ReinstallBackup"/>) until the player removes it. If the
    /// install fails, the new folder goes to the Recycle Bin and the old one is put back.
    /// </summary>
    public async Task<CleanReinstallResult> CleanReinstallAsync(
        PackData pack,
        bool allowJavaDownload,
        Func<string, bool> recycle,
        IProgress<InstallStatus>? progress,
        CancellationToken cancel)
    {
        var dir = RequireGameDir();
        var launcher = Settings.Launcher ?? throw new InvalidOperationException("No launcher is set.");
        var extras = CurrentExtras(InstallerState.Load(dir), pack);
        new Installer(Env).EnsureClosed(dir, launcher != LauncherKind.Other);
        var old = KeepList.MoveAside(dir, Env.Now());
        Log.Info("Clean reinstall: the old game folder is now " + old);
        try
        {
            var options = Options(launcher, dir, extras);
            options.AllowJavaDownload = allowJavaDownload;
            var plan = await PlanAsync(pack, options, progress, cancel).ConfigureAwait(false);
            await new Installer(Env).ExecuteAsync(plan, progress, cancel).ConfigureAwait(false);
        }
        catch (Exception e) when (!(e is OutOfMemoryException))
        {
            var putBack = PutBack(dir, old, recycle);
            if (!putBack)
            {
                Settings.ReinstallBackup = old;
                Settings.Save();
            }

            throw new CleanReinstallFailedException(e, putBack, old);
        }

        var copied = KeepList.RestoreAfterReinstall(old, dir, pack, Stamp());
        Settings.ReinstallBackup = old;
        Settings.Save();
        Log.Info("Clean reinstall done; copied back: " + string.Join(", ", copied));
        return new CleanReinstallResult(old, copied);
    }

    /// <summary>After a clean reinstall the player checked: the old folder goes to the Recycle Bin.</summary>
    public bool RemoveReinstallBackup(Func<string, bool> recycle)
    {
        var old = Settings.ReinstallBackup;
        if (old is null) return true;
        if (Directory.Exists(old) && !recycle(old)) return false;
        Settings.ReinstallBackup = null;
        Settings.Save();
        return true;
    }

    public IReadOnlyList<Leftover> ScanLeftovers(LeftoverPlaces places, PackData? pack)
    {
        var versionId = pack is null ? string.Empty : NeoForgeInstaller.VersionId(pack.Release.NeoForge.Version);
        var found = Leftovers.Scan(places, Settings.GameDir, versionId);
        if (Settings.ReinstallBackup is string backup)
        {
            found = found.Where(l => !string.Equals(l.Path.TrimEnd('\\'), backup.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase)).ToList();
        }

        return found;
    }

    /// <summary>Removes the leftovers the player ticked. Launcher installations need the launchers closed.</summary>
    public (int Removed, int Failed) RemoveLeftovers(IEnumerable<Leftover> items, Func<string, bool> recycle)
    {
        var list = items.ToList();
        if (list.Any(l => l.Kind == LeftoverKind.NeoForgeProfile)) new Installer(Env).EnsureClosed(null, launchers: true);
        int removed = 0, failed = 0;
        foreach (var item in list)
        {
            bool ok;
            try
            {
                ok = Leftovers.Remove(item, recycle);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is LauncherFileException)
            {
                Log.Warn("Couldn't remove " + item.Path + ": " + e.Message);
                ok = false;
            }

            if (ok)
            {
                removed++;
                Log.Info("Removed leftover " + item.Path + (item.ProfileKey is null ? string.Empty : " (" + item.ProfileKey + ")"));
            }
            else
            {
                failed++;
            }
        }

        return (removed, failed);
    }

    /// <summary>The menu's Uninstall, on the game side. The game and launchers must be closed.</summary>
    public UninstallResult Uninstall(UninstallChoices choices, string keptRoot, Func<string, bool> recycle)
    {
        var dir = Settings.GameDir;
        new Installer(Env).EnsureClosed(dir, launchers: choices.RemoveLauncherInstallation || dir is null || Uninstaller.IsOwnFolder(dir, MinecraftDir));
        var result = Uninstaller.Run(MinecraftDir, dir ?? string.Empty, choices, keptRoot, recycle);
        if (result.GameFolderRemoved || result.ModsRemoved > 0 || result.ModsLeftIn != null || dir is null || !Directory.Exists(dir))
        {
            Settings.GameDir = null;
            Settings.Launcher = null;
            Settings.Save();
        }

        Log.Info("Uninstalled: installation " + (result.RemovedInstallation ? "removed" : "not there") + ", game folder " + (result.GameFolderRemoved ? "removed" : "kept") + ".");
        return result;
    }

    private static bool PutBack(string dir, string old, Func<string, bool> recycle)
    {
        try
        {
            if (Directory.Exists(dir))
            {
                if (Directory.EnumerateFiles(dir, "*", SearchOption.AllDirectories).Any())
                {
                    if (!recycle(dir)) return false;
                }
                else
                {
                    Directory.Delete(dir, recursive: true);
                }
            }

            Directory.Move(old, dir);
            Log.Info("The old game folder was put back.");
            return true;
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            Log.Warn("Couldn't put the old game folder back: " + e.Message);
            return false;
        }
    }

    private string RequireGameDir() =>
        Settings.GameDir is string dir && Directory.Exists(dir) ? dir : throw new InvalidOperationException("The pack isn't installed.");

    private string Stamp() => Env.Now().ToString("yyyy-MM-dd_HH-mm-ss", CultureInfo.InvariantCulture);
}
