import { lstat, mkdir, readFile, readdir, realpath, rename, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { packInstanceDir, userDirs, type UserDirs } from '../src/core/game/folders.ts';
import { GameOpenError, type SystemProbe } from '../src/core/game/running.ts';
import { RELEASE_COPY_FOLDER } from '../src/core/install/release-copy.ts';
import {
  isOwnFolder,
  uninstall,
  type UninstallChoices,
  type UninstallOptions,
} from '../src/core/install/uninstall.ts';
import { STATE_FILE } from '../src/core/pack/installed.ts';
import type { Platform, TaskStep } from '../src/shared/types.ts';

/** Tests that use real temporary folders follow this computer's rules. */
const here: Platform =
  process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

async function put(file: string, text: string): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
}

async function has(path: string): Promise<boolean> {
  return (await lstat(path).catch(() => null)) !== null;
}

/** A stand-in computer on any system: nothing runs, unless the game holds `gameLog`. */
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
  profiles: string;
  documents: string;
  bin: string;
}

async function rig(): Promise<Rig> {
  const root = await tempFolder();
  const dirs = userDirs(here, root, { APPDATA: join(root, 'AppData', 'Roaming') });
  const mc = join(root, '.minecraft');
  const profiles = join(mc, 'launcher_profiles.json');
  await put(
    profiles,
    JSON.stringify({ profiles: { cosmiocraft: { gameDir: 'x' }, mine: { name: 'Mine' } } }),
  );
  return { root, dirs, mc, profiles, documents: join(root, 'Documents'), bin: join(root, 'Trash') };
}

/** The app's own game folder, with a world, the pack's mods and its record. */
async function ownFolder(r: Rig): Promise<string> {
  const game = packInstanceDir(here, r.mc);
  await put(join(game, 'saves', 'W', 'level.dat'), 'w');
  await put(join(game, 'mods', 'a.jar'), 'a');
  await put(join(game, 'mods', 'mine.jar'), 'm');
  await put(join(game, 'logs', 'latest.log'), 'log');
  await put(join(game, STATE_FILE), JSON.stringify({ version: '1.0.2', installed: ['a.jar'] }));
  return game;
}

const none: UninstallChoices = {
  removeProfile: false,
  removeMods: false,
  removeGameFolder: false,
  keepPlayersThings: false,
  removeSetAside: false,
};

function options(
  r: Rig,
  gameDir: string | null,
  choices: Partial<UninstallChoices>,
  extra: Partial<UninstallOptions> = {},
): UninstallOptions & { steps: TaskStep[] } {
  const steps: TaskStep[] = [];
  return {
    dirs: r.dirs,
    minecraftDir: r.mc,
    gameDir,
    choices: { ...none, ...choices },
    packMods: ['a.jar'],
    documentsDir: r.documents,
    probe: fakeProbe(),
    trash: () => Promise.reject(new Error("The test didn't expect the Trash")),
    report: (step) => steps.push(step),
    steps,
    ...extra,
  };
}

/** The launcher's Quick Play shortcuts as it writes them: CRLF, numbers such as 1.0 as written. */
const QUICK_PLAY = [
  '{',
  '  "quickPlayData": {',
  '    "account-1": [',
  '      { "javaInstance": { "configId": "cosmiocraft" }, "type": "multiplayer" },',
  '      { "javaInstance": { "configId": "NeoForge" } },',
  '      { "javaInstance": { "configId": "latest-release" }, "type": "multiplayer" }',
  '    ],',
  '    "account-2": [{ "javaInstance": { "configId": "CosmioCraft" } }]',
  '  },',
  '  "version": 1.0',
  '}',
].join('\r\n');

