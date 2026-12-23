import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fakeHttp, quietParts, tempFolder } from './helpers.ts';
import { packTexts } from './pack-fixtures.ts';
import { userDirs } from '../src/core/game/folders.ts';
import type { SystemProbe } from '../src/core/game/running.ts';
import { packDataFromTexts } from '../src/core/pack/data.ts';
import type { PackReleaseRef, PackSource } from '../src/core/pack/source.ts';
import type { InstallEnv } from '../src/core/install/installer.ts';
import { createService } from '../src/core/service.ts';
import { SettingsStore } from '../src/core/settings.ts';

const pack = packDataFromTexts(packTexts(), '0.2.0');

const ref = { version: '1.0.2' } as PackReleaseRef;
const packSource = {
  findVersion: () => Promise.resolve(ref),
  load: () => Promise.resolve(pack),
  loadNewestCached: () => Promise.resolve(null),
} as unknown as PackSource;

/** The game folder of an installed pack, with the given options.txt lines. */
async function setUp({ options, gameHeld = false }: { options?: string[]; gameHeld?: boolean }) {
  const home = await tempFolder();
  const gameDir = join(home, 'game');
  const settings = await SettingsStore.open(join(home, 'settings.json'));
  await settings.update({ gameDir, launcher: 'official' });
  await mkdir(join(gameDir, 'logs'), { recursive: true });
  await writeFile(join(gameDir, 'logs', 'latest.log'), 'log');
  await writeFile(
    join(gameDir, 'cosmiocraft-installer.json'),
    JSON.stringify({ pack: 'CosmioCraft', version: '1.0.2', installed: ['a.jar'] }),
  );
  if (options !== undefined) await writeFile(join(gameDir, 'options.txt'), options.join('\n'));
  const probe: SystemProbe = {
    run: () => Promise.reject(new Error('not asked')),
    proc: {} as SystemProbe['proc'],
    heldElsewhere: () => Promise.resolve(gameHeld),
    wait: () => Promise.resolve(),
    ownPid: 1,
    systemRoot: 'C:\\Windows',
  };
  const handlers = createService({
    appInfo: {
      version: '0.2.0',
      platform: 'windows',
      systemLanguage: 'en',
      settingsSetAside: null,
    },
    settings,
    http: fakeHttp({}),
    log: { info: vi.fn(), warn: vi.fn() },
    packSource,
    dirs: userDirs('windows', home, { APPDATA: join(home, 'AppData', 'Roaming') }),
    probe,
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
    openLink: vi.fn(),
    ...quietParts(home),
  });
  return { handlers, gameDir };
}

describe('the Controls page', () => {
  it("shows the pack's keys next to the player's", async () => {
    const { handlers } = await setUp({
      options: ['version:3955', 'key_key.push_to_talk:key.keyboard.b'],
    });
    const state = await handlers['keys:get']();
    if (state.state !== 'ready') throw new Error(state.state);
    expect(state.played).toBe(true);
    const talk = state.rows.find((row) => row.name === 'key.push_to_talk');
    expect(talk).toMatchObject({
      changed: true,
      pack: { key: 'key.keyboard.z', modifier: '' },
      current: { key: 'key.keyboard.b', modifier: '' },
    });
    // The page shows the pack's names and groups in English or in Spanish.
    expect(talk?.label.en).not.toBe('');
    expect(talk?.label.es).not.toBe('');
    expect(talk?.groupName.en).toBe(talk?.group);
    expect(talk?.groupName.es).not.toBe('');
    expect(state.rows.length).toBe(pack.keybinds.keys.length);
  });

  it("shows the pack's keys before the game has started", async () => {
    const { handlers } = await setUp({});
    const state = await handlers['keys:get']();
    expect(state).toMatchObject({ state: 'ready', played: false });
  });

  it("puts one key back to the pack's", async () => {
    const { handlers, gameDir } = await setUp({
      options: ['version:3955', 'key_key.push_to_talk:key.keyboard.b'],
    });
    const outcome = await handlers['keys:use-pack-key']('key.push_to_talk');
    expect(outcome.ok).toBe(true);
    expect(await readFile(join(gameDir, 'options.txt'), 'utf8')).toContain(
      'key_key.push_to_talk:key.keyboard.z',
    );
  });

  it("sets a key to the player's choice", async () => {
    const { handlers, gameDir } = await setUp({ options: ['version:3955'] });
    const outcome = await handlers['keys:set']('key.push_to_talk', 'key.keyboard.v', 'CONTROL');
    expect(outcome.ok).toBe(true);
    expect(await readFile(join(gameDir, 'options.txt'), 'utf8')).toContain(
      'key_key.push_to_talk:key.keyboard.v:CONTROL',
    );
    if (!outcome.ok || outcome.value.state !== 'ready') throw new Error('not ready');
    expect(outcome.value.rows.find((row) => row.name === 'key.push_to_talk')).toMatchObject({
      changed: true,
      current: { key: 'key.keyboard.v', modifier: 'CONTROL' },
    });
  });

  it('refuses a binding the game cannot read', async () => {
    const { handlers } = await setUp({});
    await expect(handlers['keys:set']('key.push_to_talk', 'v', '')).rejects.toThrow();
    await expect(
      handlers['keys:set']('key.push_to_talk', 'key.keyboard.v', 'WINDOWS'),
    ).rejects.toThrow();
  });

  it('changes nothing while the game is running', async () => {
    const { handlers, gameDir } = await setUp({
      options: ['version:3955', 'key_key.push_to_talk:key.keyboard.b'],
      gameHeld: true,
    });
    expect(await handlers['keys:reset']()).toEqual({ ok: false, problem: 'game-running' });
    expect(await readFile(join(gameDir, 'options.txt'), 'utf8')).toContain(
      'key_key.push_to_talk:key.keyboard.b',
    );
  });

  it('says when the pack is not installed', async () => {
    const { handlers, gameDir } = await setUp({});
    await writeFile(join(gameDir, 'cosmiocraft-installer.json'), '{}');
    expect(await handlers['keys:get']()).toEqual({ state: 'not-installed' });
  });

  it('refuses a key name that is not one', async () => {
    const { handlers } = await setUp({});
    const anyArgs = handlers as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
    await expect(anyArgs['keys:use-pack-key']?.(42)).rejects.toThrow();
  });
});
