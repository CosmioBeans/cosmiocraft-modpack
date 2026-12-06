using System;
using System.Collections.Generic;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Json;
using CosmioCraft.Logging;
using CosmioCraft.Net;
using CosmioCraft.Platform;
using CosmioCraft.Versions;

namespace CosmioCraft.Pack;

/// <summary>A pack release found on GitHub, with the checksum its zip must match.</summary>
internal sealed class ReleaseRef
{
    public string Version { get; init; } = string.Empty;

    public string Tag { get; init; } = string.Empty;

    public string ZipName { get; init; } = string.Empty;

    public Uri ZipUrl { get; init; } = null!;

    public ExpectedHash ZipHash { get; init; } = null!;

    /// <summary>The release page, if known.</summary>
    public Uri? Page { get; init; }

    /// <summary>The release notes (Markdown), if known.</summary>
    public string? Notes { get; init; }
}

/// <summary>Finds pack releases on GitHub and loads their data, keeping a copy in the app's cache.</summary>
internal sealed class ReleaseSource
{
    private const string CompleteMarker = "zip.sha256";

    /// <summary>Pack tags are "v1.2.3" (app releases are "app-v..." and never match).</summary>
    private static readonly Regex PackTag = new(@"^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$", RegexOptions.CultureInvariant);
    private static readonly Regex RepositoryPattern = new(@"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", RegexOptions.CultureInvariant);

    private readonly Downloader downloader;
    private readonly string repository;
    private readonly string cacheRoot;
    private readonly string packName;

    public ReleaseSource(Downloader downloader, string repository, string cacheRoot, string packName)
    {
        if (!RepositoryPattern.IsMatch(repository)) throw new ArgumentException("Not OWNER/NAME: " + repository, nameof(repository));
        this.downloader = downloader;
        this.repository = repository;
        this.cacheRoot = cacheRoot;
        this.packName = packName;
    }

    /// <summary>
    /// The newest pack release. The release list is used rather than GitHub's "latest", because app releases
    /// live in the same repository; drafts and pre-releases are skipped.
    /// </summary>
    public async Task<ReleaseRef> FindLatestAsync(CancellationToken cancel)
    {
        var url = new Uri($"https://api.github.com/repos/{repository}/releases?per_page=50");
        var text = await downloader.GetStringAsync(url, "application/vnd.github+json", 8 * 1024 * 1024, cancel).ConfigureAwait(false);
        JsonArray list;
        try
        {
            list = JsonNode.Parse(text) as JsonArray ?? throw new PackDataException("GitHub's release list", "is not a list");
        }
        catch (JsonException e)
        {
            throw new PackDataException("GitHub's release list", e.Message);
        }

        JsonObject? best = null;
        string? bestVersion = null;
        foreach (var node in list)
        {
            if (node is not JsonObject release) continue;
            if (release.GetBool("draft") == true || release.GetBool("prerelease") == true) continue;
            var match = PackTag.Match(release.GetString("tag_name") ?? string.Empty);
            if (!match.Success) continue;
            var version = match.Groups[1].Value;
            if (bestVersion is null || VersionCompare.Compare(version, bestVersion) > 0)
            {
                best = release;
                bestVersion = version;
            }
        }

        if (best is null || bestVersion is null) throw new PackDataException("GitHub", "has no pack release yet");
        Uri.TryCreate(best.GetString("html_url"), UriKind.Absolute, out var page);
        return await ResolveAsync(bestVersion, page, best.GetString("body"), cancel).ConfigureAwait(false);
    }

    /// <summary>A given pack version, for example to reinstall the one the player has.</summary>
    public Task<ReleaseRef> FindVersionAsync(string version, CancellationToken cancel)
    {
        var tag = "v" + version.TrimStart('v', 'V');
        var match = PackTag.Match(tag);
        if (!match.Success) throw new ArgumentException("Not a pack version: " + version, nameof(version));
        return ResolveAsync(match.Groups[1].Value, null, null, cancel);
    }

