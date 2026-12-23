import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fakeHttp, quietParts, tempFolder } from './helpers.ts';
import { appDataPaths, removeAfterClosing } from '../src/core/app-data.ts';
import { userDirs } from '../src/core/game/folders.ts';
import type { SystemProbe } from '../src/core/game/running.ts';
import type { InstallEnv } from '../src/core/install/installer.ts';
import type { PackSource } from '../src/core/pack/source.ts';
import { createService, type ServiceParts } from '../src/core/service.ts';
import { SettingsStore } from '../src/core/settings.ts';

const ID = 'io.github.cosmiobeans.cosmiocraft';

describe('what deleting the data of the app removes', () => {
  it('is its data folder on Linux, with the log inside', () => {
    const userData = '/home/alex/.config/CosmioCraft';
    const dirs = userDirs('linux', '/home/alex', {});
    expect(appDataPaths(dirs, { userData, logs: `${userData}/logs` }, ID)).toEqual([userData]);
  });

  it('is its data folder, its log and what macOS keeps for it on a Mac', () => {
    const library = '/Users/alex/Library';
    const userData = `${library}/Application Support/CosmioCraft`;
    const logs = `${library}/Logs/CosmioCraft`;
    const dirs = userDirs('mac', '/Users/alex', {});
    expect(appDataPaths(dirs, { userData, logs }, ID)).toEqual([
      userData,
      logs,
      `${library}/Preferences/${ID}.plist`,
      `${library}/Saved Application State/${ID}.savedState`,
      `${library}/Caches/${ID}`,
    ]);
  });

  it('is nothing on Windows, and nothing when a folder is not the app’s own', () => {
    const windows = userDirs('windows', 'C:\\Users\\Alex', {});
    const folder = 'C:\\Users\\Alex\\AppData\\Roaming\\CosmioCraft';
    expect(appDataPaths(windows, { userData: folder, logs: `${folder}\\logs` }, ID)).toBeNull();

    const linux = userDirs('linux', '/home/CosmioCraft', {});
    for (const userData of ['/home/CosmioCraft', '/home/alex/Documents', 'CosmioCraft', '/']) {
      expect(appDataPaths(linux, { userData, logs: `${userData}/logs` }, ID)).toBeNull();
    }
  });
});

describe.skipIf(process.platform === 'win32')('the removal, on macOS and Linux', () => {
  it('waits for the app to close, then removes only what it was given', async () => {
    const home = await tempFolder();
    const data = join(home, "Alex's files", 'CosmioCraft');
    await mkdir(join(data, 'cache'), { recursive: true });
    await writeFile(join(data, 'settings.json'), '{}');
    await writeFile(join(home, "Alex's files", 'other.txt'), 'stays');

    const app = spawn('sleep', ['2']);
    const closed = once(app, 'exit');
    const [command, args] = removeAfterClosing([data, join(home, 'never-there')], app.pid ?? 0);
    const removal = spawn(command, args, { stdio: 'ignore' });
    const removed = once(removal, 'exit');

    await new Promise((done) => setTimeout(done, 700));
    await expect(readFile(join(data, 'settings.json'), 'utf8')).resolves.toBe('{}');
    await closed;
    expect((await removed)[0]).toBe(0);
    await expect(readdir(join(home, "Alex's files"))).resolves.toEqual(['other.txt']);
  }, 15_000);

  it('is a script the system’s own shell can read', () => {
    const [command, args] = removeAfterClosing(['/x/CosmioCraft'], 1);
    expect(spawnSync(command, ['-n', ...args.slice(0, 2)]).status).toBe(0);
  });
});

describe('the request that deletes the data of the app', () => {
  async function service(appData: ServiceParts['appData'], gameDir: string | null = null) {
    const home = '/home/alex';
    const settings = await SettingsStore.open(join(await tempFolder(), 'settings.json'));
    await settings.update({ gameDir });
    return createService({
      appInfo: {
        version: '0.8.0',
        platform: 'linux',
        systemLanguage: 'en',
        settingsSetAside: null,
      },
      settings,
      http: fakeHttp({}),
      log: { info: vi.fn(), warn: vi.fn() },
      packSource: {} as PackSource,
      dirs: userDirs('linux', home, {}),
      probe: {} as SystemProbe,
      emit: vi.fn(),
      openLink: vi.fn(() => Promise.resolve()),
      showItem: vi.fn(),
      openFolder: vi.fn(() => Promise.resolve()),
      installEnv: {} as InstallEnv,
      pickFolder: vi.fn(() => Promise.resolve(null)),
      trash: vi.fn(() => Promise.resolve()),
      places: { documents: home, userFolders: [], temp: null, localAppData: null },
      logFolder: `${home}/logs`,
      reportFolders: { desktop: null, downloads: home },
      computer: { totalMemoryBytes: 16 * 1024 ** 3, cpuCores: 8, system: 'Linux' },
      ...quietParts(home),
      ...(appData === undefined ? {} : { appData }),
    });
  }
  const paths = ['/home/alex/.config/CosmioCraft'];

  it('closes the app and removes it', async () => {
    const closeAndRemove = vi.fn();
    const handlers = await service({ paths, closeAndRemove }, '/home/alex/.minecraft/instances/x');
    await expect(handlers['app:remove-data']()).resolves.toEqual({ ok: true, value: true });
    expect(closeAndRemove).toHaveBeenCalledTimes(1);
  });

  it('refuses when a game folder is inside', async () => {
    const closeAndRemove = vi.fn();
    const handlers = await service({ paths, closeAndRemove }, `${paths[0] ?? ''}/game`);
    await expect(handlers['app:remove-data']()).resolves.toMatchObject({ ok: false });
    expect(closeAndRemove).not.toHaveBeenCalled();
  });

  it('refuses where the system removes it', async () => {
    const handlers = await service(null);
    await expect(handlers['app:remove-data']()).rejects.toThrow();
  });
});
