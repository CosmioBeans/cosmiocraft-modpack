using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using CosmioCraft.Defaults;
using CosmioCraft.Install;
using CosmioCraft.Pack;
using Xunit;

namespace CosmioCraft.Tests;

public class PackDefaultsTests
{
    private static readonly PackData Pack = PackData.FromTexts(Fixtures.PackTexts());

    private static string Options(TempFolder temp) => File.ReadAllText(temp.File("options.txt"));

    [Fact]
    public void AFreshFolderGetsEveryKeyAndSetting()
    {
        using var temp = new TempFolder();
        var report = PackDefaults.Apply(temp.Path, Pack, resetKeys: false, stamp: "2026-12-05_10-00-00");
        Assert.Equal(Pack.Keybinds.Keys.Count, report.KeysChanged);
        Assert.Equal(0, report.KeysMissingAfter);
        Assert.StartsWith("version:" + Pack.Keybinds.OptionsVersion + "\n", Options(temp));
        foreach (var setting in Pack.Settings.Client)
        {
            var lines = File.ReadAllLines(temp.File(setting.File.Replace('/', '\\'))).ToList();
            Assert.Equal(setting.Value, Text.Toml.GetValue(lines, setting.Section, setting.Key));
        }

        var state = InstallerState.Load(temp.Path)!;
        Assert.Equal(Pack.Keybinds.Keys.Count, state.DefaultKeys.Count);
        Assert.False(state.HasModList);

        // A second run changes nothing and copies nothing.
        var again = PackDefaults.Apply(temp.Path, Pack, resetKeys: false, stamp: "2026-12-05_10-00-01");
        Assert.Equal(0, again.KeysChanged);
        Assert.Equal(Pack.Keybinds.Keys.Count, again.KeysSame);
        Assert.Empty(again.SettingsApplied);
        Assert.Null(again.BackupFolder);
    }

    [Fact]
    public void APlayersOwnKeyIsKeptUntilReset()
    {
        using var temp = new TempFolder();
        PackDefaults.Apply(temp.Path, Pack, resetKeys: false, stamp: "s1");
        var key = Pack.Keybinds.Keys.First(k => k.Key != "key.keyboard.f7");
        var text = Options(temp).Replace("key_" + key.Name + ":" + PackDefaults.KeyValue(key) + "\n", "key_" + key.Name + ":key.keyboard.f7\n");
        File.WriteAllText(temp.File("options.txt"), text);

        var kept = PackDefaults.Apply(temp.Path, Pack, resetKeys: false, stamp: "s2");
        Assert.Contains(key.Label, kept.KeptKeys);
        Assert.Contains("key_" + key.Name + ":key.keyboard.f7\n", Options(temp));

        var reset = PackDefaults.Apply(temp.Path, Pack, resetKeys: true, stamp: "s3");
        Assert.Equal(1, reset.KeysChanged);
        Assert.Contains("key_" + key.Name + ":" + PackDefaults.KeyValue(key) + "\n", Options(temp));
        Assert.True(File.Exists(temp.File(Path.Combine("backups", "options-s3.txt"))));
    }

    [Fact]
    public void AKeyStillAtThePacksOldValueFollowsTheNewLayout()
    {
        using var temp = new TempFolder();
        PackDefaults.Apply(temp.Path, Pack, resetKeys: false, stamp: "s1");
        var key = Pack.Keybinds.Keys[0];

        // Pretend the last layout had this key on F8 and the player never touched it.
        var state = InstallerState.Load(temp.Path)!;
        var keys = state.DefaultKeys.ToDictionary(p => p.Key, p => p.Value);
        keys[key.Name] = "key.keyboard.f8";
        state.SetDefaults(keys, state.DefaultSettings);
        state.Save(temp.Path);
        File.WriteAllText(temp.File("options.txt"), Options(temp).Replace("key_" + key.Name + ":" + PackDefaults.KeyValue(key) + "\n", "key_" + key.Name + ":key.keyboard.f8:NONE\n"));

        var report = PackDefaults.Apply(temp.Path, Pack, resetKeys: false, stamp: "s2");
        Assert.Equal(1, report.KeysChanged);
        Assert.Empty(report.KeptKeys);
    }

