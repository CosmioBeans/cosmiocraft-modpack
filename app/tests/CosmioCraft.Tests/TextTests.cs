using System.Collections.Generic;
using System.IO;
using System.Linq;
using CosmioCraft.Text;
using Xunit;

namespace CosmioCraft.Tests;

public class TomlTests
{
    private static List<string> Lines(params string[] lines) => lines.ToList();

    [Fact]
    public void ReadsAKeyInASection()
    {
        var lines = Lines(
            "top = 1",
            "[client]",
            "\tother = 5",
            "\t[client.visual_options]",
            "\t\thide_waila = false # Jade's tooltip",
            "\t\tname = \"a # not a comment\"",
            "[server]",
            "\thide_waila = 9");
        Assert.Equal("false", Toml.GetValue(lines, "client.visual_options", "hide_waila"));
        Assert.Equal("false", Toml.GetValue(lines, "CLIENT.Visual_Options", "hide_waila"));
        Assert.Equal("\"a # not a comment\"", Toml.GetValue(lines, "client.visual_options", "name"));
        Assert.Equal("1", Toml.GetValue(lines, string.Empty, "top"));
        Assert.Null(Toml.GetValue(lines, string.Empty, "other"));
        Assert.Null(Toml.GetValue(lines, "client", "hide_waila"));
        Assert.Null(Toml.GetValue(lines, "missing", "hide_waila"));
    }

    [Fact]
    public void TheLastCopyOfAKeyWins()
    {
        var lines = Lines("[a]", "x = 1", "x = 2", "[b]", "x = 3");
        Assert.Equal("2", Toml.GetValue(lines, "a", "x"));
        Toml.SetValue(lines, "a", "x", "7");
        Assert.Equal(new[] { "[a]", "x = 1", "x = 7", "[b]", "x = 3" }, lines);
    }

    [Fact]
    public void SettingAnExistingKeyKeepsItsIndentAndComment()
    {
        var lines = Lines("[client.visual_options]", "\t\thide_waila = false # Jade's tooltip");
        Toml.SetValue(lines, "client.visual_options", "hide_waila", "true");
        Assert.Equal("\t\thide_waila = true # Jade's tooltip", lines[1]);
    }

    [Fact]
    public void ANewKeyGoesRightAfterItsHeader()
    {
        var lines = Lines("[client]", "\ta = 1", "\t[client.visual_options]", "\t\tb = 2");
        Toml.SetValue(lines, "client.visual_options", "hide_waila", "true");
        Assert.Equal(new[] { "[client]", "\ta = 1", "\t[client.visual_options]", "\t\thide_waila = true", "\t\tb = 2" }, lines);
    }

    [Fact]
    public void AMissingSectionIsAddedAtTheEnd()
    {
        var lines = Lines("[a]", "x = 1");
        Toml.SetValue(lines, "client.visual_options", "hide_waila", "true");
        Assert.Equal(new[] { "[a]", "x = 1", string.Empty, "[client.visual_options]", "hide_waila = true" }, lines);

        var empty = new List<string>();
        Toml.SetValue(empty, "s", "k", "v");
        Assert.Equal(new[] { "[s]", "k = v" }, empty);
    }

    [Fact]
    public void ArrayHeadersEndASection()
    {
        var lines = Lines("[a]", "x = 1", "[[a.list]]", "y = 2");
        Assert.Null(Toml.GetValue(lines, "a", "y"));
        Toml.SetValue(lines, "a", "y", "3");
        Assert.Equal(new[] { "[a]", "\ty = 3", "x = 1", "[[a.list]]", "y = 2" }, lines);
    }

    [Fact]
    public void ATopLevelKeyGoesBeforeTheFirstSection()
    {
        var lines = Lines("first = 1", string.Empty, "# About [a]", "[a]", "x = 1");
        Toml.SetValue(lines, string.Empty, "second", "2");
        Assert.Equal(new[] { "first = 1", string.Empty, "second = 2", string.Empty, "# About [a]", "[a]", "x = 1" }, lines);
        Assert.Equal("2", Toml.GetValue(lines, string.Empty, "second"));

        var noHeaders = Lines("first = 1");
        Toml.SetValue(noHeaders, string.Empty, "second", "2");
        Assert.Equal(new[] { "first = 1", string.Empty, "second = 2" }, noHeaders);
    }

    [Theory]
    [InlineData(" true ", "true", "")]
    [InlineData(" true # yes", "true", "# yes")]
    [InlineData(" \"a#b\" # c", "\"a#b\"", "# c")]
    [InlineData(" 'a#b'", "'a#b'", "")]
    [InlineData(" \"a\\\"#b\"", "\"a\\\"#b\"", "")]
    public void SplitsValueAndComment(string text, string value, string comment)
    {
        var (v, c) = Toml.SplitValue(text);
        Assert.Equal(value, v);
        Assert.Equal(comment, c);
    }
}

public class LinesFileTests
{
    [Fact]
    public void KeepsCrlfAndDropsTrailingBlankLines()
    {
        using var temp = new TempFolder();
        var path = temp.File("options.txt");
        File.WriteAllText(path, "a:1\r\nb:2\r\n\r\n\r\n");
        var file = LinesFile.Read(path);
        Assert.Equal(new[] { "a:1", "b:2" }, file.Lines);
        Assert.Equal("\r\n", file.NewLine);
        Assert.True(file.Existed);
        file.Lines.Add("c:3");
        file.Save();
        Assert.Equal("a:1\r\nb:2\r\nc:3\r\n", File.ReadAllText(path));
    }

    [Fact]
    public void ANewFileGetsLf()
    {
        using var temp = new TempFolder();
        var file = LinesFile.Read(temp.File(Path.Combine("config", "new.toml")));
        Assert.False(file.Existed);
        Assert.Empty(file.Lines);
        file.Lines.Add("[a]");
        file.Lines.Add("x = 1");
        file.Save();
        Assert.Equal("[a]\nx = 1\n", File.ReadAllText(file.Path));
    }

    [Fact]
    public void UnchangedMeansUnchanged()
    {
        using var temp = new TempFolder();
        var path = temp.Write("x.txt", "a\nb\n");
        Assert.False(LinesFile.Read(path).Changed);
    }
}
