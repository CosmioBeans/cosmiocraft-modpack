import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { packInstanceDir, userDirs, type UserDirs } from '../src/core/game/folders.ts';
import {
  findExistingInstall,
  findLaunchers,
  findOtherInstances,
  findPlayedFolders,
  guessLauncher,
  instanceRoots,
  looksLikePackFolder,
  oldMenuStateFile,
  PACK_MARKERS,
  readOldMenuState,
  sklauncherFolders,
  type OtherLauncher,
} from '../src/core/game/launchers.ts';
import type { Platform } from '../src/shared/types.ts';

/** Tests that use real temporary folders follow this computer's rules. */
const here: Platform =
  process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

function options(markers: number): string {
  const keys = PACK_MARKERS.slice(0, markers).map((m) => `${m}x:key.keyboard.unknown`);
  return ['version:3955', ...keys].join('\n') + '\n';
}

async function put(file: string, text: string): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
}

/** A stand-in home folder, with this computer's layout. */
async function home(): Promise<{ dirs: UserDirs; mc: string }> {
  const root = await tempFolder();
  const dirs = userDirs(here, root, { APPDATA: join(root, 'AppData', 'Roaming') });
  return { dirs, mc: join(root, '.minecraft') };
}

function rootOf(dirs: UserDirs, launcher: OtherLauncher): string {
  const root = instanceRoots(dirs).find((r) => r.launcher === launcher);
  if (root === undefined) throw new Error(`No folder for ${launcher}`);
  return root.folder;
}

describe('launchers on this computer', () => {
  it('know where SKlauncher and other launchers keep their files on each system', () => {
    const windows = userDirs('windows', 'C:\\Users\\Sam', {
      APPDATA: 'C:\\Users\\Sam\\AppData\\Roaming',
    });
    expect(sklauncherFolders(windows, 'C:\\mc')).toEqual([
      'C:\\mc\\sklauncher',
      'C:\\Users\\Sam\\AppData\\Roaming\\sklauncher',
    ]);
    expect(instanceRoots(windows)).toEqual([
      { launcher: 'prism', folder: 'C:\\Users\\Sam\\AppData\\Roaming\\PrismLauncher\\instances' },
      { launcher: 'curseforge', folder: 'C:\\Users\\Sam\\curseforge\\minecraft\\Instances' },
      { launcher: 'modrinth', folder: 'C:\\Users\\Sam\\AppData\\Roaming\\ModrinthApp\\profiles' },
      {
        launcher: 'sklauncher4',
        folder: 'C:\\Users\\Sam\\AppData\\Roaming\\.sklauncher\\instances',
      },
    ]);

    const mac = userDirs('mac', '/Users/sam', {});
    expect(sklauncherFolders(mac, '/mc')).toEqual(['/mc/sklauncher']);
    expect(instanceRoots(mac)).toEqual([
      {
        launcher: 'prism',
        folder: '/Users/sam/Library/Application Support/PrismLauncher/instances',
      },
      { launcher: 'curseforge', folder: '/Users/sam/Documents/curseforge/minecraft/Instances' },
      {
        launcher: 'modrinth',
        folder: '/Users/sam/Library/Application Support/ModrinthApp/profiles',
      },
      {
        launcher: 'sklauncher4',
        folder: '/Users/sam/Library/Application Support/sklauncher/instances',
      },
    ]);

    const linux = userDirs('linux', '/home/sam', {});
    expect(sklauncherFolders(linux, '/home/sam/.minecraft')).toEqual([
      '/home/sam/.minecraft/sklauncher',
    ]);
    expect(instanceRoots(linux)).toEqual([
      { launcher: 'prism', folder: '/home/sam/.local/share/PrismLauncher/instances' },
      {
        launcher: 'prism',
        folder: '/home/sam/.var/app/org.prismlauncher.PrismLauncher/data/PrismLauncher/instances',
      },
      { launcher: 'curseforge', folder: '/home/sam/curseforge/minecraft/Instances' },
      { launcher: 'modrinth', folder: '/home/sam/.local/share/ModrinthApp/profiles' },
      { launcher: 'sklauncher4', folder: '/home/sam/.sklauncher/instances' },
    ]);
  });

  it('see the Minecraft Launcher by its profiles file and SKlauncher by its folder', async () => {
    const { dirs, mc } = await home();
    expect(await findLaunchers(dirs, mc)).toEqual({ official: false, sklauncher: false });
    await put(join(mc, 'launcher_profiles.json'), '{"profiles":{}}');
    expect(await findLaunchers(dirs, mc)).toEqual({ official: true, sklauncher: false });
    await mkdir(join(mc, 'sklauncher'));
    expect(await findLaunchers(dirs, mc)).toEqual({ official: true, sklauncher: true });
  });

  it('list the instances other launchers made', async () => {
    const { dirs } = await home();
    const prism = rootOf(dirs, 'prism');
    await put(join(prism, 'Pack', 'instance.cfg'), 'name=Pack');
    await mkdir(join(prism, 'Pack', 'minecraft'));
    await put(join(prism, 'Old', 'instance.cfg'), 'name=Old');
    await mkdir(join(prism, 'Old', '.minecraft'));
    await mkdir(join(prism, '_MMC_TEMP'));
    await mkdir(join(rootOf(dirs, 'curseforge'), 'Cf'), { recursive: true });
    await mkdir(join(rootOf(dirs, 'modrinth'), 'Mr'), { recursive: true });
    await mkdir(join(rootOf(dirs, 'sklauncher4'), 'Sk'), { recursive: true });

    expect(await findOtherInstances(dirs)).toEqual([
      { launcher: 'prism', name: 'Old', gameDir: join(prism, 'Old', '.minecraft') },
      { launcher: 'prism', name: 'Pack', gameDir: join(prism, 'Pack', 'minecraft') },
      { launcher: 'curseforge', name: 'Cf', gameDir: join(rootOf(dirs, 'curseforge'), 'Cf') },
      { launcher: 'modrinth', name: 'Mr', gameDir: join(rootOf(dirs, 'modrinth'), 'Mr') },
      { launcher: 'sklauncher4', name: 'Sk', gameDir: join(rootOf(dirs, 'sklauncher4'), 'Sk') },
    ]);
  });
});

