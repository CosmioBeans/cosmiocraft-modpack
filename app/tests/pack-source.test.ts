import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HttpError, type Http } from '../src/core/http.ts';
import type { Log } from '../src/core/log.ts';
import { PackDataError } from '../src/core/pack/data.ts';
import { isReleaseListPage } from '../src/core/pack/releases.ts';
import {
  createPackSource,
  parseSha256Sums,
  releaseFailure,
  toRelease,
  type PackSource,
} from '../src/core/pack/source.ts';
import type { ReleaseKeys } from '../src/core/release-signature.ts';
import { fakeHttp, releaseListAnswer, tempFolder } from './helpers.ts';
import { packTexts, releaseJson, releaseZip } from './pack-fixtures.ts';

const APP = '0.2.0';
const DOWNLOADS = 'https://github.com/CosmioBeans/cosmiocraft-modpack/releases/download';

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

const release = (tag: string, extra: Record<string, unknown> = {}) => ({
  tag_name: tag,
  html_url: `https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/${tag}`,
  body: `Changes in ${tag}.\n\n### For players\n\n- Something new.\n`,
  draft: false,
  prerelease: false,
  ...extra,
});

/** GitHub with these pack versions released, each with a zip and SHA256SUMS. */
function fakeGitHub(
  zips: Record<string, Uint8Array>,
  options: {
    list?: unknown;
    sums?: Record<string, string>;
    /** Each version's SHA256SUMS.sig, for the versions that have one. */
    signatures?: Record<string, string>;
  } = {},
) {
  const downloads: string[] = [];
  const list = options.list ?? [
    release('app-v9.0.0'),
    ...Object.keys(zips).map((version) => release(`v${version}`)),
  ];
  const http = fakeHttp({
    getText: (url) => {
      if (isReleaseListPage(url)) return Promise.resolve(releaseListAnswer(list, url));
      const signature = /\/v([^/]+)\/SHA256SUMS\.sig$/.exec(url)?.[1];
      if (signature !== undefined && options.signatures?.[signature] !== undefined) {
        return Promise.resolve(options.signatures[signature]);
      }
      const sums = /\/v([^/]+)\/SHA256SUMS$/.exec(url);
      const version = sums?.[1];
      if (version !== undefined && version in zips) {
        const zip = zips[version] ?? new Uint8Array(0);
        return Promise.resolve(
          options.sums?.[version] ??
            `${sha256(zip)}  CosmioCraft-${version}.zip\n${'1'.repeat(64)}  CosmioCraft-${version}.tar.gz\n`,
        );
      }
      return Promise.reject(new HttpError('status', `404 for ${url}`, { status: 404 }));
    },
    download: async (url, file, { hash }) => {
      downloads.push(url);
      const version = /\/v([^/]+)\/CosmioCraft-[^/]+\.zip$/.exec(url)?.[1] ?? '';
      const zip = zips[version];
      if (zip === undefined) throw new HttpError('status', `404 for ${url}`, { status: 404 });
      if (hash.algorithm !== 'sha256' || sha256(zip) !== hash.hex) {
        throw new HttpError('damaged', `${url} arrived damaged`);
      }
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, zip);
    },
  });
  return { http, downloads };
}

const offline: Http = fakeHttp({
  getText: () => Promise.reject(new HttpError('offline', 'No answer from api.github.com')),
  download: () => Promise.reject(new HttpError('offline', 'No answer from github.com')),
});

const quietLog: Log = { info: () => undefined, warn: () => undefined };

const zipFor = (version: string, extra: Record<string, unknown> = {}) =>
  releaseZip(packTexts(releaseJson(version, extra)));

async function sourceWith(
  http: Http,
  cacheDir?: string,
  releaseKeys?: ReleaseKeys,
): Promise<PackSource> {
  return createPackSource({
    http,
    cacheDir: cacheDir ?? join(await tempFolder(), 'cache'),
    appVersion: APP,
    log: quietLog,
    releaseKeys,
  });
}

