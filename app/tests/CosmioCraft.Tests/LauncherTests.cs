using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using CosmioCraft.Game;
using CosmioCraft.Java;
using CosmioCraft.Json;
using CosmioCraft.Launchers;
using CosmioCraft.NeoForge;
using CosmioCraft.Platform;
using Xunit;

namespace CosmioCraft.Tests;

public class LauncherProfilesTests
{
    private const string Existing =
        "{\n" +
        "  \"clientToken\" : \"keep-me\",\n" +
        "  \"profiles\" : {\n" +
        "    \"abc123\" : { \"name\" : \"Mine\", \"lastVersionId\" : \"1.21.1\", \"icon\" : \"Grass\", \"type\" : \"custom\" },\n" +
        "    \"CosmioCraft\" : { \"name\" : \"My pack\", \"icon\" : \"Furnace\", \"javaArgs\" : \"-Xmx4096M -XX:+UseZGC\", \"resolution\" : { \"width\" : 1280, \"height\" : 720 } }\n" +
        "  },\n" +
        "  \"settings\" : { \"crashAssistance\" : true },\n" +
        "  \"version\" : 3\n" +
        "}\n";

    [Fact]
    public void UpdatesThePacksInstallationAndKeepsEverythingElse()
    {
        using var temp = new TempFolder();
        temp.Write("launcher_profiles.json", Existing);
        var profiles = new LauncherProfiles(temp.Path);
        Assert.Equal(4, profiles.ReadMemoryGB());

        profiles.SetPackProfile("CosmioCraft", "neoforge-21.1.267", @"C:\Games\pack", 6, new DateTime(2026, 12, 5, 12, 0, 0, DateTimeKind.Utc));
        var root = (JsonObject)JsonNode.Parse(File.ReadAllText(temp.File("launcher_profiles.json")));
        Assert.Equal("keep-me", root.GetString("clientToken"));
        Assert.Equal(true, root.GetObject("settings")!.GetBool("crashAssistance"));
        var all = root.GetObject("profiles")!;
        Assert.Equal(new[] { "abc123", "CosmioCraft" }, all.Keys);
        var mine = all.GetObject("CosmioCraft")!;
        Assert.Equal("My pack", mine.GetString("name"));
        Assert.Equal("Furnace", mine.GetString("icon"));
        Assert.Equal("-Xmx6G -XX:+UseZGC", mine.GetString("javaArgs"));
        Assert.Equal("neoforge-21.1.267", mine.GetString("lastVersionId"));
        Assert.Equal(@"C:\Games\pack", mine.GetString("gameDir"));
        Assert.Equal("custom", mine.GetString("type"));
        Assert.Equal("2026-12-05T12:00:00.000Z", mine.GetString("lastUsed"));
        Assert.Equal(1280, mine.GetObject("resolution")!.GetLong("width"));
    }

    [Fact]
    public void CreatesTheInstallationWhenItIsMissing()
    {
        using var temp = new TempFolder();
        var profiles = new LauncherProfiles(temp.Path);
        Assert.False(profiles.AnyExists);
        Assert.Throws<LauncherFileException>(() => profiles.SetPackProfile("CosmioCraft", "neoforge-1", "x", 4, DateTime.UtcNow));
        profiles.EnsureExists();
        Assert.Equal("{\"profiles\":{},\"settings\":{},\"version\":3}", JsonNode.Parse(File.ReadAllText(temp.File("launcher_profiles.json"))).ToJson(indented: false));

        profiles.SetPackProfile("CosmioCraft", "neoforge-21.1.267", @"C:\x", 5, new DateTime(2026, 1, 2, 3, 4, 5, DateTimeKind.Utc));
        var made = ((JsonObject)JsonNode.Parse(File.ReadAllText(temp.File("launcher_profiles.json")))).GetObject("profiles")!.GetObject("cosmiocraft")!;
        Assert.Equal("CosmioCraft", made.GetString("name"));
        Assert.Equal("Crafting_Table", made.GetString("icon"));
        Assert.Equal("2026-01-02T03:04:05.000Z", made.GetString("created"));
        Assert.StartsWith("-Xmx5G -XX:+UnlockExperimentalVMOptions", made.GetString("javaArgs"));
    }

    [Fact]
    public void BothProfilesFilesAreUpdated()
    {
        using var temp = new TempFolder();
        temp.Write("launcher_profiles.json", "{\"profiles\":{}}");
        temp.Write("launcher_profiles_microsoft_store.json", "{\"profiles\":{}}");
        new LauncherProfiles(temp.Path).SetPackProfile("CosmioCraft", "neoforge-1", "x", 4, DateTime.UtcNow);
        foreach (var name in LauncherProfiles.FileNames)
        {
            Assert.Contains("\"cosmiocraft\"", File.ReadAllText(temp.File(name)));
        }
    }

