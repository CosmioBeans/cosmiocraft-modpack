using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using CosmioCraft.Platform;

namespace CosmioCraft.Text;

/// <summary>
/// A text file as a list of lines that is written back with the line endings it had (CRLF if it had any,
/// otherwise LF; a new file gets LF). Trailing empty lines are dropped when it is read.
/// </summary>
internal sealed class LinesFile
{
    private LinesFile(string path, List<string> lines, string newLine, string original, bool existed)
    {
        Path = path;
        Lines = lines;
        NewLine = newLine;
        Original = original;
        Existed = existed;
    }

    public string Path { get; }

    public List<string> Lines { get; }

    public string NewLine { get; }

    public string Original { get; }

    public bool Existed { get; }

    public bool Changed => Render() != Original;

    public static LinesFile Read(string path)
    {
        var existed = File.Exists(path);
        var text = existed ? AtomicFile.ReadAllText(path) : string.Empty;
        var lines = Regex.Split(text, "\r?\n").ToList();
        while (lines.Count > 0 && lines[lines.Count - 1].Length == 0) lines.RemoveAt(lines.Count - 1);
        return new LinesFile(path, lines, text.Contains("\r\n") ? "\r\n" : "\n", text, existed);
    }

    public string Render() => string.Join(NewLine, Lines) + NewLine;

    public void Save() => AtomicFile.WriteAllText(Path, Render());
}
