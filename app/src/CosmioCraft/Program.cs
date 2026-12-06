using System;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using CosmioCraft.Logging;
using CosmioCraft.Net;
using CosmioCraft.Platform;
using CosmioCraft.Service;
using CosmioCraft.Settings;
using CosmioCraft.Ui;

namespace CosmioCraft;

internal static class Program
{
    /// <summary>The same name as the installer's AppMutex, so setup can tell the app is open.</summary>
    public const string MutexName = @"Local\CosmioCraftApp";

    [STAThread]
    private static int Main()
    {
        using var mutex = new Mutex(true, MutexName, out var first);
        if (!first)
        {
            // Bring the open copy to the front instead of starting a second one.
            NativeMethods.AllowSetForegroundWindow(-1);
            NativeMethods.PostMessage(NativeMethods.BroadcastWindow, NativeMethods.RegisterWindowMessage("CosmioCraftApp.Show"), IntPtr.Zero, IntPtr.Zero);
            return 0;
        }

        Log.Start(AppPaths.Logs);
        Log.Info($"{AppInfo.Name} app {AppInfo.Version} starting on {Environment.OSVersion} ({(Environment.Is64BitOperatingSystem ? "64" : "32")}-bit).");

        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
        Application.ThreadException += (_, e) => ShowUnexpected(e.Exception);
        AppDomain.CurrentDomain.UnhandledException += (_, e) => Log.Error("Unhandled problem; the app is closing", e.ExceptionObject as Exception);
        TaskScheduler.UnobservedTaskException += (_, e) =>
        {
            Log.Warn("A background task failed: " + e.Exception.GetBaseException().Message);
            e.SetObserved();
        };

        var settings = AppSettings.Load(AppPaths.SettingsFile);
        using var downloader = new Downloader();
        var service = PackService.ForThisPc(settings, downloader);
        while (true)
        {
            Texts.Use(settings.Language);
            using var window = new MainForm(service);
            Application.Run(window);
            if (!window.RestartRequested) break;
        }

        Log.Info("Closed.");
        return 0;
    }

    private static void ShowUnexpected(Exception e)
    {
        Log.Error("Unexpected problem", e);
        try
        {
            Dialogs.Error(Form.ActiveForm, Texts.Current.Unexpected, e.ToString(), null);
        }
        catch (Exception shown) when (!(shown is OutOfMemoryException))
        {
            Debug.WriteLine(shown);
        }
    }
}