describe('a signed pack', () => {
  it('takes a release that a key signed, or that is listed from before signing', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const key = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
    const zip = zipFor('1.0.2');
    const sums = `${sha256(zip)}  CosmioCraft-1.0.2.zip\n`;
    const signature = `${sign(null, Buffer.from(sums), privateKey).toString('base64')}\n`;
    const keys = { keys: [key], unsigned: {} };
    const notSigned = { problem: 'not-signed', file: 'SHA256SUMS.sig' };

    const bare = fakeGitHub({ '1.0.2': zip }, { sums: { '1.0.2': sums } });
    await expect((await sourceWith(bare.http, undefined, keys)).findLatest()).rejects.toMatchObject(
      notSigned,
    );
    const forged = fakeGitHub(
      { '1.0.2': zip },
      { sums: { '1.0.2': `${sums}\n` }, signatures: { '1.0.2': signature } },
    );
    await expect(
      (await sourceWith(forged.http, undefined, keys)).findLatest(),
    ).rejects.toMatchObject(notSigned);
    expect(releaseFailure(new PackDataError('not-signed', 'x')).problem).toBe('bad-release');

    const signed = fakeGitHub(
      { '1.0.2': zip },
      { sums: { '1.0.2': sums }, signatures: { '1.0.2': signature } },
    );
    const latest = await (await sourceWith(signed.http, undefined, keys)).findLatest();
    expect(latest.version).toBe('1.0.2');
    // From before signing: by the checksum of its SHA256SUMS, and with no other.
    const listed = { keys: [key], unsigned: { '1.0.2': sha256(Buffer.from(sums)) } };
    expect((await (await sourceWith(bare.http, undefined, listed)).findLatest()).version).toBe(
      '1.0.2',
    );
    const other = { keys: [key], unsigned: { '1.0.2': '0'.repeat(64) } };
    await expect(
      (await sourceWith(bare.http, undefined, other)).findLatest(),
    ).rejects.toMatchObject(notSigned);
    // With no key, nothing is asked for beyond SHA256SUMS.
    expect((await (await sourceWith(bare.http)).findLatest()).version).toBe('1.0.2');
  });
});

describe('SHA256SUMS', () => {
  it('is read as sha256sum writes it, names ignoring case', () => {
    const text =
      `AB${'c'.repeat(62)}  CosmioCraft-1.0.2.zip\n` +
      `${'1'.repeat(64)} *CosmioCraft-1.0.2.tar.gz\r\n` +
      'not a line\n' +
      `${'2'.repeat(64)}  CosmioCraft-1.0.2.zip\n`;
    const sums = parseSha256Sums(text);
    expect(sums.size).toBe(2);
    expect(sums.get('cosmiocraft-1.0.2.zip')).toBe(`ab${'c'.repeat(62)}`);
    expect(sums.get('cosmiocraft-1.0.2.tar.gz')).toBe('1'.repeat(64));
  });
});

