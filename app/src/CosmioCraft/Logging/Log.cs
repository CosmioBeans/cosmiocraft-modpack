using System;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using CosmioCraft.Text;

namespace CosmioCraft.Logging;

internal enum LogLevel
{
    Info,
    Warn,
    Error,
}

/// <summary>
/// The app's log: one file per day in %LOCALAPPDATA%\CosmioCraft\logs (the newest 10 are kept), and the same
/// lines live in the window's Details pane. Every line goes through <see cref="Redact.Secrets"/>.
/// </summary>
internal static class Log
{
    private const int KeepFiles = 10;
    private static readonly object Gate = new();
    private static readonly Encoding Utf8 = new UTF8Encoding(false);
    private static string? file;

    public static event Action<LogLevel, string>? LineWritten;

    public static string? CurrentFile => file;

    public static void Start(string folder)
    {
        try
        {
            Directory.CreateDirectory(folder);
            var today = Path.Combine(folder, "cosmiocraft-" + DateTime.Now.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) + ".log");
            var old = Directory.GetFiles(folder, "cosmiocraft-*.log")
                .Where(f => !string.Equals(f, today, StringComparison.OrdinalIgnoreCase))
                .OrderByDescending(f => f, StringComparer.OrdinalIgnoreCase)
                .Skip(KeepFiles - 1);
            foreach (var f in old)
            {
                try
                {
                    File.Delete(f);
                }
                catch (IOException)
                {
                }
                catch (UnauthorizedAccessException)
                {
                }
            }

            lock (Gate) file = today;
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            // The app still works without a log file; the Details pane keeps showing lines.
        }
    }

    public static void Info(string message) => Write(LogLevel.Info, message);

    public static void Warn(string message) => Write(LogLevel.Warn, message);

    public static void Error(string message, Exception? exception = null) =>
        Write(LogLevel.Error, exception is null ? message : message + Environment.NewLine + exception);

    private static void Write(LogLevel level, string message)
    {
        var text = Redact.Secrets(message);
        var tag = level switch
        {
            LogLevel.Warn => "WARN ",
            LogLevel.Error => "ERROR",
            _ => "INFO ",
        };
        var line = DateTime.Now.ToString("HH:mm:ss", CultureInfo.InvariantCulture) + " " + tag + " " + text;
        lock (Gate)
        {
            if (file != null)
            {
                try
                {
                    File.AppendAllText(file, line + "\r\n", Utf8);
                }
                catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
                {
                }
            }
        }

        LineWritten?.Invoke(level, line);
    }
}
