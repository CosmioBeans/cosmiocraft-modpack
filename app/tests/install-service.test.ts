// Installing and reinstalling through the service, as the screens do: prepare, then run, with another launcher's
// folder (so neither Java nor NeoForge's installer is needed).
import { createHash } from 'node:crypto';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fakeHttp, quietParts, tempFolder } from './helpers.ts';
import { packFile, releaseJson } from './pack-fixtures.ts';
import { userDirs } from '../src/core/game/folders.ts';
import type { SystemProbe } from '../src/core/game/running.ts';
import type { DownloadOptions } from '../src/core/http.ts';
import type { InstallEnv } from '../src/core/install/installer.ts';
import type { JavaFinder } from '../src/core/install/java.ts';
import { packDataFromTexts, type PackData } from '../src/core/pack/data.ts';
import type { PackSource } from '../src/core/pack/source.ts';
import { createService } from '../src/core/service.ts';
import { SettingsStore } from '../src/core/settings.ts';
import type { InstallChoice } from '../src/shared/types.ts';

const GB = 1024 ** 3;
// The folder checks follow the system's own paths, so the test runs as this computer's system.
const PLATFORM =
  process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

/** Three mods, gamma an extra; with `shaders`, a shader pack that comes with gamma. */
function makePack(shaders = false) {
  const files = new Map<string, Buffer>();
  const mods = [
    { slug: 'alpha', extra: false, requires: [] as string[] },
    { slug: 'beta', extra: false, requires: [] },
    { slug: 'gamma', extra: true, requires: [] },
    ...(shaders ? [{ slug: 'looks', extra: false, requires: ['gamma'], shaderpack: true }] : []),
  ].map((m) => {
    const bytes = Buffer.from(`${m.slug} v1`);
    const fileName = `${m.slug}${'shaderpack' in m ? '.zip' : '.jar'}`;
    const url = `https://cdn.modrinth.com/data/${m.slug}/${fileName}`;
    files.set(url, bytes);
    return {
      name: m.slug.toUpperCase(),
      slug: m.slug,
      ...('shaderpack' in m ? { type: 'shaderpack' } : {}),
      version: '1',
      filename: fileName,
      url,
      sha512: createHash('sha512').update(bytes).digest('hex'),
      size: bytes.length,
      side: 'both',
      status: m.extra ? 'optional' : 'included',
      requires: m.requires,
      notes: m.extra ? 'A maintainer note, never shown.' : '',
      about: m.extra ? 'Adds a thing to try.' : '',
      about_es: m.extra ? 'Agrega algo para probar.' : '',
    };
  });
  const data = packDataFromTexts(
    {
      'release.json': releaseJson('1.0.0'),
      'mods.json': JSON.stringify({ name: 'CosmioCraft', minecraft: '1.21.1', mods }),
      'keybinds.json': packFile('keybinds.json'),
      'settings.json': packFile('settings.json'),
    },
    '99.0.0',
  );
  return { data, files };
}

async function setUp(shaders = false) {
  const home = await tempFolder();
  const instance = join(home, 'PrismLauncher', 'instances', 'Pack', 'minecraft');
  await mkdir(instance, { recursive: true });
  const settings = await SettingsStore.open(join(home, 'settings.json'));
  const pack = makePack(shaders);
  const http = fakeHttp({
    download: async (url: string, file: string, options: DownloadOptions) => {
      const bytes = pack.files.get(url);
      if (bytes === undefined) throw new Error(`No ${url}`);
      options.onProgress?.(bytes.length, bytes.length);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, bytes);
    },
  });
  const probe: SystemProbe = {
    run: () => Promise.resolve({ code: 1, stdout: '' }),
    proc: {
      readdir: () => Promise.resolve([]),
      readFile: () => Promise.reject(new Error('none')),
      readlink: () => Promise.reject(new Error('none')),
    },
    heldElsewhere: () => Promise.resolve(false),
    wait: () => Promise.resolve(),
    ownPid: 1,
    systemRoot: 'C:/Windows',
  };
  const installEnv: InstallEnv = {
    http,
    log: { info: vi.fn(), warn: vi.fn() },
    probe,
    java: {} as JavaFinder,
    neoForge: () => Promise.reject(new Error('NeoForge only runs for the two launchers')),
    cacheDir: join(home, 'cache'),
    computer: { totalMemoryBytes: 16 * GB, cpuCores: 8 },
    now: () => new Date(2026, 11, 6, 12, 0, 0),
    freeBytes: () => Promise.resolve(null),
    trash: (path) => rm(path, { recursive: true, force: true }),
  };
  const emit = vi.fn();
  const showItem = vi.fn();
  const trash = vi.fn((path: string) => rm(path, { recursive: true, force: true }));
  const source = {
    loadLatest: () =>
      Promise.resolve({ data: pack.data, release: null, problem: null, appMin: null }),
    findVersion: (version: string) => Promise.resolve({ version }),
    load: () => Promise.resolve(pack.data),
    loadCached: () => Promise.resolve(null as PackData | null),
    loadNewestCached: () => Promise.resolve(null as PackData | null),
  };
  const handlers = createService({
    appInfo: { version: '0.2.0', platform: PLATFORM, systemLanguage: 'en', settingsSetAside: null },
    settings,
    http,
    log: { info: vi.fn(), warn: vi.fn() },
    packSource: source as unknown as PackSource,
    dirs: userDirs(PLATFORM, home, { APPDATA: join(home, 'AppData', 'Roaming') }),
    probe,
    emit,
    installEnv,
    pickFolder: () => Promise.resolve(instance),
    showItem,
    openFolder: vi.fn(() => Promise.resolve()),
    trash,
    places: { documents: join(home, 'Documents'), userFolders: [], temp: null, localAppData: null },
    logFolder: join(home, 'logs'),
    reportFolders: { desktop: null, downloads: join(home, 'Downloads') },
    computer: { totalMemoryBytes: 16 * GB, cpuCores: 8, system: 'Linux' },
    openLink: vi.fn(),
    ...quietParts(home),
  });
  return { handlers, instance, settings, emit, showItem, trash, source, pack };
}

