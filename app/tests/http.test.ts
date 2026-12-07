import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempFolder } from './helpers.ts';
import { createHttp, isAllowedUrl, type FetchLike } from '../src/core/http.ts';

const ok = (text: string) => Promise.resolve(new Response(text, { status: 200 }));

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
});

const sha512 = (data: string) => createHash('sha512').update(data).digest('hex');

describe('downloads', () => {
  const noWait = { attempts: 3, backoffMs: () => 0 };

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
