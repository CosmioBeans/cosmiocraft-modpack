using System;
using System.Globalization;
using System.Text.RegularExpressions;

namespace CosmioCraft.Install;

/// <summary>How much memory the game gets (-Xmx in the launcher profile). Rules from Install-Pack.</summary>
internal static class Memory
{
    public const int Min = 2;
    public const int Max = 32;

    /// <summary>The Java arguments a new profile gets after -Xmx (the launcher's own defaults).</summary>
    public const string DefaultJavaArgs =
        "-XX:+UnlockExperimentalVMOptions -XX:+UseG1GC -XX:G1NewSizePercent=20 -XX:G1ReservePercent=20 -XX:MaxGCPauseMillis=50 -XX:G1HeapRegionSize=32M";

    private static readonly Regex Xmx = new(@"-Xmx(\d+)([KkMmGg]?)(?![0-9A-Za-z])", RegexOptions.CultureInvariant);

    /// <summary>The PC's memory in whole GB, rounded the way the menu did.</summary>
    public static int TotalGB(ulong bytes) => (int)Math.Round(bytes / 1073741824.0, MidpointRounding.ToEven);

    /// <summary>6, 5, 4 or 3 GB for PCs with at least 16, 12, 8 or less GB.</summary>
    public static int SuggestGB(int totalGB) => totalGB >= 16 ? 6 : totalGB >= 12 ? 5 : totalGB >= 8 ? 4 : 3;

    /// <summary>The most the player may choose: the PC's memory minus 2 GB for Windows, within 2..32.</summary>
    public static int MaxGB(int totalGB) => Math.Min(Max, Math.Max(Min, totalGB - 2));

    public static int Clamp(int gb) => Math.Min(Max, Math.Max(Min, gb));

    /// <summary>What the memory question starts at.</summary>
    public static int DefaultChoice(int? currentGB, int totalGB) => Math.Min(MaxGB(totalGB), Math.Max(Min, currentGB ?? SuggestGB(totalGB)));

    /// <summary>The -Xmx value in GB (G, M, K or bytes), or null if there is none. The menu only understood G.</summary>
    public static int? ReadGB(string? javaArgs)
    {
        if (string.IsNullOrEmpty(javaArgs)) return null;
        var m = Xmx.Match(javaArgs);
        if (!m.Success || !double.TryParse(m.Groups[1].Value, NumberStyles.None, CultureInfo.InvariantCulture, out var n)) return null;
        var gb = char.ToUpperInvariant(m.Groups[2].Value.Length > 0 ? m.Groups[2].Value[0] : 'B') switch
        {
            'G' => n,
            'M' => n / 1024,
            'K' => n / (1024 * 1024),
            _ => n / (1024.0 * 1024 * 1024),
        };
        return Math.Max(1, (int)Math.Round(gb, MidpointRounding.ToEven));
    }

    /// <summary>The Java arguments with -Xmx set to <paramref name="gb"/>; everything else the player had is kept.</summary>
    public static string WithGB(string? javaArgs, int gb)
    {
        var xmx = "-Xmx" + gb.ToString(CultureInfo.InvariantCulture) + "G";
        var args = (javaArgs ?? string.Empty).Trim();
        if (Xmx.IsMatch(args)) return Xmx.Replace(args, xmx);
        if (args.Length > 0) return xmx + " " + args;
        return xmx + " " + DefaultJavaArgs;
    }
}
