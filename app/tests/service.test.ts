import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fakeHttp, quietParts, tempFolder } from './helpers.ts';
import { userDirs } from '../src/core/game/folders.ts';
import { readNbt } from '../src/core/game/nbt.ts';
import { SERVERS_FILE } from '../src/core/game/server-list.ts';
import type { SystemProbe } from '../src/core/game/running.ts';
import type { LatestPack, PackSource } from '../src/core/pack/source.ts';
import type { Http } from '../src/core/http.ts';
import type { InstallEnv } from '../src/core/install/installer.ts';
import { createService, type ServiceParts } from '../src/core/service.ts';
import { SettingsStore } from '../src/core/settings.ts';
import { CHANNELS } from '../src/shared/ipc.ts';

async function service(overrides: Partial<ServiceParts> = {}) {
  const settings = await SettingsStore.open(join(await tempFolder(), 'settings.json'));
  const getText = vi.fn<Http['getText']>(() => Promise.resolve('[]'));
  const http = fakeHttp({ getText });
  const openLink = vi.fn(() => Promise.resolve());
  const home = await tempFolder();
  const parts: ServiceParts = {
    appInfo: {
      version: '0.2.0',
      platform: 'windows',
      systemLanguage: 'en',
      settingsSetAside: null,
    },
    settings,
    http,
    log: { info: vi.fn(), warn: vi.fn() },
    packSource: {} as PackSource,
    dirs: userDirs('windows', home, { APPDATA: join(home, 'AppData', 'Roaming') }),
    probe: {} as SystemProbe,
    emit: vi.fn(),
    showItem: vi.fn(),
    openFolder: vi.fn(() => Promise.resolve()),
    installEnv: {} as InstallEnv,
    pickFolder: vi.fn(() => Promise.resolve(null)),
    trash: vi.fn(() => Promise.resolve()),
    places: { documents: join(home, 'Documents'), userFolders: [], temp: null, localAppData: null },
    logFolder: join(home, 'logs'),
    reportFolders: { desktop: join(home, 'Desktop'), downloads: join(home, 'Downloads') },
    computer: { totalMemoryBytes: 16 * 1024 ** 3, cpuCores: 8, system: 'Windows_NT 10.0' },
    openLink,
    ...quietParts(home),
    ...overrides,
  };
  return { handlers: createService(parts), getText, openLink, settings };
}

describe('closing while a job runs', () => {
  it('closes at once when no job runs, and says which job runs', async () => {
    const closeWindows = vi.fn();
    const { handlers } = await service({ closeWindows });
    await expect(handlers['task:current']()).resolves.toBeNull();
    await expect(handlers['app:close'](false)).resolves.toBeNull();
    expect(closeWindows).toHaveBeenCalledTimes(1);
    await expect(handlers['app:close']('yes' as unknown as boolean)).rejects.toThrow();
  });
});

