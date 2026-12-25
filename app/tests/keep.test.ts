import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  copyBack,
  findReinstallBackups,
  freePath,
  keptFolder,
  moveAside,
  moveToKept,
  presentKeepItems,
  reinstallBackupName,
  sendToTrash,
  TrashError,
} from '../src/core/install/keep.ts';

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

/** A game folder with the player's things, some of the pack's files and an empty screenshots folder. */
async function gameFolder(root: string): Promise<string> {
  const game = join(root, 'CosmioCraft');
  await put(join(game, 'saves', 'World 1', 'level.dat'), 'w');
  await put(join(game, 'servers.dat'), 's');
  await put(join(game, 'options.txt'), 'version:3955\n');
  // EMI, the recipe viewer after pack 1.8.1: favorites beside the game's own files, settings and keys in config.
  await put(join(game, 'emi.json'), '{}');
  await put(join(game, 'config', 'emi.css'), '#general {}');
  await put(join(game, 'config', 'jei', 'world', 'x.ini'), 'j');
  // Where JEI 19, Xaero's maps and Emotecraft keep the player's settings (seen on a real install).
  await put(join(game, 'config', 'jei', 'client', 'default', 'jei-client.ini'), 'c');
  await put(join(game, 'config', 'xaero', 'minimap', 'client.cfg'), 'm');
  await put(join(game, 'config', 'xaerohud.txt'), 'h');
  await put(join(game, 'config', 'emotecraft_emote_map.json'), 'e');
  await put(join(game, 'config', 'pack-owned.toml'), 'p');
  await put(join(game, 'mods', 'junk.jar'), 'junk');
  await mkdir(join(game, 'screenshots'), { recursive: true });
  return game;
}

describe("the player's things in a game folder", () => {
  it("are the keep items that exist and aren't empty", async () => {
    const game = await gameFolder(await tempFolder());
    expect(await presentKeepItems(game)).toEqual([
      'saves',
      'options.txt',
      'servers.dat',
      'emi.json',
      'config/emi.css',
      'config/jei/client',
      'config/jei/world',
      'config/xaero',
      'config/xaerohud.txt',
      'config/emotecraft_emote_map.json',
    ]);
  });

  it('are copied back into a fresh folder, and nothing else is', async () => {
    const root = await tempFolder();
    const game = await gameFolder(root);
    const fresh = join(root, 'fresh');
    await put(join(fresh, 'mods', 'pack.jar'), 'p');
    await put(join(fresh, 'config', 'jei', 'world', 'other.ini'), 'o');
    await put(join(fresh, 'options.txt'), 'version:3955\nfresh\n');

    const copied = await copyBack(game, fresh);

    expect(copied).toContain('saves');
    expect(copied).not.toContain('screenshots');
    expect(await has(join(fresh, 'saves', 'World 1', 'level.dat'))).toBe(true);
    expect(await has(join(fresh, 'config', 'jei', 'client', 'default', 'jei-client.ini'))).toBe(
      true,
    );
    expect(await has(join(fresh, 'config', 'xaero', 'minimap', 'client.cfg'))).toBe(true);
    expect(await has(join(fresh, 'config', 'emotecraft_emote_map.json'))).toBe(true);
    // A folder is merged with what the install made; a file replaces it.
    expect(await has(join(fresh, 'config', 'jei', 'world', 'other.ini'))).toBe(true);
    expect(await readFile(join(fresh, 'options.txt'), 'utf8')).toBe('version:3955\n');
    expect(await has(join(fresh, 'config', 'pack-owned.toml'))).toBe(false);
    expect(await has(join(fresh, 'mods', 'junk.jar'))).toBe(false);
    expect(await has(join(fresh, 'mods', 'pack.jar'))).toBe(true);
    // The old folder is untouched.
    expect(await has(join(game, 'saves', 'World 1', 'level.dat'))).toBe(true);
  });
});

describe('setting a game folder aside', () => {
  it('renames it with the date and finds it again, newest first', async () => {
    const root = await tempFolder();
    const game = await gameFolder(root);
    await mkdir(join(root, 'CosmioCraft (before something else)'));

    const first = await moveAside(game, new Date(2026, 11, 5, 14, 30, 0));
    expect(first).toBe(join(root, 'CosmioCraft (before reinstall 2026-12-05 14-30)'));
    expect(await has(join(first, 'saves', 'World 1', 'level.dat'))).toBe(true);
    expect(await readdir(root)).not.toContain('CosmioCraft');

    await mkdir(game);
    const second = await moveAside(game, new Date(2026, 11, 5, 14, 30, 59));
    expect(second).toBe(join(root, 'CosmioCraft (before reinstall 2026-12-05 14-30) (2)'));
    await mkdir(game);
    const third = await moveAside(game, new Date(2027, 0, 2, 9, 5, 0));

    expect(await findReinstallBackups(game)).toEqual([third, second, first]);
    expect(await findReinstallBackups(join(root, 'Other'))).toEqual([]);
  });

  it("names the backup in the computer's own time", () => {
    expect(reinstallBackupName('minecraft', new Date(2026, 0, 9, 8, 7, 6))).toBe(
      'minecraft (before reinstall 2026-01-09 08-07)',
    );
  });
});

