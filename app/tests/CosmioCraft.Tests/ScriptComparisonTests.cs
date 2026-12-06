using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Defaults;
using CosmioCraft.Install;
using CosmioCraft.Net;
using CosmioCraft.Pack;
using Xunit;

namespace CosmioCraft.Tests;

/// <summary>
/// Plan section 9: the app must set keys and settings exactly as the PowerShell menu's Set-PackDefaults.ps1 does,
/// because players' game folders and records were made by it. Both run on copies of the same stand-in game folder,
/// and the results are compared: options.txt and the TOML files byte for byte, the records, the counts and the clashes.
/// The fixtures stay clear of the script's TOML bugs that the app fixes (plan section 11, item 14): inline comments,
/// [[array]] headers and top-level keys in a file with sections.
/// </summary>
public class ScriptComparisonTests
{
    // Every TOML path both handle: a file that isn't there, a value the pack set before, a key missing from its
    // section, a section the file doesn't have, the player's own value, and a value with no record.
    private const string TestSettings =
        "{\n" +
        "  \"client\": [\n" +
        "    { \"file\": \"config/new.toml\", \"section\": \"client\", \"key\": \"enabled\", \"value\": \"true\", \"why\": \"new file\" },\n" +
        "    { \"file\": \"config/mod.toml\", \"section\": \"general\", \"key\": \"size\", \"value\": \"2\", \"why\": \"pack set it before\" },\n" +
        "    { \"file\": \"config/mod.toml\", \"section\": \"general\", \"key\": \"added\", \"value\": \"\\\"yes\\\"\", \"why\": \"missing key\" },\n" +
        "    { \"file\": \"config/mod.toml\", \"section\": \"client.visual\", \"key\": \"hide\", \"value\": \"true\", \"why\": \"missing section\" },\n" +
        "    { \"file\": \"config/mod.toml\", \"section\": \"general\", \"key\": \"mine\", \"value\": \"10\", \"why\": \"the player's own\" },\n" +
        "    { \"file\": \"config/mod.toml\", \"section\": \"general\", \"key\": \"fresh\", \"value\": \"3\", \"why\": \"no record\" }\n" +
        "  ],\n" +
        "  \"server\": []\n" +
        "}\n";

    private const string ModToml = "# Mod settings\n[general]\n\tsize = 1\n\tmine = 7\n\tfresh = 1\n\n[other]\n\tthing = \"x\"\n";

