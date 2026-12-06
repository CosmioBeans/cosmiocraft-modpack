using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Net;
using CosmioCraft.Pack;
using Xunit;

namespace CosmioCraft.Tests;

/// <summary>Answers requests from a table instead of the network.</summary>
internal sealed class FakeWeb : HttpMessageHandler
{
    private readonly Func<Uri, HttpResponseMessage> answer;

    public FakeWeb(Func<Uri, HttpResponseMessage> answer)
    {
        this.answer = answer;
    }

    public ConcurrentQueue<Uri> Requests { get; } = new();

    public static HttpResponseMessage Ok(byte[] body) => new(HttpStatusCode.OK) { Content = new ByteArrayContent(body) };

    public static HttpResponseMessage Ok(string body) => Ok(Encoding.UTF8.GetBytes(body));

    public static HttpResponseMessage Redirect(string to)
    {
        var response = new HttpResponseMessage(HttpStatusCode.Found);
        response.Headers.Location = new Uri(to, UriKind.RelativeOrAbsolute);
        return response;
    }

    public static HttpResponseMessage Status(HttpStatusCode code) => new(code) { Content = new StringContent(string.Empty) };

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Requests.Enqueue(request.RequestUri!);
        return Task.FromResult(answer(request.RequestUri!));
    }
}

public class DownloaderTests
{
    private static readonly byte[] Body = Encoding.ASCII.GetBytes("pretend this is a jar");

    private static string Sha512(byte[] data)
    {
        using var sha = SHA512.Create();
        return Hashing.ToHex(sha.ComputeHash(data));
    }

    private static string Sha256(byte[] data)
    {
        using var sha = SHA256.Create();
        return Hashing.ToHex(sha.ComputeHash(data));
    }

    private static Downloader Make(FakeWeb web) => new(web, attempts: 3, backoff: _ => TimeSpan.Zero);

    [Theory]
    [InlineData("https://cdn.modrinth.com/data/x.jar", true)]
    [InlineData("https://CDN.Modrinth.com/data/x.jar", true)]
    [InlineData("https://github.com/a/b/releases/download/v1/x.zip", true)]
    [InlineData("https://release-assets.githubusercontent.com/x", true)]
    [InlineData("http://cdn.modrinth.com/data/x.jar", false)]
    [InlineData("https://cdn.modrinth.com:8443/data/x.jar", false)]
    [InlineData("https://user:pw@cdn.modrinth.com/data/x.jar", false)]
    [InlineData("https://cdn.modrinth.com.evil.example/x.jar", false)]
    [InlineData("https://example.com/x.jar", false)]
    public void OnlyKnownSitesAreAllowed(string url, bool allowed)
    {
        Assert.Equal(allowed, Downloader.IsAllowed(new Uri(url)));
    }

    [Fact]
    public async Task FollowsRedirectsBetweenAllowedSites()
    {
        var web = new FakeWeb(url => url.Host == "github.com"
            ? FakeWeb.Redirect("https://release-assets.githubusercontent.com/file?x=1")
            : FakeWeb.Ok(Body));
        using var temp = new TempFolder();
        using var downloader = Make(web);
        var target = temp.File(Path.Combine("mods", "x.jar"));
        long counted = 0;
        await downloader.DownloadFileAsync(
            new DownloadRequest(new Uri("https://github.com/a/b/releases/download/v1/x.jar"), target, ExpectedHash.Sha512(Sha512(Body)), Body.Length),
            new SyncProgress(n => Interlocked.Add(ref counted, n)),
            CancellationToken.None);

        Assert.Equal(Body, File.ReadAllBytes(target));
        Assert.False(File.Exists(target + ".part"));
        Assert.Equal(Body.Length, counted);
        Assert.Equal(2, web.Requests.Count);
    }

