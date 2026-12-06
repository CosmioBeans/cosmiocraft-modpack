using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Install;
using CosmioCraft.Java;
using CosmioCraft.Json;
using CosmioCraft.Launchers;
using CosmioCraft.NeoForge;
using CosmioCraft.Net;
using CosmioCraft.Pack;
using Xunit;

namespace CosmioCraft.Tests;

/// <summary>A small pack whose files are served by a <see cref="FakeWeb"/>.</summary>
internal sealed class TestPack
{
    public const string NeoForgeVersion = "21.1.267";
    public static readonly byte[] InstallerJar = Encoding.ASCII.GetBytes("pretend NeoForge installer");

    private TestPack(PackData data, Dictionary<string, byte[]> files)
    {
        Data = data;
        Files = files;
    }

    public PackData Data { get; }

    /// <summary>URL path to bytes.</summary>
    public Dictionary<string, byte[]> Files { get; }

    public static TestPack Make(string version, params (string Slug, string Content, bool Extra)[] mods)
    {
        var files = new Dictionary<string, byte[]>(StringComparer.Ordinal);
        var list = new JsonArray();
        foreach (var (slug, content, extra) in mods)
        {
            var bytes = Encoding.ASCII.GetBytes(content);
            var path = "/data/" + slug + "/" + slug + ".jar";
            files[path] = bytes;
            list.Add(new JsonObject()
                .Set("name", slug.ToUpperInvariant())
                .Set("slug", slug)
                .Set("version", "1")
                .Set("filename", slug + ".jar")
                .Set("url", "https://cdn.modrinth.com" + path)
                .Set("sha512", Hex(SHA512.Create(), bytes))
                .Set("size", JsonNumber.From(bytes.Length))
                .Set("side", "both")
                .Set("status", extra ? "optional" : "included")
                .Set("requires", new JsonArray())
                .Set("notes", extra ? "An extra." : string.Empty));
        }

        var installerPath = "/releases/net/neoforged/neoforge/" + NeoForgeVersion + "/neoforge-" + NeoForgeVersion + "-installer.jar";
        files[installerPath] = InstallerJar;
        var release = new JsonObject()
            .Set("name", "CosmioCraft")
            .Set("version", version)
            .Set("repository", "o/r")
            .Set("minecraft", "1.21.1")
            .Set("neoforge", new JsonObject()
                .Set("version", NeoForgeVersion)
                .Set("installer_url", "https://maven.neoforged.net" + installerPath)
                .Set("installer_sha256", Hex(SHA256.Create(), InstallerJar)))
            .Set("client_java", "21")
            .Set("server_java", "25");
        var modsJson = new JsonObject().Set("name", "CosmioCraft").Set("minecraft", "1.21.1").Set("mods", list);
        var data = PackData.FromTexts(new Dictionary<string, string>
        {
            ["release.json"] = release.ToJson(),
            ["mods.json"] = modsJson.ToJson(),
            ["keybinds.json"] = Fixtures.PackFile("keybinds.json"),
            ["settings.json"] = Fixtures.PackFile("settings.json"),
        });
        return new TestPack(data, files);
    }

    public FakeWeb Web(Func<Uri, HttpResponseMessageOverride?>? special = null) => new(url =>
    {
        var over = special?.Invoke(url);
        if (over != null) return over.Response;
        return Files.TryGetValue(url.AbsolutePath, out var bytes) ? FakeWeb.Ok(bytes) : FakeWeb.Status(HttpStatusCode.NotFound);
    });

    private static string Hex(HashAlgorithm algorithm, byte[] bytes)
    {
        using (algorithm) return Hashing.ToHex(algorithm.ComputeHash(bytes));
    }
}

internal sealed class HttpResponseMessageOverride
{
    public HttpResponseMessageOverride(System.Net.Http.HttpResponseMessage response)
    {
        Response = response;
    }

    public System.Net.Http.HttpResponseMessage Response { get; }
}

public class InstallFlowTests
{
    private static readonly (string, string, bool)[] ThreeMods = { ("alpha", "alpha v1", false), ("beta", "beta v1", false), ("gamma", "gamma v1", true) };

