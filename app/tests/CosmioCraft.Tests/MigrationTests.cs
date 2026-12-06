using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using CosmioCraft.Game;
using CosmioCraft.Install;
using CosmioCraft.Migration;
using CosmioCraft.Pack;
using CosmioCraft.Settings;
using CosmioCraft.Uninstall;
using Xunit;

namespace CosmioCraft.Tests;

public class TakeOverTests
{
    private static string Markers => string.Join("\n", GameFolders.PackMarkers.Select(m => m + "x:key.keyboard.unknown")) + "\n";

    [Fact]
    public void TheOldMenusStateComesBeforeTheLauncherAndTheScan()
    {
        using var temp = new TempFolder();
        var mc = temp.File(".minecraft");
        var chosen = temp.File("chosen");
        temp.Write(Path.Combine("chosen", "options.txt"), Markers);
        temp.Write(Path.Combine(".minecraft", "instances", "CosmioCraft", "options.txt"), Markers);
        var state = temp.Write("state.json", "{\"launcher\":\"sklauncher\",\"gameDir\":\"" + chosen.Replace("\\", "\\\\") + "\"}");

        var found = TakeOver.Find(mc, null, state);
        Assert.Equal(chosen, found.GameDir);
        Assert.Equal(LauncherKind.SKlauncher, found.Launcher);
        Assert.Contains("state.json", found.FoundBy);
    }

    [Fact]
    public void TheLauncherInstallationsFolderIsUsedNext()
    {
        using var temp = new TempFolder();
        var mc = temp.File(".minecraft");
        temp.Write(Path.Combine("pf", "cosmiocraft-installer.json"), "{\"pack\":\"CosmioCraft\",\"version\":\"1.0.1\",\"launcher\":\"official\",\"installed\":[\"a.jar\"]}");
        temp.Write(Path.Combine(".minecraft", "launcher_profiles.json"), "{\"profiles\":{\"CosmioCraft\":{\"gameDir\":\"" + temp.File("pf").Replace("\\", "\\\\") + "\"}}}");
        var found = TakeOver.Find(mc, null, temp.File("no-state.json"));
        Assert.Equal(temp.File("pf"), found.GameDir);
        Assert.Equal("1.0.1", found.PackVersion);
        Assert.Equal(LauncherKind.Official, found.Launcher);
    }

    [Fact]
    public void TheDefaultFolderMeansTheMinecraftLauncherAndAnythingElseIsAnotherLauncher()
    {
        using var temp = new TempFolder();
        var mc = temp.File(".minecraft");
        temp.Write(Path.Combine(".minecraft", "instances", "CosmioCraft", "options.txt"), Markers);
        var found = TakeOver.Find(mc, null, temp.File("none.json"));
        Assert.Equal(GameFolders.PackInstance(mc), found.GameDir);
        Assert.Equal(LauncherKind.Official, found.Launcher);

        Assert.Equal(LauncherKind.Other, TakeOver.GuessLauncher(temp.File("prism"), mc, null));
    }

    [Fact]
    public void NothingFoundMeansAFreshInstall()
    {
        using var temp = new TempFolder();
        var found = TakeOver.Find(temp.File(".minecraft"), temp.File("gone"), temp.File("none.json"));
        Assert.False(found.Found);
    }

    [Fact]
    public void TheOldMenuStateIsImportedThenRemoved()
    {
        using var temp = new TempFolder();
        var state = temp.Write("state.json", "{\"launcher\":\"other\",\"gameDir\":\"D:\\\\Games\\\\pack\",\"minecraftDir\":\"x\"}");
        var settings = AppSettings.Load(temp.File("settings.json"));
        Assert.True(settings.ImportOldMenuState(state));
        Assert.False(File.Exists(state));
        var again = AppSettings.Load(temp.File("settings.json"));
        Assert.Equal(LauncherKind.Other, again.Launcher);
        Assert.Equal(@"D:\Games\pack", again.GameDir);
        Assert.False(again.ImportOldMenuState(state));
    }
}

