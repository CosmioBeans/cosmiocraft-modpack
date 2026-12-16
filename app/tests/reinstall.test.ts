import { mkdir, readFile, readdir, realpath, rename, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { packTexts } from './pack-fixtures.ts';
import { userDirs, type UserDirs } from '../src/core/game/folders.ts';
import { GameOpenError, type SystemProbe } from '../src/core/game/running.ts';
import { findReinstallBackups } from '../src/core/install/keep.ts';
import {
  cleanReinstall,
  ReinstallError,
  removeReinstallBackup,
  type CleanReinstallOptions,
} from '../src/core/install/reinstall.ts';
import { applyKeyLayout, keyValue } from '../src/core/keys/layout.ts';
import { packDataFromTexts, type PackData } from '../src/core/pack/data.ts';
import { readInstalledPack, STATE_FILE } from '../src/core/pack/installed.ts';
import type { Platform, TaskStep } from '../src/shared/types.ts';

/** Tests that use real temporary folders follow this computer's rules. */
const here: Platform =
  process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

const pack = packDataFromTexts(packTexts(), '0.2.0');

async function put(file: string, text: string): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
}

async function has(file: string): Promise<boolean> {
  return await readFile(file).then(
    () => true,
    () => false,
  );
}

/**
 * A stand-in computer on any system: nothing runs, unless `gameLog` is given, in which case the game holds that
 * file (found by its real path on Linux).
 */
function fakeProbe(gameLog: string | null = null): SystemProbe {
  return {
    run: (file) =>
      Promise.resolve({
        code: 0,
        stdout: gameLog !== null && file.endsWith('lsof') ? 'p4321\ncjava\n' : '',
      }),
    proc: {
      readdir: (path) =>
        Promise.resolve(
          path === '/proc' && gameLog !== null ? ['4321'] : path.endsWith('/fd') ? ['0'] : [],
        ),
      readFile: () => Promise.resolve('java\n'),
      readlink: (path) => Promise.resolve(path.endsWith('/fd/0') ? (gameLog ?? '') : '/bin/java'),
    },
    heldElsewhere: (file) => Promise.resolve(gameLog !== null && basename(file) === 'latest.log'),
    wait: () => Promise.resolve(),
    ownPid: 999,
    systemRoot: 'C:\\Windows',
  };
}

/** A stand-in for the Trash: things are moved into a folder of the test's own. */
function fakeTrash(bin: string) {
  const trashed: string[] = [];
  const trash = async (path: string) => {
    await mkdir(bin, { recursive: true });
    await rename(path, join(bin, String(trashed.length)));
    trashed.push(path);
  };
  return { trash, trashed };
}

interface Rig {
  root: string;
  dirs: UserDirs;
  mc: string;
  game: string;
  bin: string;
}

/** A home folder with the pack's own game folder in it, played with the pack's keys. */
async function rig(): Promise<Rig> {
  const root = await tempFolder();
  const dirs = userDirs(here, join(root, 'home'), { APPDATA: join(root, 'home', 'AppData') });
  const mc = join(root, 'home', '.minecraft');
  const game = join(mc, 'instances', 'CosmioCraft');
  await put(join(game, 'saves', 'World 1', 'level.dat'), 'w');
  await put(join(game, 'servers.dat'), 's');
  await put(join(game, 'config', 'jei', 'world', 'x.ini'), 'j');
  await put(join(game, 'config', 'pack-owned.toml'), 'p');
  await put(join(game, 'mods', 'junk.jar'), 'junk');
  await put(join(game, 'logs', 'latest.log'), 'log');
  await mkdir(join(game, 'screenshots'));
  await put(join(game, STATE_FILE), JSON.stringify({ version: '1.0.1', installed: ['old.jar'] }));
  await applyKeyLayout(game, pack.keybinds, { stamp: 's1' });
  return { root, dirs, mc, game, bin: join(root, 'Trash') };
}

function options<T>(
  r: Rig,
  install: (gameDir: string, optionsComeBack: boolean) => Promise<T>,
  extra: Partial<CleanReinstallOptions<T>> = {},
): CleanReinstallOptions<T> & { steps: TaskStep[] } {
  const steps: TaskStep[] = [];
  return {
    dirs: r.dirs,
    minecraftDir: r.mc,
    gameDir: r.game,
    pack,
    install,
    launchers: true,
    probe: fakeProbe(),
    trash: () => Promise.reject(new Error("The test didn't expect the Trash")),
    now: new Date(2026, 11, 5, 14, 30, 0),
    report: (step) => steps.push(step),
    steps,
    ...extra,
  };
}