describe('uninstalling', () => {
  it("sends the app's own folder to the Trash after keeping the player's things", async () => {
    const r = await rig();
    const game = await ownFolder(r);
    const { trash, trashed } = fakeTrash(r.bin);
    const o = options(
      r,
      game,
      { removeProfile: true, removeGameFolder: true, keepPlayersThings: true },
      { trash },
    );

    const result = await uninstall(o);

    expect(result.removedProfile).toBe(true);
    const profiles = await readFile(r.profiles, 'utf8');
    expect(profiles).not.toContain('cosmiocraft');
    expect(profiles).toContain('"mine"');
    const kept = join(r.documents, 'CosmioCraft (kept)');
    expect(result).toMatchObject({
      keptIn: kept,
      kept: ['saves'],
      gameFolderRemoved: true,
      gameFolderLeft: null,
      forget: true,
    });
    expect(await has(join(kept, 'saves', 'W', 'level.dat'))).toBe(true);
    expect(await readFile(join(kept, 'launcher_profiles.json-before-uninstall'), 'utf8')).toContain(
      'cosmiocraft',
    );
    expect(trashed).toEqual([game]);
    expect(o.steps).toEqual(['profile', 'moving', 'removing']);
  });

  it('keeps the worlds in the game folder when only the pack goes', async () => {
    const r = await rig();
    const game = await ownFolder(r);
    const { trash, trashed } = fakeTrash(r.bin);

    const result = await uninstall(
      options(r, game, { removeProfile: true, removeMods: true }, { trash }),
    );

    expect(result).toMatchObject({ removedProfile: true, modsRemoved: 1, forget: true });
    expect(trashed).toEqual([join(game, 'CosmioCraft mods (uninstalled)')]);
    expect(await has(join(game, 'saves', 'W', 'level.dat'))).toBe(true);
    expect(await readdir(join(game, 'mods'))).toEqual(['mine.jar']);
    expect(await has(join(game, STATE_FILE))).toBe(false);
    expect(
      await readFile(join(game, 'backups', 'launcher_profiles.json-before-uninstall'), 'utf8'),
    ).toContain('cosmiocraft');
  });

  it("takes only the pack's mods out of another launcher's instance", async () => {
    const r = await rig();
    const game = join(r.root, 'prism', 'minecraft');
    await put(join(game, STATE_FILE), JSON.stringify({ installed: ['a.jar', 'b.jar'] }));
    await put(join(game, 'mods', 'a.jar'), 'a');
    await put(join(game, 'mods', 'b.jar'), 'b');
    await put(join(game, 'mods', 'mine.jar'), 'm');
    await put(join(game, 'escape.jar'), 'e');
    // A folder by that name from an earlier uninstall is left as it is.
    await mkdir(join(game, 'CosmioCraft mods (uninstalled)'));
    const bin = join(r.root, 'Trash');
    const { trash, trashed } = fakeTrash(bin);
    expect(isOwnFolder(here, game, r.mc)).toBe(false);

    const result = await uninstall(
      options(
        r,
        game,
        { removeMods: true, removeGameFolder: true },
        // A damaged record can't send the app outside the mods folder.
        { trash, packMods: ['a.jar', 'b.jar', '../escape.jar', '..\\escape.jar'] },
      ),
    );

    expect(result).toMatchObject({ modsRemoved: 2, gameFolderRemoved: false, forget: true });
    expect(await readdir(join(game, 'mods'))).toEqual(['mine.jar']);
    expect(await has(join(game, 'escape.jar'))).toBe(true);
    expect(trashed).toEqual([join(game, 'CosmioCraft mods (uninstalled) (2)')]);
    expect((await readdir(join(bin, '0'))).sort()).toEqual(['a.jar', 'b.jar', STATE_FILE]);
    // The launcher's profiles file isn't touched.
    expect(await readFile(r.profiles, 'utf8')).toContain('cosmiocraft');
  });

  it("takes the pack's shader packs and gun packs with its mods, each in a folder of its folder's name", async () => {
    const r = await rig();
    const game = join(r.root, 'prism', 'minecraft');
    await put(join(game, 'mods', 'a.jar'), 'a');
    await put(join(game, 'shaderpacks', 'looks.zip'), 'l');
    await put(join(game, 'shaderpacks', 'mine.zip'), 'm');
    await put(join(game, 'tacz', 'guns.zip'), 'g');
    await put(join(game, 'tacz', 'tacz_default_gun', 'gunpack.meta.json'), '{}');
    await put(join(game, 'config', 'escape.zip'), 'e');
    const bin = join(r.root, 'Trash');
    const { trash } = fakeTrash(bin);

    const result = await uninstall(
      options(
        r,
        game,
        { removeMods: true },
        {
          trash,
          packFiles: {
            shaderpacks: ['looks.zip', '../config/escape.zip'],
            tacz: ['guns.zip'],
            config: ['escape.zip'],
          },
        },
      ),
    );

    expect(result).toMatchObject({ modsRemoved: 1, forget: true });
    expect((await readdir(join(bin, '0'))).sort()).toEqual(['a.jar', 'shaderpacks', 'tacz']);
    expect(await readdir(join(bin, '0', 'shaderpacks'))).toEqual(['looks.zip']);
    expect(await readdir(join(bin, '0', 'tacz'))).toEqual(['guns.zip']);
    expect(await readdir(join(game, 'shaderpacks'))).toEqual(['mine.zip']);
    expect(await readdir(join(game, 'tacz'))).toEqual(['tacz_default_gun']);
    expect(await has(join(game, 'config', 'escape.zip'))).toBe(true);
  });

  it("takes the release copy with the pack's files, and leaves the mod's sessions", async () => {
    const r = await rig();
    const game = join(r.root, 'prism', 'minecraft');
    await put(join(game, 'mods', 'a.jar'), 'a');
    await put(join(game, STATE_FILE), JSON.stringify({ installed: ['a.jar'] }));
    await put(join(game, RELEASE_COPY_FOLDER, 'release.json'), '{}');
    await put(join(game, RELEASE_COPY_FOLDER, 'mods.json'), '[]');
    await put(join(game, 'cosmiocraft', 'sessions', 'session-1.json'), '{}');
    const bin = join(r.root, 'Trash');
    const { trash } = fakeTrash(bin);

    await uninstall(options(r, game, { removeMods: true }, { trash }));

    expect((await readdir(join(bin, '0', RELEASE_COPY_FOLDER))).sort()).toEqual([
      'mods.json',
      'release.json',
    ]);
    expect(await readdir(join(game, 'cosmiocraft'))).toEqual(['sessions']);
    expect(await has(join(game, 'cosmiocraft', 'sessions', 'session-1.json'))).toBe(true);
  });

  it('leaves no empty folder where the release copy was', async () => {
    const r = await rig();
    const game = await ownFolder(r);
    await put(join(game, RELEASE_COPY_FOLDER, 'release.json'), '{}');
    const { trash } = fakeTrash(r.bin);

    await uninstall(options(r, game, { removeMods: true }, { trash }));

    expect(await has(join(r.bin, '0', RELEASE_COPY_FOLDER, 'release.json'))).toBe(true);
    expect(await has(join(game, 'cosmiocraft'))).toBe(false);
  });

  it("keeps the player's shader packs and gun packs, not the pack's, when the whole folder goes", async () => {
    const r = await rig();
    const game = await ownFolder(r);
    await put(join(game, 'shaderpacks', 'looks.zip'), 'l');
    await put(join(game, 'shaderpacks', 'mine.zip'), 'm');
    await put(join(game, 'tacz', 'guns.zip'), 'g');
    const { trash, trashed } = fakeTrash(r.bin);

    const result = await uninstall(
      options(
        r,
        game,
        { removeGameFolder: true, keepPlayersThings: true },
        { trash, packFiles: { shaderpacks: ['looks.zip'], tacz: ['guns.zip'] } },
      ),
    );

    const kept = join(r.documents, 'CosmioCraft (kept)');
    expect(result).toMatchObject({ kept: ['saves', 'shaderpacks'], gameFolderRemoved: true });
    expect(await readdir(join(kept, 'shaderpacks'))).toEqual(['mine.zip']);
    expect(await has(join(kept, 'tacz'))).toBe(false);
    // The pack's files went to the Trash with the game folder.
    expect(trashed).toEqual([game]);
    const aside = join(r.bin, '0', 'CosmioCraft mods (uninstalled)');
    expect(await readdir(join(aside, 'shaderpacks'))).toEqual(['looks.zip']);
    expect(await readdir(join(aside, 'tacz'))).toEqual(['guns.zip']);
  });

  it('leaves the game folder when something in it could not be kept', async () => {
    const r = await rig();
    const game = await ownFolder(r);
    await put(join(game, 'config', 'jei', 'world', 'x.ini'), 'j');
    await put(join(r.documents, 'CosmioCraft (kept)', 'config'), 'in the way');
    const { trash, trashed } = fakeTrash(r.bin);

    const result = await uninstall(
      options(r, game, { removeGameFolder: true, keepPlayersThings: true }, { trash }),
    );

    expect(result).toMatchObject({ kept: ['saves'], gameFolderLeft: game, forget: false });
    expect(trashed).toEqual([]);
    expect(await has(join(game, 'config', 'jei', 'world', 'x.ini'))).toBe(true);
  });

  it('leaves the game folder when the Trash refuses it', async () => {
    const r = await rig();
    const game = await ownFolder(r);

    const result = await uninstall(
      options(
        r,
        game,
        { removeGameFolder: true },
        { trash: () => Promise.reject(new Error('too big')) },
      ),
    );

    expect(result).toMatchObject({ gameFolderRemoved: false, gameFolderLeft: game, forget: false });
    expect(await has(join(game, 'saves', 'W', 'level.dat'))).toBe(true);
  });

  it('sends the folders a clean reinstall set aside to the Trash with the game folder', async () => {
    const r = await rig();
    const game = await ownFolder(r);
    const aside = `${game} (before reinstall 2026-12-01 10-00)`;
    await put(join(aside, 'saves', 'W', 'level.dat'), 'old');
    // Another folder beside it, which only looks alike, stays.
    const other = `${game} (old)`;
    await mkdir(other);
    const { trash, trashed } = fakeTrash(r.bin);

    const result = await uninstall(
      options(
        r,
        game,
        { removeGameFolder: true, keepPlayersThings: true, removeSetAside: true },
        { trash },
      ),
    );

    expect(trashed).toEqual([game, aside]);
    expect(result).toMatchObject({ setAsideRemoved: [aside], setAsideLeft: [] });
    expect(await has(other)).toBe(true);
  });

  it('sends the folders set aside to the Trash when only the pack goes, and keeps them when the game folder stays', async () => {
    const r = await rig();
    const game = await ownFolder(r);
    const aside = `${game} (before reinstall 2026-12-01 10-00)`;
    await mkdir(aside);
    const { trash, trashed } = fakeTrash(r.bin);

    await uninstall(options(r, game, { removeMods: true, removeSetAside: true }, { trash }));
    expect(trashed).toEqual([join(game, 'CosmioCraft mods (uninstalled)'), aside]);

    // The game folder stays when something in it can't be kept, and the folders set aside with it.
    const r2 = await rig();
    const game2 = await ownFolder(r2);
    const aside2 = `${game2} (before reinstall 2026-12-01 10-00)`;
    await mkdir(aside2);
    await put(join(game2, 'config', 'jei', 'world', 'x.ini'), 'j');
    await put(join(r2.documents, 'CosmioCraft (kept)', 'config'), 'in the way');
    const result = await uninstall(
      options(
        r2,
        game2,
        { removeGameFolder: true, keepPlayersThings: true, removeSetAside: true },
        { trash },
      ),
    );
    expect(result).toMatchObject({ gameFolderLeft: game2, setAsideRemoved: [] });
    expect(await has(aside2)).toBe(true);
  });

  it('lists a folder set aside that the Trash refuses, and goes on', async () => {
    const r = await rig();
    const game = await ownFolder(r);
    const aside = `${game} (before reinstall 2026-12-01 10-00)`;
    await mkdir(aside);
    const { trash, trashed } = fakeTrash(r.bin);
    const refuse = (path: string) =>
      path === aside ? Promise.reject(new Error('in use')) : trash(path);

    const result = await uninstall(
      options(r, game, { removeMods: true, removeSetAside: true }, { trash: refuse }),
    );

    expect(trashed).toEqual([join(game, 'CosmioCraft mods (uninstalled)')]);
    expect(result).toMatchObject({ modsRemoved: 1, setAsideRemoved: [], setAsideLeft: [aside] });
  });

  it("takes the mods its updates set aside, and leaves the player's other backups", async () => {
    const r = await rig();
    const game = await ownFolder(r);
    await put(join(game, 'backups', 'mods-2026-12-01_10-00-00', 'old.jar'), 'o');
    await put(join(game, 'backups', 'mods-2026-12-02_10-00-00', 'older', 'b.zip'), 'b');
    await put(join(game, 'backups', 'options-2026-12-01_10-00-00.txt'), 'keys');
    await put(join(game, 'backups', 'settings-2026-12-01_10-00-00', 'x.toml'), 's');
    const { trash, trashed } = fakeTrash(r.bin);

    await uninstall(options(r, game, { removeMods: true }, { trash }));

    expect(trashed).toEqual([join(game, 'CosmioCraft mods (uninstalled)')]);
    expect((await readdir(join(r.bin, '0', 'backups'))).sort()).toEqual([
      'mods-2026-12-01_10-00-00',
      'mods-2026-12-02_10-00-00',
    ]);
    expect(
      await has(join(r.bin, '0', 'backups', 'mods-2026-12-02_10-00-00', 'older', 'b.zip')),
    ).toBe(true);
    expect((await readdir(join(game, 'backups'))).sort()).toEqual([
      'options-2026-12-01_10-00-00.txt',
      'settings-2026-12-01_10-00-00',
    ]);
  });

  it('keeps the launcher installation and its shortcuts when they are for another folder that has the pack', async () => {
    const r = await rig();
    const game = join(r.root, 'prism', 'minecraft');
    await put(join(game, STATE_FILE), JSON.stringify({ installed: ['a.jar'] }));
    await put(join(game, 'mods', 'a.jar'), 'a');
    const own = await ownFolder(r);
    await put(
      r.profiles,
      JSON.stringify({ profiles: { cosmiocraft: { gameDir: own }, mine: { name: 'Mine' } } }),
    );
    const quickPlay = join(r.mc, 'launcher_quick_play.json');
    await put(quickPlay, QUICK_PLAY);
    const { trash } = fakeTrash(r.bin);

    const result = await uninstall(
      options(r, game, { removeProfile: true, removeMods: true }, { trash }),
    );

    expect(result.removedProfile).toBe(false);
    expect(await readFile(r.profiles, 'utf8')).toContain('cosmiocraft');
    expect(await readFile(quickPlay, 'utf8')).toBe(QUICK_PLAY);

    // Once that folder has no pack, its installation goes.
    await rename(join(own, STATE_FILE), join(r.root, STATE_FILE));
    const again = await uninstall(options(r, game, { removeProfile: true }, { trash }));
    expect(again.removedProfile).toBe(true);
    expect(await readFile(quickPlay, 'utf8')).not.toMatch(/"cosmiocraft"/i);
  });

  it('removes the installation for the folder being uninstalled', async () => {
    const r = await rig();
    const game = await ownFolder(r);
    await put(r.profiles, JSON.stringify({ profiles: { cosmiocraft: { gameDir: game } } }));

    const result = await uninstall(options(r, game, { removeProfile: true }));

    expect(result.removedProfile).toBe(true);
    expect(await readFile(r.profiles, 'utf8')).not.toContain('cosmiocraft');
  });

  it('leaves the mods gathered in one folder when the Trash refuses them', async () => {
    const r = await rig();
    const game = await ownFolder(r);

    const result = await uninstall(
      options(r, game, { removeMods: true }, { trash: () => Promise.reject(new Error('no')) }),
    );

    const out = join(game, 'CosmioCraft mods (uninstalled)');
    expect(result).toMatchObject({ modsRemoved: 0, modsLeftIn: out, forget: true });
    expect(await has(join(out, 'a.jar'))).toBe(true);
  });

  it('removes the installation even without a game folder', async () => {
    const r = await rig();
    const result = await uninstall(options(r, null, { removeProfile: true }));
    expect(result).toMatchObject({ removedProfile: true, forget: true });
  });

  it("removes the launcher's Quick Play shortcuts to the pack, and keeps a copy", async () => {
    const r = await rig();
    const quickPlay = join(r.mc, 'launcher_quick_play.json');
    await put(quickPlay, QUICK_PLAY);
    const game = await ownFolder(r);

    await uninstall(options(r, game, { removeProfile: true }));

    const text = await readFile(quickPlay, 'utf8');
    expect(text).not.toMatch(/"cosmiocraft"/i);
    expect(text).toContain('"NeoForge"');
    expect(text).toContain('"latest-release"');
    expect(text).toContain('"version": 1.0');
    expect(text).toContain('\r\n');
    const copy = join(game, 'backups', 'launcher_quick_play.json-before-uninstall');
    expect(await readFile(copy, 'utf8')).toBe(QUICK_PLAY);
  });

  it('waits for the game to close and changes nothing meanwhile', async () => {
    const r = await rig();
    const game = await ownFolder(r);
    const log = await realpath(join(game, 'logs', 'latest.log'));

    await expect(
      uninstall(
        options(
          r,
          game,
          { removeProfile: true, removeGameFolder: true },
          { probe: fakeProbe(log) },
        ),
      ),
    ).rejects.toBeInstanceOf(GameOpenError);
    expect(await readFile(r.profiles, 'utf8')).toContain('cosmiocraft');
    expect(await has(join(game, 'mods', 'a.jar'))).toBe(true);
  });
});
