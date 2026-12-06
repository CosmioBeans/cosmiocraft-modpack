using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using CosmioCraft.Install;
using CosmioCraft.Pack;
using Xunit;

namespace CosmioCraft.Tests;

internal static class Mods
{
    public static ModEntry Make(string slug, string? file = null, bool extra = false, params string[] requires) => new()
    {
        Name = slug.ToUpperInvariant(),
        Slug = slug,
        FileName = file ?? slug + ".jar",
        Url = new Uri("https://cdn.modrinth.com/" + slug + ".jar"),
        Sha512 = new string('a', 128),
        Size = 1000,
        Side = ModSide.Both,
        Status = extra ? ModStatus.Optional : ModStatus.Included,
        Requires = requires,
    };

    public static InstallerState State(string json)
    {
        var dir = Path.Combine(Path.GetTempPath(), "cosmiocraft-tests", Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        try
        {
            File.WriteAllText(InstallerState.PathIn(dir), json);
            return InstallerState.Load(dir)!;
        }
        finally
        {
            Directory.Delete(dir, recursive: true);
        }
    }
}

public class ModPlanTests
{
    private static readonly ModEntry A = Mods.Make("a");
    private static readonly ModEntry B = Mods.Make("b");
    private static readonly ModEntry C = Mods.Make("c");

    [Fact]
    public void AFirstInstallInTheAppsOwnFolderMovesEverythingElseAside()
    {
        var plan = ModPlan.Make(new[] { A, B, C }, new[] { "a.jar", "old.jar", "b.jar", "notes.txt", "x.jar.disabled" }, m => m != B, null, LauncherKind.Official);
        Assert.Equal(new[] { A }, plan.Keep);
        Assert.Equal(new[] { B, C }, plan.ToGet);
        Assert.Equal(new[] { "b.jar", "old.jar" }, plan.ToMove);
        Assert.Empty(plan.Theirs);
        Assert.Empty(plan.Foreign);
        Assert.Equal(2000, plan.DownloadBytes);
    }

    [Fact]
    public void AnUpdateLeavesThePlayersOwnModsAlone()
    {
        var state = Mods.State("{\"pack\":\"CosmioCraft\",\"installed\":[\"a.jar\",\"old.jar\"]}");
        var plan = ModPlan.Make(new[] { A, B }, new[] { "A.JAR", "old.jar", "mine.jar" }, _ => true, state, LauncherKind.Official);
        Assert.Equal(new[] { A }, plan.Keep);
        Assert.Equal(new[] { B }, plan.ToGet);
        Assert.Equal(new[] { "old.jar" }, plan.ToMove);
        Assert.Equal(new[] { "mine.jar" }, plan.Theirs);
    }

    [Fact]
    public void AFirstInstallInAnotherLaunchersInstanceAsksAboutWhatIsThere()
    {
        var plan = ModPlan.Make(new[] { A }, new[] { "a.jar", "z.jar", "y.jar" }, _ => true, null, LauncherKind.Other);
        Assert.Equal(new[] { "y.jar", "z.jar" }, plan.Foreign);
        Assert.Empty(plan.ToMove);

        var moved = plan.WithForeign(move: true);
        Assert.Equal(new[] { "y.jar", "z.jar" }, moved.ToMove);
        Assert.Empty(moved.Foreign);

        var kept = plan.WithForeign(move: false);
        Assert.Equal(new[] { "y.jar", "z.jar" }, kept.Theirs);
        Assert.Empty(kept.ToMove);
    }

    [Fact]
    public void AStateWithoutAModListCountsAsAFirstInstall()
    {
        var state = Mods.State("{\"pack\":\"CosmioCraft\",\"defaults\":{\"keys\":{},\"settings\":{}}}");
        var plan = ModPlan.Make(new[] { A }, new[] { "mine.jar" }, _ => true, state, LauncherKind.Official);
        Assert.Equal(new[] { "mine.jar" }, plan.ToMove);
    }

