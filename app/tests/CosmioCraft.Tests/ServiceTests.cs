using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Game;
using CosmioCraft.Install;
using CosmioCraft.Java;
using CosmioCraft.Json;
using CosmioCraft.Launchers;
using CosmioCraft.Migration;
using CosmioCraft.NeoForge;
using CosmioCraft.Net;
using CosmioCraft.Pack;
using CosmioCraft.Service;
using CosmioCraft.Settings;
using CosmioCraft.Uninstall;
using Xunit;

namespace CosmioCraft.Tests;

/// <summary>A whole stand-in PC: GitHub, the mod sites, a .minecraft folder and the app's settings, all fake.</summary>
internal sealed class ServiceRig : IDisposable
{
    public static readonly (string, string, bool)[] Mods = { ("alpha", "alpha v1", false), ("beta", "beta v1", false), ("gamma", "gamma v1", true) };

    private byte[] zip = Array.Empty<byte>();

    public ServiceRig(string version = "1.0.0")
    {
        UsePack(TestPack.Make(version, Mods));
        Web = new FakeWeb(Answer);
        Downloader = new Downloader(Web, attempts: 1, backoff: _ => TimeSpan.Zero);
        Settings = AppSettings.Load(Temp.File("settings.json"));
        Settings.MinecraftDir = Temp.File(".minecraft");
        Env = new InstallEnvironment(Downloader)
        {
            CacheRoot = Temp.File("cache"),
            LogFolder = Temp.File("logs"),
            AppJavaDir = Temp.File("java"),
            GameUsing = _ => GameOpen,
            OpenLaunchers = () => LaunchersOpen,
            FindJava = _ => new JavaInstall(Temp.File("jdk"), 21, "test"),
            RunNeoForge = (_, _, mc, version) => Task.FromResult(FakeNeoForge(mc, version)),
            TotalMemoryBytes = () => 16UL << 30,
            Now = () => new DateTime(2026, 12, 5, 12, 0, 0),
        };
        Service = new PackService(Settings, Env, new ReleaseSource(Downloader, "o/r", Temp.File("release-cache"), "CosmioCraft"))
        {
            OldMenuStateFile = Temp.File("state.json"),
        };
    }

    public TempFolder Temp { get; } = new();

    public TestPack Pack { get; private set; } = null!;

    public FakeWeb Web { get; }

    public Downloader Downloader { get; }

    public AppSettings Settings { get; }

    public InstallEnvironment Env { get; }

    public PackService Service { get; }

    public bool GitHubDown { get; set; }

    public bool ModSitesDown { get; set; }

    public IReadOnlyList<string> GameOpen { get; set; } = Array.Empty<string>();

    public IReadOnlyList<string> LaunchersOpen { get; set; } = Array.Empty<string>();

    public string Minecraft => Temp.File(".minecraft");

    public string ProfilesFile => Path.Combine(Minecraft, "launcher_profiles.json");

    public void UsePack(TestPack pack)
    {
        Pack = pack;
        var path = Temp.File("release-" + pack.Data.Version + ".zip");
        Fixtures.WriteReleaseZip(path, pack.Data.Texts.ToDictionary(p => p.Key, p => p.Value));
        zip = File.ReadAllBytes(path);
        File.Delete(path);
    }

    public void SetUpMinecraftLauncher() => Temp.Write(Path.Combine(".minecraft", "launcher_profiles.json"), "{\"profiles\":{\"mine\":{\"name\":\"Mine\"}}}");

    /// <summary>A first install for the Minecraft Launcher, as the window would do it.</summary>
    public async Task<InstallResult> InstallAsync(LauncherKind launcher = LauncherKind.Official, params string[] extras)
    {
        var status = await Service.RefreshAsync(null, CancellationToken.None);
        var options = Service.Options(launcher, Service.GameDirFor(launcher, launcher == LauncherKind.Other ? Temp.File("instance") : null), extras);
        var plan = await Service.PlanAsync(status.Pack!, options, null, CancellationToken.None);
        return await Service.InstallAsync(plan, null, CancellationToken.None);
    }

    public Task<PackStatus> RefreshAsync() => Service.RefreshAsync(null, CancellationToken.None);

    public void Dispose()
    {
        Downloader.Dispose();
        Temp.Dispose();
    }

