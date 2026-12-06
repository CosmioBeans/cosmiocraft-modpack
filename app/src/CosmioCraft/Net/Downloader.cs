using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using CosmioCraft.Logging;

namespace CosmioCraft.Net;

/// <summary>One file to fetch: where from, where to, and the checksum (and size, if known) it must match.</summary>
internal sealed class DownloadRequest
{
    public DownloadRequest(Uri url, string destination, ExpectedHash hash, long? size = null)
    {
        Url = url ?? throw new ArgumentNullException(nameof(url));
        Destination = destination ?? throw new ArgumentNullException(nameof(destination));
        Hash = hash ?? throw new ArgumentNullException(nameof(hash));
        Size = size;
    }

    public Uri Url { get; }

    public string Destination { get; }

    public ExpectedHash Hash { get; }

    public long? Size { get; }
}

internal sealed class DownloadException : Exception
{
    public DownloadException(string url, string problem, bool permanent = false, Exception? inner = null)
        : base($"Couldn't download {url} ({problem}).", inner)
    {
        Url = url;
        Problem = problem;
        Permanent = permanent;
    }

    public string Url { get; }

    public string Problem { get; }

    /// <summary>Trying again can't help (for example the site isn't allowed).</summary>
    public bool Permanent { get; }

    /// <summary>Set when GitHub's hourly request limit for this network is used up: when it starts again.</summary>
    public DateTimeOffset? RateLimitResets { get; init; }
}

/// <summary>
/// Fetches files from the pack's known sites only, following redirects by hand so that every hop is checked.
/// A file is written next to its destination as ".part", checked, and only then moved into place.
/// </summary>
internal sealed class Downloader : IDisposable
{
    private const int MaxRedirects = 8;

    private static readonly HashSet<string> AllowedHosts = new(StringComparer.OrdinalIgnoreCase)
    {
        "github.com",
        "api.github.com",
        "objects.githubusercontent.com",
        "release-assets.githubusercontent.com",
        "github-releases.githubusercontent.com",
        "cdn.modrinth.com",
        "maven.neoforged.net",
        "maven.ftb.dev",
        "api.adoptium.net",
    };

    private readonly HttpClient http;
    private readonly int attempts;
    private readonly Func<int, TimeSpan> backoff;

    static Downloader()
    {
        // .NET Framework allows only 2 connections per site by default.
        if (ServicePointManager.DefaultConnectionLimit < 16) ServicePointManager.DefaultConnectionLimit = 16;
    }

    public Downloader()
        : this(new HttpClientHandler
        {
            AllowAutoRedirect = false,
            AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate,
            UseCookies = false,
        })
    {
    }

    internal Downloader(HttpMessageHandler handler, int attempts = 3, Func<int, TimeSpan>? backoff = null)
    {
        http = new HttpClient(handler, disposeHandler: true) { Timeout = Timeout.InfiniteTimeSpan };
        http.DefaultRequestHeaders.UserAgent.ParseAdd(AppInfo.UserAgent);
        this.attempts = Math.Max(1, attempts);
        this.backoff = backoff ?? (attempt => TimeSpan.FromSeconds(2 * attempt));
    }

    /// <summary>How long a download may go without receiving anything before it is retried.</summary>
    public TimeSpan StallTimeout { get; set; } = TimeSpan.FromSeconds(60);

    public static bool IsAllowed(Uri url) =>
        url.IsAbsoluteUri
        && url.Scheme == Uri.UriSchemeHttps
        && url.Port == 443
        && string.IsNullOrEmpty(url.UserInfo)
        && AllowedHosts.Contains(url.Host);

