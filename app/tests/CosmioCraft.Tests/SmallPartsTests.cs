using System;
using System.IO;
using System.Text;
using CosmioCraft.Net;
using CosmioCraft.Platform;
using CosmioCraft.Text;
using CosmioCraft.Versions;
using Xunit;

namespace CosmioCraft.Tests;

public class VersionCompareTests
{
    [Theory]
    [InlineData("1.0.2", "1.0.1", 1)]
    [InlineData("1.0.1", "1.0.2", -1)]
    [InlineData("1.0.10", "1.0.9", 1)]
    [InlineData("v1.2.0", "1.2", 0)]
    [InlineData("1.2.0-beta.1", "1.2.0", 0)]
    [InlineData("2.0.0+abc", "1.9.9", 1)]
    [InlineData("dev", "1.0.0", -1)]
    [InlineData("1.0.0", "dev", 1)]
    [InlineData("dev", "", 0)]
    [InlineData(null, "0.0.1", -1)]
    [InlineData("1.2.3.4.5", "1.0", -1)]
    public void Compares(string? a, string? b, int expected)
    {
        Assert.Equal(expected, VersionCompare.Compare(a, b));
    }
}

public class Sha256SumsTests
{
    [Fact]
    public void ParsesSha256sumOutput()
    {
        var text = "AB" + new string('c', 62) + "  CosmioCraft-1.0.2.zip\n" +
                   new string('1', 64) + " *CosmioCraft-1.0.2.tar.gz\r\n" +
                   "not a line\n" +
                   new string('2', 64) + "  CosmioCraft-1.0.2.zip\n";
        var sums = Sha256Sums.Parse(text);
        Assert.Equal(2, sums.Count);
        Assert.Equal("ab" + new string('c', 62), sums["cosmiocraft-1.0.2.ZIP"]);
        Assert.Equal(new string('1', 64), sums["CosmioCraft-1.0.2.tar.gz"]);
    }
}

public class HashingTests
{
    [Fact]
    public void KnownDigests()
    {
        using var temp = new TempFolder();
        var file = temp.Write("abc.txt", "abc");
        Assert.Equal("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", Hashing.ComputeFile(file, HashKind.Sha256));
        Assert.Equal(
            "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
            Hashing.ComputeFile(file, HashKind.Sha512));
        Assert.True(Hashing.FileMatches(file, ExpectedHash.Sha256("BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD")));
        Assert.False(Hashing.FileMatches(temp.File("missing"), ExpectedHash.Sha256(new string('0', 64))));
    }

    [Theory]
    [InlineData(256, "abc")]
    [InlineData(256, "zz00000000000000000000000000000000000000000000000000000000000000")]
    [InlineData(512, "0000000000000000000000000000000000000000000000000000000000000000")]
    public void BadChecksumsAreRefused(int bits, string hex)
    {
        Assert.Throws<ArgumentException>(() => new ExpectedHash(bits == 256 ? HashKind.Sha256 : HashKind.Sha512, hex));
    }
}

public class RedactTests
{
    [Theory]
    [InlineData("--accessToken abc.def --uuid 1234-5678 --width 800", "--accessToken <hidden> --uuid <hidden> --width 800")]
    [InlineData("[--xuid, 999, --clientId, \"q1w2\"]", "[--xuid, <hidden>, --clientId, \"<hidden>\"]")]
    [InlineData("{\"accessToken\": \"eyJhbGci\", \"other\": 1}", "{\"accessToken\": \"<hidden>\", \"other\": 1}")]
    [InlineData("access_token=secret&x=1", "access_token=<hidden>")]
    [InlineData("nothing to hide", "nothing to hide")]
    public void HidesTokens(string input, string expected)
    {
        Assert.Equal(expected, Redact.Secrets(input));
    }
}

public class PlainNotesTests
{
    [Fact]
    public void ReleaseNotesReadAsPlainText()
    {
        // The shape of the pack's release notes, as GitHub returns them (CRLF line ends).
        var markdown = "Fixes for the menu.\r\n\r\n### For players\r\n\r\n- One **fix**, in `options.txt`.\r\n"
            + "  It goes on.\r\n* Another, see [the guide](https://example.com/guide.md).\r\n\r\n---\r\n\r\n## Next\r\n";
        var expected = "Fixes for the menu.\r\n\r\nFor players\r\n\r\n\u2022 One fix, in options.txt.\r\n"
            + "  It goes on.\r\n\u2022 Another, see the guide.\r\n\r\n\r\n\r\nNext";
        Assert.Equal(expected, PlainNotes.FromMarkdown(markdown));
    }
}

public class AtomicFileTests
{
    [Fact]
    public void WritesNewAndReplacesExisting()
    {
        using var temp = new TempFolder();
        var path = temp.File(Path.Combine("sub", "file.json"));
        AtomicFile.WriteAllText(path, "first " + (char)0xE9);
        Assert.Equal("first " + (char)0xE9, File.ReadAllText(path, Encoding.UTF8));
        AtomicFile.WriteAllText(path, "second");
        Assert.Equal("second", AtomicFile.ReadAllText(path));
        Assert.Single(Directory.GetFiles(Path.GetDirectoryName(path)!));

        // No byte order mark.
        Assert.Equal((byte)'s', File.ReadAllBytes(path)[0]);
    }

    [Fact]
    public void FreeSpaceIsKnownForTheTempFolder()
    {
        var free = DiskSpace.FreeBytes(Path.Combine(Path.GetTempPath(), "does-not-exist", "deeper"));
        Assert.NotNull(free);
        Assert.True(free > 0);
    }
}