    [Fact]
    public void NothingToDoWhenEverythingIsThere()
    {
        var state = Mods.State("{\"installed\":[\"a.jar\"]}");
        Assert.True(ModPlan.Make(new[] { A }, new[] { "a.jar" }, _ => true, state, LauncherKind.Official).ChangesNothing);
    }
}

public class ExtrasTests
{
    private static readonly ModEntry Dh = Mods.Make("distanthorizons", extra: true);
    private static readonly ModEntry Iris = Mods.Make("iris", extra: true, requires: "sodium");
    private static readonly ModEntry New = Mods.Make("brandnew", extra: true);

    [Fact]
    public void AFirstInstallAsksEverythingWithNoAsTheDefault()
    {
        var plan = Extras.Plan(new[] { Dh, Iris }, null, chooseAgain: false);
        Assert.All(plan, c => Assert.True(c.Ask));
        Assert.All(plan, c => Assert.False(c.ChosenBefore));
    }

    [Fact]
    public void AnUpdateAsksOnlyAboutNewExtras()
    {
        var state = Mods.State("{\"installed\":[],\"extras\":[\"iris\"],\"extras_offered\":[\"distanthorizons\",\"iris\"]}");
        var plan = Extras.Plan(new[] { Dh, Iris, New }, state, chooseAgain: false);
        Assert.Equal(new[] { false, false, true }, plan.Select(c => c.Ask));
        Assert.Equal(new[] { false, true, false }, plan.Select(c => c.ChosenBefore));

        var again = Extras.Plan(new[] { Dh, Iris, New }, state, chooseAgain: true);
        Assert.All(again, c => Assert.True(c.Ask));
        Assert.True(again[1].ChosenBefore);
    }

    [Fact]
    public void AnOldStateIsReadFromTheInstalledFiles()
    {
        var state = Mods.State("{\"installed\":[\"core.jar\",\"iris.jar\"]}");
        var plan = Extras.Plan(new[] { Dh, Iris }, state, chooseAgain: false);
        Assert.All(plan, c => Assert.False(c.Ask));
        Assert.Equal(new[] { false, true }, plan.Select(c => c.ChosenBefore));
    }

    [Fact]
    public void MissingRequirementsAreFound()
    {
        var missing = Extras.MissingRequirements(new[] { Mods.Make("core"), Iris });
        Assert.Single(missing);
        Assert.Equal("sodium", missing[0].Needs);
        Assert.Empty(Extras.MissingRequirements(new[] { Mods.Make("sodium"), Iris }));
    }
}

public class MemoryTests
{
    [Theory]
    [InlineData("-Xmx4G", 4)]
    [InlineData("-Xmx4g -XX:+UseG1GC", 4)]
    [InlineData("-XX:+UseG1GC -Xmx6144M", 6)]
    [InlineData("-Xmx8388608K", 8)]
    [InlineData("-Xmx2560m", 2)]
    [InlineData("-Xmx3584m", 4)]
    [InlineData("-Xmx512m", 1)]
    [InlineData("-Xms2G", null)]
    [InlineData("", null)]
    [InlineData(null, null)]
    public void ReadsXmx(string? args, int? gb)
    {
        Assert.Equal(gb, Memory.ReadGB(args));
    }

    [Theory]
    [InlineData("-Xmx2G -XX:+UseG1GC", 6, "-Xmx6G -XX:+UseG1GC")]
    [InlineData("  -Xmx4096M  ", 5, "-Xmx5G")]
    [InlineData("-XX:+UseG1GC", 4, "-Xmx4G -XX:+UseG1GC")]
    [InlineData("", 3, "-Xmx3G " + Memory.DefaultJavaArgs)]
    [InlineData(null, 3, "-Xmx3G " + Memory.DefaultJavaArgs)]
    public void SetsXmxAndKeepsTheRest(string? args, int gb, string expected)
    {
        Assert.Equal(expected, Memory.WithGB(args, gb));
    }