public class KeepListTests
{
    [Fact]
    public void ACleanReinstallBringsThePlayersThingsBack()
    {
        var pack = PackData.FromTexts(Fixtures.PackTexts());
        using var temp = new TempFolder();
        var game = temp.File("CosmioCraft");
        temp.Write(Path.Combine("CosmioCraft", "saves", "World 1", "level.dat"), "w");
        temp.Write(Path.Combine("CosmioCraft", "servers.dat"), "s");
        temp.Write(Path.Combine("CosmioCraft", "config", "jei", "world", "x.ini"), "j");
        // Where JEI 19, Xaero's maps and Emotecraft keep the player's settings (seen on a real install).
        temp.Write(Path.Combine("CosmioCraft", "config", "jei", "client", "default", "jei-client.ini"), "c");
        temp.Write(Path.Combine("CosmioCraft", "config", "xaero", "minimap", "client.cfg"), "m");
        temp.Write(Path.Combine("CosmioCraft", "config", "xaerohud.txt"), "h");
        temp.Write(Path.Combine("CosmioCraft", "config", "emotecraft_emote_map.json"), "e");
        temp.Write(Path.Combine("CosmioCraft", "config", "pack-owned.toml"), "p");
        temp.Write(Path.Combine("CosmioCraft", "mods", "junk.jar"), "junk");
        Directory.CreateDirectory(Path.Combine(game, "screenshots"));
        PackDefaults(game, pack);

        var key = pack.Keybinds.Keys.First(k => k.Key != "key.keyboard.f9");
        var options = Path.Combine(game, "options.txt");
        File.WriteAllText(options, File.ReadAllText(options).Replace("key_" + key.Name + ":" + Defaults.PackDefaults.KeyValue(key) + "\n", "key_" + key.Name + ":key.keyboard.f9\n"));

        var old = KeepList.MoveAside(game, new DateTime(2026, 12, 5, 14, 30, 0));
        Assert.Equal(temp.File("CosmioCraft (before reinstall 2026-12-05 14-30)"), old);
        Assert.False(Directory.Exists(game));

        // What a fresh install leaves: the pack's mods and a record with no key history.
        temp.Write(Path.Combine("CosmioCraft", "mods", "pack.jar"), "p");
        temp.Write(Path.Combine("CosmioCraft", InstallerState.FileName), "{\"pack\":\"CosmioCraft\",\"installed\":[\"pack.jar\"]}");
        var copied = KeepList.RestoreAfterReinstall(old, game, pack, "s2");

        Assert.Contains("saves", copied);
        Assert.Contains("config/jei/world", copied);
        Assert.DoesNotContain("screenshots", copied);
        Assert.True(File.Exists(Path.Combine(game, "saves", "World 1", "level.dat")));
        Assert.True(File.Exists(Path.Combine(game, "config", "jei", "client", "default", "jei-client.ini")));
        Assert.True(File.Exists(Path.Combine(game, "config", "xaero", "minimap", "client.cfg")));
        Assert.True(File.Exists(Path.Combine(game, "config", "xaerohud.txt")));
        Assert.True(File.Exists(Path.Combine(game, "config", "emotecraft_emote_map.json")));
        Assert.False(File.Exists(Path.Combine(game, "config", "pack-owned.toml")));
        Assert.False(File.Exists(Path.Combine(game, "mods", "junk.jar")));
        Assert.Contains("key_" + key.Name + ":key.keyboard.f9\n", File.ReadAllText(Path.Combine(game, "options.txt")));
        Assert.Equal(new[] { "pack.jar" }, InstallerState.Load(game)!.Installed);
    }

    [Fact]
    public void FreePathsDontClash()
    {
        using var temp = new TempFolder();
        Directory.CreateDirectory(temp.File("saves"));
        temp.Write("servers.dat", "x");
        Assert.Equal(temp.File("saves (2)"), KeepList.FreePath(temp.Path, "saves"));
        Assert.Equal(temp.File("servers (2).dat"), KeepList.FreePath(temp.Path, "servers.dat"));
        Assert.Equal(temp.File("new"), KeepList.FreePath(temp.Path, "new"));
    }

