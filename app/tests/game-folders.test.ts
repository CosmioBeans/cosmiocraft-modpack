import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  checkOtherFolder,
  defaultMinecraftDir,
  isInside,
  minecraftDir,
  normalizeFolder,
  packGameDir,
  packInstanceDir,
  readMmcInstance,
  samePath,
  userDirs,
} from '../src/core/game/folders.ts';
import type { Platform } from '../src/shared/types.ts';

/** Tests that use real temporary folders follow this computer's rules. */
const here: Platform =
  process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

describe('game folders', () => {
  it('find each system data folder', () => {
    expect(
      userDirs('windows', 'C:\\Users\\Sam', { APPDATA: 'D:\\Roaming', XDG_DATA_HOME: '/x' }),
    ).toEqual({ platform: 'windows', home: 'C:\\Users\\Sam', appData: 'D:\\Roaming' });
    expect(userDirs('windows', 'C:\\Users\\Sam', {}).appData).toBe(
      'C:\\Users\\Sam\\AppData\\Roaming',
    );
    expect(userDirs('mac', '/Users/sam', { APPDATA: 'C:\\x' }).appData).toBe(
      '/Users/sam/Library/Application Support',
    );
    expect(userDirs('linux', '/home/sam', {}).appData).toBe('/home/sam/.local/share');
    expect(userDirs('linux', '/home/sam', { XDG_DATA_HOME: '/data/sam' }).appData).toBe(
      '/data/sam',
    );
    // A relative value is a broken setting.
    expect(userDirs('linux', '/home/sam', { XDG_DATA_HOME: 'data' }).appData).toBe(
      '/home/sam/.local/share',
    );
  });

  it('find the Minecraft folder where the Minecraft Launcher keeps it on each system', () => {
    expect(defaultMinecraftDir(userDirs('windows', 'C:\\Users\\Sam', {}))).toBe(
      'C:\\Users\\Sam\\AppData\\Roaming\\.minecraft',
    );
    expect(defaultMinecraftDir(userDirs('mac', '/Users/sam', {}))).toBe(
      '/Users/sam/Library/Application Support/minecraft',
    );
    expect(defaultMinecraftDir(userDirs('linux', '/home/sam', { XDG_DATA_HOME: '/d' }))).toBe(
      '/home/sam/.minecraft',
    );
    expect(minecraftDir(userDirs('linux', '/home/sam', {}), '/games/mc')).toBe('/games/mc');
  });

  it('put the pack in its own folder for the two launchers and in the instance for others', () => {
    expect(packInstanceDir('windows', 'C:\\mc')).toBe('C:\\mc\\instances\\CosmioCraft');
    expect(packGameDir('mac', '/mc', { launcher: 'sklauncher' })).toBe('/mc/instances/CosmioCraft');
    expect(packGameDir('linux', '/mc', { launcher: 'official' })).toBe('/mc/instances/CosmioCraft');
    expect(
      packGameDir('linux', '/mc', { launcher: 'other', folder: '/prism/inst/minecraft/mods' }),
    ).toBe('/prism/inst/minecraft');
  });

  it.each<[Platform, string, string]>([
    ['windows', 'C:\\Games\\Pack\\mods', 'C:\\Games\\Pack'],
    ['windows', 'C:\\Games\\Pack\\', 'C:\\Games\\Pack'],
    ['windows', '"C:\\Games\\Pack"', 'C:\\Games\\Pack'],
    ['windows', 'C:/Games/Pack/MODS/', 'C:\\Games\\Pack'],
    ['windows', 'D:\\', 'D:\\'],
    ['mac', '/Users/sam/inst/Mods/', '/Users/sam/inst'],
    ['linux', ' /home/sam//inst/mods ', '/home/sam/inst'],
    ['linux', '/home/sam/inst/Mods', '/home/sam/inst/Mods'],
    ['linux', '/', '/'],
  ])('normalize %s %j', (platform, input, expected) => {
    expect(normalizeFolder(platform, input)).toBe(expected);
  });

  it('compare folders the way each system does', () => {
    expect(samePath('windows', 'C:\\A\\B\\', 'c:\\a\\b')).toBe(true);
    expect(samePath('mac', '/Users/Sam/x', '/users/sam/x/')).toBe(true);
    expect(samePath('linux', '/home/Sam', '/home/sam')).toBe(false);

    expect(isInside('windows', 'C:\\a\\b\\c.txt', 'C:\\a\\b')).toBe(true);
    expect(isInside('windows', 'C:\\A\\B', 'c:\\a\\b\\')).toBe(true);
    expect(isInside('windows', 'C:\\a\\bc\\d', 'C:\\a\\b')).toBe(false);
    expect(isInside('windows', 'D:\\x', 'D:\\')).toBe(true);
    expect(isInside('linux', '/home/sam/x', '/home/sam')).toBe(true);
    expect(isInside('linux', '/home/samuel', '/home/sam')).toBe(false);
  });

  it('read NeoForge from a Prism Launcher instance', async () => {
    const dir = await tempFolder();
    await mkdir(join(dir, 'inst'));
    await writeFile(
      join(dir, 'inst', 'mmc-pack.json'),
      JSON.stringify({
        components: [
          { uid: 'net.minecraft', version: '1.21.1' },
          { uid: 'net.neoforged', version: '21.1.267' },
        ],
      }),
    );
    await mkdir(join(dir, 'plain'));
    await writeFile(
      join(dir, 'plain', 'mmc-pack.json'),
      JSON.stringify({ components: [{ uid: 'net.minecraft' }] }),
    );
    expect(await readMmcInstance(here, join(dir, 'inst', 'minecraft'))).toEqual({
      neoForge: '21.1.267',
    });
    expect(await readMmcInstance(here, join(dir, 'plain', '.minecraft'))).toEqual({
      neoForge: null,
    });
    expect(await readMmcInstance(here, join(dir, 'none', 'minecraft'))).toBeNull();
  });

  it('check the folder picked for another launcher', async () => {
    const dir = await tempFolder();
    const game = join(dir, 'inst', 'minecraft');
    await mkdir(game, { recursive: true });
    await writeFile(
      join(dir, 'inst', 'mmc-pack.json'),
      JSON.stringify({ components: [{ uid: 'net.neoforged', version: '21.1.200' }] }),
    );
    await writeFile(join(dir, 'file.txt'), 'x');

    expect(await checkOtherFolder(here, '  ')).toEqual({ ok: false, problem: 'empty' });
    expect(await checkOtherFolder(here, 'inst')).toEqual({ ok: false, problem: 'not-absolute' });
    expect(await checkOtherFolder(here, join(dir, 'gone'))).toEqual({
      ok: false,
      problem: 'not-found',
    });
    expect(await checkOtherFolder(here, join(dir, 'file.txt'))).toEqual({
      ok: false,
      problem: 'not-a-folder',
    });
    // The mods folder doesn't exist yet: the folder above it is the game folder.
    expect(await checkOtherFolder(here, `"${join(game, 'mods')}"`)).toEqual({
      ok: true,
      gameDir: game,
      instance: { neoForge: '21.1.200' },
    });
    expect(await checkOtherFolder(here, dir)).toEqual({ ok: true, gameDir: dir, instance: null });
  });
});
