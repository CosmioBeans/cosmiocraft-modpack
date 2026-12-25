import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempFolder } from './helpers.ts';
import { createHttp, isAllowedUrl, type FetchLike } from '../src/core/http.ts';

const ok = (text: string) => Promise.resolve(new Response(text, { status: 200 }));

/**
 * An answer that sends `pieces` one at a time, `gapMs` apart. Like a real fetch, it breaks off when the request's
 * signal fires, even after the answer has started.
 */
function trickle(pieces: string[], gapMs: number): FetchLike {
  return (_url, init) => {
    const signal = init.signal ?? undefined;
    let stopped = false;
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        signal?.addEventListener(
          'abort',
          () => {
            stopped = true;
            try {
              controller.error(signal.reason);
            } catch {
              // Already finished.
            }
          },
          { once: true },
        );
        for (const piece of pieces) {
          await new Promise((resolve) => setTimeout(resolve, gapMs));
          if (stopped) return;
          controller.enqueue(new TextEncoder().encode(piece));
        }
        controller.close();
      },
      cancel() {
        stopped = true;
      },
    });
    return Promise.resolve(new Response(body, { status: 200 }));
  };
}

/**
 * An answer that starts and then never sends a piece. Only giving up ends it, so a test with it does not depend on
 * which of two timers runs first on a busy computer.
 */
function silent(): FetchLike {
  return (_url, init) => {
    const signal = init.signal ?? undefined;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        signal?.addEventListener(
          'abort',
          () => {
            try {
              controller.error(signal.reason);
            } catch {
              // Already ended.
            }
          },
          { once: true },
        );
      },
    });
    return Promise.resolve(new Response(body, { status: 200 }));
  };
}

