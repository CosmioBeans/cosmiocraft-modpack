using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Defaults;
using CosmioCraft.Game;
using CosmioCraft.Java;
using CosmioCraft.NeoForge;
using CosmioCraft.Net;
using CosmioCraft.Pack;

namespace CosmioCraft.Install;

/// <summary>Everything the player chose. The window gathers these first; the install then asks nothing.</summary>
internal sealed class InstallOptions
{
    public LauncherKind Launcher { get; init; }

    /// <summary>%APPDATA%\.minecraft normally.</summary>
    public string MinecraftDir { get; init; } = string.Empty;

    /// <summary>The game folder: .minecraft\instances\CosmioCraft for the Minecraft Launcher and SKlauncher.</summary>
    public string GameDir { get; init; } = string.Empty;

    /// <summary>Memory for the launcher installation, or null to keep what it has (or suggest, for a new one).</summary>
    public int? MemoryGB { get; init; }

    /// <summary>The slugs of the extras the player wants.</summary>
    public IReadOnlyCollection<string> Extras { get; init; } = Array.Empty<string>();

    /// <summary>The player agreed to download Java 21 if the PC has none.</summary>
    public bool AllowJavaDownload { get; init; }
}

/// <summary>What an install will do, worked out before anything changes.</summary>
internal sealed class InstallPlan
{
    public InstallPlan(PackData pack, InstallOptions options, InstallerState? state, ModPlan mods, bool needNeoForge, int? profileMemoryGB)
    {
        Pack = pack;
        Options = options;
        State = state;
        Mods = mods;
        NeedNeoForge = needNeoForge;
        ProfileMemoryGB = profileMemoryGB;
    }

    public PackData Pack { get; }

    public InstallOptions Options { get; }

    /// <summary>cosmiocraft-installer.json as it was, or null.</summary>
    public InstallerState? State { get; }

    public ModPlan Mods { get; private set; }

    /// <summary>True when the pack's mods were installed in this folder before.</summary>
    public bool IsUpdate => State?.HasModList == true;

    public bool NeedNeoForge { get; }

    /// <summary>The memory the launcher installation has now, if it exists.</summary>
    public int? ProfileMemoryGB { get; }

    /// <summary>The player's answer about files that were already in another launcher's mods folder.</summary>
    public void DecideForeign(bool move) => Mods = Mods.WithForeign(move);
}

internal enum InstallStage
{
    Checking,
    Downloading,
    GettingJava,
    InstallingNeoForge,
    UpdatingLauncher,
    PlacingMods,
    ApplyingSettings,
    Done,
}

internal readonly struct InstallStatus
{
    public InstallStatus(InstallStage stage, long done = 0, long total = 0)
    {
        Stage = stage;
        Done = done;
        Total = total;
    }

    public InstallStage Stage { get; }

    /// <summary>Bytes (while downloading) or files done.</summary>
    public long Done { get; }

    public long Total { get; }
}

internal sealed class InstallResult
{
    public int Added { get; set; }

    public int AlreadyRight { get; set; }

    /// <summary>Where old pack files went, or null.</summary>
    public string? MovedTo { get; set; }

    public IReadOnlyList<string> Moved { get; set; } = Array.Empty<string>();

    /// <summary>The player's own mods, left in place.</summary>
    public IReadOnlyList<string> Theirs { get; set; } = Array.Empty<string>();

    public bool InstalledNeoForge { get; set; }

    public bool UpdatedLauncher { get; set; }

    public int MemoryGB { get; set; }

    public DefaultsReport? Defaults { get; set; }
}

internal enum InstallProblemKind
{
    /// <summary>%APPDATA%\.minecraft doesn't exist: the launcher was never started.</summary>
    NoMinecraftFolder,

    /// <summary>The Minecraft Launcher has no profiles file yet.</summary>
    LauncherNotSetUp,
    NotEnoughSpace,

    /// <summary>No Java 21, and the player hasn't agreed to download it.</summary>
    NoJava,
    NeoForgeFailed,

    /// <summary>An extra needs a mod that isn't chosen.</summary>
    MissingRequirement,
}

/// <summary>A problem the window explains to the player in their language.</summary>
internal sealed class InstallProblem : Exception
{
    public InstallProblem(InstallProblemKind kind, string message, object? detail = null)
        : base(message)
    {
        Kind = kind;
        Detail = detail;
    }

    public InstallProblemKind Kind { get; }

    /// <summary>NotEnoughSpace: (needed, free) bytes; NeoForgeFailed: the <see cref="NeoForgeRun"/>; MissingRequirement: the pairs.</summary>
    public object? Detail { get; }
}

/// <summary>Minecraft or a launcher is open. The window asks the player to close it and offers "Check again".</summary>
internal sealed class GameOpenException : Exception
{
    public GameOpenException(IReadOnlyList<string> what, bool game)
        : base((game ? "Minecraft is running: " : "A launcher is open: ") + string.Join(", ", what))
    {
        What = what;
        Game = game;
    }

    public IReadOnlyList<string> What { get; }

    /// <summary>True for the game, false for a launcher.</summary>
    public bool Game { get; }
}

/// <summary>What the installer uses from the outside world; tests replace parts of it.</summary>
internal sealed class InstallEnvironment
{
    public InstallEnvironment(Downloader downloader)
    {
        Downloader = downloader;
    }

    public Downloader Downloader { get; }

    public string CacheRoot { get; init; } = AppPaths.Cache;

    public string LogFolder { get; init; } = AppPaths.Logs;

    public string AppJavaDir { get; init; } = AppPaths.Java;

    public Func<string, IReadOnlyList<string>> GameUsing { get; init; } = Detection.GameUsing;

    public Func<IReadOnlyList<string>> OpenLaunchers { get; init; } = Detection.OpenLaunchers;

    public Func<string, JavaInstall?> FindJava { get; init; } = minecraftDir => JavaFinder.Find(minecraftDir, AppPaths.Java);

    /// <summary>(java.exe, installer jar, .minecraft, NeoForge version) runs the NeoForge installer.</summary>
    public Func<string, string, string, string, Task<NeoForgeRun>>? RunNeoForge { get; init; }

    public Func<ulong> TotalMemoryBytes { get; init; } = Platform.SystemInfo.TotalMemoryBytes;

    public Func<DateTime> Now { get; init; } = () => DateTime.Now;

    public Func<string, long?> FreeBytes { get; init; } = Platform.DiskSpace.FreeBytes;

    internal Task<NeoForgeRun> RunNeoForgeInstaller(string java, string jar, string minecraftDir, string version) =>
        RunNeoForge != null
            ? RunNeoForge(java, jar, minecraftDir, version)
            : NeoForgeInstaller.InstallClientAsync(java, jar, minecraftDir, version, LogFolder, CancellationToken.None);
}