    /// <summary>The release's data, from the cache if it is there and matches, otherwise from the release zip.</summary>
    public async Task<PackData> LoadAsync(ReleaseRef release, CancellationToken cancel)
    {
        var folder = Path.Combine(cacheRoot, release.Version);
        var cached = TryLoadCached(folder, release.ZipHash.Hex);
        if (cached != null) return cached;

        Directory.CreateDirectory(folder);
        var marker = Path.Combine(folder, CompleteMarker);
        if (File.Exists(marker)) File.Delete(marker);
        var zipPath = Path.Combine(folder, release.ZipName);
        try
        {
            await downloader.DownloadFileAsync(new DownloadRequest(release.ZipUrl, zipPath, release.ZipHash), null, cancel).ConfigureAwait(false);
            var data = PackData.FromZip(zipPath, packName);
            if (!string.Equals(data.Release.Version, release.Version, StringComparison.OrdinalIgnoreCase))
            {
                throw new PackDataException("release.json", $"says version {data.Release.Version}, but the release is {release.Version}");
            }

            data.SaveTo(folder);
            AtomicFile.WriteAllText(marker, release.ZipHash.Hex + "\n");
            Log.Info($"Pack {release.Version} data saved to the cache.");
            return data;
        }
        finally
        {
            try
            {
                if (File.Exists(zipPath)) File.Delete(zipPath);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
            }
        }
    }

    /// <summary>The newest release in the cache, for when GitHub can't be reached.</summary>
    public PackData? LoadNewestCached()
    {
        if (!Directory.Exists(cacheRoot)) return null;
        var versions = new List<string>();
        foreach (var dir in Directory.GetDirectories(cacheRoot))
        {
            var name = Path.GetFileName(dir);
            if (PackTag.IsMatch("v" + name) && File.Exists(Path.Combine(dir, CompleteMarker))) versions.Add(name);
        }

        versions.Sort((a, b) => VersionCompare.Compare(b, a));
        foreach (var version in versions)
        {
            var data = TryLoadCached(Path.Combine(cacheRoot, version), null);
            if (data != null) return data;
        }

        return null;
    }

    private async Task<ReleaseRef> ResolveAsync(string version, Uri? page, string? notes, CancellationToken cancel)
    {
        var tag = "v" + version;
        var baseUrl = $"https://github.com/{repository}/releases/download/{tag}/";
        var sums = Sha256Sums.Parse(await downloader.GetStringAsync(new Uri(baseUrl + "SHA256SUMS"), null, 64 * 1024, cancel).ConfigureAwait(false));
        var zipName = $"{packName}-{version}.zip";
        if (!sums.TryGetValue(zipName, out var hex)) throw new PackDataException("SHA256SUMS", $"has no line for {zipName}");
        return new ReleaseRef
        {
            Version = version,
            Tag = tag,
            ZipName = zipName,
            ZipUrl = new Uri(baseUrl + Uri.EscapeDataString(zipName)),
            ZipHash = ExpectedHash.Sha256(hex),
            Page = page ?? new Uri($"https://github.com/{repository}/releases/tag/{tag}"),
            Notes = notes,
        };
    }

    private static PackData? TryLoadCached(string folder, string? zipSha256)
    {
        var marker = Path.Combine(folder, CompleteMarker);
        if (!File.Exists(marker)) return null;
        try
        {
            if (zipSha256 != null && !string.Equals(AtomicFile.ReadAllText(marker).Trim(), zipSha256, StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }

            return PackData.FromFolder(folder);
        }
        catch (PackDataException e)
        {
            Log.Warn("The cached pack data in " + folder + " can't be used: " + e.Message);
            return null;
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
        {
            Log.Warn("The cached pack data in " + folder + " can't be read: " + e.Message);
            return null;
        }
    }
}
