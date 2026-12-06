using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;

namespace CosmioCraft.Text;

/// <summary>
/// Reads and sets one key in one [section] of a TOML file, line by line, leaving everything else as it is.
/// Ported from the PowerShell menu's Set-PackDefaults, with three fixes: an inline "# comment" is kept and is not
/// part of the value, "[[array]]" headers end a section, and a top-level key goes before the first header.
/// </summary>
internal static class Toml
{
    private static readonly Regex Header = new(@"^\[\s*([^\[\]]+?)\s*\]\s*(?:#.*)?$", RegexOptions.CultureInvariant);
    private static readonly Regex ArrayHeader = new(@"^\[\[.*\]\]\s*(?:#.*)?$", RegexOptions.CultureInvariant);

    /// <summary>The value's text (without any inline comment), or null if the key isn't in that section.</summary>
    public static string? GetValue(IReadOnlyList<string> lines, string section, string key)
    {
        var at = Find(lines, section, key);
        if (at.Line < 0) return null;
        return SplitValue(AfterEquals(lines[at.Line])).Value;
    }

    public static void SetValue(List<string> lines, string section, string key, string value)
    {
        var at = Find(lines, section, key);
        if (at.Line >= 0)
        {
            var line = lines[at.Line];
            var equals = line.IndexOf('=');
            var indent = LeadingWhitespace(line);
            var name = line.Substring(0, equals).Trim();
            var comment = SplitValue(line.Substring(equals + 1)).Comment;
            lines[at.Line] = indent + name + " = " + value + (comment.Length > 0 ? " " + comment : string.Empty);
            return;
        }

        if (at.Header >= 0)
        {
            lines.Insert(at.Header + 1, LeadingWhitespace(lines[at.Header]) + "\t" + key + " = " + value);
            return;
        }

        if (section.Length == 0 && at.End < lines.Count)
        {
            // A top-level key must come before the first [section], or TOML reads it as part of that section.
            // Comments right above the header belong to it, so the key goes above them.
            var p = at.End;
            while (p > 0 && lines[p - 1].TrimStart().StartsWith("#", StringComparison.Ordinal)) p--;
            lines.Insert(p, key + " = " + value);
            if (lines[p + 1].Trim().Length != 0) lines.Insert(p + 1, string.Empty);
            return;
        }

        if (lines.Count > 0 && lines[lines.Count - 1].Trim().Length != 0) lines.Add(string.Empty);
        if (section.Length > 0) lines.Add("[" + section + "]");
        lines.Add(key + " = " + value);
    }

    /// <summary>The value and the inline comment after it ("" if none). A '#' inside a string is not a comment.</summary>
    public static (string Value, string Comment) SplitValue(string afterEquals)
    {
        var inBasic = false;
        var inLiteral = false;
        for (var i = 0; i < afterEquals.Length; i++)
        {
            var c = afterEquals[i];
            if (inBasic)
            {
                if (c == '\\') i++;
                else if (c == '"') inBasic = false;
                continue;
            }

            if (inLiteral)
            {
                if (c == '\'') inLiteral = false;
                continue;
            }

            if (c == '"') inBasic = true;
            else if (c == '\'') inLiteral = true;
            else if (c == '#') return (afterEquals.Substring(0, i).Trim(), afterEquals.Substring(i).TrimEnd());
        }

        return (afterEquals.Trim(), string.Empty);
    }

    internal static Location Find(IReadOnlyList<string> lines, string section, string key)
    {
        int header = -1, line = -1, end = lines.Count;
        var inSection = section.Length == 0;
        var keyPattern = new Regex("^" + Regex.Escape(key) + @"\s*=", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
        for (var i = 0; i < lines.Count; i++)
        {
            var t = lines[i].Trim();
            var isArray = ArrayHeader.IsMatch(t);
            var match = isArray ? null : Header.Match(t);
            if (isArray || match!.Success)
            {
                if (inSection && (header >= 0 || section.Length == 0))
                {
                    end = i;
                    break;
                }

                inSection = !isArray && string.Equals(match!.Groups[1].Value, section, StringComparison.OrdinalIgnoreCase);
                if (inSection) header = i;
                continue;
            }

            if (inSection && keyPattern.IsMatch(t)) line = i;
        }

        return new Location(header, line, end);
    }

    private static string AfterEquals(string line) => line.Substring(line.IndexOf('=') + 1);

    private static string LeadingWhitespace(string line)
    {
        var n = 0;
        while (n < line.Length && char.IsWhiteSpace(line[n])) n++;
        return line.Substring(0, n);
    }

    internal readonly struct Location
    {
        public Location(int header, int line, int end)
        {
            Header = header;
            Line = line;
            End = end;
        }

        /// <summary>The section's header line, or -1 (always -1 for the top level).</summary>
        public int Header { get; }

        /// <summary>The key's line (the last one, if it is there twice), or -1.</summary>
        public int Line { get; }

        /// <summary>The first line after the section.</summary>
        public int End { get; }
    }
}