    [Fact]
    public async Task ARedirectToAnotherSiteIsRefusedWithoutRetrying()
    {
        var web = new FakeWeb(url => url.Host == "cdn.modrinth.com" ? FakeWeb.Redirect("https://evil.example/x.jar") : FakeWeb.Ok(Body));
        using var temp = new TempFolder();
        using var downloader = Make(web);
        var e = await Assert.ThrowsAsync<DownloadException>(() => downloader.DownloadFileAsync(
            new DownloadRequest(new Uri("https://cdn.modrinth.com/x.jar"), temp.File("x.jar"), ExpectedHash.Sha512(Sha512(Body))),
            null,
            CancellationToken.None));
        Assert.True(e.Permanent);
        Assert.Contains("evil.example", e.Message);
        Assert.Single(web.Requests);
        Assert.Empty(Directory.GetFiles(temp.Path));
    }

    [Fact]
    public async Task AWrongChecksumIsRetriedThenFails()
    {
        var web = new FakeWeb(_ => FakeWeb.Ok(Body));
        using var temp = new TempFolder();
        using var downloader = Make(web);
        long counted = 0;
        var e = await Assert.ThrowsAsync<DownloadException>(() => downloader.DownloadFileAsync(
            new DownloadRequest(new Uri("https://cdn.modrinth.com/x.jar"), temp.File("x.jar"), ExpectedHash.Sha512(new string('0', 128))),
            new SyncProgress(n => Interlocked.Add(ref counted, n)),
            CancellationToken.None));
        Assert.Contains("SHA-512", e.Message);
        Assert.Equal(3, web.Requests.Count);
        Assert.Empty(Directory.GetFiles(temp.Path));
        Assert.Equal(0, counted);
    }

    [Fact]
    public async Task AWrongSizeFails()
    {
        var web = new FakeWeb(_ => FakeWeb.Ok(Body));
        using var temp = new TempFolder();
        using var downloader = Make(web);
        await Assert.ThrowsAsync<DownloadException>(() => downloader.DownloadFileAsync(
            new DownloadRequest(new Uri("https://cdn.modrinth.com/x.jar"), temp.File("x.jar"), ExpectedHash.Sha512(Sha512(Body)), Body.Length - 1),
            null,
            CancellationToken.None));
    }

    [Fact]
    public async Task NotFoundIsNotRetried()
    {
        var web = new FakeWeb(_ => FakeWeb.Status(HttpStatusCode.NotFound));
        using var temp = new TempFolder();
        using var downloader = Make(web);
        var e = await Assert.ThrowsAsync<DownloadException>(() => downloader.DownloadFileAsync(
            new DownloadRequest(new Uri("https://cdn.modrinth.com/x.jar"), temp.File("x.jar"), ExpectedHash.Sha512(Sha512(Body))),
            null,
            CancellationToken.None));
        Assert.Contains("404", e.Message);
        Assert.Single(web.Requests);
    }

    [Fact]
    public async Task AServerErrorIsRetriedAndCanRecover()
    {
        var calls = 0;
        var web = new FakeWeb(_ => Interlocked.Increment(ref calls) == 1 ? FakeWeb.Status(HttpStatusCode.BadGateway) : FakeWeb.Ok(Body));
        using var temp = new TempFolder();
        using var downloader = Make(web);
        await downloader.DownloadFileAsync(
            new DownloadRequest(new Uri("https://cdn.modrinth.com/x.jar"), temp.File("x.jar"), ExpectedHash.Sha512(Sha512(Body))),
            null,
            CancellationToken.None);
        Assert.Equal(2, calls);
        Assert.Equal(Body, File.ReadAllBytes(temp.File("x.jar")));
    }

    [Fact]
    public async Task DownloadAllStopsAtTheFirstFailure()
    {
        var web = new FakeWeb(url => url.AbsolutePath.Contains("bad") ? FakeWeb.Status(HttpStatusCode.NotFound) : FakeWeb.Ok(Body));
        using var temp = new TempFolder();
        using var downloader = Make(web);
        var requests = new List<DownloadRequest>();
        for (var k = 0; k < 6; k++)
        {
            requests.Add(new DownloadRequest(new Uri($"https://cdn.modrinth.com/good{k}.jar"), temp.File($"good{k}.jar"), ExpectedHash.Sha512(Sha512(Body))));
        }

        requests.Insert(3, new DownloadRequest(new Uri("https://cdn.modrinth.com/bad.jar"), temp.File("bad.jar"), ExpectedHash.Sha512(Sha512(Body))));
        await Assert.ThrowsAsync<DownloadException>(() => downloader.DownloadAllAsync(requests, null, CancellationToken.None));
        Assert.Empty(Directory.GetFiles(temp.Path, "*.part"));
        Assert.False(File.Exists(temp.File("bad.jar")));
    }

