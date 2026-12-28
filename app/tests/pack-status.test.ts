import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { readInstalledPack, STATE_FILE } from '../src/core/pack/installed.ts';
import { getPackStatus, type NewestRelease } from '../src/core/pack/status.ts';
import type { Release, Settings } from '../src/shared/types.ts';

const NO_SETTINGS: Settings = {
  language: null,
  serverAddress: null,
  launcher: null,
  gameDir: null,
  minecraftDir: null,
  serverNotices: false,
};

const latest = (version: string): Release => ({
  version,
  page: `https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v${version}`,
  summary: '',
  forPlayers: [],
});

async function gameFolder(state: unknown, bom = false): Promise<string> {
  const dir = await tempFolder();
  await writeFile(join(dir, STATE_FILE), (bom ? '\uFEFF' : '') + JSON.stringify(state));
  return dir;
}

describe('the installed pack', () => {
  it('is read from cosmiocraft-installer.json', async () => {
    const dir = await gameFolder({
      pack: 'CosmioCraft',
      version: '1.0.2',
      launcher: 'sklauncher',
      installed: ['a.jar'],
    });
    expect(await readInstalledPack(dir)).toEqual({
      version: '1.0.2',
      gameDir: dir,
      launcher: 'sklauncher',
      previous: null,
    });
  });

  it('reads files Windows PowerShell wrote, with a byte order mark and a list of one as a string', async () => {
    const dir = await gameFolder(
      { version: '1.0.0', launcher: 'official', installed: 'a.jar' },
      true,
    );
    expect(await readInstalledPack(dir)).toMatchObject({ version: '1.0.0', launcher: 'official' });
  });

  it("doesn't count a state written only for keys, a broken file or no file", async () => {
    expect(
      await readInstalledPack(await gameFolder({ version: '1.0.2', defaults: {} })),
    ).toBeNull();
    const broken = await tempFolder();
    await writeFile(join(broken, STATE_FILE), '{ not json');
    expect(await readInstalledPack(broken)).toBeNull();
    expect(await readInstalledPack(await tempFolder())).toBeNull();
  });
});

/** The newest release as the service passes it on: usable, or with what is wrong with it. */
const newest =
  (version: string | null, problem: NewestRelease['problem'] = null, extra = {}) =>
  (): Promise<NewestRelease> =>
    Promise.resolve({
      release: version === null ? null : latest(version),
      problem,
      appMin: null,
      retryAt: null,
      ...extra,
    });

describe('the pack status', () => {
  it('offers the way back to the version before the last update, when the cache has it', async () => {
    const gameDir = await gameFolder({ version: '1.2.1', installed: [], previous: '1.2.0' });
    const settings = { ...NO_SETTINGS, gameDir };
    const cached = (versions: string[]) => (version: string) =>
      Promise.resolve(versions.includes(version));
    expect((await getPackStatus(settings, newest('1.2.1'), cached(['1.2.0']))).back).toBe('1.2.0');
    expect((await getPackStatus(settings, newest('1.2.1'), cached([]))).back).toBeNull();
    // After going back, the version it came from is newer: that is an update, not a way back.
    const wentBack = await gameFolder({ version: '1.2.0', installed: [], previous: '1.2.1' });
    const after = await getPackStatus(
      { ...NO_SETTINGS, gameDir: wentBack },
      newest('1.2.1'),
      cached(['1.2.1']),
    );
    expect(after).toMatchObject({ state: 'update', back: null });
  });

  it('is "not installed" without a game folder', async () => {
    const status = await getPackStatus(NO_SETTINGS, newest('1.0.2'));
    expect(status).toMatchObject({ state: 'not-installed', installed: null, latestProblem: null });
  });

  it('asks for an update when GitHub has a newer pack', async () => {
    const gameDir = await gameFolder({ version: '1.0.1', installed: [] });
    const status = await getPackStatus(
      { ...NO_SETTINGS, gameDir, launcher: 'official' },
      newest('1.0.2'),
    );
    expect(status).toMatchObject({
      state: 'update',
      installed: { version: '1.0.1', launcher: 'official' },
      latest: { version: '1.0.2' },
    });
  });

  it('is ready when the newest pack is installed, or when GitHub has an older one', async () => {
    const gameDir = await gameFolder({ version: '1.0.2', installed: [] });
    const settings = { ...NO_SETTINGS, gameDir };
    expect((await getPackStatus(settings, newest('1.0.2'))).state).toBe('ready');
    expect((await getPackStatus(settings, newest('1.0.1'))).state).toBe('ready');
  });

  it('says when GitHub could not be reached, and still shows the installed pack', async () => {
    const gameDir = await gameFolder({ version: '1.0.2', installed: [] });
    const status = await getPackStatus({ ...NO_SETTINGS, gameDir }, newest(null, 'offline'));
    expect(status).toMatchObject({ state: 'ready', latest: null, latestProblem: 'offline' });
  });

  it("tells GitHub's limit apart from being offline, with when it ends", async () => {
    const status = await getPackStatus(
      NO_SETTINGS,
      newest(null, 'rate-limited', { retryAt: 1_800_000 }),
    );
    expect(status).toMatchObject({ latestProblem: 'rate-limited', retryAt: 1_800_000 });
  });

  it('never offers an update to a release that cannot be used, and says why', async () => {
    const gameDir = await gameFolder({ version: '1.0.1', installed: [] });
    const settings = { ...NO_SETTINGS, gameDir };
    const tooNew = await getPackStatus(
      settings,
      newest('1.0.2', 'needs-newer-app', { appMin: '0.9.0' }),
    );
    expect(tooNew).toMatchObject({
      state: 'ready',
      latest: { version: '1.0.2' },
      latestProblem: 'needs-newer-app',
      appMin: '0.9.0',
    });
    const damaged = await getPackStatus(settings, newest('1.0.2', 'bad-release'));
    expect(damaged).toMatchObject({ state: 'ready', latestProblem: 'bad-release' });
  });

  it('says nothing about a release no newer than the installed pack', async () => {
    const gameDir = await gameFolder({ version: '1.0.2', installed: [] });
    const status = await getPackStatus({ ...NO_SETTINGS, gameDir }, newest('1.0.2', 'bad-release'));
    expect(status).toMatchObject({ state: 'ready', latestProblem: null });
  });

  it('says when GitHub has no pack release', async () => {
    const status = await getPackStatus(NO_SETTINGS, newest(null, 'no-release'));
    expect(status.latestProblem).toBe('no-release');
  });

  it('passes on errors that are not about the network', async () => {
    await expect(
      getPackStatus(NO_SETTINGS, () => Promise.reject(new TypeError('bug'))),
    ).rejects.toThrow('bug');
  });
});