describe('web requests', () => {
  it('go only to the listed sites, over HTTPS, on the usual port', () => {
    expect(isAllowedUrl('https://api.github.com/repos/x/y/releases')).toBe(true);
    expect(isAllowedUrl('http://api.github.com/')).toBe(false);
    expect(isAllowedUrl('https://api.github.com:8443/')).toBe(false);
    expect(isAllowedUrl('https://example.com/')).toBe(false);
    expect(isAllowedUrl('https://api.github.com.example.com/')).toBe(false);
    expect(isAllowedUrl('not a url')).toBe(false);
    expect(isAllowedUrl('https://user:pass@api.github.com/')).toBe(false);
  });

  it('name the program and nothing about the player', async () => {
    const fetch = vi.fn<FetchLike>(() => ok('hi'));
    const http = createHttp({ userAgent: 'CosmioCraft-App/0.2.0', fetch });
    expect(await http.getText('https://api.github.com/x', { accept: 'application/json' })).toBe(
      'hi',
    );
    const headers = fetch.mock.calls[0]?.[1].headers;
    expect(headers).toEqual({ 'User-Agent': 'CosmioCraft-App/0.2.0', Accept: 'application/json' });
  });

  it('refuse other sites without asking them', async () => {
    const fetch = vi.fn<FetchLike>(() => ok(''));
    const http = createHttp({ userAgent: 'x', fetch });
    await expect(http.getText('https://example.com/')).rejects.toMatchObject({
      problem: 'not-allowed',
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('tell a network failure from an error answer', async () => {
    const offline = createHttp({
      userAgent: 'x',
      fetch: () => Promise.reject(new TypeError('fetch failed')),
    });
    await expect(offline.getText('https://github.com/')).rejects.toMatchObject({
      problem: 'offline',
    });
    const notFound = createHttp({
      userAgent: 'x',
      fetch: () => Promise.resolve(new Response('', { status: 404 })),
    });
    await expect(notFound.getText('https://github.com/')).rejects.toMatchObject({
      problem: 'status',
    });
  });

  it("tell GitHub's rate limit from being offline or refused", async () => {
    const answer = (status: number, headers: Record<string, string>) =>
      createHttp({
        userAgent: 'x',
        fetch: () => Promise.resolve(new Response('{}', { status, headers })),
        now: () => 1_000_000,
      });
    // The hourly limit: 403 with no requests left, until the reset time.
    await expect(
      answer(403, {
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': '1800',
      }).getText('https://api.github.com/x'),
    ).rejects.toMatchObject({ problem: 'rate-limited', status: 403, retryAt: 1_800_000 });
    // The secondary limit: retry-after in seconds.
    await expect(
      answer(429, { 'retry-after': '60' }).getText('https://api.github.com/x'),
    ).rejects.toMatchObject({ problem: 'rate-limited', status: 429, retryAt: 1_060_000 });
    await expect(answer(429, {}).getText('https://api.github.com/x')).rejects.toMatchObject({
      problem: 'rate-limited',
      retryAt: null,
    });
    // A 403 with requests left is a refusal, not a limit.
    await expect(
      answer(403, { 'x-ratelimit-remaining': '42' }).getText('https://api.github.com/x'),
    ).rejects.toMatchObject({ problem: 'status', status: 403 });
  });

  it('try a small file again after a network failure or a server error, when asked', async () => {
    let calls = 0;
    const flaky = vi.fn<FetchLike>(() => {
      calls++;
      if (calls === 1) return Promise.reject(new TypeError('reset'));
      if (calls === 2) return Promise.resolve(new Response('', { status: 502 }));
      return ok('sums');
    });
    const http = createHttp({ userAgent: 'x', fetch: flaky, backoffMs: () => 0 });
    expect(await http.getText('https://github.com/SHA256SUMS', { retry: true })).toBe('sums');
    expect(flaky).toHaveBeenCalledTimes(3);

    // Without asking, one failure is the answer; a rate limit is never tried again.
    calls = 0;
    await expect(http.getText('https://github.com/SHA256SUMS')).rejects.toMatchObject({
      problem: 'offline',
    });
    const limited = vi.fn<FetchLike>(() =>
      Promise.resolve(new Response('', { status: 429, headers: { 'retry-after': '5' } })),
    );
    const strict = createHttp({ userAgent: 'x', fetch: limited, backoffMs: () => 0 });
    await expect(strict.getText('https://github.com/x', { retry: true })).rejects.toMatchObject({
      problem: 'rate-limited',
    });
    expect(limited).toHaveBeenCalledTimes(1);
  });

  it('ask whether a text changed since the copy the app has', async () => {
    const fetch = vi.fn<FetchLike>((_url, init) => {
      const headers = init.headers as Record<string, string>;
      return Promise.resolve(
        headers['If-None-Match'] === '"v1"'
          ? new Response(null, { status: 304 })
          : new Response('[1]', { status: 200, headers: { etag: '"v1"' } }),
      );
    });
    const http = createHttp({ userAgent: 'x', fetch });
    expect(await http.getTextIfChanged('https://api.github.com/x', { etag: null })).toEqual({
      changed: true,
      text: '[1]',
      etag: '"v1"',
    });
    expect(fetch.mock.calls[0]?.[1].headers).not.toHaveProperty('If-None-Match');
    expect(await http.getTextIfChanged('https://api.github.com/x', { etag: '"v1"' })).toEqual({
      changed: false,
    });
    expect(await http.getTextIfChanged('https://api.github.com/x', { etag: '"v0"' })).toEqual({
      changed: true,
      text: '[1]',
      etag: '"v1"',
    });
  });

  it('stop reading an answer that is too large', async () => {
    const http = createHttp({ userAgent: 'x', fetch: () => ok('x'.repeat(5000)) });
    await expect(http.getText('https://github.com/', { maxBytes: 1000 })).rejects.toMatchObject({
      problem: 'too-big',
    });
  });

  it('refuse an answer that a redirect brought from another site', async () => {
    const moved = (to: string) => {
      const response = new Response('moved', { status: 200 });
      Object.defineProperty(response, 'url', { value: to });
      return Promise.resolve(response);
    };
    const away = createHttp({ userAgent: 'x', fetch: () => moved('https://example.com/x') });
    await expect(away.getText('https://github.com/a')).rejects.toMatchObject({
      problem: 'not-allowed',
    });
    const fine = createHttp({
      userAgent: 'x',
      fetch: () => moved('https://release-assets.githubusercontent.com/b'),
    });
    expect(await fine.getText('https://github.com/a')).toBe('moved');
  });

  it('read a slow answer to the end while it keeps arriving, and give up on one that stops', async () => {
    // Six pieces 30 ms apart take longer than the 50 ms the answer has to start. The limit between two pieces is
    // far above what a late timer adds.
    const slow = createHttp({
      userAgent: 'x',
      fetch: trickle(['a', 'b', 'c', 'd', 'e', 'f'], 30),
      timeoutMs: 50,
      stallMs: 10_000,
    });
    expect(await slow.getText('https://github.com/')).toBe('abcdef');

    const stuck = createHttp({ userAgent: 'x', fetch: silent(), timeoutMs: 10_000, stallMs: 50 });
    await expect(stuck.getText('https://github.com/')).rejects.toMatchObject({
      problem: 'offline',
    });
  });
});

const sha512 = (data: string) => createHash('sha512').update(data).digest('hex');
const noWait = { attempts: 3, backoffMs: () => 0 };

/** An answer body that sends `text`, then breaks off as a dropped connection does. */
function brokenOff(text: string): ReadableStream<Uint8Array> {
  let sent = false;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent) {
        controller.error(new TypeError('connection reset'));
        return;
      }
      sent = true;
      controller.enqueue(new TextEncoder().encode(text));
    },
  });
}

