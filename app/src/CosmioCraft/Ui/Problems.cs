using System;
using System.IO;
using System.Net.Http;
using System.Windows.Forms;
using CosmioCraft.Install;
using CosmioCraft.Launchers;
using CosmioCraft.Logging;
using CosmioCraft.NeoForge;
using CosmioCraft.Net;
using CosmioCraft.Pack;
using CosmioCraft.Service;

namespace CosmioCraft.Ui;

/// <summary>Turns the problems the app expects into plain messages in the player's language.</summary>
internal static class Problems
{
    /// <summary>Problems with a known cause: shown with a plain message. Anything else is a bug and goes to the error window.</summary>
    public static bool IsExpected(Exception e) => e switch
    {
        CleanReinstallFailedException c => c.InnerException is null || IsExpected(c.InnerException),
        InstallProblem or GameOpenException or DownloadException or PackDataException or NeedsNewerAppException => true,
        LauncherFileException or IOException or UnauthorizedAccessException or HttpRequestException => true,
        _ => false,
    };

    public static string Describe(Exception e, Texts t) => e switch
    {
        CleanReinstallFailedException c => Describe(c.InnerException ?? c, t) + "\n\n" + (c.PutBack ? t.CleanFailedPutBack : t.CleanFailedLeft(c.OldFolder)),
        GameOpenException g => t.GameOpen(g.Game, g.What),
        InstallProblem p => p.Kind switch
        {
            InstallProblemKind.NoMinecraftFolder => t.NoMinecraftFolder(p.Detail as string ?? string.Empty),
            InstallProblemKind.LauncherNotSetUp => t.LauncherNotSetUp,
            InstallProblemKind.NotEnoughSpace when p.Detail is ValueTuple<long, long> space => t.NotEnoughSpace(space.Item1, space.Item2),
            InstallProblemKind.NoJava => t.NoJava,
            InstallProblemKind.NeoForgeFailed => t.NeoForgeFailed,
            InstallProblemKind.MissingRequirement => t.MissingRequirement(p.Message),
            _ => p.Message,
        },
        DownloadException d when d.RateLimitResets is DateTimeOffset when => t.RateLimited(when),
        DownloadException d => t.DownloadFailed(d.Problem),
        HttpRequestException h => t.DownloadFailed(h.InnerException?.Message ?? h.Message),
        NeedsNewerAppException n => t.NeedsNewerApp(n.PackVersion),
        PackDataException pd => t.PackDataBroken(pd.Message),
        LauncherFileException l => t.LauncherFileBroken(l.Path),
        IOException or UnauthorizedAccessException => t.FileProblem(e.Message),
        _ => t.Unexpected,
    };

    /// <summary>A few words for a status line: why GitHub couldn't be reached.</summary>
    public static string Short(Exception e) => e switch
    {
        DownloadException d => d.Problem,
        HttpRequestException h => h.InnerException?.Message ?? h.Message,
        _ => e.Message,
    };

    /// <summary>Shows a problem. Expected ones get a plain message; others are logged as bugs, with details to copy.</summary>
    public static void Show(IWin32Window owner, Exception e)
    {
        var t = Texts.Current;
        if (!IsExpected(e))
        {
            Log.Error("Unexpected problem", e);
            Dialogs.Error(owner, t.Unexpected, e.ToString(), null);
            return;
        }

        Log.Warn(e.GetType().Name + ": " + e.Message);
        var inner = e is CleanReinstallFailedException { InnerException: { } i } ? i : e;
        (string, Action)? extra = null;
        if (inner is InstallProblem { Kind: InstallProblemKind.NeoForgeFailed, Detail: NeoForgeRun run } && run.LogFile.Length > 0)
        {
            extra = (t.OpenLog, () => Look.Open(run.LogFile));
        }

        Dialogs.Error(owner, Describe(e, t), e.Message, extra);
    }
}