    private sealed class Rig : IDisposable
    {
        public Rig(TestPack pack, Func<Uri, HttpResponseMessageOverride?>? special = null)
        {
            Pack = pack;
            Web = pack.Web(special);
            Downloader = new Downloader(Web, attempts: 2, backoff: _ => TimeSpan.Zero);
            Minecraft = Temp.File(".minecraft");
            Game = Temp.File(Path.Combine(".minecraft", "instances", "CosmioCraft"));
            Env = new InstallEnvironment(Downloader)
            {
                CacheRoot = Temp.File("cache"),
                LogFolder = Temp.File("logs"),
                AppJavaDir = Temp.File("java"),
                GameUsing = _ => GameOpen,
                OpenLaunchers = () => LaunchersOpen,
                FindJava = _ => new JavaInstall(Temp.File("jdk"), 21, "test"),
                RunNeoForge = (java, jar, mc, version) => Task.FromResult(NeoForgeRun(mc, version)),
                TotalMemoryBytes = () => 16UL << 30,
                Now = () => new DateTime(2026, 12, 5, 12, 0, 0),
            };
        }

        public TempFolder Temp { get; } = new();

        public TestPack Pack { get; set; }

        public FakeWeb Web { get; }

        public Downloader Downloader { get; }

        public InstallEnvironment Env { get; set; }

        public string Minecraft { get; }

        public string Game { get; }

        public IReadOnlyList<string> GameOpen { get; set; } = Array.Empty<string>();

        public IReadOnlyList<string> LaunchersOpen { get; set; } = Array.Empty<string>();

        public bool NeoForgeWorks { get; set; } = true;

        public string ModsDir => Path.Combine(Game, "mods");

        public InstallOptions Options(LauncherKind launcher, string? gameDir = null, params string[] extras) => new()
        {
            Launcher = launcher,
            MinecraftDir = Minecraft,
            GameDir = gameDir ?? Game,
            Extras = extras,
        };

        public async Task<(InstallPlan Plan, InstallResult Result)> Install(InstallOptions options, bool? moveForeign = null)
        {
            var installer = new Installer(Env);
            var plan = await installer.PlanAsync(Pack.Data, options, null, CancellationToken.None);
            if (moveForeign is bool move) plan.DecideForeign(move);
            return (plan, await installer.ExecuteAsync(plan, null, CancellationToken.None));
        }

        public void Dispose()
        {
            Downloader.Dispose();
            Temp.Dispose();
        }

        private NeoForgeRun NeoForgeRun(string mc, string version)
        {
            // What the real installer does to the launcher file: it adds (or repoints) a "NeoForge" installation.
            var file = Path.Combine(mc, "launcher_profiles.json");
            var root = (JsonObject)JsonNode.Parse(File.ReadAllText(file));
            root.GetOrAddObject("profiles").Set("NeoForge", new JsonObject().Set("name", "NeoForge").Set("lastVersionId", NeoForgeInstaller.VersionId(version)));
            File.WriteAllText(file, root.ToJson());
            if (!NeoForgeWorks) return new NeoForgeRun(false, 1, "log", new[] { "it failed" });
            Directory.CreateDirectory(Path.GetDirectoryName(NeoForgeInstaller.VersionJson(mc, version))!);
            File.WriteAllText(NeoForgeInstaller.VersionJson(mc, version), "{}");
            Directory.CreateDirectory(Path.GetDirectoryName(NeoForgeInstaller.ClientJar(mc, version))!);
            File.WriteAllText(NeoForgeInstaller.ClientJar(mc, version), "jar");
            return new NeoForgeRun(true, 0, "log", Array.Empty<string>());
        }
    }