describe('downloads', () => {
  it('put a file in place only once its checksum matches', async () => {
    const dir = await tempFolder();
    const file = join(dir, 'mods', 'a.jar');
    const progress: number[] = [];
    const http = createHttp({ userAgent: 'x', fetch: () => ok('jar bytes'), ...noWait });
    await http.download('https://cdn.modrinth.com/a.jar', file, {
      hash: { algorithm: 'sha512', hex: sha512('jar bytes') },
      size: 9,
      onProgress: (received) => progress.push(received),
    });
    expect(await readFile(file, 'utf8')).toBe('jar bytes');
    expect(progress.at(-1)).toBe(9);
    expect(await readdir(join(dir, 'mods'))).toEqual(['a.jar']);
  });

  it("end when the file can't be written, instead of waiting for it", async () => {
    const dir = await tempFolder();
    // A folder in the part's place refuses every write, as a full drive or an antivirus does.
    await mkdir(join(dir, 'a.jar.part'));
    const bytes = 'x'.repeat(300_000);
    const http = createHttp({ userAgent: 'x', fetch: () => ok(bytes), ...noWait });
    await expect(
      http.download('https://cdn.modrinth.com/a.jar', join(dir, 'a.jar'), {
        hash: { algorithm: 'sha512', hex: sha512(bytes) },
      }),
    ).rejects.toMatchObject({ problem: 'disk' });
  });

  it('never keep a damaged file, after trying again', async () => {
    const dir = await tempFolder();
    const fetch = vi.fn<FetchLike>(() => ok('not the jar'));
    const http = createHttp({ userAgent: 'x', fetch, ...noWait });
    await expect(
      http.download('https://cdn.modrinth.com/a.jar', join(dir, 'a.jar'), {
        hash: { algorithm: 'sha512', hex: sha512('jar bytes') },
      }),
    ).rejects.toMatchObject({ problem: 'damaged' });
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(await readdir(dir)).toEqual([]);
  });

  it('try again after a network failure, but not after a missing file', async () => {
    const dir = await tempFolder();
    let calls = 0;
    const flaky = createHttp({
      userAgent: 'x',
      fetch: () => (++calls === 1 ? Promise.reject(new TypeError('reset')) : ok('jar bytes')),
      ...noWait,
    });
    await flaky.download('https://cdn.modrinth.com/a.jar', join(dir, 'a.jar'), {
      hash: { algorithm: 'sha512', hex: sha512('jar bytes') },
    });
    expect(calls).toBe(2);

    const missing = vi.fn<FetchLike>(() => Promise.resolve(new Response('', { status: 404 })));
    const http = createHttp({ userAgent: 'x', fetch: missing, ...noWait });
    await expect(
      http.download('https://cdn.modrinth.com/b.jar', join(dir, 'b.jar'), {
        hash: { algorithm: 'sha512', hex: sha512('x') },
      }),
    ).rejects.toMatchObject({ problem: 'status', status: 404 });
    expect(missing).toHaveBeenCalledTimes(1);
  });

  it('let a big file take as long as it needs while it keeps arriving', async () => {
    // A big mod on a slow connection: the whole download takes far longer than the answer had to start.
    const dir = await tempFolder();
    const pieces = Array.from({ length: 8 }, (_, i) => `piece ${i};`);
    const fetch = vi.fn(trickle(pieces, 25));
    const http = createHttp({ userAgent: 'x', fetch, timeoutMs: 50, stallMs: 10_000, ...noWait });
    await http.download('https://cdn.modrinth.com/big.jar', join(dir, 'big.jar'), {
      hash: { algorithm: 'sha512', hex: sha512(pieces.join('')) },
    });
    expect(await readFile(join(dir, 'big.jar'), 'utf8')).toBe(pieces.join(''));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('try again when a download stops arriving', async () => {
    const dir = await tempFolder();
    // Nothing ever arrives: each of the three tries ends at the limit between two pieces, and none adds to the file
    // (a try that does is not counted, which made this test fail when a piece's timer ran before a late limit).
    const fetch = vi.fn(silent());
    const http = createHttp({ userAgent: 'x', fetch, timeoutMs: 10_000, stallMs: 50, ...noWait });
    await expect(
      http.download('https://cdn.modrinth.com/a.jar', join(dir, 'a.jar'), {
        hash: { algorithm: 'sha512', hex: sha512('ab') },
      }),
    ).rejects.toMatchObject({ problem: 'offline' });
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(await readdir(dir)).toEqual([]);
  });

  it('refuse a file larger than it should be', async () => {
    const dir = await tempFolder();
    const http = createHttp({ userAgent: 'x', fetch: () => ok('x'.repeat(100)), ...noWait });
    await expect(
      http.download('https://cdn.modrinth.com/a.jar', join(dir, 'a.jar'), {
        hash: { algorithm: 'sha512', hex: sha512('x') },
        maxBytes: 10,
      }),
    ).rejects.toMatchObject({ problem: 'too-big' });
    expect(await readdir(dir)).toEqual([]);
  });

  it('continue a broken-off download from where it stopped, and check the whole file', async () => {
    const dir = await tempFolder();
    const whole = 'abcdefghijklmnopqrstuvwxyz';
    const ranges: (string | undefined)[] = [];
    let calls = 0;
    const fetch = vi.fn<FetchLike>((_url, init) => {
      calls++;
      const range = (init.headers as Record<string, string>).Range;
      ranges.push(range);
      if (calls === 1) {
        // Ten bytes, then the connection drops.
        const body = brokenOff(whole.slice(0, 10));
        return Promise.resolve(new Response(body, { status: 200 }));
      }
      const from = Number(/bytes=(\d+)-/.exec(range ?? '')?.[1] ?? 0);
      return Promise.resolve(
        new Response(whole.slice(from), {
          status: 206,
          headers: { 'content-range': `bytes ${from}-${whole.length - 1}/${whole.length}` },
        }),
      );
    });
    const progress: number[] = [];
    const http = createHttp({ userAgent: 'x', fetch, ...noWait });
    await http.download('https://cdn.modrinth.com/a.jar', join(dir, 'a.jar'), {
      hash: { algorithm: 'sha512', hex: sha512(whole) },
      size: whole.length,
      onProgress: (received) => progress.push(received),
    });
    expect(await readFile(join(dir, 'a.jar'), 'utf8')).toBe(whole);
    expect(ranges).toEqual([undefined, 'bytes=10-']);
    expect(progress.at(-1)).toBe(whole.length);
    expect(await readdir(dir)).toEqual(['a.jar']);
  });

  it('download the whole file again when the server sends no ranges', async () => {
    const dir = await tempFolder();
    const whole = 'abcdefghijklmnopqrstuvwxyz';
    let calls = 0;
    const fetch = vi.fn<FetchLike>(() => {
      calls++;
      if (calls === 1) {
        const body = brokenOff(whole.slice(0, 10));
        return Promise.resolve(new Response(body, { status: 200 }));
      }
      // Asked for a range, the server sends the whole file again.
      return ok(whole);
    });
    const http = createHttp({ userAgent: 'x', fetch, ...noWait });
    await http.download('https://cdn.modrinth.com/a.jar', join(dir, 'a.jar'), {
      hash: { algorithm: 'sha512', hex: sha512(whole) },
    });
    expect(await readFile(join(dir, 'a.jar'), 'utf8')).toBe(whole);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('start again when a continued download turns out damaged', async () => {
    const dir = await tempFolder();
    const whole = 'abcdefghijklmnopqrstuvwxyz';
    const ranges: (string | undefined)[] = [];
    let calls = 0;
    const fetch = vi.fn<FetchLike>((_url, init) => {
      calls++;
      const range = (init.headers as Record<string, string>).Range;
      ranges.push(range);
      if (calls === 1) {
        // The first bytes arrive wrong, then the connection drops.
        const body = brokenOff('XXXXXXXXXX');
        return Promise.resolve(new Response(body, { status: 200 }));
      }
      const from = Number(/bytes=(\d+)-/.exec(range ?? '')?.[1] ?? 0);
      return Promise.resolve(
        from === 0
          ? new Response(whole, { status: 200 })
          : new Response(whole.slice(from), {
              status: 206,
              headers: { 'content-range': `bytes ${from}-${whole.length - 1}/${whole.length}` },
            }),
      );
    });
    const http = createHttp({ userAgent: 'x', fetch, ...noWait });
    await http.download('https://cdn.modrinth.com/a.jar', join(dir, 'a.jar'), {
      hash: { algorithm: 'sha512', hex: sha512(whole) },
    });
    expect(await readFile(join(dir, 'a.jar'), 'utf8')).toBe(whole);
    // The continued file failed its checksum, so the last try fetched it whole.
    expect(ranges).toEqual([undefined, 'bytes=10-', undefined]);
  });

  it('stop when asked', async () => {
    const dir = await tempFolder();
    const stop = new AbortController();
    stop.abort();
    const http = createHttp({ userAgent: 'x', fetch: () => ok('jar bytes'), ...noWait });
    await expect(
      http.download('https://cdn.modrinth.com/a.jar', join(dir, 'a.jar'), {
        hash: { algorithm: 'sha512', hex: sha512('jar bytes') },
        signal: stop.signal,
      }),
    ).rejects.toMatchObject({ problem: 'cancelled' });
  });
});

describe('sending a form', () => {
  it('posts it once to an allowed site, and refuses any other', async () => {
    const fetch = vi.fn<FetchLike>(() =>
      Promise.resolve(new Response('{"success":true}', { status: 200 })),
    );
    const http = createHttp({ userAgent: 'x', fetch });
    expect(await http.postForm('https://api.mclo.gs/1/log', { content: 'a b&c' })).toBe(
      '{"success":true}',
    );
    const init = fetch.mock.calls[0]?.[1];
    expect(init).toMatchObject({ method: 'POST', body: 'content=a+b%26c' });
    expect(init?.headers).toMatchObject({ 'Content-Type': 'application/x-www-form-urlencoded' });
    await expect(
      http.postForm('https://example.com/upload', { content: 'x' }),
    ).rejects.toMatchObject({
      problem: 'not-allowed',
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
