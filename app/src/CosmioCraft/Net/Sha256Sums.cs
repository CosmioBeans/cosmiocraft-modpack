using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;

namespace CosmioCraft.Net;

/// <summary>Reads a release's SHA256SUMS file: "&lt;64 hex&gt;  &lt;name&gt;" per line, as sha256sum writes it.</summary>
internal static class Sha256Sums
{
    private static readonly Regex Line = new(@"^([0-9a-fA-F]{64})\s+\*?(.+)$", RegexOptions.CultureInvariant);

    /// <summary>File name to lower-case hash. Names are matched ignoring case. Lines that don't fit are skipped.</summary>
    public static Dictionary<string, string> Parse(string text)
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var raw in text.Split('\n'))
        {
            var match = Line.Match(raw.TrimEnd('\r', ' ', '\t'));
            if (!match.Success) continue;
            var name = match.Groups[2].Value.Trim();
            if (name.Length == 0 || result.ContainsKey(name)) continue;
            result[name] = match.Groups[1].Value.ToLowerInvariant();
        }

        return result;
    }
}