    [Fact]
    public void AFreshGameFolderGetsTheSameKeysAndSettings()
    {
        using var temp = new TempFolder();
        var texts = Fixtures.PackTexts();
        Directory.CreateDirectory(temp.File("game"));
        Compare(temp, texts, resetKeys: false);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void APlayedGameFolderGetsTheSameKeysAndSettings(bool resetKeys)
    {
        using var temp = new TempFolder();
        var texts = Fixtures.PackTexts();
        texts["settings.json"] = TestSettings;
        var pack = PackData.FromTexts(texts);
        var keys = pack.Keybinds.Keys.Where(k => k.Modifier.Length == 0).ToList();
        var withModifier = pack.Keybinds.Keys.FirstOrDefault(k => k.Modifier.Length > 0);

        var options = new List<string> { "version:3955", "fov:0.5", "lang:es_ar" };
        options.Add("key_" + keys[0].Name + ":" + keys[0].Key);                 // already right
        options.Add("key_" + keys[1].Name + ":key.keyboard.f12");               // changed, no record: set
        options.Add("key_" + keys[2].Name + ":key.keyboard.f11");               // still what the pack set before: set
        options.Add("key_" + keys[3].Name + ":key.keyboard.f10");               // the player's own: kept (unless reset)
        options.Add("key_" + keys[4].Name + ":" + keys[4].Key + ":NONE");       // right, with the game's ":NONE"
        if (withModifier != null) options.Add("key_" + withModifier.Name + ":" + withModifier.Key);
        options.Add("key_key.custom.one:key.keyboard.o");                      // not the pack's, and a clash
        options.Add("key_key.custom.two:key.keyboard.o");
        temp.Write(Path.Combine("game", "options.txt"), string.Join("\r\n", options) + "\r\n");
        temp.Write(Path.Combine("game", "config", "mod.toml"), ModToml);
        temp.Write(
            Path.Combine("game", InstallerState.FileName),
            "{\n  \"pack\": \"CosmioCraft\",\n  \"version\": \"1.0.1\",\n  \"installed\": [\"a.jar\"],\n  \"defaults\": {\n" +
            "    \"keys\": { \"" + keys[2].Name + "\": \"key.keyboard.f11\", \"" + keys[3].Name + "\": \"key.keyboard.f9\" },\n" +
            "    \"settings\": { \"config/mod.toml|general|size\": \"1\", \"config/mod.toml|general|mine\": \"5\" }\n  }\n}\n");

        Compare(temp, texts, resetKeys);

        // Both agree; and what they agree on is right.
        var result = File.ReadAllText(temp.File(Path.Combine("by-app", "options.txt")));
        Assert.Contains("key_" + keys[1].Name + ":" + keys[1].Key + "\r\n", result);
        Assert.Contains("key_" + keys[2].Name + ":" + keys[2].Key + "\r\n", result);
        Assert.Contains("key_" + keys[3].Name + ":" + (resetKeys ? keys[3].Key : "key.keyboard.f10") + "\r\n", result);
        Assert.Contains("key_key.custom.one:key.keyboard.o\r\n", result);
        Assert.StartsWith("version:3955\r\nfov:0.5\r\nlang:es_ar\r\n", result);
        var mod = File.ReadAllText(temp.File(Path.Combine("by-app", "config", "mod.toml")));
        Assert.Contains("\tsize = 2\n", mod);
        Assert.Contains("\tmine = 7\n", mod);
        Assert.Contains("\tfresh = 3\n", mod);
        Assert.Contains("added = \"yes\"\n", mod);
        Assert.Contains("[client.visual]\nhide = true\n", mod);
        Assert.Equal("[client]\nenabled = true\n", File.ReadAllText(temp.File(Path.Combine("by-app", "config", "new.toml"))));
    }

    /// <summary>
    /// The mods plan: Install-Pack.ps1 -DryRun prints what it would keep, download and move aside, and which files it
    /// leaves as the player's. The app's plan for the same folder must say the same, and neither may change a file.
    /// </summary>
    [Theory]
    [InlineData("first install in another launcher's instance")]
    [InlineData("update in the pack's own folder")]
    [InlineData("first install in the pack's own folder")]
    public async Task TheModsPlanIsTheSame(string scenario)
    {
        using var temp = new TempFolder();
        var texts = Fixtures.PackTexts();
        texts["mods.json"] = PlanModsJson();
        var release = MakeRelease(temp, texts);
        var minecraft = temp.File(".minecraft");
        temp.Write(Path.Combine(".minecraft", "launcher_profiles.json"), "{ \"profiles\": {} }\n");
        var own = Path.Combine(minecraft, "instances", "CosmioCraft");

        LauncherKind launcher;
        string game;
        bool allExtras;
        string[] keep, get, move, theirs;
        switch (scenario)
        {
            case "first install in another launcher's instance":
                launcher = LauncherKind.Other;
                game = temp.File("instance");
                allExtras = false;
                Write(game, "mods/alpha.jar", "alpha v1");
                Write(game, "mods/beta.jar", "beta v0");
                Write(game, "mods/someone.jar", "another pack's mod");
                Write(game, "mods/notes.txt", "not a mod");
                (keep, get, move, theirs) = (new[] { "alpha.jar" }, new[] { "beta.jar", "delta.jar" }, new[] { "beta.jar" }, new[] { "someone.jar" });
                break;
            case "update in the pack's own folder":
                launcher = LauncherKind.Official;
                game = own;
                allExtras = true;
                Write(game, "mods/alpha.jar", "alpha v1");
                Write(game, "mods/beta-old.jar", "beta v0");
                Write(game, "mods/gamma.jar", "gamma v1");
                Write(game, "mods/mine.jar", "the player's mod");
                Write(game, InstallerState.FileName, "{ \"pack\": \"CosmioCraft\", \"version\": \"1.0.1\", \"installed\": [\"alpha.jar\", \"beta-old.jar\", \"gamma.jar\"], \"extras\": [\"gamma\"], \"extras_offered\": [\"gamma\"] }");
                (keep, get, move, theirs) = (new[] { "alpha.jar", "gamma.jar" }, new[] { "beta.jar", "delta.jar" }, new[] { "beta-old.jar" }, new[] { "mine.jar" });
                break;
            default:
                launcher = LauncherKind.Official;
                game = own;
                allExtras = false;
                Write(game, "mods/alpha.jar", "alpha v1");
                Write(game, "mods/old.jar", "left from before");
                (keep, get, move, theirs) = (new[] { "alpha.jar" }, new[] { "beta.jar", "delta.jar" }, new[] { "old.jar" }, Array.Empty<string>());
                break;
        }

        var before = Snapshot(temp.Path);
        var args = launcher == LauncherKind.Other
            ? $"-Launcher other -GameDir \"{game}\""
            : $"-Launcher official -MemoryGB 4";
        var output = RunPowerShell(release, "Install-Pack.ps1", args + $" -MinecraftDir \"{minecraft}\" -Optional {(allExtras ? "all" : "none")} -SkipOpenCheck -DryRun");

        var pack = PackData.FromTexts(texts);
        using var downloader = new Downloader(new FakeWeb(_ => FakeWeb.Status(HttpStatusCode.NotFound)), attempts: 1, backoff: _ => TimeSpan.Zero);
        var options = new InstallOptions
        {
            Launcher = launcher,
            MinecraftDir = minecraft,
            GameDir = game,
            Extras = allExtras ? pack.Mods.Mods.Where(m => m.IsExtra).Select(m => m.Slug).ToArray() : Array.Empty<string>(),
        };
        var plan = await new Installer(new InstallEnvironment(downloader)).PlanAsync(pack, options, null, CancellationToken.None);
        plan.DecideForeign(false);   // what the script's dry run does with them

        var counts = Regex.Match(output, @"(\d+) already up to date, (\d+) to download \(\d+ MB\), (\d+) to move to the backup folder\.");
        Assert.True(counts.Success, "The script's output has no mods plan:\n" + output);
        var scriptGet = Lines(output, @"(?m)^\s+\+ (.+?)\s*$");
        var scriptMove = Lines(output, @"(?m)^\s+- (.+?)\s*$");
        var scriptTheirs = Regex.Match(output, @"they were left in place\. If the game crashes, remove them first:\s*\r?\n((?:\s{5}\S.*\r?\n)+)");
        var theirsByScript = scriptTheirs.Success ? Lines(scriptTheirs.Groups[1].Value, @"(?m)^\s+(\S.*?)\s*$") : new List<string>();

        Assert.Equal(int.Parse(counts.Groups[1].Value), plan.Mods.Keep.Count);
        Assert.Equal(int.Parse(counts.Groups[2].Value), plan.Mods.ToGet.Count);
        Assert.Equal(int.Parse(counts.Groups[3].Value), plan.Mods.ToMove.Count);
        Assert.Equal(scriptGet, Sorted(plan.Mods.ToGet.Select(m => m.FileName)));
        Assert.Equal(scriptMove, Sorted(plan.Mods.ToMove));
        Assert.Equal(theirsByScript, Sorted(plan.Mods.Theirs));

        // And what they agree on is right.
        Assert.Equal(Sorted(keep), Sorted(plan.Mods.Keep.Select(m => m.FileName)));
        Assert.Equal(Sorted(get), scriptGet);
        Assert.Equal(Sorted(move), scriptMove);
        Assert.Equal(Sorted(theirs), theirsByScript);
        Assert.Equal(before, Snapshot(temp.Path));
    }

    /// <summary>Four small mods (gamma is an extra) with the fields both mods.json readers need.</summary>
    private static string PlanModsJson()
    {
        var mods = new[] { ("alpha", "included"), ("beta", "included"), ("gamma", "optional"), ("delta", "included") }.Select(m =>
        {
            var bytes = Encoding.ASCII.GetBytes(m.Item1 + " v1");
            string sha;
            using (var sha512 = SHA512.Create()) sha = Hashing.ToHex(sha512.ComputeHash(bytes));
            return $"    {{ \"name\": \"{m.Item1.ToUpperInvariant()}\", \"slug\": \"{m.Item1}\", \"version\": \"1\", \"filename\": \"{m.Item1}.jar\", " +
                $"\"url\": \"https://cdn.modrinth.com/data/{m.Item1}/{m.Item1}.jar\", \"sha512\": \"{sha}\", \"size\": {bytes.Length}, " +
                $"\"side\": \"both\", \"status\": \"{m.Item2}\", \"requires\": [], \"notes\": \"\" }}";
        });
        return "{\n  \"name\": \"CosmioCraft\",\n  \"minecraft\": \"1.21.1\",\n" +
            "  \"loader\": { \"name\": \"neoforge\", \"version\": \"21.1.267\", " +
            "\"installer_url\": \"https://maven.neoforged.net/releases/net/neoforged/neoforge/21.1.267/neoforge-21.1.267-installer.jar\", " +
            "\"installer_sha256\": \"" + new string('0', 64) + "\" },\n" +
            "  \"mods\": [\n" + string.Join(",\n", mods) + "\n  ]\n}\n";
    }

    private static void Write(string dir, string relative, string text)
    {
        var path = Path.Combine(dir, relative.Replace('/', '\\'));
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllText(path, text);
    }

    private static List<string> Lines(string text, string pattern) =>
        Sorted(Regex.Matches(text, pattern).Cast<Match>().Select(m => m.Groups[1].Value));

    private static List<string> Sorted(IEnumerable<string> names) => names.OrderBy(n => n, StringComparer.OrdinalIgnoreCase).ToList();

    /// <summary>Every file under a folder with its contents, to show that a dry run changed nothing.</summary>
    private static List<string> Snapshot(string dir) =>
        Directory.EnumerateFiles(dir, "*", SearchOption.AllDirectories)
            .Select(f => f.Substring(dir.Length + 1) + " = " + Convert.ToBase64String(File.ReadAllBytes(f)))
            .OrderBy(s => s, StringComparer.Ordinal)
            .ToList();

    /// <summary>A release folder laid out like the zip: client\ with the scripts, pack\ with the pack data.</summary>
    private static string MakeRelease(TempFolder temp, Dictionary<string, string> texts)
    {
        var release = temp.File("release");
        Directory.CreateDirectory(Path.Combine(release, "client"));
        foreach (var name in new[] { "Common.ps1", "Set-PackDefaults.ps1", "Install-Pack.ps1" })
        {
            File.Copy(Path.Combine(Fixtures.Folder, "client", name), Path.Combine(release, "client", name));
        }

        foreach (var pair in texts)
        {
            temp.Write(Path.Combine("release", "pack", pair.Key), pair.Value);
        }

        return release;
    }

    /// <summary>Runs the script on a copy of temp\game and the app on another, and compares the two.</summary>
    private static void Compare(TempFolder temp, Dictionary<string, string> texts, bool resetKeys)
    {
        var release = MakeRelease(temp, texts);
        var byScript = temp.File("by-script");
        var byApp = temp.File("by-app");
        CopyFolder(temp.File("game"), byScript);
        CopyFolder(temp.File("game"), byApp);

        var output = RunPowerShell(
            release,
            "Set-PackDefaults.ps1",
            $"-GameDir \"{byScript}\" -MinecraftDir \"{byScript}\" -SkipOpenCheck" + (resetKeys ? " -ResetKeys" : string.Empty));
        var report = PackDefaults.Apply(byApp, PackData.FromTexts(texts), resetKeys, "2026-12-05_12-00-00");

        // The files the player's game reads, byte for byte (line endings included).
        var files = Files(byScript).Union(Files(byApp), StringComparer.OrdinalIgnoreCase).ToList();
        Assert.Contains("options.txt", files);
        foreach (var file in files.Where(f => f.EndsWith(".txt", StringComparison.OrdinalIgnoreCase) || f.EndsWith(".toml", StringComparison.OrdinalIgnoreCase)))
        {
            var script = Path.Combine(byScript, file);
            var app = Path.Combine(byApp, file);
            Assert.True(File.Exists(script), file + " is missing after the script ran");
            Assert.True(File.Exists(app), file + " is missing after the app ran");
            Assert.Equal(File.ReadAllText(script), File.ReadAllText(app));
        }

        // The records of what the pack set, which the next run (by either one) relies on.
        var scriptState = InstallerState.Load(byScript)!;
        var appState = InstallerState.Load(byApp)!;
        Assert.Equal(Sorted(scriptState.DefaultKeys), Sorted(appState.DefaultKeys));
        Assert.Equal(Sorted(scriptState.DefaultSettings), Sorted(appState.DefaultSettings));

        // What each one told the player.
        var counts = Regex.Match(output, @"Keys: (\d+) set, (\d+) already right(?:, (\d+) of your own kept)?\.");
        Assert.True(counts.Success, "The script's output has no key counts:\n" + output);
        Assert.Equal(int.Parse(counts.Groups[1].Value), report.KeysChanged);
        Assert.Equal(int.Parse(counts.Groups[2].Value), report.KeysSame);
        Assert.Equal(counts.Groups[3].Success ? int.Parse(counts.Groups[3].Value) : 0, report.KeptKeys.Count);
        Assert.Equal(Regex.Matches(output, @"Setting: ").Count, report.SettingsApplied.Count);
        var scriptClashes = Regex.Matches(output, @"(?m)^\s*!\s{3}(.+?): (.+?)\s*$").Cast<Match>()
            .Select(m => m.Groups[1].Value + " = " + string.Join(", ", m.Groups[2].Value.Split(new[] { ", " }, StringSplitOptions.None).OrderBy(n => n, StringComparer.OrdinalIgnoreCase)))
            .OrderBy(c => c, StringComparer.OrdinalIgnoreCase);
        var appClashes = report.Clashes
            .Select(c => c.Key + " = " + string.Join(", ", c.Names.OrderBy(n => n, StringComparer.OrdinalIgnoreCase)))
            .OrderBy(c => c, StringComparer.OrdinalIgnoreCase);
        Assert.Equal(scriptClashes, appClashes);
    }

    /// <summary>
    /// Runs one of the menu's scripts in Windows PowerShell 5.1, as players' PCs do. Every path it gets is inside the
    /// test's temp folder, so it never sees a real game.
    /// </summary>
    private static string RunPowerShell(string release, string scriptName, string arguments)
    {
        var script = Path.Combine(release, "client", scriptName);
        var info = new ProcessStartInfo(
            Path.Combine(Environment.SystemDirectory, "WindowsPowerShell", "v1.0", "powershell.exe"),
            $"-NoProfile -NonInteractive -ExecutionPolicy Bypass -File \"{script}\" {arguments}")
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };

        // Started from PowerShell 7 (as on CI), the module path lists PowerShell 7's own modules first, and Windows
        // PowerShell then can't load Get-FileHash. Without the variable it uses its own default path, as players' PCs do.
        info.EnvironmentVariables.Remove("PSModulePath");
        using var process = Process.Start(info)!;
        var stdout = process.StandardOutput.ReadToEndAsync();
        var stderr = process.StandardError.ReadToEnd();
        Assert.True(process.WaitForExit(120_000), scriptName + " didn't finish");
        var output = stdout.Result;
        Assert.True(process.ExitCode == 0, $"{scriptName} exited with {process.ExitCode}:\n{output}\n{stderr}");
        return output;
    }

    /// <summary>The files in a game folder, relative, leaving out the backups (their names hold the time).</summary>
    private static IEnumerable<string> Files(string dir) =>
        Directory.EnumerateFiles(dir, "*", SearchOption.AllDirectories)
            .Select(f => f.Substring(dir.Length + 1))
            .Where(f => !f.StartsWith("backups\\", StringComparison.OrdinalIgnoreCase));

    private static List<string> Sorted(IReadOnlyDictionary<string, string> map) =>
        map.Select(p => p.Key + "=" + p.Value).OrderBy(s => s, StringComparer.Ordinal).ToList();

    private static void CopyFolder(string from, string to)
    {
        Directory.CreateDirectory(to);
        foreach (var file in Directory.GetFiles(from)) File.Copy(file, Path.Combine(to, Path.GetFileName(file)));
        foreach (var dir in Directory.GetDirectories(from)) CopyFolder(dir, Path.Combine(to, Path.GetFileName(dir)));
    }
}