    [Fact]
    public void WhatTheNeoForgeInstallerDidToOtherInstallationsIsUndone()
    {
        using var temp = new TempFolder();
        temp.Write("launcher_profiles.json", Existing);
        var profiles = new LauncherProfiles(temp.Path);
        var before = profiles.Snapshot();

        // What the installer does: it repoints one installation and adds its own.
        var root = (JsonObject)JsonNode.Parse(File.ReadAllText(temp.File("launcher_profiles.json")));
        root.GetObject("profiles")!.GetObject("abc123")!.Set("lastVersionId", "neoforge-21.1.267");
        root.GetObject("profiles")!.Set("NeoForge", new JsonObject().Set("name", "NeoForge").Set("lastVersionId", "neoforge-21.1.267"));
        root.GetObject("profiles")!.Set("Other", new JsonObject().Set("name", "Other").Set("lastVersionId", "fabric-1"));
        File.WriteAllText(temp.File("launcher_profiles.json"), root.ToJson());

        profiles.RevertOthers(before, "neoforge-21.1.267");
        var after = ((JsonObject)JsonNode.Parse(File.ReadAllText(temp.File("launcher_profiles.json")))).GetObject("profiles")!;
        Assert.Equal("1.21.1", after.GetObject("abc123")!.GetString("lastVersionId"));
        Assert.Null(after["NeoForge"]);
        Assert.NotNull(after["Other"]);
        Assert.NotNull(after["CosmioCraft"]);
    }

    [Fact]
    public void BackupsKeepTheFirstOriginal()
    {
        using var temp = new TempFolder();
        temp.Write("launcher_profiles.json", "{\"profiles\":{},\"n\":1}");
        var game = temp.File("game");
        var profiles = new LauncherProfiles(temp.Path);
        var backups = profiles.Backup(game);
        temp.Write("launcher_profiles.json", "{\"profiles\":{},\"n\":2}");
        profiles.Backup(game);
        Assert.Contains("\"n\":1", File.ReadAllText(Path.Combine(backups, "launcher_profiles-original.json")));
        Assert.Contains("\"n\":2", File.ReadAllText(Path.Combine(backups, "launcher_profiles-previous.json")));
    }

    [Fact]
    public void ADamagedFileIsLeftAlone()
    {
        using var temp = new TempFolder();
        var path = temp.Write("launcher_profiles.json", "{\"profiles\":{,}");
        var profiles = new LauncherProfiles(temp.Path);
        Assert.Throws<LauncherFileException>(() => profiles.SetPackProfile("CosmioCraft", "neoforge-1", "x", 4, DateTime.UtcNow));
        Assert.Equal("{\"profiles\":{,}", File.ReadAllText(path));
    }

    [Fact]
    public void RemovesThePacksInstallation()
    {
        using var temp = new TempFolder();
        temp.Write("launcher_profiles.json", Existing);
        var profiles = new LauncherProfiles(temp.Path);
        Assert.True(profiles.RemovePackProfile());
        Assert.False(profiles.RemovePackProfile());
        Assert.Contains("abc123", File.ReadAllText(temp.File("launcher_profiles.json")));
    }

    [Fact]
    public void KeepsCrlfFiles()
    {
        using var temp = new TempFolder();
        temp.Write("launcher_profiles.json", Existing.Replace("\n", "\r\n"));
        new LauncherProfiles(temp.Path).SetPackProfile("CosmioCraft", "neoforge-1", "x", 4, DateTime.UtcNow);
        var text = File.ReadAllText(temp.File("launcher_profiles.json"));
        Assert.Contains("\r\n", text);
        Assert.DoesNotContain("\r\r", text);
        Assert.Equal(text.Split('\n').Length - 1, text.Split(new[] { "\r\n" }, StringSplitOptions.None).Length - 1);
    }
}

public class GameFoldersTests
{
    private static string Options(int markers) =>
        "version:3955\n" + string.Join("\n", GameFolders.PackMarkers.Take(markers).Select(m => m + "x:key.keyboard.unknown")) + "\n";

    [Fact]
    public void APackFolderHasFourMarkers()
    {
        using var temp = new TempFolder();
        temp.Write(Path.Combine("a", "options.txt"), Options(4));
        temp.Write(Path.Combine("b", "options.txt"), Options(3));
        Assert.True(GameFolders.LooksLikePackFolder(temp.File("a")));
        Assert.False(GameFolders.LooksLikePackFolder(temp.File("b")));
        Assert.False(GameFolders.LooksLikePackFolder(temp.File("c")));
    }

