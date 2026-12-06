using System;
using System.Globalization;

namespace CosmioCraft.Versions;

/// <summary>Compares version numbers such as "1.0.2", "v1.2" or "1.3.0-beta.1".</summary>
internal static class VersionCompare
{
    /// <summary>
    /// -1, 0 or 1. Anything from the first '-' or '+' is ignored, and missing parts count as 0 ("1.2" equals "1.2.0").
    /// Something that isn't a version (a "dev" build) is older than any version.
    /// </summary>
    public static int Compare(string? a, string? b)
    {
        var okA = TryParse(a, out var pa);
        var okB = TryParse(b, out var pb);
        if (!okA && !okB) return 0;
        if (!okA) return -1;
        if (!okB) return 1;
        for (var k = 0; k < 4; k++)
        {
            var c = pa[k].CompareTo(pb[k]);
            if (c != 0) return c < 0 ? -1 : 1;
        }

        return 0;
    }

    public static bool IsNewer(string? candidate, string? current) => Compare(candidate, current) > 0;

    public static bool TryParse(string? text, out int[] parts)
    {
        parts = new int[4];
        if (string.IsNullOrWhiteSpace(text)) return false;
        var s = text!.Trim();
        if (s.StartsWith("v", StringComparison.OrdinalIgnoreCase)) s = s.Substring(1);
        var cut = s.IndexOfAny(new[] { '-', '+' });
        if (cut >= 0) s = s.Substring(0, cut);
        var pieces = s.Split('.');
        if (pieces.Length < 1 || pieces.Length > 4) return false;
        for (var k = 0; k < pieces.Length; k++)
        {
            if (pieces[k].Length == 0 || pieces[k].Length > 9) return false;
            foreach (var c in pieces[k])
            {
                if (c < '0' || c > '9') return false;
            }

            parts[k] = int.Parse(pieces[k], NumberStyles.None, CultureInfo.InvariantCulture);
        }

        return true;
    }
}