describe('the pack source', () => {
  it('finds the newest pack release with its zip and checksum', async () => {
    const zip = zipFor('1.1.0');
    const list = [
      release('app-v9.0.0'),
      release('v2.0.0', { draft: true }),
      release('v1.9.0', { prerelease: true }),
      release('v1.1.0'),
      release('v1.0.2'),
    ];
    const { http } = fakeGitHub({ '1.1.0': zip, '1.0.2': zipFor('1.0.2') }, { list });
    const latest = await (await sourceWith(http)).findLatest();
    expect(latest).toEqual({
      version: '1.1.0',
      tag: 'v1.1.0',
      zipName: 'CosmioCraft-1.1.0.zip',
      zipUrl: `${DOWNLOADS}/v1.1.0/CosmioCraft-1.1.0.zip`,
      zipSha256: sha256(zip),
      page: 'https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.1.0',
      notes: 'Changes in v1.1.0.\n\n### For players\n\n- Something new.\n',
    });
    expect(toRelease(latest)).toEqual({
      version: '1.1.0',
      page: latest.page,
      summary: 'Changes in v1.1.0.',
      forPlayers: [{ text: 'Something new.', points: [] }],
    });
  });

  it('finds a given version', async () => {
    const { http } = fakeGitHub({ '1.0.2': zipFor('1.0.2') });
    const source = await sourceWith(http);
    expect((await source.findVersion('v1.0.2')).zipUrl).toBe(
      `${DOWNLOADS}/v1.0.2/CosmioCraft-1.0.2.zip`,
    );
    await expect(source.findVersion('../1.0.2')).rejects.toThrow(RangeError);
  });

  it('finds the newest pack release behind a first page of app and mod releases', async () => {
    const others = Array.from({ length: 60 }, (_, i) =>
      release(i % 2 === 0 ? `app-v0.9.${i}` : `cosmiocraft-0.3.${i}`, { prerelease: true }),
    );
    const { http } = fakeGitHub(
      { '1.0.2': zipFor('1.0.2') },
      { list: [...others, release('v1.0.2'), release('v1.0.1')] },
    );
    expect((await (await sourceWith(http)).findLatest()).version).toBe('1.0.2');
  });

  it('says when GitHub has no pack release, or a release has no checksum for its zip', async () => {
    const none = fakeGitHub({}, { list: [release('app-v0.2.0')] });
    await expect((await sourceWith(none.http)).findLatest()).rejects.toMatchObject({
      problem: 'no-release',
    });
    const odd = fakeGitHub({}, { list: { message: 'Not Found' } });
    await expect((await sourceWith(odd.http)).findLatest()).rejects.toMatchObject({
      problem: 'bad-data',
    });
    const noLine = fakeGitHub(
      { '1.0.2': zipFor('1.0.2') },
      { sums: { '1.0.2': `${'1'.repeat(64)}  CosmioCraft-1.0.2.tar.gz\n` } },
    );
    await expect((await sourceWith(noLine.http)).findLatest()).rejects.toMatchObject({
      problem: 'no-checksum',
      file: 'SHA256SUMS',
    });
  });

  it('downloads a release once and then reads it from the cache', async () => {
    const cache = join(await tempFolder(), 'cache');
    const zip = zipFor('1.1.0');
    const { http, downloads } = fakeGitHub({ '1.1.0': zip });
    const source = await sourceWith(http, cache);
    const latest = await source.findLatest();

    const data = await source.load(latest);
    expect(data.release.version).toBe('1.1.0');
    expect(downloads).toEqual([`${DOWNLOADS}/v1.1.0/CosmioCraft-1.1.0.zip`]);
    expect((await readdir(join(cache, '1.1.0'))).sort()).toEqual([
      'crash-rules.json',
      'keybinds.json',
      'mods.json',
      'quests.json',
      'release.json',
      'settings.json',
      'zip.sha256',
    ]);
    expect((await readFile(join(cache, '1.1.0', 'zip.sha256'), 'utf8')).trim()).toBe(sha256(zip));

    expect((await source.load(latest)).release.version).toBe('1.1.0');
    // As after a restart: a new source finds the same copy.
    expect((await (await sourceWith(http, cache)).load(latest)).release.version).toBe('1.1.0');
    expect(downloads).toHaveLength(1);
    expect((await source.loadNewestCached())?.release.version).toBe('1.1.0');
  });

  it('reads the quest book from the zip, and refreshes an older copy without one once', async () => {
    const cache = join(await tempFolder(), 'cache');
    const quests = 'server-files/config/ftbquests/quests';
    const zip = releaseZip({
      ...packTexts(releaseJson('1.1.0')),
      [`${quests}/chapter_groups.snbt`]: '{ chapter_groups: [{ id: "A" }] }',
      [`${quests}/chapters/welcome.snbt`]:
        '{ id: "C", group: "A", order_index: 0, filename: "welcome", quests: [{ id: "Q" }] }',
      [`${quests}/lang/en_us.snbt`]:
        '{ "chapter_group.A.title": "Getting started", "chapter.C.title": "Welcome" }',
      // A language the release is translated into, and one the app doesn't have.
      [`${quests}/lang/es_es.snbt`]: '{ "chapter.C.title": "Bienvenida" }',
      [`${quests}/lang/nl_nl.snbt`]: '{ "chapter.C.title": "Welkom" }',
    });
    const { http, downloads } = fakeGitHub({ '1.1.0': zip });
    const source = await sourceWith(http, cache);
    const latest = await source.findLatest();
    expect((await source.load(latest)).quests).toEqual({
      texts: { es: { 'chapter.C.title': 'Bienvenida' } },
      groups: [
        {
          id: 'A',
          title: 'Getting started',
          chapters: [
            {
              id: 'C',
              key: 'welcome',
              title: 'Welcome',
              subtitle: '',
              quests: [
                {
                  id: 'Q',
                  title: '',
                  subtitle: '',
                  text: [],
                  optional: false,
                  repeatable: false,
                  tasks: [],
                  after: [],
                },
              ],
            },
          ],
        },
      ],
    });

    // A copy an older app cached has no quests.json: it is downloaded again once, and used as it is offline.
    await rm(join(cache, '1.1.0', 'quests.json'));
    expect((await (await sourceWith(offline, cache)).load(latest)).quests).toBeNull();
    expect(downloads).toHaveLength(1);
    expect((await (await sourceWith(http, cache)).load(latest)).quests?.groups).toHaveLength(1);
    expect(downloads).toHaveLength(2);

    // A copy an app before the book's languages cached has the English book alone: the same once more.
    const saved = join(cache, '1.1.0', 'quests.json');
    const english = JSON.parse(await readFile(saved, 'utf8')) as {
      groups: unknown;
      texts: unknown;
    };
    expect(english.texts).toEqual({ es: { 'chapter.C.title': 'Bienvenida' } });
    await writeFile(saved, JSON.stringify({ groups: english.groups }));
    const kept = (await (await sourceWith(offline, cache)).load(latest)).quests;
    expect(kept?.groups).toHaveLength(1);
    expect(kept?.texts).toBeUndefined();
    expect(downloads).toHaveLength(2);
    expect((await (await sourceWith(http, cache)).load(latest)).quests?.texts?.es).toBeDefined();
    expect(downloads).toHaveLength(3);
    expect((await (await sourceWith(http, cache)).load(latest)).quests?.texts?.es).toBeDefined();
    expect(downloads).toHaveLength(3);
  });

  it('shares one download between two loads of the same version', async () => {
    const { http, downloads } = fakeGitHub({ '1.1.0': zipFor('1.1.0') });
    const source = await sourceWith(http);
    const latest = await source.findLatest();
    const [a, b] = await Promise.all([source.load(latest), source.load(latest)]);
    expect(a.release.version).toBe('1.1.0');
    expect(b).toBe(a);
    expect(downloads).toHaveLength(1);
  });

  it('refuses a zip whose release.json names another version, and keeps nothing', async () => {
    const cache = join(await tempFolder(), 'cache');
    const { http } = fakeGitHub({ '1.1.0': zipFor('1.0.9') });
    const source = await sourceWith(http, cache);
    await expect(source.load(await source.findLatest())).rejects.toMatchObject({
      problem: 'wrong-version',
    });
    expect(await readdir(join(cache, '1.1.0'))).toEqual([]);
    expect(await source.loadNewestCached()).toBeNull();
  });

  it('refuses a zip without the pack files', async () => {
    const { http } = fakeGitHub({ '1.1.0': releaseZip(packTexts(), 'SomethingElse') });
    const source = await sourceWith(http);
    await expect(source.load(await source.findLatest())).rejects.toMatchObject({
      problem: 'missing',
    });
  });

  it('downloads again when the cached copy is damaged, and skips it when offline', async () => {
    const cache = join(await tempFolder(), 'cache');
    const zips = { '1.0.2': zipFor('1.0.2'), '1.1.0': zipFor('1.1.0') };
    const { http, downloads } = fakeGitHub(zips);
    const source = await sourceWith(http, cache);
    await source.load(await source.findVersion('1.0.2'));
    const latest = await source.findLatest();
    await source.load(latest);
    expect(downloads).toHaveLength(2);

    await writeFile(join(cache, '1.1.0', 'mods.json'), '{');
    expect((await source.load(latest)).release.version).toBe('1.1.0');
    expect(downloads).toHaveLength(3);

    await writeFile(join(cache, '1.1.0', 'mods.json'), '{');
    // A folder without the marker is an unfinished copy, whatever it holds.
    await mkdir(join(cache, '9.0.0'));
    for (const [name, text] of Object.entries(packTexts(releaseJson('9.0.0')))) {
      await writeFile(join(cache, '9.0.0', name), text);
    }
    await mkdir(join(cache, 'not-a-version'));
    const fallback = await (await sourceWith(offline, cache)).loadNewestCached();
    expect(fallback?.release.version).toBe('1.0.2');
  });

  it('says GitHub cannot be reached, and offers the newest cached copy only to show', async () => {
    const cache = join(await tempFolder(), 'cache');
    const { http } = fakeGitHub({ '1.0.2': zipFor('1.0.2'), '1.1.0': zipFor('1.1.0') });
    const online = await sourceWith(http, cache);
    await online.load(await online.findVersion('1.0.2'));
    expect(await online.loadLatest()).toMatchObject({
      data: { release: { version: '1.1.0' } },
      release: { version: '1.1.0' },
      problem: null,
      cached: null,
    });

    expect(await (await sourceWith(offline, cache)).loadLatest()).toMatchObject({
      data: null,
      cached: { release: { version: '1.1.0' } },
      release: null,
      problem: 'offline',
    });
    expect(await (await sourceWith(offline)).loadLatest()).toEqual({
      data: null,
      release: null,
      problem: 'offline',
      appMin: null,
      retryAt: null,
      cached: null,
    });
  });

  it("tells GitHub's rate limit apart from being offline", async () => {
    const limited = fakeHttp({
      getText: () =>
        Promise.reject(
          new HttpError('rate-limited', 'api.github.com limits requests', {
            status: 403,
            retryAt: 1_800_000,
          }),
        ),
    });
    expect(await (await sourceWith(limited)).loadLatest()).toMatchObject({
      data: null,
      problem: 'rate-limited',
      retryAt: 1_800_000,
    });
  });

  it("reads one version's cached copy, and none it doesn't have", async () => {
    const cache = join(await tempFolder(), 'cache');
    const { http } = fakeGitHub({ '1.0.2': zipFor('1.0.2'), '1.1.0': zipFor('1.1.0') });
    const online = await sourceWith(http, cache);
    await online.load(await online.findVersion('1.0.2'));
    await online.load(await online.findVersion('1.1.0'));
    const away = await sourceWith(offline, cache);
    expect((await away.loadCached('1.0.2'))?.release.version).toBe('1.0.2');
    expect(await away.loadCached('1.0.9')).toBeNull();
    expect(await away.loadCached('../1.0.2')).toBeNull();
  });

  it('reads each release checksum once, trying again when it fails to arrive', async () => {
    const { http } = fakeGitHub({ '1.1.0': zipFor('1.1.0') });
    const asked: { url: string; retry: boolean | undefined }[] = [];
    const counting = fakeHttp({
      ...http,
      getText: (url, options) => {
        asked.push({ url, retry: options?.retry });
        return http.getText(url, options);
      },
    });
    const source = await sourceWith(counting);
    await source.findVersion('1.1.0');
    await source.findVersion('1.1.0');
    const sums = asked.filter((a) => a.url.endsWith('/SHA256SUMS'));
    expect(sums).toEqual([{ url: `${DOWNLOADS}/v1.1.0/SHA256SUMS`, retry: true }]);
  });

  it('never uses an older release in place of the newest that needs a newer app', async () => {
    const cache = join(await tempFolder(), 'cache');
    const zips = {
      '1.1.0': zipFor('1.1.0'),
      '2.0.0': zipFor('2.0.0', { format: 2, app_min: '9.0.0' }),
    };
    const { http } = fakeGitHub(zips);
    const source = await sourceWith(http, cache);
    await source.load(await source.findVersion('1.1.0'));
    const latest = await source.loadLatest();
    expect(latest).toMatchObject({
      data: null,
      cached: { release: { version: '1.1.0' } },
      release: { version: '2.0.0' },
      problem: 'needs-newer-app',
      appMin: '9.0.0',
    });
    // Nothing of 2.0.0 is kept, so a newer app reads it fresh.
    expect(await readdir(join(cache, '2.0.0'))).toEqual([]);
  });

  it('calls a damaged or incomplete release a bad release, and passes stopping on', async () => {
    const { http } = fakeGitHub({ '1.1.0': zipFor('1.0.9') });
    expect((await (await sourceWith(http)).loadLatest()).problem).toBe('bad-release');
    // A release without SHA256SUMS.
    const missing = fakeGitHub({}, { list: [release('v1.2.0')] });
    expect(await (await sourceWith(missing.http)).loadLatest()).toMatchObject({
      problem: 'bad-release',
      release: null,
    });
    // GitHub's own trouble is being offline, not a bad release.
    const down = fakeHttp({
      getText: () => Promise.reject(new HttpError('status', '502', { status: 502 })),
    });
    expect((await (await sourceWith(down)).loadLatest()).problem).toBe('offline');

    const stopped = fakeGitHub({ '1.1.0': zipFor('1.1.0') });
    stopped.http.download = () => Promise.reject(new HttpError('cancelled', 'Stopped'));
    await expect((await sourceWith(stopped.http)).loadLatest()).rejects.toMatchObject({
      problem: 'cancelled',
    });
  });
});