    [Fact]
    public void FindsFoldersWhereThePackWasPlayed()
    {
        using var temp = new TempFolder();
        var mc = temp.File(".minecraft");
        temp.Write(Path.Combine(".minecraft", "instances", "CosmioCraft", "options.txt"), Options(7));
        temp.Write(Path.Combine("elsewhere", "options.txt"), Options(5));
        temp.Write(Path.Combine("unrelated", "options.txt"), Options(1));
        var elsewhere = temp.File("elsewhere").Replace("\\", "\\\\");
        var unrelated = temp.File("unrelated").Replace("\\", "\\\\");
        temp.Write(Path.Combine(".minecraft", "launcher_profiles.json"), "{\"profiles\":{\"a\":{\"gameDir\":\"" + elsewhere + "\"},\"b\":{\"gameDir\":\"" + unrelated + "\"},\"c\":{}}}");
        var found = GameFolders.FindPlayedFolders(mc);
        Assert.Contains(GameFolders.PackInstance(mc), found);
        Assert.Contains(temp.File("elsewhere"), found);
        Assert.DoesNotContain(temp.File("unrelated"), found);
    }

    [Theory]
    [InlineData(@"C:\Games\Pack\mods", @"C:\Games\Pack")]
    [InlineData(@"C:\Games\Pack\", @"C:\Games\Pack")]
    [InlineData(@"""C:\Games\Pack""", @"C:\Games\Pack")]
    [InlineData(@"D:\", @"D:\")]
    public void NormalizesFolders(string input, string expected)
    {
        Assert.Equal(expected, GameFolders.Normalize(input));
    }

    [Fact]
    public void ReadsNeoForgeFromAPrismInstance()
    {
        using var temp = new TempFolder();
        temp.Write(Path.Combine("inst", "mmc-pack.json"), "{\"components\":[{\"uid\":\"net.minecraft\",\"version\":\"1.21.1\"},{\"uid\":\"net.neoforged\",\"version\":\"21.1.267\"}]}");
        temp.Write(Path.Combine("plain", "mmc-pack.json"), "{\"components\":[{\"uid\":\"net.minecraft\"}]}");
        Assert.Equal("21.1.267", GameFolders.NeoForgeOfMmcInstance(temp.File(Path.Combine("inst", "minecraft"))));
        Assert.Equal(string.Empty, GameFolders.NeoForgeOfMmcInstance(temp.File(Path.Combine("plain", ".minecraft"))));
        Assert.Null(GameFolders.NeoForgeOfMmcInstance(temp.File(Path.Combine("none", "minecraft"))));
    }
}

public class JavaTests
{
    [Theory]
    [InlineData("21.0.5", 21)]
    [InlineData("1.8.0_392", 8)]
    [InlineData("17-ea", 17)]
    [InlineData("21", 21)]
    [InlineData("x", null)]
    public void ParsesVersions(string text, int? major)
    {
        Assert.Equal(major, JavaFinder.ParseMajor(text));
    }

    [Fact]
    public void ReadsTheReleaseFileAndLauncherRuntimeNames()
    {
        using var temp = new TempFolder();
        temp.Write(Path.Combine("jdk", "bin", "java.exe"), string.Empty);
        temp.Write(Path.Combine("jdk", "release"), "IMPLEMENTOR=\"Eclipse Adoptium\"\nJAVA_VERSION=\"21.0.5\"\n");
        temp.Write(Path.Combine("runtime", "java-runtime-delta", "windows-x64", "java-runtime-delta", "bin", "java.exe"), string.Empty);
        temp.Write(Path.Combine("runtime", "java-runtime-gamma", "windows-x64", "java-runtime-gamma", "bin", "java.exe"), string.Empty);
        Assert.Equal(21, JavaFinder.ReadMajor(temp.File("jdk")));

        var homes = JavaFinder.FindHomes(temp.File("runtime"), 5).ToList();
        Assert.Equal(2, homes.Count);
        Assert.Equal(new int?[] { 21, 17 }, homes.Select(JavaFinder.ReadMajor));
    }
}

public class PlatformTests
{
    [Theory]
    [InlineData("plain", "plain")]
    [InlineData("", "\"\"")]
    [InlineData("a b", "\"a b\"")]
    [InlineData(@"C:\Users\A B\.minecraft\", @"""C:\Users\A B\.minecraft\\""")]
    [InlineData("say \"hi\"", @"""say \""hi\""""")]
    [InlineData(@"a\\""b", @"""a\\\\\""b""")]
    public void QuotesArguments(string argument, string expected)
    {
        Assert.Equal(expected, SystemInfo.QuoteArgument(argument));
    }

    [Fact]
    public void IsInsideComparesWholeFolderNames()
    {
        Assert.True(SystemInfo.IsInside(@"C:\a\b\c.txt", @"C:\a\b"));
        Assert.True(SystemInfo.IsInside(@"C:\A\B", @"c:\a\b\"));
        Assert.False(SystemInfo.IsInside(@"C:\a\bc\d", @"C:\a\b"));
    }

    [Fact]
    public void ZipEntriesCantEscapeTheirFolder()
    {
        using var temp = new TempFolder();
        var good = temp.File("good.zip");
        using (var zip = ZipFile.Open(good, ZipArchiveMode.Create))
        {
            zip.CreateEntry("jdk/");
            using var w = new StreamWriter(zip.CreateEntry("jdk/bin/java.exe").Open());
            w.Write("x");
        }

        SafeZip.ExtractAll(good, temp.File("out"));
        Assert.True(File.Exists(temp.File(Path.Combine("out", "jdk", "bin", "java.exe"))));

        var bad = temp.File("bad.zip");
        using (var zip = ZipFile.Open(bad, ZipArchiveMode.Create)) zip.CreateEntry("../escape.txt");
        Assert.Throws<InvalidDataException>(() => SafeZip.ExtractAll(bad, temp.File("out2")));
        Assert.False(File.Exists(temp.File("escape.txt")));
    }

    [Fact]
    public void TheRestartManagerSeesAnOpenFile()
    {
        using var temp = new TempFolder();
        var path = temp.Write(Path.Combine("logs", "latest.log"), "x");
        Assert.Empty(RestartManager.WhoHasOpen(new[] { path })!);
        using (new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
        {
            var holders = RestartManager.WhoHasOpen(new[] { path })!;
            Assert.Contains(holders, h => h.Id == System.Diagnostics.Process.GetCurrentProcess().Id);

            // The app's own handles never count as the game.
            Assert.Empty(Detection.GameUsing(temp.Path));
        }
    }

    [Fact]
    public void AModJarTheGameHoldsIsSeenThoughItCouldBeReplaced()
    {
        // NeoForge 1.21.1 keeps each mod jar open through Java's zip file system, which on Windows shares it for
        // delete too: the jar could be replaced while the game runs, so the app can't count on a failing move.
        // Both of the app's checks must still see the open jar.
        using var temp = new TempFolder();
        var jar = temp.Write(Path.Combine("mods", "a.jar"), "x");
        using (new FileStream(jar, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
        {
            var holders = RestartManager.WhoHasOpen(new[] { jar })!;
            Assert.Contains(holders, h => h.Id == System.Diagnostics.Process.GetCurrentProcess().Id);

            // The other check: an open with no sharing fails.
            Assert.Throws<IOException>(() => new FileStream(jar, FileMode.Open, FileAccess.Read, FileShare.None).Dispose());
        }
    }

    [Fact]
    public void AGameTheRestartManagerCantSeeIsStillFound()
    {
        // With the Microsoft Store launcher, Windows lists no process for the game's files, though the game holds
        // them (seen with package 2.6.2.0). The Restart Manager answering "nobody" or not answering must not be
        // taken as "the game is closed".
        using var temp = new TempFolder();
        var jar = temp.Write(Path.Combine("mods", "a.jar"), "x");
        temp.Write(Path.Combine("logs", "latest.log"), "x");
        IReadOnlyList<(int Id, string Name)>? Nobody(IReadOnlyCollection<string> files) => Array.Empty<(int Id, string Name)>();
        IReadOnlyList<(int Id, string Name)>? NoAnswer(IReadOnlyCollection<string> files) => null;

        Assert.Empty(Detection.GameUsing(temp.Path, Nobody));
        Assert.Empty(Detection.GameUsing(temp.Path, NoAnswer));
        using (new FileStream(jar, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
        {
            Assert.Equal(new[] { "Minecraft" }, Detection.GameUsing(temp.Path, Nobody));
            Assert.Equal(new[] { "Minecraft" }, Detection.GameUsing(temp.Path, NoAnswer));
        }

        // Closed again: nothing holds the files.
        Assert.Empty(Detection.GameUsing(temp.Path, Nobody));
    }

    [Fact]
    public void MemoryIsKnown()
    {
        Assert.True(SystemInfo.TotalMemoryBytes() > 1UL << 30);
    }

    [Fact]
    public void NeoForgePaths()
    {
        using var temp = new TempFolder();
        Assert.False(NeoForgeInstaller.IsInstalled(temp.Path, "21.1.267"));
        temp.Write(Path.Combine("versions", "neoforge-21.1.267", "neoforge-21.1.267.json"), "{}");
        Assert.False(NeoForgeInstaller.IsInstalled(temp.Path, "21.1.267"));
        temp.Write(Path.Combine("libraries", "net", "neoforged", "neoforge", "21.1.267", "neoforge-21.1.267-client.jar"), "x");
        Assert.True(NeoForgeInstaller.IsInstalled(temp.Path, "21.1.267"));
    }
}
