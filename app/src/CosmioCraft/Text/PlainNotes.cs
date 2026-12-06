using System.Collections.Generic;
using System.Text.RegularExpressions;

namespace CosmioCraft.Text;

/// <summary>
/// Release notes are Markdown, and the About page shows them in a plain text box: headings lose their #, list
/// items get a bullet, and bold, code marks and link targets go.
/// </summary>
internal static class PlainNotes
{
    private static readonly Regex Link = new(@"\[([^\]]+)\]\([^)\s]+\)", RegexOptions.CultureInvariant);

    public static string FromMarkdown(string markdown)
    {
        var lines = new List<string>();
        foreach (var raw in markdown.Replace("\r\n", "\n").Split('\n'))
        {
            var line = raw.TrimEnd();
            var text = line.TrimStart();
            var indent = line.Substring(0, line.Length - text.Length);
            if (text.StartsWith("#", System.StringComparison.Ordinal))
            {
                line = text.TrimStart('#').Trim();
            }
            else if (text == "---" || text == "***")
            {
                line = string.Empty;
            }
            else if (text.StartsWith("- ", System.StringComparison.Ordinal) || text.StartsWith("* ", System.StringComparison.Ordinal))
            {
                line = indent + "\u2022 " + text.Substring(2);
            }

            lines.Add(Link.Replace(line, "$1").Replace("**", string.Empty).Replace("`", string.Empty));
        }

        return string.Join("\r\n", lines).Trim();
    }
}