    [Theory]
    [InlineData(32, 6, 30)]
    [InlineData(16, 6, 14)]
    [InlineData(12, 5, 10)]
    [InlineData(8, 4, 6)]
    [InlineData(4, 3, 2)]
    [InlineData(64, 6, 32)]
    public void SuggestionsAndLimits(int total, int suggest, int max)
    {
        Assert.Equal(suggest, Memory.SuggestGB(total));
        Assert.Equal(max, Memory.MaxGB(total));
    }

    [Fact]
    public void TotalMemoryRoundsToEven()
    {
        Assert.Equal(16, Memory.TotalGB(17_000_000_000));
        Assert.Equal(2, Memory.TotalGB((ulong)(2.5 * 1073741824)));
        Assert.Equal(4, Memory.TotalGB((ulong)(3.5 * 1073741824)));
    }

    [Fact]
    public void DefaultChoice()
    {
        Assert.Equal(6, Memory.DefaultChoice(null, 16));
        Assert.Equal(2, Memory.DefaultChoice(null, 4));
        Assert.Equal(8, Memory.DefaultChoice(8, 16));
        Assert.Equal(14, Memory.DefaultChoice(20, 16));
    }
}

public class InstallerStateTests
{
    [Fact]
    public void AFirstInstallStartsTheKeyRecordAgainAndAnUpdateKeepsIt()
    {
        var keysOnly = Mods.State("{\"pack\":\"CosmioCraft\",\"defaults\":{\"keys\":{\"key.jump\":\"key.keyboard.space\"},\"settings\":{}}}");
        Assert.False(keysOnly.HasModList);
        keysOnly.RecordInstall("CosmioCraft", "1.0.2", "official", new[] { "a.jar" }, new string[0], new[] { "iris" }, new DateTime(2026, 12, 5, 13, 4, 5));
        Assert.DoesNotContain("defaults", keysOnly.ToJson());

        var updated = Mods.State("{\"pack\":\"CosmioCraft\",\"installed\":[],\"future\":7,\"defaults\":{\"keys\":{\"key.jump\":\"key.keyboard.space\"},\"settings\":{}}}");
        updated.RecordInstall("CosmioCraft", "1.0.3", "sklauncher", new[] { "a.jar" }, new[] { "iris" }, new[] { "iris" }, new DateTime(2026, 12, 5, 13, 4, 5));
        Assert.Equal(
            "{\"pack\":\"CosmioCraft\",\"version\":\"1.0.3\",\"launcher\":\"sklauncher\",\"updated\":\"2026-12-05T13:04:05\"," +
            "\"installed\":[\"a.jar\"],\"extras\":[\"iris\"],\"extras_offered\":[\"iris\"]," +
            "\"defaults\":{\"keys\":{\"key.jump\":\"key.keyboard.space\"},\"settings\":{}},\"future\":7}",
            Json.JsonNode.Parse(updated.ToJson()).ToJson(indented: false));
        Assert.Equal("key.keyboard.space", updated.DefaultKeys["KEY.JUMP"]);
    }

    [Fact]
    public void AOneItemListWrittenAsTextIsRead()
    {
        var state = Mods.State("{\"installed\":\"a.jar\",\"extras\":\"iris\"}");
        Assert.Equal(new[] { "a.jar" }, state.Installed);
        Assert.Equal(new[] { "iris" }, state.Extras);
        Assert.Null(state.ExtrasOffered);
    }

    [Fact]
    public void ADamagedFileCountsAsMissing()
    {
        using var temp = new TempFolder();
        temp.Write(InstallerState.FileName, "{ not json");
        Assert.Null(InstallerState.Load(temp.Path));
        Assert.Null(InstallerState.Load(temp.File("nowhere")));
    }

    [Fact]
    public void LauncherIds()
    {
        Assert.Equal("sklauncher", LauncherKind.SKlauncher.ToId());
        Assert.Equal(LauncherKind.Official, LauncherKinds.FromId("Official"));
        Assert.Null(LauncherKinds.FromId("prism"));
    }
}