    private static void PackDefaults(string game, PackData pack) => Defaults.PackDefaults.Apply(game, pack, resetKeys: false, stamp: "s1");
}

public class LeftoversTests
{
    [Fact]
    public void FindsWhatOldInstallsLeftBehind()
    {
        using var temp = new TempFolder();
        temp.Write(Path.Combine("Downloads", "CosmioCraft-1.0.2.zip"), "zip");
        temp.Write(Path.Combine("Downloads", "CosmioCraft-1.0.1", "CosmioCraft", "client", "CosmioCraft.ps1"), "ps");
        temp.Write(Path.Combine("Downloads", "CosmioCraft for your friend", "Reinstalar-CosmioCraft.ps1"), "ps");
        temp.Write(Path.Combine("Downloads", "CosmioCraft for your friend", "Instrucciones.txt"), "txt");
        temp.Write(Path.Combine("Downloads", "unrelated.zip"), "zip");
        temp.Write(Path.Combine("Desktop", "Install-CosmioCraft.ps1"), "ps");
        temp.Write(Path.Combine("Documents", "CosmioCraft (kept)", "saves", "w", "level.dat"), "keep me");
        temp.Write(Path.Combine("Temp", "cosmiocraft-install-1a2b3c4d", "x.jar"), "jar");
        temp.Write(Path.Combine("Temp", "neoforge_installer123", "x"), "x");
        temp.Write(Path.Combine("Temp", "other", "x"), "x");
        temp.Write(Path.Combine("Programs", "CosmioCraft", "client", "CosmioCraft.ps1"), "ps");
        temp.Write(Path.Combine("Programs", "CosmioCraft", "CosmioCraft.exe"), "app");
        temp.Write(Path.Combine("Programs", "CosmioCraft.old-2026", "client", "x.ps1"), "ps");
        temp.Write(Path.Combine(".minecraft", "launcher_profiles.json"),
            "{\"profiles\":{\"NeoForge\":{\"name\":\"NeoForge\",\"lastVersionId\":\"neoforge-21.1.267\"},\"cosmiocraft\":{\"lastVersionId\":\"neoforge-21.1.267\"},\"vanilla\":{\"lastVersionId\":\"1.21.1\"}}}");
        var markers = string.Join("\n", GameFolders.PackMarkers.Select(m => m + "x:key.keyboard.unknown")) + "\n";
        var current = temp.File(Path.Combine(".minecraft", "instances", "CosmioCraft"));
        temp.Write(Path.Combine(".minecraft", "instances", "CosmioCraft", "options.txt"), markers);
        temp.Write(Path.Combine(".minecraft", "instances", "Old pack copy", "options.txt"), markers);
        temp.Write(Path.Combine(".minecraft", "instances", "Old pack copy", "saves", "A", "level.dat"), "w");

        var places = new LeftoverPlaces
        {
            UserFolders = new[] { temp.File("Downloads"), temp.File("Desktop"), temp.File("Documents") },
            Temp = temp.File("Temp"),
            AppFolder = temp.File(Path.Combine("Programs", "CosmioCraft")),
            MinecraftDir = temp.File(".minecraft"),
        };
        var found = Leftovers.Scan(places, current, "neoforge-21.1.267");
        string Rel(Leftover l) => l.Path.Substring(temp.Path.Length + 1);

        Assert.Equal(
            new[]
            {
                @"Downloads\CosmioCraft-1.0.2.zip", @"Downloads\CosmioCraft-1.0.1", @"Downloads\CosmioCraft for your friend\Reinstalar-CosmioCraft.ps1",
                @"Desktop\Install-CosmioCraft.ps1", @"Temp\cosmiocraft-install-1a2b3c4d", @"Temp\neoforge_installer123",
                @"Programs\CosmioCraft\client", @"Programs\CosmioCraft.old-2026",
            },
            found.Where(l => l.Kind != LeftoverKind.NeoForgeProfile && l.Kind != LeftoverKind.OtherGameFolder).Select(Rel));
        var profile = Assert.Single(found, l => l.Kind == LeftoverKind.NeoForgeProfile);
        Assert.Equal("NeoForge", profile.ProfileKey);
        var other = Assert.Single(found, l => l.Kind == LeftoverKind.OtherGameFolder);
        Assert.False(other.TickedByDefault);
        Assert.Equal(1, other.Worlds);
        Assert.Equal(3, found.First().Size);

        Assert.True(Leftovers.Remove(profile, _ => throw new InvalidOperationException()));
        Assert.DoesNotContain("\"NeoForge\"", File.ReadAllText(temp.File(Path.Combine(".minecraft", "launcher_profiles.json"))));

        var recycled = new List<string>();
        Assert.True(Leftovers.Remove(found[0], p => { recycled.Add(p); return true; }));
        Assert.Equal(new[] { found[0].Path }, recycled);
    }
}