    private static NeoForgeRun FakeNeoForge(string mc, string version)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(NeoForgeInstaller.VersionJson(mc, version))!);
        File.WriteAllText(NeoForgeInstaller.VersionJson(mc, version), "{}");
        Directory.CreateDirectory(Path.GetDirectoryName(NeoForgeInstaller.ClientJar(mc, version))!);
        File.WriteAllText(NeoForgeInstaller.ClientJar(mc, version), "jar");
        return new NeoForgeRun(true, 0, "log", Array.Empty<string>());
    }

    private System.Net.Http.HttpResponseMessage Answer(Uri url)
    {
        var version = Pack.Data.Version;
        if (url.Host == "api.github.com" || url.AbsolutePath.Contains("/releases/download/"))
        {
            if (GitHubDown) return FakeWeb.Status(HttpStatusCode.ServiceUnavailable);
            if (url.Host == "api.github.com") return FakeWeb.Ok("[{\"tag_name\":\"v" + version + "\",\"draft\":false,\"prerelease\":false,\"body\":\"Fixed things.\"}]");
            using var sha = SHA256.Create();
            if (url.AbsolutePath.EndsWith("/SHA256SUMS", StringComparison.Ordinal)) return FakeWeb.Ok(Hashing.ToHex(sha.ComputeHash(zip)) + "  CosmioCraft-" + version + ".zip\n");
            if (url.AbsolutePath.EndsWith(".zip", StringComparison.Ordinal)) return FakeWeb.Ok(zip);
        }

        if (ModSitesDown) return FakeWeb.Status(HttpStatusCode.ServiceUnavailable);
        return Pack.Files.TryGetValue(url.AbsolutePath, out var bytes) ? FakeWeb.Ok(bytes) : FakeWeb.Status(HttpStatusCode.NotFound);
    }
}

public class ServiceTests
{
    [Fact]
    public async Task TheBigButtonFollowsWhatTheCheckFinds()
    {
        using var rig = new ServiceRig();
        rig.SetUpMinecraftLauncher();
        var before = await rig.RefreshAsync();
        Assert.Equal(MainAction.Install, before.Action);
        Assert.Equal("1.0.0", before.Pack!.Version);
        Assert.Equal("Fixed things.", before.Latest!.Notes);

        await rig.InstallAsync();
        Assert.Equal(GameFolders.PackInstance(rig.Minecraft), rig.Settings.GameDir);
        Assert.Equal(LauncherKind.Official, rig.Settings.Launcher);
        var installed = await rig.RefreshAsync();
        Assert.Equal(MainAction.UpToDate, installed.Action);
        Assert.Equal(2, installed.Check!.Mods.Keep.Count);
        Assert.Equal(6, installed.MemoryGB);
        Assert.False(installed.ProfileMissing);

        File.Delete(Path.Combine(rig.Settings.GameDir!, "mods", "beta.jar"));
        var broken = await rig.RefreshAsync();
        Assert.Equal(MainAction.Repair, broken.Action);
        Assert.Equal(new[] { "beta" }, broken.Check!.Mods.ToGet.Select(m => m.Slug));

        await rig.InstallAsync();
        new LauncherProfiles(rig.Minecraft).RemovePackProfile();
        var noProfile = await rig.RefreshAsync();
        Assert.True(noProfile.ProfileMissing);
        Assert.Equal(MainAction.Repair, noProfile.Action);
    }

    [Fact]
    public async Task ANewerReleaseMeansUpdate()
    {
        using var rig = new ServiceRig();
        await rig.InstallAsync(LauncherKind.Other);
        rig.UsePack(TestPack.Make("1.1.0", ServiceRig.Mods));
        var status = await rig.RefreshAsync();
        Assert.Equal(MainAction.Update, status.Action);
        Assert.Equal("1.0.0", status.InstalledVersion);
        Assert.Equal("1.1.0", status.Pack!.Version);
    }

    [Fact]
    public async Task WithoutGitHubTheCacheIsUsed()
    {
        using var rig = new ServiceRig();
        await rig.InstallAsync(LauncherKind.Other);
        rig.GitHubDown = true;
        var status = await rig.RefreshAsync();
        Assert.NotNull(status.Offline);
        Assert.Null(status.Latest);
        Assert.Equal("1.0.0", status.Pack!.Version);
        Assert.Equal(MainAction.UpToDate, status.Action);

        using var fresh = new ServiceRig();
        fresh.GitHubDown = true;
        var nothing = await fresh.RefreshAsync();
        Assert.Null(nothing.Pack);
        Assert.Equal(MainAction.Install, nothing.Action);
    }