    [Fact]
    public async Task DownloadAllGetsEverything()
    {
        var web = new FakeWeb(_ => FakeWeb.Ok(Body));
        using var temp = new TempFolder();
        using var downloader = Make(web);
        var requests = Enumerable.Range(0, 10)
            .Select(k => new DownloadRequest(new Uri($"https://cdn.modrinth.com/m{k}.jar"), temp.File($"m{k}.jar"), ExpectedHash.Sha512(Sha512(Body))))
            .ToList();
        long counted = 0;
        await downloader.DownloadAllAsync(requests, new SyncProgress(n => Interlocked.Add(ref counted, n)), CancellationToken.None);
        Assert.Equal(10, Directory.GetFiles(temp.Path, "*.jar").Length);
        Assert.Equal(10 * Body.Length, counted);
    }

    [Fact]
    public async Task ReleaseSourcePicksTheNewestPackReleaseAndCachesIt()
    {
        using var temp = new TempFolder();
        var zipPath = temp.File("release.zip");
        Fixtures.WriteReleaseZip(zipPath, Fixtures.PackTexts(Fixtures.ReleaseJson("1.1.0")));
        var zip = File.ReadAllBytes(zipPath);
        var releases = "[" +
            "{\"tag_name\":\"app-v9.0.0\",\"draft\":false,\"prerelease\":false}," +
            "{\"tag_name\":\"v2.0.0\",\"draft\":true,\"prerelease\":false}," +
            "{\"tag_name\":\"v1.9.0\",\"draft\":false,\"prerelease\":true}," +
            "{\"tag_name\":\"v1.1.0\",\"draft\":false,\"prerelease\":false,\"html_url\":\"https://github.com/o/r/releases/tag/v1.1.0\",\"body\":\"Notes\"}," +
            "{\"tag_name\":\"v1.0.2\",\"draft\":false,\"prerelease\":false}]";
        var web = new FakeWeb(url =>
        {
            var path = url.AbsolutePath;
            if (url.Host == "api.github.com") return FakeWeb.Ok(releases);
            if (path.EndsWith("/v1.1.0/SHA256SUMS", StringComparison.Ordinal)) return FakeWeb.Ok(Sha256(zip) + "  CosmioCraft-1.1.0.zip\n");
            if (path.EndsWith("/v1.1.0/CosmioCraft-1.1.0.zip", StringComparison.Ordinal)) return FakeWeb.Ok(zip);
            return FakeWeb.Status(HttpStatusCode.NotFound);
        });
        using var downloader = Make(web);
        var source = new ReleaseSource(downloader, "o/r", temp.File("cache"), "CosmioCraft");

        var latest = await source.FindLatestAsync(CancellationToken.None);
        Assert.Equal("1.1.0", latest.Version);
        Assert.Equal("Notes", latest.Notes);

        var data = await source.LoadAsync(latest, CancellationToken.None);
        Assert.Equal("1.1.0", data.Version);
        Assert.True(File.Exists(temp.File(Path.Combine("cache", "1.1.0", "mods.json"))));
        Assert.False(File.Exists(temp.File(Path.Combine("cache", "1.1.0", "CosmioCraft-1.1.0.zip"))));

        // The second load comes from the cache: no new zip download.
        var before = web.Requests.Count(u => u.AbsolutePath.EndsWith(".zip", StringComparison.Ordinal));
        await source.LoadAsync(latest, CancellationToken.None);
        Assert.Equal(before, web.Requests.Count(u => u.AbsolutePath.EndsWith(".zip", StringComparison.Ordinal)));
        Assert.Equal("1.1.0", source.LoadNewestCached()!.Version);
    }

    /// <summary>Progress&lt;T&gt; posts to a thread pool; tests need the calls to have happened when the await returns.</summary>
    private sealed class SyncProgress : IProgress<long>
    {
        private readonly Action<long> report;

        public SyncProgress(Action<long> report)
        {
            this.report = report;
        }

        public void Report(long value) => report(value);
    }
}