describe('the service', () => {
  it('answers every request the screens can send', async () => {
    const { handlers } = await service();
    for (const channel of CHANNELS) expect(typeof handlers[channel]).toBe('function');
  });

  it('checks every argument, because the screens are not trusted', async () => {
    const { handlers, openLink } = await service();
    const anyArgs = handlers as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
    await expect(anyArgs['settings:set-language']?.('nl')).rejects.toThrow();
    await expect(anyArgs['settings:set-server-address']?.(42)).rejects.toThrow();
    await expect(handlers['settings:set-server-address']('not an address')).rejects.toThrow();
    await expect(handlers['link:open']('https://example.com/phish')).rejects.toThrow();
    await expect(handlers['link:open']('file:///C:/Windows')).rejects.toThrow();
    expect(openLink).not.toHaveBeenCalled();
  });

  it('saves a language and a server address, and forgets the address', async () => {
    const { handlers } = await service();
    expect((await handlers['settings:set-language']('es')).language).toBe('es');
    const saved = await handlers['settings:set-server-address']('  play.example.com ');
    expect(saved.serverAddress).toBe('play.example.com');
    expect((await handlers['settings:set-server-address'](null)).serverAddress).toBeNull();
  });

  it("puts the server in the installed game's Multiplayer list, and corrects it there", async () => {
    const { handlers, settings } = await service();
    const game = await tempFolder();
    // Before the pack is installed there is no game to list it in; the install adds it.
    await handlers['settings:set-server-address']('first.example.com');
    expect(await readdir(game)).toEqual([]);

    await settings.update({ gameDir: game });
    await handlers['settings:set-server-address']('wrong.example.com');
    await handlers['settings:set-server-address']('play.example.com');
    const list = readNbt(await readFile(join(game, SERVERS_FILE))).get('servers');
    const ips =
      list?.type === 'list'
        ? list.value.map((entry) => {
            const ip = entry.type === 'compound' ? entry.value.get('ip') : undefined;
            return ip?.type === 'string' ? ip.value : '';
          })
        : [];
    expect(ips).toEqual(['play.example.com']);
  });

  it("opens the pack's pages", async () => {
    const { handlers, openLink } = await service();
    const page = 'https://github.com/CosmioBeans/cosmiocraft-modpack/releases';
    await handlers['link:open'](page + '/tag/v1.0.2');
    expect(openLink).toHaveBeenCalledWith(page + '/tag/v1.0.2');
  });

  it('asks GitHub at most every ten minutes, and after a failure again within a minute', async () => {
    let now = 0;
    let latest: LatestPack = {
      data: null,
      release: null,
      problem: null,
      appMin: null,
      retryAt: null,
      cached: null,
    };
    const loadLatest = vi.fn(() => Promise.resolve(latest));
    const packSource = { loadLatest } as unknown as PackSource;
    const { handlers } = await service({ now: () => now, packSource });
    await handlers['pack:status']();
    await handlers['pack:status']();
    expect(loadLatest).toHaveBeenCalledTimes(1);
    now = 5 * 60 * 1000;
    await handlers['pack:status']();
    expect(loadLatest).toHaveBeenCalledTimes(1);
    now = 11 * 60 * 1000;
    latest = { ...latest, problem: 'offline' };
    expect((await handlers['pack:status']()).latestProblem).toBe('offline');
    expect(loadLatest).toHaveBeenCalledTimes(2);
    // Home asks every minute while it is offline, and at once when the computer is online again.
    now += 16 * 1000;
    latest = { ...latest, problem: 'bad-release' };
    await handlers['pack:status']();
    expect(loadLatest).toHaveBeenCalledTimes(3);
    now += 16 * 1000;
    await handlers['pack:status']();
    expect(loadLatest).toHaveBeenCalledTimes(3);
    now += 44 * 1000;
    await handlers['pack:status']();
    expect(loadLatest).toHaveBeenCalledTimes(4);
  });

  it('tells about a release that came out after the app started', async () => {
    let now = 0;
    const release = (version: string): LatestPack => ({
      data: null,
      release: {
        version,
        tag: `v${version}`,
        zipName: `CosmioCraft-${version}.zip`,
        zipUrl: 'https://github.com/',
        zipSha256: '0'.repeat(64),
        page: 'https://github.com/',
        notes: null,
      },
      problem: null,
      appMin: null,
      retryAt: null,
      cached: null,
    });
    let latest = release('1.4.2');
    const packSource = {
      loadLatest: () => Promise.resolve(latest),
    } as unknown as PackSource;
    const { handlers } = await service({ now: () => now, packSource });
    expect((await handlers['pack:status']()).latest?.version).toBe('1.4.2');
    latest = release('1.4.3');
    now = 11 * 60 * 1000;
    expect((await handlers['pack:status']()).latest?.version).toBe('1.4.3');
  });

  it("waits for GitHub's limit to end before asking again", async () => {
    let now = 0;
    const loadLatest = vi.fn(() =>
      Promise.resolve({
        data: null,
        release: null,
        problem: 'rate-limited',
        appMin: null,
        retryAt: 30 * 60 * 1000,
        cached: null,
      } satisfies LatestPack),
    );
    const packSource = { loadLatest } as unknown as PackSource;
    const { handlers } = await service({ now: () => now, packSource });
    expect(await handlers['pack:status']()).toMatchObject({
      latestProblem: 'rate-limited',
      retryAt: 30 * 60 * 1000,
    });
    now = 20 * 60 * 1000;
    await handlers['pack:status']();
    expect(loadLatest).toHaveBeenCalledTimes(1);
    now = 31 * 60 * 1000;
    await handlers['pack:status']();
    expect(loadLatest).toHaveBeenCalledTimes(2);
  });

  it('checks the saved server address', async () => {
    const checkServer = vi.fn(() => Promise.resolve({ state: 'no-address' as const }));
    const { handlers } = await service({ checkServer });
    await handlers['settings:set-server-address']('play.example.com');
    await handlers['server:status']();
    expect(checkServer).toHaveBeenCalledWith('play.example.com');
  });
});