    [Fact]
    public async Task AnInstalledVersionNewerThanTheCacheIsLeftAlone()
    {
        using var rig = new ServiceRig();
        await rig.InstallAsync(LauncherKind.Other);
        var state = InstallerState.Load(rig.Settings.GameDir!)!;
        state.RecordInstall("CosmioCraft", "9.0.0", "other", state.Installed, Array.Empty<string>(), Array.Empty<string>(), DateTime.Now);
        state.Save(rig.Settings.GameDir!);
        rig.GitHubDown = true;
        var status = await rig.RefreshAsync();
        Assert.True(status.AheadOfPack);
        Assert.Null(status.Check);
        Assert.Equal(MainAction.UpToDate, status.Action);
    }

    [Fact]
    public void TheFirstStartTakesOverTheOldMenusInstall()
    {
        using var rig = new ServiceRig();
        var markers = string.Join("\n", GameFolders.PackMarkers.Select(m => m + "x:key.keyboard.unknown")) + "\n";
        var game = rig.Temp.Write(Path.Combine("Games", "pack", "options.txt"), markers);
        var dir = Path.GetDirectoryName(game)!;
        rig.Temp.Write("state.json", "{\"launcher\":\"other\",\"gameDir\":\"" + dir.Replace("\\", "\\\\") + "\"}");

        var found = rig.Service.FindExisting();
        Assert.Equal(dir, found.GameDir);
        Assert.False(File.Exists(rig.Temp.File("state.json")));
        rig.Service.Adopt(found.GameDir!, found.Launcher);
        Assert.Equal(dir, rig.Settings.GameDir);
        Assert.Equal(LauncherKind.Other, rig.Settings.Launcher);
    }

    [Fact]
    public void AnOldMenuStateForAFolderThatIsGoneIsDropped()
    {
        using var rig = new ServiceRig();
        rig.Temp.Write("state.json", "{\"launcher\":\"official\",\"gameDir\":\"" + rig.Temp.File("gone").Replace("\\", "\\\\") + "\"}");
        var found = rig.Service.FindExisting();
        Assert.False(found.Found);
        Assert.Null(rig.Settings.GameDir);
        Assert.Equal(LauncherKind.Official, rig.Settings.Launcher);
    }

    [Fact]
    public async Task ACleanReinstallKeepsTheWorldsAndTheOldFolderUntilAsked()
    {
        using var rig = new ServiceRig();
        rig.SetUpMinecraftLauncher();
        await rig.InstallAsync();
        var game = rig.Settings.GameDir!;
        rig.Temp.Write(Path.Combine(".minecraft", "instances", "CosmioCraft", "saves", "W", "level.dat"), "world");
        rig.Temp.Write(Path.Combine(".minecraft", "instances", "CosmioCraft", "mods", "junk.jar"), "junk");
        var status = await rig.RefreshAsync();

        var result = await rig.Service.CleanReinstallAsync(status.Pack!, false, _ => throw new InvalidOperationException("nothing to recycle"), null, CancellationToken.None);
        Assert.True(Directory.Exists(result.OldFolder));
        Assert.Contains("saves", result.Copied);
        Assert.True(File.Exists(Path.Combine(game, "saves", "W", "level.dat")));
        Assert.False(File.Exists(Path.Combine(game, "mods", "junk.jar")));
        Assert.True(File.Exists(Path.Combine(game, "mods", "alpha.jar")));
        Assert.Equal(result.OldFolder, rig.Settings.ReinstallBackup);

        var recycled = new List<string>();
        Assert.True(rig.Service.RemoveReinstallBackup(p => { recycled.Add(p); return true; }));
        Assert.Equal(new[] { result.OldFolder }, recycled);
        Assert.Null(rig.Settings.ReinstallBackup);
    }

    [Fact]
    public async Task AFailedCleanReinstallPutsTheOldFolderBack()
    {
        using var rig = new ServiceRig();
        await rig.InstallAsync(LauncherKind.Other);
        var game = rig.Settings.GameDir!;
        rig.Temp.Write(Path.Combine("instance", "saves", "W", "level.dat"), "world");
        var status = await rig.RefreshAsync();
        rig.ModSitesDown = true;

        var e = await Assert.ThrowsAsync<CleanReinstallFailedException>(() =>
            rig.Service.CleanReinstallAsync(status.Pack!, false, _ => throw new InvalidOperationException("nothing to recycle"), null, CancellationToken.None));
        Assert.IsType<DownloadException>(e.InnerException);
        Assert.True(e.PutBack);
        Assert.True(File.Exists(Path.Combine(game, "saves", "W", "level.dat")));
        Assert.False(Directory.Exists(e.OldFolder));
        Assert.Null(rig.Settings.ReinstallBackup);
    }