describe('free names', () => {
  it("don't clash with a file or folder already there", async () => {
    const root = await tempFolder();
    await mkdir(join(root, 'saves'));
    await mkdir(join(root, 'saves (2)'));
    await writeFile(join(root, 'servers.dat'), 'x');
    expect(await freePath(root, 'saves')).toBe(join(root, 'saves (3)'));
    expect(await freePath(root, 'servers.dat')).toBe(join(root, 'servers (2).dat'));
    expect(await freePath(root, 'new')).toBe(join(root, 'new'));
  });
});

describe("keeping the player's things on uninstall", () => {
  it('moves them to the kept folder, beside what an earlier uninstall kept there', async () => {
    const root = await tempFolder();
    const game = await gameFolder(root);
    const kept = keptFolder(join(root, 'Documents'));
    expect(kept).toBe(join(root, 'Documents', 'CosmioCraft (kept)'));
    await put(join(kept, 'saves', 'Old', 'level.dat'), 'old');
    await put(join(kept, 'servers.dat'), 'old');

    const result = await moveToKept(game, kept);

    expect(result.folder).toBe(kept);
    expect(result.failed).toEqual([]);
    expect(result.kept).toContain('saves');
    expect(result.kept).toContain('config/jei/world');
    expect(await has(join(kept, 'saves (2)', 'World 1', 'level.dat'))).toBe(true);
    expect(await has(join(kept, 'saves', 'Old', 'level.dat'))).toBe(true);
    expect(await readFile(join(kept, 'servers (2).dat'), 'utf8')).toBe('s');
    expect(await has(join(kept, 'config', 'jei', 'world', 'x.ini'))).toBe(true);
    expect(await has(join(game, 'saves'))).toBe(false);
    expect(await has(join(game, 'config', 'pack-owned.toml'))).toBe(true);
  });

  it("doesn't make a second copy of what an earlier uninstall kept the same", async () => {
    const root = await tempFolder();
    const game = await gameFolder(root);
    const kept = keptFolder(join(root, 'Documents'));
    await put(join(kept, 'config', 'xaero', 'minimap', 'client.cfg'), 'm');
    await put(join(kept, 'servers.dat'), 'different');

    const result = await moveToKept(game, kept);

    expect(result.kept).toContain('config/xaero');
    expect(await readdir(join(kept, 'config'))).not.toContain('xaero (2)');
    // What is the same stays in the game folder, which goes to the Trash after.
    expect(await has(join(game, 'config', 'xaero', 'minimap', 'client.cfg'))).toBe(true);
    expect(await readFile(join(kept, 'servers (2).dat'), 'utf8')).toBe('s');
  });

  it("says which items couldn't be moved, and leaves them in the game folder", async () => {
    const root = await tempFolder();
    const game = await gameFolder(root);
    const kept = join(root, 'kept');
    // A file where the config folder should go.
    await put(join(kept, 'config'), 'in the way');
    const failures: string[] = [];

    const result = await moveToKept(game, kept, (item) => failures.push(item));

    expect(result.kept).toEqual(['saves', 'options.txt', 'servers.dat', 'emi.json']);
    expect(result.failed).toEqual(failures);
    expect(result.failed).toContain('config/emi.css');
    expect(result.failed).toContain('config/jei/world');
    expect(await has(join(game, 'config', 'jei', 'world', 'x.ini'))).toBe(true);
  });
});

describe('the Trash', () => {
  it('takes a file, and says so when it refuses or leaves it there', async () => {
    const root = await tempFolder();
    const file = join(root, 'a.txt');
    await writeFile(file, 'a');
    const bin = join(root, 'Trash');
    await mkdir(bin);
    await sendToTrash(file, (path) => rename(path, join(bin, 'a.txt')));
    expect(await readdir(bin)).toEqual(['a.txt']);

    await writeFile(file, 'b');
    const refused = sendToTrash(file, () => Promise.reject(new Error('too big')));
    await expect(refused).rejects.toBeInstanceOf(TrashError);
    await expect(refused).rejects.toMatchObject({ path: file });
    await expect(sendToTrash(file, () => Promise.resolve())).rejects.toBeInstanceOf(TrashError);
    expect(await has(file)).toBe(true);
  });
});
