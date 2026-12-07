import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { HttpError } from '../src/core/http.ts';
import { readInstalledPack, STATE_FILE } from '../src/core/pack/installed.ts';
import { getPackStatus } from '../src/core/pack/status.ts';
import type { Release, Settings } from '../src/shared/types.ts';

const NO_SETTINGS: Settings = {
  language: null,
  serverAddress: null,
  launcher: null,
  gameDir: null,
  minecraftDir: null,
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

describe('the pack status', () => {
  it('is "not installed" without a game folder', async () => {
    const status = await getPackStatus(NO_SETTINGS, () => Promise.resolve(latest('1.0.2')));
    expect(status).toMatchObject({ state: 'not-installed', installed: null, latestProblem: null });
  });

  it('asks for an update when GitHub has a newer pack', async () => {
    const gameDir = await gameFolder({ version: '1.0.1', installed: [] });
    const status = await getPackStatus({ ...NO_SETTINGS, gameDir, launcher: 'official' }, () =>
      Promise.resolve(latest('1.0.2')),
    );
    expect(status).toMatchObject({
      state: 'update',
      installed: { version: '1.0.1', launcher: 'official' },
    });
  });

  it('is ready when the newest pack is installed, or when GitHub has an older one', async () => {
    const gameDir = await gameFolder({ version: '1.0.2', installed: [] });
    const settings = { ...NO_SETTINGS, gameDir };
    expect((await getPackStatus(settings, () => Promise.resolve(latest('1.0.2')))).state).toBe(
      'ready',
    );
    expect((await getPackStatus(settings, () => Promise.resolve(latest('1.0.1')))).state).toBe(
      'ready',
    );
  });

  it('says when GitHub could not be reached, and still shows the installed pack', async () => {
    const gameDir = await gameFolder({ version: '1.0.2', installed: [] });
    const status = await getPackStatus({ ...NO_SETTINGS, gameDir }, () =>
      Promise.reject(new HttpError('offline', 'no')),
    );
    expect(status).toMatchObject({ state: 'ready', latest: null, latestProblem: 'offline' });
  });

  it('says when GitHub has no pack release', async () => {
    const status = await getPackStatus(NO_SETTINGS, () => Promise.resolve(null));
    expect(status.latestProblem).toBe('no-release');
  });

  it('passes on errors that are not about the network', async () => {
    await expect(
      getPackStatus(NO_SETTINGS, () => Promise.reject(new TypeError('bug'))),
    ).rejects.toThrow('bug');
  });
});