    [Fact]
    public async Task AFirstInstallWithTheMinecraftLauncherDoesEverything()
    {
        using var rig = new Rig(TestPack.Make("1.0.0", ThreeMods));
        rig.Temp.Write(Path.Combine(".minecraft", "launcher_profiles.json"), "{\"profiles\":{\"mine\":{\"name\":\"Mine\",\"lastVersionId\":\"1.21.1\"}}}");
        var (plan, result) = await rig.Install(rig.Options(LauncherKind.Official, null, "gamma"));

        Assert.True(plan.NeedNeoForge);
        Assert.True(result.InstalledNeoForge);
        Assert.Equal(3, result.Added);
        Assert.Equal(6, result.MemoryGB);
        Assert.Equal(new[] { "alpha.jar", "beta.jar", "gamma.jar" }, Directory.GetFiles(rig.ModsDir).Select(Path.GetFileName).OrderBy(n => n));
        Assert.False(Directory.Exists(Path.Combine(rig.Game, Installer.StagingFolder)));

        var profiles = ((JsonObject)JsonNode.Parse(File.ReadAllText(Path.Combine(rig.Minecraft, "launcher_profiles.json")))).GetObject("profiles")!;
        Assert.Null(profiles["NeoForge"]);
        Assert.NotNull(profiles["mine"]);
        var pack = profiles.GetObject("cosmiocraft")!;
        Assert.Equal("neoforge-21.1.267", pack.GetString("lastVersionId"));
        Assert.Equal(rig.Game, pack.GetString("gameDir"));
        Assert.StartsWith("-Xmx6G ", pack.GetString("javaArgs"));
        Assert.True(File.Exists(Path.Combine(rig.Game, "backups", "launcher_profiles-original.json")));

        var state = InstallerState.Load(rig.Game)!;
        Assert.Equal("1.0.0", state.Version);
        Assert.Equal("official", state.Launcher);
        Assert.Equal(new[] { "alpha.jar", "beta.jar", "gamma.jar" }, state.Installed);
        Assert.Equal(new[] { "gamma" }, state.Extras);
        Assert.NotEmpty(state.DefaultKeys);
        Assert.True(File.Exists(Path.Combine(rig.Game, "options.txt")));
    }

    [Fact]
    public async Task AnUpdateMovesOldPackFilesAsideAndLeavesThePlayersAlone()
    {
        using var rig = new Rig(TestPack.Make("1.0.0", ThreeMods));
        rig.Temp.Write(Path.Combine(".minecraft", "launcher_profiles.json"), "{\"profiles\":{}}");
        await rig.Install(rig.Options(LauncherKind.Official));
        rig.Temp.Write(Path.Combine(".minecraft", "instances", "CosmioCraft", "mods", "mine.jar"), "the player's");

        // 1.1.0: beta is gone, alpha has a new build, delta is new.
        rig.Pack = TestPack.Make("1.1.0", ("alpha", "alpha v2", false), ("delta", "delta v1", false), ("gamma", "gamma v1", true));
        var newWeb = rig.Pack.Web();
        using var downloader = new Downloader(newWeb, attempts: 1);
        rig.Env = new InstallEnvironment(downloader)
        {
            CacheRoot = rig.Env.CacheRoot, GameUsing = rig.Env.GameUsing, OpenLaunchers = rig.Env.OpenLaunchers, FindJava = rig.Env.FindJava,
            RunNeoForge = rig.Env.RunNeoForge, TotalMemoryBytes = rig.Env.TotalMemoryBytes, Now = () => new DateTime(2026, 12, 6, 9, 0, 0),
        };
        var (plan, result) = await rig.Install(rig.Options(LauncherKind.Official));

        Assert.True(plan.IsUpdate);
        Assert.False(plan.NeedNeoForge);
        Assert.Equal(new[] { "alpha.jar", "delta.jar", "mine.jar" }, Directory.GetFiles(rig.ModsDir).Select(Path.GetFileName).OrderBy(n => n));
        Assert.Equal("alpha v2", File.ReadAllText(Path.Combine(rig.ModsDir, "alpha.jar")));
        Assert.Equal(new[] { "alpha.jar", "beta.jar" }, result.Moved.OrderBy(n => n));
        Assert.Equal(Path.Combine(rig.Game, "backups", "mods-2026-12-06_09-00-00"), result.MovedTo);
        Assert.Equal(new[] { "mine.jar" }, result.Theirs);
        Assert.Equal("1.1.0", InstallerState.Load(rig.Game)!.Version);
    }

    [Fact]
    public async Task RepairFetchesOnlyWhatIsMissingOrDamaged()
    {
        using var rig = new Rig(TestPack.Make("1.0.0", ThreeMods));
        var game = rig.Temp.File("prism-instance");
        await rig.Install(rig.Options(LauncherKind.Other, game));
        File.Delete(Path.Combine(game, "mods", "alpha.jar"));
        File.WriteAllText(Path.Combine(game, "mods", "beta.jar"), "damaged!");
        var before = rig.Web.Requests.Count;

        var (plan, result) = await rig.Install(rig.Options(LauncherKind.Other, game));
        Assert.Equal(new[] { "alpha", "beta" }, plan.Mods.ToGet.Select(m => m.Slug));
        Assert.Equal(new[] { "beta.jar" }, result.Moved);
        Assert.Equal("alpha v1", File.ReadAllText(Path.Combine(game, "mods", "alpha.jar")));
        Assert.Equal("beta v1", File.ReadAllText(Path.Combine(game, "mods", "beta.jar")));
        Assert.Equal(2, rig.Web.Requests.Count - before);
        Assert.False(result.UpdatedLauncher);
    }