    /// <summary>Fetches a small text (an API answer, SHA256SUMS). Retried like a download.</summary>
    public async Task<string> GetStringAsync(Uri url, string? accept, int maxBytes, CancellationToken cancel)
    {
        string problem = "no answer";
        Exception? last = null;
        for (var attempt = 1; attempt <= attempts; attempt++)
        {
            cancel.ThrowIfCancellationRequested();
            try
            {
                using var stall = CancellationTokenSource.CreateLinkedTokenSource(cancel);
                stall.CancelAfter(StallTimeout);
                using var response = await SendAsync(url, accept, stall.Token).ConfigureAwait(false);
                using var registration = stall.Token.Register(response.Dispose);
                using var input = await response.Content.ReadAsStreamAsync().ConfigureAwait(false);
                using var buffer = new MemoryStream();
                var chunk = new byte[16384];
                int n;
                while ((n = await input.ReadAsync(chunk, 0, chunk.Length, stall.Token).ConfigureAwait(false)) > 0)
                {
                    if (buffer.Length + n > maxBytes) throw new DownloadException(url.ToString(), "the answer is too big", permanent: true);
                    buffer.Write(chunk, 0, n);
                }

                return new UTF8Encoding(false).GetString(buffer.ToArray()).TrimStart((char)0xFEFF);
            }
            catch (DownloadException e) when (e.Permanent)
            {
                throw;
            }
            catch (Exception e) when (!(e is OutOfMemoryException))
            {
                if (cancel.IsCancellationRequested) throw new OperationCanceledException(cancel);
                problem = Describe(e);
                last = e;
                Log.Warn($"Try {attempt} of {attempts} to fetch {url} failed: {problem}");
            }

            if (attempt < attempts) await Task.Delay(backoff(attempt), cancel).ConfigureAwait(false);
        }

        throw new DownloadException(url.ToString(), problem, inner: last);
    }

    /// <summary>
    /// Downloads one file, checking its size and checksum. Retried up to 3 times. <paramref name="progress"/> gets the
    /// number of new bytes (negative when a failed try is taken back), so it can be summed across parallel downloads.
    /// </summary>
    public async Task DownloadFileAsync(DownloadRequest request, IProgress<long>? progress, CancellationToken cancel)
    {
        var directory = Path.GetDirectoryName(Path.GetFullPath(request.Destination))!;
        Directory.CreateDirectory(directory);
        var part = request.Destination + ".part";
        string problem = "no answer";
        Exception? last = null;
        for (var attempt = 1; attempt <= attempts; attempt++)
        {
            cancel.ThrowIfCancellationRequested();
            var counted = new Counter();
            try
            {
                await DownloadOnceAsync(request, part, counted, progress, cancel).ConfigureAwait(false);
                if (File.Exists(request.Destination)) File.Delete(request.Destination);
                File.Move(part, request.Destination);
                return;
            }
            catch (DownloadException e) when (e.Permanent)
            {
                TryDelete(part);
                Uncount(progress, counted);
                throw;
            }
            catch (Exception e) when (!(e is OutOfMemoryException))
            {
                TryDelete(part);
                Uncount(progress, counted);
                if (cancel.IsCancellationRequested) throw new OperationCanceledException(cancel);
                problem = Describe(e);
                last = e;
                Log.Warn($"Try {attempt} of {attempts} to download {request.Url} failed: {problem}");
            }

            if (attempt < attempts) await Task.Delay(backoff(attempt), cancel).ConfigureAwait(false);
        }

        throw new DownloadException(request.Url.ToString(), problem, inner: last);
    }

    /// <summary>Downloads several files, <paramref name="parallel"/> at a time. The first failure stops the rest.</summary>
    public async Task DownloadAllAsync(IReadOnlyList<DownloadRequest> requests, IProgress<long>? progress, CancellationToken cancel, int parallel = 4)
    {
        using var stopAll = CancellationTokenSource.CreateLinkedTokenSource(cancel);
        using var gate = new SemaphoreSlim(Math.Max(1, parallel));
        var failure = (Exception?)null;
        var failureLock = new object();

        async Task RunOne(DownloadRequest request)
        {
            await gate.WaitAsync(stopAll.Token).ConfigureAwait(false);
            try
            {
                await DownloadFileAsync(request, progress, stopAll.Token).ConfigureAwait(false);
            }
            catch (Exception e) when (!(e is OperationCanceledException))
            {
                lock (failureLock) failure ??= e;
                stopAll.Cancel();
            }
            finally
            {
                gate.Release();
            }
        }

        var tasks = requests.Select(RunOne).ToList();
        try
        {
            await Task.WhenAll(tasks).ConfigureAwait(false);
        }
        catch (OperationCanceledException)
        {
            // Either the player cancelled or another download failed; both are handled below.
        }

        if (failure != null) throw failure;
        cancel.ThrowIfCancellationRequested();
    }

    public void Dispose() => http.Dispose();