describe('finding an existing install', () => {
  it('know a pack folder by at least four of its keys', async () => {
    const dir = await tempFolder();
    await put(join(dir, 'a', 'options.txt'), options(4));
    await put(join(dir, 'b', 'options.txt'), options(3));
    expect(await looksLikePackFolder(join(dir, 'a'))).toBe(true);
    expect(await looksLikePackFolder(join(dir, 'b'))).toBe(false);
    expect(await looksLikePackFolder(join(dir, 'c'))).toBe(false);
  });

  it('find the folders where the pack was played', async () => {
    const { dirs, mc } = await home();
    const elsewhere = join(dirs.home, 'elsewhere');
    const unrelated = join(dirs.home, 'unrelated');
    const prismGame = join(rootOf(dirs, 'prism'), 'Pack', 'minecraft');
    await put(join(packInstanceDir(here, mc), 'options.txt'), options(7));
    await put(join(elsewhere, 'options.txt'), options(5));
    await put(join(unrelated, 'options.txt'), options(1));
    await put(join(prismGame, 'options.txt'), options(4));
    await put(
      join(mc, 'launcher_profiles.json'),
      JSON.stringify({
        profiles: {
          a: { gameDir: elsewhere },
          b: { gameDir: unrelated },
          c: {},
          d: { gameDir: elsewhere },
        },
      }),
    );
    const found = await findPlayedFolders(dirs, mc);
    expect(found).toEqual([packInstanceDir(here, mc), elsewhere, prismGame]);
  });

  it("take the PowerShell menu's folder before the launcher and the scan", async () => {
    const { dirs, mc } = await home();
    const chosen = join(dirs.home, 'chosen');
    await put(join(chosen, 'options.txt'), options(7));
    await put(join(packInstanceDir(here, mc), 'options.txt'), options(7));
    const stateFile = join(dirs.home, 'state.json');
    await put(stateFile, JSON.stringify({ launcher: 'sklauncher', gameDir: chosen }));

    const oldMenu = await readOldMenuState(stateFile);
    expect(oldMenu).toEqual({ gameDir: chosen, launcher: 'sklauncher' });
    expect(
      await findExistingInstall({ dirs, minecraftDir: mc, settingsGameDir: null, oldMenu }),
    ).toEqual({
      found: 'one',
      gameDir: chosen,
      launcher: 'sklauncher',
      packVersion: null,
      foundBy: 'old-menu',
    });
    // The menu's file is only read.
    expect(JSON.parse(await readFile(stateFile, 'utf8'))).toEqual({
      launcher: 'sklauncher',
      gameDir: chosen,
    });
    expect(oldMenuStateFile('C:\\Users\\Sam\\AppData\\Local')).toBe(
      'C:\\Users\\Sam\\AppData\\Local\\CosmioCraft\\state.json',
    );
    expect(await readOldMenuState(join(dirs.home, 'none.json'))).toBeNull();
  });

  it("take the launcher installation's folder next, with the pack's record", async () => {
    const { dirs, mc } = await home();
    const folder = join(dirs.home, 'pf');
    await put(
      join(folder, 'cosmiocraft-installer.json'),
      JSON.stringify({
        pack: 'CosmioCraft',
        version: '1.0.1',
        launcher: 'official',
        installed: ['a.jar'],
      }),
    );
    await put(
      join(mc, 'launcher_profiles.json'),
      JSON.stringify({ profiles: { CosmioCraft: { gameDir: folder } } }),
    );
    expect(
      await findExistingInstall({
        dirs,
        minecraftDir: mc,
        settingsGameDir: join(dirs.home, 'gone'),
        oldMenu: null,
      }),
    ).toEqual({
      found: 'one',
      gameDir: folder,
      launcher: 'official',
      packVersion: '1.0.1',
      foundBy: 'launcher-profile',
    });
  });

  it("take the pack's own folder as the Minecraft Launcher's and any other as another launcher's", async () => {
    const { dirs, mc } = await home();
    await put(join(packInstanceDir(here, mc), 'options.txt'), options(7));
    expect(
      await findExistingInstall({ dirs, minecraftDir: mc, settingsGameDir: null, oldMenu: null }),
    ).toEqual({
      found: 'one',
      gameDir: packInstanceDir(here, mc),
      launcher: 'official',
      packVersion: null,
      foundBy: 'pack-instance',
    });
    expect(await guessLauncher(here, join(dirs.home, 'prism'), mc, null)).toBe('other');
    expect(await guessLauncher(here, join(dirs.home, 'prism'), mc, 'sklauncher')).toBe(
      'sklauncher',
    );
  });

  it('ask the player when the pack was played in several folders', async () => {
    const { dirs, mc } = await home();
    const one = join(rootOf(dirs, 'curseforge'), 'One');
    const two = join(rootOf(dirs, 'modrinth'), 'Two');
    await put(join(one, 'options.txt'), options(4));
    await put(join(two, 'options.txt'), options(4));
    expect(
      await findExistingInstall({ dirs, minecraftDir: mc, settingsGameDir: null, oldMenu: null }),
    ).toEqual({
      found: 'several',
      choices: [one, two],
    });

    await put(
      join(two, 'cosmiocraft-installer.json'),
      JSON.stringify({ version: '1.2.0', launcher: 'other', installed: 'a.jar' }),
    );
    expect(
      await findExistingInstall({ dirs, minecraftDir: mc, settingsGameDir: two, oldMenu: null }),
    ).toEqual({
      found: 'one',
      gameDir: two,
      launcher: 'other',
      packVersion: '1.2.0',
      foundBy: 'settings',
    });
  });

  it('find nothing on a computer without the pack', async () => {
    const { dirs, mc } = await home();
    expect(
      await findExistingInstall({
        dirs,
        minecraftDir: mc,
        settingsGameDir: join(dirs.home, 'gone'),
        oldMenu: null,
      }),
    ).toEqual({ found: 'none' });
  });
});
