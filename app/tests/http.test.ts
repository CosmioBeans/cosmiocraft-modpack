import { describe, expect, it, vi } from 'vitest';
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
});