    [Fact]
    public async Task AnotherLaunchersInstanceAsksAboutModsAlreadyThere()
    {
        using var rig = new Rig(TestPack.Make("1.0.0", ThreeMods));
        var game = rig.Temp.File("curseforge-instance");
        rig.Temp.Write(Path.Combine("curseforge-instance", "mods", "otherpack.jar"), "x");
        var installer = new Installer(rig.Env);
        var plan = await installer.PlanAsync(rig.Pack.Data, rig.Options(LauncherKind.Other, game), null, CancellationToken.None);
        Assert.Equal(new[] { "otherpack.jar" }, plan.Mods.Foreign);
        plan.DecideForeign(move: true);
        var result = await installer.ExecuteAsync(plan, null, CancellationToken.None);
        Assert.Equal(new[] { "otherpack.jar" }, result.Moved);
        Assert.False(File.Exists(Path.Combine(game, "mods", "otherpack.jar")));
        Assert.False(File.Exists(Path.Combine(rig.Minecraft, "launcher_profiles.json")));
    }

    [Fact]
    public async Task AFailedDownloadChangesNothing()
    {
        using var rig = new Rig(
            TestPack.Make("1.0.0", ThreeMods),
            url => url.AbsolutePath.Contains("beta") ? new HttpResponseMessageOverride(FakeWeb.Status(HttpStatusCode.InternalServerError)) : null);
        rig.Temp.Write(Path.Combine(".minecraft", "launcher_profiles.json"), "{\"profiles\":{}}");
        rig.Temp.Write(Path.Combine(".minecraft", "instances", "CosmioCraft", "mods", "old.jar"), "x");
        await Assert.ThrowsAsync<DownloadException>(() => rig.Install(rig.Options(LauncherKind.Official)));
        Assert.Equal(new[] { "old.jar" }, Directory.GetFiles(rig.ModsDir).Select(Path.GetFileName));
        Assert.Equal("{\"profiles\":{}}", File.ReadAllText(Path.Combine(rig.Minecraft, "launcher_profiles.json")));
        Assert.False(Directory.Exists(Path.Combine(rig.Game, Installer.StagingFolder)));
        Assert.Null(InstallerState.Load(rig.Game));
    }

    [Fact]
    public async Task AFailedNeoForgeInstallPutsTheLauncherBackAndLeavesTheMods()
    {
        using var rig = new Rig(TestPack.Make("1.0.0", ThreeMods)) { NeoForgeWorks = false };
        rig.Temp.Write(Path.Combine(".minecraft", "launcher_profiles.json"), "{\"profiles\":{}}");
        var e = await Assert.ThrowsAsync<InstallProblem>(() => rig.Install(rig.Options(LauncherKind.Official)));
        Assert.Equal(InstallProblemKind.NeoForgeFailed, e.Kind);
        var profiles = ((JsonObject)JsonNode.Parse(File.ReadAllText(Path.Combine(rig.Minecraft, "launcher_profiles.json")))).GetObject("profiles")!;
        Assert.Equal(0, profiles.Count);
        Assert.False(Directory.Exists(rig.ModsDir) && Directory.GetFiles(rig.ModsDir).Length > 0);
    }

    [Fact]
    public async Task NothingHappensWhileTheGameOrALauncherIsOpen()
    {
        using var rig = new Rig(TestPack.Make("1.0.0", ThreeMods)) { LaunchersOpen = new[] { "SKlauncher" } };
        Directory.CreateDirectory(rig.Minecraft);
        var e = await Assert.ThrowsAsync<GameOpenException>(() => rig.Install(rig.Options(LauncherKind.SKlauncher)));
        Assert.False(e.Game);
        Assert.Empty(rig.Web.Requests);
        Assert.False(File.Exists(Path.Combine(rig.Minecraft, "launcher_profiles.json")));

        rig.LaunchersOpen = Array.Empty<string>();
        rig.GameOpen = new[] { "javaw.exe" };
        var g = await Assert.ThrowsAsync<GameOpenException>(() => rig.Install(rig.Options(LauncherKind.Other, rig.Temp.File("x"))));
        Assert.True(g.Game);
    }