public class UninstallerTests
{
    [Fact]
    public void TheAppsOwnFolderGoesToTheRecycleBinAfterThePlayersThingsAreKept()
    {
        using var temp = new TempFolder();
        var mc = temp.File(".minecraft");
        var game = GameFolders.PackInstance(mc);
        temp.Write(Path.Combine(".minecraft", "launcher_profiles.json"), "{\"profiles\":{\"cosmiocraft\":{},\"mine\":{}}}");
        temp.Write(Path.Combine(".minecraft", "instances", "CosmioCraft", "saves", "W", "level.dat"), "w");
        temp.Write(Path.Combine(".minecraft", "instances", "CosmioCraft", "mods", "a.jar"), "a");
        var recycled = new List<string>();

        var result = Uninstaller.Run(mc, game, new UninstallChoices { RemoveLauncherInstallation = true, RemoveGameFolder = true }, temp.File("kept"), p =>
        {
            recycled.Add(p);
            return true;
        });

        Assert.True(result.RemovedInstallation);
        Assert.DoesNotContain("cosmiocraft", File.ReadAllText(Path.Combine(mc, "launcher_profiles.json")));
        Assert.Equal(new[] { "saves" }, result.Kept);
        Assert.True(File.Exists(temp.File(Path.Combine("kept", "saves", "W", "level.dat"))));
        Assert.True(File.Exists(temp.File(Path.Combine("kept", "launcher_profiles.json-before-uninstall"))));
        Assert.Equal(new[] { game }, recycled);
        Assert.True(result.GameFolderRemoved);
    }

    [Fact]
    public void AnotherLaunchersInstanceLosesOnlyThePacksMods()
    {
        using var temp = new TempFolder();
        var game = temp.File("prism");
        temp.Write(Path.Combine("prism", InstallerState.FileName), "{\"installed\":[\"a.jar\",\"b.jar\"]}");
        temp.Write(Path.Combine("prism", "mods", "a.jar"), "a");
        temp.Write(Path.Combine("prism", "mods", "b.jar"), "b");
        temp.Write(Path.Combine("prism", "mods", "mine.jar"), "m");
        string? recycled = null;

        var result = Uninstaller.Run(temp.File(".minecraft"), game, new UninstallChoices { RemovePackMods = true }, temp.File("kept"), p =>
        {
            recycled = p;
            return true;
        });

        Assert.Equal(2, result.ModsRemoved);
        Assert.Equal(new[] { "mine.jar" }, Directory.GetFiles(Path.Combine(game, "mods")).Select(Path.GetFileName));
        Assert.Equal(Path.Combine(game, "CosmioCraft mods (uninstalled)"), recycled);
        Assert.True(File.Exists(Path.Combine(recycled!, "a.jar")));
        Assert.True(File.Exists(Path.Combine(recycled!, InstallerState.FileName)));
    }
}