/** What a fresh install leaves: the pack's mods, its record and its keys. */
function freshInstall(data: PackData) {
  return async (dir: string) => {
    await put(join(dir, 'mods', 'pack.jar'), 'p');
    await put(
      join(dir, STATE_FILE),
      JSON.stringify({ pack: 'CosmioCraft', version: '1.0.2', installed: ['pack.jar'] }),
    );
    await applyKeyLayout(dir, data.keybinds, { stamp: 's2' });
    return 'installed';
  };
}

describe('a clean reinstall', () => {
  it("brings the player's things back over a fresh install and keeps the keys they changed", async () => {
    const r = await rig();
    const [mine, moved] = pack.keybinds.keys.filter((k) => !k.key.endsWith('.f9')).slice(0, 2);
    if (mine === undefined || moved === undefined) throw new Error('The layout has too few keys');
    const optionsFile = join(r.game, 'options.txt');
    const before = await readFile(optionsFile, 'utf8');
    await writeFile(
      optionsFile,
      before.replace(`key_${mine.name}:${keyValue(mine)}\n`, `key_${mine.name}:key.keyboard.f9\n`),
    );
    // The new release moves one key; the player never touched it, so it follows.
    const newPack: PackData = {
      ...pack,
      keybinds: {
        ...pack.keybinds,
        keys: pack.keybinds.keys.map((k) =>
          k.name === moved.name ? { ...k, key: 'key.keyboard.f10' } : k,
        ),
      },
    };
    const fresh = freshInstall(newPack);
    const optionsComeBack: boolean[] = [];
    const o = options(
      r,
      async (dir, comeBack) => {
        optionsComeBack.push(comeBack);
        return await fresh(dir);
      },
      { pack: newPack },
    );

    const result = await cleanReinstall(o);

    // The player's own graphics are in those options, so the install chooses none.
    expect(optionsComeBack).toEqual([true]);
    expect(result.installed).toBe('installed');
    expect(result.oldFolder).toBe(
      join(r.mc, 'instances', 'CosmioCraft (before reinstall 2026-12-05 14-30)'),
    );
    expect(await has(join(result.oldFolder, 'mods', 'junk.jar'))).toBe(true);
    expect(result.copied).toContain('saves');
    expect(result.copied).toContain('config/jei/world');
    expect(result.copied).not.toContain('screenshots');
    expect(await has(join(r.game, 'saves', 'World 1', 'level.dat'))).toBe(true);
    expect(await has(join(r.game, 'config', 'jei', 'world', 'x.ini'))).toBe(true);
    expect(await has(join(r.game, 'config', 'pack-owned.toml'))).toBe(false);
    expect(await has(join(r.game, 'mods', 'junk.jar'))).toBe(false);
    expect(await has(join(r.game, 'mods', 'pack.jar'))).toBe(true);
    const options2 = await readFile(optionsFile, 'utf8');
    expect(options2).toContain(`key_${mine.name}:key.keyboard.f9\n`);
    expect(options2).toContain(
      `key_${moved.name}:${keyValue({ ...moved, key: 'key.keyboard.f10' })}\n`,
    );
    expect(result.keys.kept).toEqual([mine.name]);
    const state = JSON.parse(await readFile(join(r.game, STATE_FILE), 'utf8')) as {
      installed: string[];
    };
    expect(state.installed).toEqual(['pack.jar']);
    expect((await readInstalledPack(r.game))?.version).toBe('1.0.2');
    expect(o.steps).toEqual(['moving', 'settings']);
  });

  it('puts the old folder back when the install fails', async () => {
    const r = await rig();
    const { trash, trashed } = fakeTrash(r.bin);
    const broken = new Error('offline');
    const o = options(
      r,
      async (dir) => {
        await put(join(dir, 'mods', 'half.jar'), 'h');
        throw broken;
      },
      { trash },
    );

    const failure = await cleanReinstall(o).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ReinstallError);
    expect(failure).toMatchObject({ problem: 'install', putBack: true, cause: broken });
    expect(trashed).toEqual([r.game]);
    expect(await has(join(r.game, 'saves', 'World 1', 'level.dat'))).toBe(true);
    expect(await has(join(r.game, 'mods', 'half.jar'))).toBe(false);
    expect(await findReinstallBackups(r.game)).toEqual([]);
  });

  it('puts the old folder back without the Trash when the install left only empty folders', async () => {
    const r = await rig();
    const o = options(r, async (dir) => {
      await mkdir(join(dir, 'mods', 'deeper'), { recursive: true });
      throw new Error('stopped');
    });

    await expect(cleanReinstall(o)).rejects.toMatchObject({ problem: 'install', putBack: true });
    expect(await has(join(r.game, 'servers.dat'))).toBe(true);
    expect(await findReinstallBackups(r.game)).toEqual([]);
  });

  it('leaves the old folder set aside when the Trash refuses what the install left', async () => {
    const r = await rig();
    const o = options(
      r,
      async (dir) => {
        await put(join(dir, 'mods', 'half.jar'), 'h');
        throw new Error('offline');
      },
      { trash: () => Promise.reject(new Error('no')) },
    );

    const failure = await cleanReinstall(o).catch((e: unknown) => e);

    expect(failure).toMatchObject({ problem: 'install', putBack: false });
    const [backup] = await findReinstallBackups(r.game);
    expect(failure).toMatchObject({ oldFolder: backup });
    expect(await has(join(backup ?? '', 'saves', 'World 1', 'level.dat'))).toBe(true);
  });

  it("says so when the things can't be copied back, and keeps them in the old folder", async () => {
    const r = await rig();
    const o = options(r, async (dir) => {
      // A file where the saves folder goes.
      await put(join(dir, 'saves'), 'in the way');
      return 'installed';
    });

    const failure = await cleanReinstall(o).catch((e: unknown) => e);

    expect(failure).toMatchObject({ problem: 'copy-back', putBack: false });
    const [backup] = await findReinstallBackups(r.game);
    expect(backup).toBeDefined();
    expect(failure).toMatchObject({ oldFolder: backup });
  });

  it('waits for the game to close and changes nothing meanwhile', async () => {
    const r = await rig();
    const log = await realpath(join(r.game, 'logs', 'latest.log'));
    const o = options(r, () => Promise.reject(new Error('never')), { probe: fakeProbe(log) });

    await expect(cleanReinstall(o)).rejects.toBeInstanceOf(GameOpenError);
    expect(await findReinstallBackups(r.game)).toEqual([]);
    expect(o.steps).toEqual([]);
  });

  it('refuses a folder that holds more than the pack, and a missing one', async () => {
    const r = await rig();
    const never = () => Promise.reject(new Error('never'));
    await expect(cleanReinstall(options(r, never, { gameDir: r.mc }))).rejects.toMatchObject({
      problem: 'shared-folder',
    });
    await expect(cleanReinstall(options(r, never, { gameDir: r.dirs.home }))).rejects.toMatchObject(
      { problem: 'shared-folder' },
    );
    await expect(
      cleanReinstall(options(r, never, { gameDir: join(r.root, 'gone') })),
    ).rejects.toMatchObject({ problem: 'not-installed' });
    expect(await readdir(join(r.mc, 'instances'))).toEqual(['CosmioCraft']);
  });
});

