using System.Linq;
using CosmioCraft.Net;
using CosmioCraft.Pack;
using Xunit;

namespace CosmioCraft.Tests;

public class PackDataTests
{
    [Fact]
    public void TheRealPackFilesLoad()
    {
        var data = PackData.FromTexts(Fixtures.PackTexts());
        Assert.Equal("1.0.2", data.Version);
        Assert.Equal("CosmioCraft", data.Mods.Name);
        Assert.Equal(data.Release.Minecraft, data.Mods.Minecraft);
        Assert.True(data.CoreMods.Count() > 50);
        Assert.NotEmpty(data.Extras);
        Assert.NotEmpty(data.Keybinds.Keys);
        Assert.True(data.Keybinds.OptionsVersion > 0);
        Assert.Equal(1, data.Release.Format);
    }

    [Fact]
    public void EveryPlayerModComesFromAnAllowedSite()
    {
        var data = PackData.FromTexts(Fixtures.PackTexts());
        foreach (var mod in data.Mods.Mods.Where(m => m.IsCore || m.IsExtra))
        {
            Assert.True(Downloader.IsAllowed(mod.Url), mod.Name + " " + mod.Url);
            Assert.True(mod.Size > 0, mod.Name);
        }
    }

    [Fact]
    public void ExtrasNamePacksMods()
    {
        var data = PackData.FromTexts(Fixtures.PackTexts());
        var slugs = data.Mods.Mods.Select(m => m.Slug).ToList();
        foreach (var extra in data.Extras)
        {
            foreach (var needed in extra.Requires) Assert.Contains(needed, slugs);
        }
    }

    [Fact]
    public void LoadsFromAReleaseZipAndFromAFolder()
    {
        using var temp = new TempFolder();
        var zip = temp.File("CosmioCraft-1.0.2.zip");
        Fixtures.WriteReleaseZip(zip, Fixtures.PackTexts());
        var data = PackData.FromZip(zip, "CosmioCraft");
        Assert.Equal("1.0.2", data.Version);

        data.SaveTo(temp.File("cache"));
        var again = PackData.FromFolder(temp.File("cache"));
        Assert.Equal(data.Mods.Mods.Count, again.Mods.Mods.Count);
        Assert.Equal(data.Texts["mods.json"], again.Texts["mods.json"]);
    }

    [Fact]
    public void AZipWithoutTheFilesIsRefused()
    {
        using var temp = new TempFolder();
        var zip = temp.File("other.zip");
        Fixtures.WriteReleaseZip(zip, Fixtures.PackTexts(), packName: "SomethingElse");
        Assert.Throws<PackDataException>(() => PackData.FromZip(zip, "CosmioCraft"));
    }

    [Theory]
    [InlineData(",\n  \"format\": 3", null)]
    [InlineData(",\n  \"format\": 2,\n  \"app_min\": \"99.0.0\"", "99.0.0")]
    public void ANewerReleaseFormatAsksForANewerApp(string extra, string? appMin)
    {
        var e = Assert.Throws<NeedsNewerAppException>(() => PackData.FromTexts(Fixtures.PackTexts(Fixtures.ReleaseJson("2.0.0", extra))));
        Assert.Equal("2.0.0", e.PackVersion);
        Assert.Equal(appMin, e.AppMin);
    }

    [Fact]
    public void FormatTwoWithAnOldEnoughAppMinLoads()
    {
        var data = PackData.FromTexts(Fixtures.PackTexts(Fixtures.ReleaseJson("1.1.0", ",\n  \"format\": 2,\n  \"app_min\": \"0.0.1\"")));
        Assert.Equal(2, data.Release.Format);
    }

    [Theory]
    [InlineData("../evil.jar")]
    [InlineData("sub\\\\evil.jar")]
    [InlineData("CON.jar")]
    [InlineData("readme.txt")]
    [InlineData("trailing.jar.")]
    public void UnsafeModFileNamesAreRefused(string fileName)
    {
        var mods = "{\"name\":\"CosmioCraft\",\"minecraft\":\"1.21.1\",\"mods\":[{\"name\":\"Evil\",\"slug\":\"evil\"," +
                   $"\"filename\":\"{fileName}\",\"url\":\"https://cdn.modrinth.com/x.jar\",\"sha512\":\"{new string('a', 128)}\"," +
                   "\"size\":1,\"side\":\"both\",\"status\":\"included\"}]}";
        Assert.Throws<PackDataException>(() => PackReader.ReadMods(mods));
    }

    [Fact]
    public void HttpModUrlsAreRefused()
    {
        var mods = "{\"name\":\"CosmioCraft\",\"minecraft\":\"1.21.1\",\"mods\":[{\"name\":\"Plain\",\"slug\":\"plain\"," +
                   $"\"filename\":\"plain.jar\",\"url\":\"http://cdn.modrinth.com/plain.jar\",\"sha512\":\"{new string('a', 128)}\"," +
                   "\"size\":1,\"side\":\"both\",\"status\":\"included\"}]}";
        Assert.Throws<PackDataException>(() => PackReader.ReadMods(mods));
    }

    [Theory]
    [InlineData("../options.toml")]
    [InlineData("C:/Windows/x.toml")]
    [InlineData("/etc/x.toml")]
    [InlineData("config/x.txt")]
    [InlineData("config//x.toml")]
    public void UnsafeSettingPathsAreRefused(string file)
    {
        var settings = $"{{\"client\":[{{\"file\":\"{file}\",\"section\":\"a\",\"key\":\"b\",\"value\":\"true\"}}]}}";
        Assert.Throws<PackDataException>(() => PackReader.ReadSettings(settings));
    }

    [Theory]
    [InlineData("config/x.toml", true)]
    [InlineData("config/sub/x.toml", true)]
    [InlineData("x.toml", true)]
    [InlineData("config/../x.toml", false)]
    [InlineData("config/./x.toml", false)]
    public void RelativePaths(string path, bool safe)
    {
        Assert.Equal(safe, PackReader.IsSafeRelativePath(path));
    }

    [Fact]
    public void BadKeysAreRefused()
    {
        Assert.Throws<PackDataException>(() => PackReader.ReadKeybinds(
            "{\"options_version\":1,\"keys\":[{\"name\":\"key.jump\",\"key\":\"key.keyboard.space\",\"modifier\":\"META\"}]}"));
        Assert.Throws<PackDataException>(() => PackReader.ReadKeybinds(
            "{\"options_version\":1,\"keys\":[{\"name\":\"key.jump:x\",\"key\":\"key.keyboard.space\",\"modifier\":\"\"}]}"));
        Assert.Throws<PackDataException>(() => PackReader.ReadKeybinds(
            "{\"options_version\":1,\"keys\":[{\"name\":\"key.jump\",\"key\":\"space\",\"modifier\":\"\"}]}"));
    }
}