describe('installing from the screens', () => {
  it('previews, installs with the chosen extra, and remembers the game folder', async () => {
    const { handlers, instance, settings, emit } = await setUp();
    // A Prism Launcher instance without mmc-pack.json: the app can't tell its NeoForge.
    expect(await handlers['setup:pick-folder']()).toEqual({
      ok: true,
      gameDir: instance,
      loader: null,
    });

    const preview = await handlers['install:prepare']({
      kind: 'install',
      launcher: 'other',
      gameDir: instance,
      extras: [],
    });
    if (!preview.ok) throw new Error(preview.problem);
    expect(preview.value).toMatchObject({
      kind: 'install',
      version: '1.0.0',
      installedVersion: null,
      files: 2,
      neoForge: false,
      problems: [],
    });
    expect(preview.value.extraChoices).toEqual([
      expect.objectContaining({
        slug: 'gamma',
        about: { en: 'Adds a thing to try.', es: 'Agrega algo para probar.' },
        chosen: false,
      }),
    ]);

    const result = await handlers['install:run']({ extras: ['gamma'] });
    expect(result).toMatchObject({ ok: true, value: { kind: 'install', added: 3 } });
    expect((await readdir(join(instance, 'mods'))).sort()).toEqual([
      'alpha.jar',
      'beta.jar',
      'gamma.jar',
    ]);
    expect(settings.current).toMatchObject({ gameDir: instance, launcher: 'other' });
    expect(emit).toHaveBeenCalledWith(
      'task:progress',
      expect.objectContaining({ task: 'install' }),
    );

    // Installed, the same version is a repair, and a change of extras takes one out.
    const repair = await handlers['install:prepare']({ kind: 'repair' });
    expect(repair).toMatchObject({ ok: true, value: { kind: 'repair', files: 0, keep: 3 } });
    const fewer = await handlers['install:prepare']({ kind: 'extras', extras: [] });
    expect(fewer).toMatchObject({ ok: true, value: { move: 1 } });
    expect(await handlers['install:run']({})).toMatchObject({ ok: true });
    expect((await readdir(join(instance, 'mods'))).sort()).toEqual(['alpha.jar', 'beta.jar']);
  });

  it("changes nothing with another version's data in place of the installed one's", async () => {
    const { handlers, instance, source, pack } = await setUp();
    await handlers['setup:pick-folder']();
    await handlers['install:prepare']({
      kind: 'install',
      launcher: 'other',
      gameDir: instance,
      extras: [],
    });
    expect(await handlers['install:run']({})).toMatchObject({ ok: true });
    // GitHub can't be reached and the installed version isn't cached: the newest cached one, 2.0.0, stands in.
    source.findVersion = () => Promise.reject(new Error('offline'));
    const newer: PackData = { ...pack.data, release: { ...pack.data.release, version: '2.0.0' } };
    source.loadNewestCached = () => Promise.resolve(newer);
    const choices: InstallChoice[] = [{ kind: 'repair' }, { kind: 'extras', extras: [] }];
    for (const choice of choices) {
      expect(await handlers['install:prepare'](choice)).toEqual({ ok: false, problem: 'offline' });
    }
    expect(await handlers['files:check']()).toMatchObject({ ok: false, problem: 'offline' });
  });

  it('names what comes with an extra, and counts its files with the mods', async () => {
    const { handlers, instance } = await setUp(true);
    await handlers['setup:pick-folder']();
    const preview = await handlers['install:prepare']({
      kind: 'install',
      launcher: 'other',
      gameDir: instance,
      extras: ['gamma'],
    });
    if (!preview.ok) throw new Error(preview.problem);
    expect(preview.value.files).toBe(4);
    expect(preview.value.extraChoices).toEqual([
      expect.objectContaining({ slug: 'gamma', comesWith: ['LOOKS'] }),
    ]);
    expect(await handlers['install:run']({})).toMatchObject({ ok: true, value: { added: 4 } });
    expect(await readdir(join(instance, 'shaderpacks'))).toEqual(['looks.zip']);
    const extras = await handlers['extras:get']();
    expect(extras).toMatchObject({
      state: 'ready',
      extras: [{ slug: 'gamma', chosen: true, comesWith: ['LOOKS'] }],
    });
    // Without the extra, the shader pack goes with it.
    const fewer = await handlers['install:prepare']({ kind: 'extras', extras: [] });
    expect(fewer).toMatchObject({ ok: true, value: { move: 2, keep: 2 } });
    expect(await handlers['install:run']({})).toMatchObject({ ok: true });
    expect(await readdir(join(instance, 'shaderpacks'))).toEqual([]);
  });

  it('finds the pack where it is already installed, and looks after it there', async () => {
    const { handlers, instance, settings } = await setUp();
    const before = await handlers['setup:launchers']();
    expect(before.existing).toEqual({ found: 'none' });
    expect(before.needs).toEqual({ minecraft: '1.21.1', neoForge: '21.1.267' });

    await handlers['install:prepare']({
      kind: 'install',
      launcher: 'other',
      gameDir: instance,
      extras: [],
    });
    await handlers['install:run']({});
    expect((await handlers['setup:launchers']()).existing).toEqual({
      found: 'installed',
      gameDir: instance,
      launcher: 'other',
      version: '1.0.0',
    });

    // As if the app had never installed it: the folder is taken as it is, with the launcher its record names.
    await settings.update({ gameDir: null, launcher: null });
    const used = await handlers['setup:use-existing'](instance);
    expect(used).toMatchObject({ ok: true, value: { gameDir: instance, launcher: 'other' } });
    expect(settings.current).toMatchObject({ gameDir: instance, launcher: 'other' });

    // A folder without the pack's record is never taken.
    const empty = join(instance, '..', 'empty');
    await mkdir(empty, { recursive: true });
    expect(await handlers['setup:use-existing'](empty)).toEqual({
      ok: false,
      problem: 'not-installed',
    });
    expect(() => handlers['setup:use-existing'](42 as unknown as string)).toThrow('Not a folder');
  });

  it('reinstalls from scratch, brings the worlds and extras back, and removes the old folder later', async () => {
    const { handlers, instance, showItem, trash } = await setUp();
    expect(await handlers['reinstall:info']()).toEqual({
      ok: true,
      value: { state: 'not-installed', oldFolders: [] },
    });
    await handlers['install:prepare']({
      kind: 'install',
      launcher: 'other',
      gameDir: instance,
      extras: [],
    });
    await handlers['install:run']({ extras: ['gamma'] });
    await mkdir(join(instance, 'saves', 'World'), { recursive: true });
    await writeFile(join(instance, 'saves', 'World', 'level.dat'), 'my world');
    // A damaged mod, which the fresh install replaces.
    await writeFile(join(instance, 'mods', 'beta.jar'), 'broken');
    expect(await handlers['reinstall:info']()).toEqual({
      ok: true,
      value: { state: 'ready', oldFolders: [] },
    });

    const outcome = await handlers['reinstall:run']();
    if (!outcome.ok) throw new Error(outcome.problem);
    expect(outcome.value.version).toBe('1.0.0');
    expect((await readdir(join(instance, 'mods'))).sort()).toEqual([
      'alpha.jar',
      'beta.jar',
      'gamma.jar',
    ]);
    expect(await readdir(join(instance, 'saves'))).toEqual(['World']);

    const info = await handlers['reinstall:info']();
    if (!info.ok) throw new Error(info.problem);
    expect(info.value.oldFolders).toEqual([outcome.value.oldFolder]);
    await handlers['reinstall:show-old'](outcome.value.oldFolder);
    expect(showItem).toHaveBeenCalledWith(outcome.value.oldFolder);
    // Only a folder a reinstall set aside: never one the screens make up.
    await expect(handlers['reinstall:show-old'](instance)).rejects.toThrow();
    await expect(handlers['reinstall:remove-old'](instance)).rejects.toThrow();
    expect(trash).not.toHaveBeenCalled();

    expect(await handlers['reinstall:remove-old'](outcome.value.oldFolder)).toEqual({
      ok: true,
      value: [],
    });
    expect(trash).toHaveBeenCalledWith(outcome.value.oldFolder);
  });

  it('runs only what was prepared, and refuses a folder the player never picked', async () => {
    const { handlers } = await setUp();
    expect(await handlers['install:run']({})).toEqual({ ok: false, problem: 'unknown' });
    await expect(
      handlers['install:prepare']({
        kind: 'install',
        launcher: 'other',
        gameDir: '/no/such/folder',
        extras: [],
      }),
    ).rejects.toThrow();
  });
});
