using System.Text.RegularExpressions;

namespace CosmioCraft.Text;

/// <summary>Hides login tokens and account ids in text that goes into logs and reports.</summary>
internal static class Redact
{
    private static readonly Regex Flags = new(
        @"(?i)(--(?:accessToken|uuid|xuid|clientId)[""']?[\s,=:""']+)[^\s,\]""']+",
        RegexOptions.CultureInvariant);

    private static readonly Regex Tokens = new(
        @"(?i)([""']?access_?token[""']?\s*[:=]\s*[""']?)[^\s,}\]""']+",
        RegexOptions.CultureInvariant);

    public static string Secrets(string text)
    {
        if (string.IsNullOrEmpty(text)) return text;
        return Tokens.Replace(Flags.Replace(text, "${1}<hidden>"), "${1}<hidden>");
    }
}