    private async Task DownloadOnceAsync(DownloadRequest request, string part, Counter counted, IProgress<long>? progress, CancellationToken cancel)
    {
        var url = request.Url.ToString();
        using var stall = CancellationTokenSource.CreateLinkedTokenSource(cancel);
        stall.CancelAfter(StallTimeout);
        using var response = await SendAsync(request.Url, null, stall.Token).ConfigureAwait(false);

        // On .NET Framework a read from the network ignores its token, so a stall closes the response instead.
        using var registration = stall.Token.Register(response.Dispose);
        using var algorithm = Hashing.Create(request.Hash.Kind);
        using (var input = await response.Content.ReadAsStreamAsync().ConfigureAwait(false))
        using (var output = new FileStream(part, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 16, useAsync: true))
        {
            var buffer = new byte[1 << 16];
            while (true)
            {
                stall.CancelAfter(StallTimeout);
                var n = await input.ReadAsync(buffer, 0, buffer.Length, stall.Token).ConfigureAwait(false);
                if (n == 0) break;
                algorithm.TransformBlock(buffer, 0, n, null, 0);
                await output.WriteAsync(buffer, 0, n, stall.Token).ConfigureAwait(false);
                counted.Value += n;
                progress?.Report(n);
                if (request.Size is long most && counted.Value > most) throw new DownloadException(url, "the file is bigger than it should be");
            }

            await output.FlushAsync(stall.Token).ConfigureAwait(false);
        }

        algorithm.TransformFinalBlock(new byte[0], 0, 0);
        if (request.Size is long size && counted.Value != size)
        {
            throw new DownloadException(url, $"the file is {counted.Value} bytes instead of {size}");
        }

        if (!request.Hash.Matches(algorithm.Hash))
        {
            throw new DownloadException(url, $"the file doesn't match its {request.Hash.Name} checksum");
        }
    }

    private async Task<HttpResponseMessage> SendAsync(Uri url, string? accept, CancellationToken cancel)
    {
        var current = url;
        for (var hop = 0; hop <= MaxRedirects; hop++)
        {
            if (!IsAllowed(current))
            {
                throw new DownloadException(url.ToString(), $"{current.Host} is not one of the pack's download sites", permanent: true);
            }

            HttpResponseMessage response;
            using (var message = new HttpRequestMessage(HttpMethod.Get, current))
            {
                if (accept != null) message.Headers.Accept.ParseAdd(accept);
                response = await http.SendAsync(message, HttpCompletionOption.ResponseHeadersRead, cancel).ConfigureAwait(false);
            }

            var code = (int)response.StatusCode;
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308)
            {
                var location = response.Headers.Location;
                response.Dispose();
                if (location is null) throw new DownloadException(url.ToString(), "the site redirected to nowhere");
                current = location.IsAbsoluteUri ? location : new Uri(current, location);
                continue;
            }

            if ((code == 403 || code == 429) && RateLimitReset(response) is DateTimeOffset resets)
            {
                response.Dispose();
                throw new DownloadException(url.ToString(), "GitHub's hourly request limit for this network is used up", permanent: true) { RateLimitResets = resets };
            }

            if (!response.IsSuccessStatusCode)
            {
                var problem = $"the site answered {code} {response.ReasonPhrase}";
                response.Dispose();
                throw new DownloadException(url.ToString(), problem, permanent: code == 404 || code == 410);
            }

            return response;
        }

        throw new DownloadException(url.ToString(), "too many redirects", permanent: true);
    }

    /// <summary>GitHub's "X-RateLimit-Remaining: 0" plus "X-RateLimit-Reset: unix seconds", or null.</summary>
    private static DateTimeOffset? RateLimitReset(HttpResponseMessage response)
    {
        static string? Header(HttpResponseMessage r, string name) =>
            r.Headers.TryGetValues(name, out var values) ? values.FirstOrDefault() : null;

        if (Header(response, "X-RateLimit-Remaining") != "0") return null;
        return long.TryParse(Header(response, "X-RateLimit-Reset"), NumberStyles.None, CultureInfo.InvariantCulture, out var seconds)
            ? DateTimeOffset.FromUnixTimeSeconds(seconds)
            : DateTimeOffset.UtcNow.AddHours(1);
    }

    private static string Describe(Exception e) => e switch
    {
        DownloadException d => d.Problem,
        OperationCanceledException => "it stopped receiving data",
        ObjectDisposedException => "it stopped receiving data",
        HttpRequestException h when h.InnerException is WebException w => w.Message,
        _ => e.Message,
    };

    private static void Uncount(IProgress<long>? progress, Counter counted)
    {
        if (counted.Value > 0) progress?.Report(-counted.Value);
    }

    private static void TryDelete(string path)
    {
        try
        {
            if (File.Exists(path)) File.Delete(path);
        }
        catch (IOException)
        {
        }
        catch (UnauthorizedAccessException)
        {
        }
    }

    private sealed class Counter
    {
        public long Value;
    }
}