describe('the folder a clean reinstall set aside', () => {
  it('goes to the Trash once the player has checked', async () => {
    const r = await rig();
    const result = await cleanReinstall(options(r, freshInstall(pack)));
    const { trash, trashed } = fakeTrash(r.bin);

    await removeReinstallBackup(here, r.game, result.oldFolder, trash);

    expect(trashed).toEqual([result.oldFolder]);
    expect(await findReinstallBackups(r.game)).toEqual([]);
    // Already gone is fine.
    await removeReinstallBackup(here, r.game, result.oldFolder, trash);
    expect(trashed).toHaveLength(1);
  });

  it('is the only folder that may go this way', async () => {
    const r = await rig();
    const { trash, trashed } = fakeTrash(r.bin);
    await expect(removeReinstallBackup(here, r.game, r.game, trash)).rejects.toMatchObject({
      problem: 'not-a-backup',
    });
    await expect(removeReinstallBackup(here, r.game, r.mc, trash)).rejects.toMatchObject({
      problem: 'not-a-backup',
    });
    expect(trashed).toEqual([]);
  });

  it('stays when the Trash refuses it', async () => {
    const r = await rig();
    const result = await cleanReinstall(options(r, freshInstall(pack)));
    await expect(
      removeReinstallBackup(here, r.game, result.oldFolder, () =>
        Promise.reject(new Error('too big')),
      ),
    ).rejects.toMatchObject({ problem: 'trash', oldFolder: result.oldFolder });
    expect(await findReinstallBackups(r.game)).toEqual([result.oldFolder]);
  });
});