    [Fact]
    public void APlayersOwnSettingIsKept()
    {
        var setting = Pack.Settings.Client.First();
        using var temp = new TempFolder();
        PackDefaults.Apply(temp.Path, Pack, resetKeys: false, stamp: "s1");
        var path = temp.File(setting.File.Replace('/', '\\'));
        var lines = File.ReadAllLines(path).ToList();
        Text.Toml.SetValue(lines, setting.Section, setting.Key, "something_else");
        File.WriteAllLines(path, lines);

        var report = PackDefaults.Apply(temp.Path, Pack, resetKeys: true, stamp: "s2");
        Assert.Empty(report.SettingsApplied);
        Assert.Equal("something_else", Text.Toml.GetValue(File.ReadAllLines(path).ToList(), setting.Section, setting.Key));
    }

    [Fact]
    public void AnExistingSettingsFileIsBackedUpBeforeItChanges()
    {
        var setting = Pack.Settings.Client.First();
        using var temp = new TempFolder();
        temp.Write(setting.File.Replace('/', '\\'), "[" + setting.Section + "]\n\t" + setting.Key + " = original\n");
        var report = PackDefaults.Apply(temp.Path, Pack, resetKeys: false, stamp: "s1");
        Assert.Contains(setting.Why, report.SettingsApplied);
        var copy = temp.File(Path.Combine("backups", "settings-s1", setting.File.Replace('/', '\\')));
        Assert.Contains("= original", File.ReadAllText(copy));
    }

    [Fact]
    public void ClashesIgnoreMenuKeysUnboundKeysAndSharedKeys()
    {
        var clashes = PackDefaults.FindClashes(new[]
        {
            "key_key.a:key.keyboard.g",
            "key_key.b:key.keyboard.g:NONE",
            "key_key.jei.showRecipe:key.keyboard.r",
            "key_key.c:key.keyboard.r",
            "key_key.d:key.keyboard.unknown",
            "key_key.e:key.keyboard.unknown",
            "key_key.f:key.keyboard.space",
            "key_key.g:key.keyboard.space",
            "key_key.h:key.keyboard.z:ALT",
            "key_key.i:key.keyboard.z:ALT",
            "key_key.j:key.keyboard.z",
            "soundCategory_master:1.0",
        });
        Assert.Equal(2, clashes.Count);
        Assert.Equal("g", clashes[0].Key);
        Assert.Equal(new[] { "key.a", "key.b" }, clashes[0].Names);
        Assert.Equal("z:ALT", clashes[1].Key);
    }

    [Fact]
    public void ThePacksLayoutHasNoClashes()
    {
        var lines = Pack.Keybinds.Keys.Select(k => "key_" + k.Name + ":" + PackDefaults.KeyValue(k)).ToList();
        Assert.Empty(PackDefaults.FindClashes(lines));
    }

    [Fact]
    public void TheClashRulesMatchThePowerShellMenus()
    {
        var script = File.ReadAllText(Path.Combine(Fixtures.Folder, "client", "Set-PackDefaults.ps1"));
        var notClashes = Regex.Match(script, @"^\$NotClashes\s*=\s*'((?:[^']|'')*)'[ \t]*\r?$", RegexOptions.Multiline);
        var shared = Regex.Match(script, @"^\$SharedKeys\s*=\s*@\(([^)]*)\)[ \t]*\r?$", RegexOptions.Multiline);
        Assert.True(notClashes.Success && shared.Success);
        Assert.Equal(PackDefaults.NotClashesPattern, notClashes.Groups[1].Value.Replace("''", "'"));
        var sharedKeys = Regex.Matches(shared.Groups[1].Value, "'([^']*)'").Cast<Match>().Select(m => m.Groups[1].Value);
        Assert.Equal(PackDefaults.SharedKeys, sharedKeys);
    }
}
