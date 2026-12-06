using System;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Json;
using CosmioCraft.Logging;
using CosmioCraft.Net;
using CosmioCraft.Platform;

namespace CosmioCraft.Java;

/// <summary>
/// Downloads the Eclipse Temurin 21 JRE (about 50 MB) into %LOCALAPPDATA%\CosmioCraft\java\21, for a PC with no
/// Java 21 at all. Only used after the player agrees.
/// </summary>
internal static class Temurin
{
    public static async Task<JavaInstall> DownloadJre21Async(Downloader downloader, string javaRoot, IProgress<long>? progress, CancellationToken cancel)
    {
        var arch = RuntimeInformation.OSArchitecture == Architecture.Arm64 ? "aarch64" : "x64";
        var asset = await FindAssetAsync(downloader, arch, cancel).ConfigureAwait(false);
        if (asset is null && arch != "x64") asset = await FindAssetAsync(downloader, "x64", cancel).ConfigureAwait(false);
        if (asset is null) throw new DownloadException("https://api.adoptium.net/", "it doesn't list a Java 21 for Windows", permanent: true);

        var target = Path.Combine(javaRoot, JavaFinder.Wanted.ToString(System.Globalization.CultureInfo.InvariantCulture));
        var work = Path.Combine(javaRoot, "download-" + Guid.NewGuid().ToString("N").Substring(0, 8));
        Directory.CreateDirectory(work);
        try
        {
            var zip = Path.Combine(work, asset.Value.Name);
            Log.Info("Downloading Java: " + asset.Value.Link);
            await downloader.DownloadFileAsync(new DownloadRequest(asset.Value.Link, zip, ExpectedHash.Sha256(asset.Value.Sha256), asset.Value.Size), progress, cancel).ConfigureAwait(false);
            var unpacked = Path.Combine(work, "unpacked");
            SafeZip.ExtractAll(zip, unpacked);
            var home = Directory.GetDirectories(unpacked).FirstOrDefault(d => File.Exists(Path.Combine(d, "bin", "java.exe")))
                ?? throw new InvalidDataException("The Java download has no bin\\java.exe.");
            if (JavaFinder.ReadMajor(home) != JavaFinder.Wanted) throw new InvalidDataException("The Java download isn't Java 21.");
            if (Directory.Exists(target)) Directory.Delete(target, recursive: true);
            Directory.Move(home, target);
            Log.Info("Java 21 is now in " + target);
            return new JavaInstall(target, JavaFinder.Wanted, "the app's own download");
        }
        finally
        {
            try
            {
                Directory.Delete(work, recursive: true);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
            }
        }
    }

    private static async Task<(string Name, Uri Link, string Sha256, long Size)?> FindAssetAsync(Downloader downloader, string arch, CancellationToken cancel)
    {
        var url = new Uri($"https://api.adoptium.net/v3/assets/latest/{JavaFinder.Wanted}/hotspot?architecture={arch}&image_type=jre&os=windows&vendor=eclipse");
        var text = await downloader.GetStringAsync(url, "application/json", 1024 * 1024, cancel).ConfigureAwait(false);
        JsonNode list;
        try
        {
            list = JsonNode.Parse(text);
        }
        catch (JsonException e)
        {
            throw new DownloadException(url.ToString(), "the answer isn't valid JSON: " + e.Message);
        }

        foreach (var item in (list as JsonArray)?.OfType<JsonObject>() ?? Enumerable.Empty<JsonObject>())
        {
            var package = item.GetObject("binary")?.GetObject("package");
            var name = package?.GetString("name");
            var link = package?.GetString("link");
            var sha = package?.GetString("checksum");
            var size = package?.GetLong("size");
            if (name is null || link is null || sha is null || size is null) continue;
            if (!name.EndsWith(".zip", StringComparison.OrdinalIgnoreCase) || !Pack.PackReader.IsSafeFileName(name)) continue;
            if (!Uri.TryCreate(link, UriKind.Absolute, out var uri) || !Downloader.IsAllowed(uri)) continue;
            if (sha.Length != 64 || !Hashing.IsHex(sha)) continue;
            return (name, uri, sha, size.Value);
        }

        return null;
    }
}
