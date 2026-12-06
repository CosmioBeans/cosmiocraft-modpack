using System.Reflection;

namespace CosmioCraft;

/// <summary>Facts about the app itself (not the pack).</summary>
internal static class AppInfo
{
    public const string Name = "CosmioCraft";

    /// <summary>The app's own version, for example "0.1.0". App versions are separate from pack versions.</summary>
    public static string Version { get; } = ReadVersion();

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