    [Fact]
    public async Task SKlauncherGetsAProfilesFileAndTheMinecraftLauncherMustBeSetUp()
    {
        using var rig = new Rig(TestPack.Make("1.0.0", ThreeMods));
        Directory.CreateDirectory(rig.Minecraft);
        var e = await Assert.ThrowsAsync<InstallProblem>(() => rig.Install(rig.Options(LauncherKind.Official)));
        Assert.Equal(InstallProblemKind.LauncherNotSetUp, e.Kind);

        var (_, result) = await rig.Install(rig.Options(LauncherKind.SKlauncher));
        Assert.True(result.UpdatedLauncher);
        Assert.Contains("cosmiocraft", File.ReadAllText(Path.Combine(rig.Minecraft, "launcher_profiles.json")));
    }

    [Fact]
    public async Task NoJavaStopsBeforeAnythingChangesUnlessADownloadIsAllowed()
    {
        using var rig = new Rig(TestPack.Make("1.0.0", ThreeMods));
        rig.Env = new InstallEnvironment(rig.Downloader)
        {
            CacheRoot = rig.Env.CacheRoot, GameUsing = rig.Env.GameUsing, OpenLaunchers = rig.Env.OpenLaunchers, FindJava = _ => null,
            RunNeoForge = rig.Env.RunNeoForge, TotalMemoryBytes = rig.Env.TotalMemoryBytes, Now = rig.Env.Now,
        };
        rig.Temp.Write(Path.Combine(".minecraft", "launcher_profiles.json"), "{\"profiles\":{}}");
        var e = await Assert.ThrowsAsync<InstallProblem>(() => rig.Install(rig.Options(LauncherKind.Official)));
        Assert.Equal(InstallProblemKind.NoJava, e.Kind);
        Assert.False(Directory.Exists(rig.ModsDir));
        Assert.Equal("{\"profiles\":{}}", File.ReadAllText(Path.Combine(rig.Minecraft, "launcher_profiles.json")));
    }

    [Fact]
    public async Task TooLittleSpaceIsCaughtFirst()
    {
        using var rig = new Rig(TestPack.Make("1.0.0", ThreeMods));
        rig.Env = new InstallEnvironment(rig.Downloader)
        {
            CacheRoot = rig.Env.CacheRoot, GameUsing = rig.Env.GameUsing, OpenLaunchers = rig.Env.OpenLaunchers, FreeBytes = _ => 1000,
        };
        var e = await Assert.ThrowsAsync<InstallProblem>(() => rig.Install(rig.Options(LauncherKind.Other, rig.Temp.File("x"))));
        Assert.Equal(InstallProblemKind.NotEnoughSpace, e.Kind);
        Assert.Empty(rig.Web.Requests);
    }

    [Fact]
    public async Task CancellingDuringDownloadsChangesNothing()
    {
        using var rig = new Rig(TestPack.Make("1.0.0", ThreeMods));
        using var cancel = new CancellationTokenSource();
        var installer = new Installer(rig.Env);
        var game = rig.Temp.File("inst");
        var plan = await installer.PlanAsync(rig.Pack.Data, rig.Options(LauncherKind.Other, game), null, CancellationToken.None);
        cancel.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => installer.ExecuteAsync(plan, null, cancel.Token));
        Assert.False(Directory.Exists(Path.Combine(game, "mods")));
        Assert.Null(InstallerState.Load(game));
    }

    [Fact]
    public async Task AnExtraNeedingAMissingModIsRefused()
    {
        var pack = TestPack.Make("1.0.0", ("alpha", "a", false));
        var texts = pack.Data.Texts.ToDictionary(p => p.Key, p => p.Value);
        texts["mods.json"] = texts["mods.json"].Replace("\"included\",\n      \"requires\": []", "\"optional\",\n      \"requires\": [\"sodium\"]");
        var withRequirement = PackData.FromTexts(texts);
        Assert.Contains(withRequirement.Extras, m => m.Requires.Contains("sodium"));
        using var rig = new Rig(pack);
        var e = await Assert.ThrowsAsync<InstallProblem>(() => new Installer(rig.Env).PlanAsync(withRequirement, rig.Options(LauncherKind.Other, rig.Temp.File("i"), "alpha"), null, CancellationToken.None));
        Assert.Equal(InstallProblemKind.MissingRequirement, e.Kind);
    }
}