    [Fact]
    public async Task MemoryChangesOnlyTheMemoryAndWaitsForTheLauncherToClose()
    {
        using var rig = new ServiceRig();
        rig.SetUpMinecraftLauncher();
        await rig.InstallAsync();
        Assert.True(rig.Service.SetMemory(8));
        var profile = ((JsonObject)JsonNode.Parse(File.ReadAllText(rig.ProfilesFile))).GetObject("profiles")!.GetObject("cosmiocraft")!;
        Assert.StartsWith("-Xmx8G ", profile.GetString("javaArgs"));
        Assert.Equal("neoforge-" + TestPack.NeoForgeVersion, profile.GetString("lastVersionId"));

        rig.LaunchersOpen = new[] { "MinecraftLauncher" };
        Assert.Throws<GameOpenException>(() => rig.Service.SetMemory(4));
    }

    [Fact]
    public async Task ResettingKeysNeedsTheGameClosed()
    {
        using var rig = new ServiceRig();
        await rig.InstallAsync(LauncherKind.Other);
        var status = await rig.RefreshAsync();
        Assert.True(rig.Service.ResetKeys(status.Pack!).KeysChanged >= 0);
        rig.GameOpen = new[] { "javaw.exe" };
        Assert.Throws<GameOpenException>(() => rig.Service.ResetKeys(status.Pack!));
    }

    [Fact]
    public async Task UninstallForgetsThePack()
    {
        using var rig = new ServiceRig();
        rig.SetUpMinecraftLauncher();
        await rig.InstallAsync();
        var game = rig.Settings.GameDir!;
        var recycled = new List<string>();
        var result = rig.Service.Uninstall(
            new UninstallChoices { RemoveLauncherInstallation = true, RemoveGameFolder = true },
            rig.Temp.File("kept"),
            p =>
            {
                recycled.Add(p);
                return true;
            });
        Assert.True(result.RemovedInstallation);
        Assert.Equal(new[] { game }, recycled);
        Assert.Null(rig.Settings.GameDir);
        Assert.Null(rig.Settings.Launcher);
        Assert.False(new LauncherProfiles(rig.Minecraft).HasPackProfile);
    }

    [Fact]
    public void TheReinstallBackupIsNotALeftover()
    {
        using var rig = new ServiceRig();
        var markers = string.Join("\n", GameFolders.PackMarkers.Select(m => m + "x:key.keyboard.unknown")) + "\n";
        rig.Temp.Write(Path.Combine(".minecraft", "instances", "CosmioCraft (before reinstall 2026-12-05 12-00)", "options.txt"), markers);
        rig.Temp.Write(Path.Combine(".minecraft", "instances", "Old copy", "options.txt"), markers);
        rig.Settings.ReinstallBackup = rig.Temp.File(Path.Combine(".minecraft", "instances", "CosmioCraft (before reinstall 2026-12-05 12-00)"));
        var found = rig.Service.ScanLeftovers(new LeftoverPlaces { MinecraftDir = rig.Minecraft }, null);
        Assert.Equal(new[] { "Old copy" }, found.Select(l => Path.GetFileName(l.Path)));
    }

    [Fact]
    public async Task GitHubsHourlyLimitIsSaidPlainly()
    {
        var web = new FakeWeb(_ =>
        {
            var response = FakeWeb.Status(HttpStatusCode.Forbidden);
            response.Headers.Add("X-RateLimit-Remaining", "0");
            response.Headers.Add("X-RateLimit-Reset", "1796478000");
            return response;
        });
        using var downloader = new Downloader(web, attempts: 3, backoff: _ => TimeSpan.Zero);
        var e = await Assert.ThrowsAsync<DownloadException>(() => downloader.GetStringAsync(new Uri("https://api.github.com/repos/o/r/releases"), null, 1000, CancellationToken.None));
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1796478000), e.RateLimitResets);
        Assert.Single(web.Requests);
    }
}
