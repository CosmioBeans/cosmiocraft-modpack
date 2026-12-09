import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HttpError, type Http } from '../src/core/http.ts';
import type { Log } from '../src/core/log.ts';
import { RELEASE_LIST_URL } from '../src/core/pack/releases.ts';
import {
  createPackSource,
  parseSha256Sums,
  toRelease,
  type PackSource,
} from '../src/core/pack/source.ts';
import { fakeHttp, tempFolder } from './helpers.ts';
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
  options: { list?: unknown; sums?: Record<string, string> } = {},
) {
  const downloads: string[] = [];
  const list = options.list ?? [
    release('app-v9.0.0'),
    ...Object.keys(zips).map((version) => release(`v${version}`)),
  ];
  const http = fakeHttp({
    getText: (url) => {
      if (url === RELEASE_LIST_URL) return Promise.resolve(JSON.stringify(list));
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

async function sourceWith(http: Http, cacheDir?: string): Promise<PackSource> {
  return createPackSource({
    http,
    cacheDir: cacheDir ?? join(await tempFolder(), 'cache'),
    appVersion: APP,
    log: quietLog,
  });
}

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
      forPlayers: ['Something new.'],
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
    });
    const { http, downloads } = fakeGitHub({ '1.1.0': zip });
    const source = await sourceWith(http, cache);
    const latest = await source.findLatest();
    expect((await source.load(latest)).quests).toEqual({
      groups: [
        {
          title: 'Getting started',
          chapters: [
            {
              key: 'welcome',
              title: 'Welcome',
              subtitle: '',
              quests: [
                {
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

  it('falls back to the newest cached copy when GitHub cannot be reached', async () => {
    const cache = join(await tempFolder(), 'cache');
    const { http } = fakeGitHub({ '1.0.2': zipFor('1.0.2'), '1.1.0': zipFor('1.1.0') });
    const online = await sourceWith(http, cache);
    await online.load(await online.findVersion('1.0.2'));
    expect(await online.loadLatest()).toMatchObject({
      data: { release: { version: '1.1.0' } },
      release: { version: '1.1.0' },
      problem: null,
    });

    expect(await (await sourceWith(offline, cache)).loadLatest()).toMatchObject({
      data: { release: { version: '1.1.0' } },
      release: null,
      problem: 'offline',
    });
    expect(await (await sourceWith(offline)).loadLatest()).toEqual({
      data: null,
      release: null,
      problem: 'offline',
      appMin: null,
    });
  });

  it('asks for a newer app when the newest release needs one, and uses the cached copy', async () => {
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
      data: { release: { version: '1.1.0' } },
      release: { version: '2.0.0' },
      problem: 'needs-newer-app',
      appMin: '9.0.0',
    });
    // Nothing of 2.0.0 is kept, so a newer app reads it fresh.
    expect(await readdir(join(cache, '2.0.0'))).toEqual([]);
  });

  it('calls a damaged release a bad release, and passes stopping on', async () => {
    const { http } = fakeGitHub({ '1.1.0': zipFor('1.0.9') });
    expect((await (await sourceWith(http)).loadLatest()).problem).toBe('bad-release');

    const stopped = fakeGitHub({ '1.1.0': zipFor('1.1.0') });
    stopped.http.download = () => Promise.reject(new HttpError('cancelled', 'Stopped'));
    await expect((await sourceWith(stopped.http)).loadLatest()).rejects.toMatchObject({
      problem: 'cancelled',
    });
  });
});
