using System;
using System.IO;
using System.Reflection;

namespace CosmioCraft;

/// <summary>Facts about the app itself (not the pack).</summary>
internal static class AppInfo
{
    public const string Name = "CosmioCraft";

    /// <summary>The pack's name: release files are called "&lt;PackName&gt;-&lt;version&gt;.zip".</summary>
    public const string PackName = "CosmioCraft";

    /// <summary>Where the pack and the app are released (GitHub OWNER/NAME).</summary>
    public const string Repository = "CosmioBeans/cosmiocraft-modpack";

    /// <summary>The app's own version, for example "0.1.0". App versions are separate from pack versions.</summary>
    public static string Version { get; } = ReadVersion();

    /// <summary>Sent with every web request. It names the program only, never the player.</summary>
    public static string UserAgent => "CosmioCraft-App/" + Version;

    private static string ReadVersion()
    {
        var info = typeof(AppInfo).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion;
        if (string.IsNullOrEmpty(info))
        {
            return typeof(AppInfo).Assembly.GetName().Version?.ToString(3) ?? "0.0.0";
        }

        // The SDK may append "+<commit>"; players only need the version.
        var plus = info!.IndexOf('+');
        return plus >= 0 ? info.Substring(0, plus) : info;
    }
}

/// <summary>The app's own folders, all under %LOCALAPPDATA%\CosmioCraft.</summary>
internal static class AppPaths
{
    public static string DataRoot { get; } = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData, Environment.SpecialFolderOption.DoNotVerify),
        "CosmioCraft");

    public static string SettingsFile => Path.Combine(DataRoot, "settings.json");

    public static string Cache => Path.Combine(DataRoot, "cache");

    public static string Logs => Path.Combine(DataRoot, "logs");

    public static string Java => Path.Combine(DataRoot, "java");

    /// <summary>The PowerShell menu's state file. The app imports it once and then removes it.</summary>
    public static string OldMenuState => Path.Combine(DataRoot, "state.json");
}
