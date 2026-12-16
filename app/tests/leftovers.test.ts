import { lstat, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { userDirs, type UserDirs } from '../src/core/game/folders.ts';
import { PACK_MARKERS } from '../src/core/game/launchers.ts';
import { GameOpenError, type SystemProbe } from '../src/core/game/running.ts';
import {
  isUnzippedRelease,
  removeLeftovers,
  scanLeftovers,
  sizeOf,
  type Leftover,
  type LeftoverPlaces,
} from '../src/core/install/leftovers.ts';
import type { Platform } from '../src/shared/types.ts';

/** Tests that use real temporary folders follow this computer's rules. */
const here: Platform =
  process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

const NEOFORGE = 'neoforge-21.1.267';

async function put(file: string, text: string): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
}

async function has(path: string): Promise<boolean> {
  return (await lstat(path).catch(() => null)) !== null;
}

const markers = PACK_MARKERS.map((m) => `${m}x:key.keyboard.unknown`).join('\n') + '\n';

/**
 * A stand-in computer on any system: nothing runs, unless `launcherOpen`, in which case the Minecraft Launcher is
 * open.
 */
function fakeProbe(launcherOpen = false): SystemProbe {
  const stdout = (file: string): string => {
    if (!launcherOpen) return '';
    if (file.endsWith('tasklist.exe'))
      return '"MinecraftLauncher.exe","4321","Console","1","9 K"\r\n';
    if (file === '/bin/ps') return ' 4321 /Applications/Minecraft.app/Contents/MacOS/launcher\n';
    return '';
  };
  return {
    run: (file) => Promise.resolve({ code: 0, stdout: stdout(file) }),
    proc: {
      readdir: (path) => Promise.resolve(path === '/proc' && launcherOpen ? ['4321'] : []),
      readFile: () => Promise.resolve('minecraft-launc\n'),
      readlink: () => Promise.resolve('/opt/minecraft-launcher/minecraft-launcher'),
    },
    heldElsewhere: () => Promise.resolve(false),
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
  places: LeftoverPlaces;
  current: string;
  profiles: string;
}

/** What older installs leave on a player's computer, with the pack installed in its own folder now. */
async function rig(): Promise<Rig> {
  const root = await tempFolder();
  const dirs = userDirs(here, root, { APPDATA: join(root, 'AppData', 'Roaming') });
  const at = (...parts: string[]) => join(root, ...parts);
  await put(at('Downloads', 'CosmioCraft-1.0.2.zip'), 'zip');
  await put(at('Downloads', 'CosmioCraft-1.0.1', 'CosmioCraft', 'client', 'CosmioCraft.ps1'), 'ps');
  await put(at('Downloads', 'CosmioCraft for your friend', 'Reinstalar-CosmioCraft.ps1'), 'ps');
  await put(at('Downloads', 'CosmioCraft for your friend', 'Instrucciones.txt'), 'txt');
  await put(at('Downloads', 'unrelated.zip'), 'zip');
  await put(at('Desktop', 'Install-CosmioCraft.ps1'), 'ps');
  await put(at('Documents', 'CosmioCraft (kept)', 'saves', 'w', 'level.dat'), 'keep me');
  await put(at('Temp', 'cosmiocraft-install-1a2b3c4d', 'x.jar'), 'jar');
  await put(at('Temp', 'neoforge_installer123', 'x'), 'x');
  await put(at('Temp', 'other', 'x'), 'x');
  await put(at('Programs', 'CosmioCraft', 'client', 'CosmioCraft.ps1'), 'ps');
  await put(at('Programs', 'CosmioCraft', 'KEYBINDS.txt'), 'keys');
  await put(at('Programs', 'CosmioCraft', 'LICENSE.txt'), 'mit');
  await put(at('Programs', 'CosmioCraft', 'CosmioCraft.exe'), 'app');
  await put(at('Programs', 'CosmioCraft.old-2026', 'client', 'x.ps1'), 'ps');
  await put(at('Programs', 'Something.old'), 'other');
  await put(at('Local', 'CosmioCraft', 'state.json'), '{"launcher":"official"}');
  const profiles = at('.minecraft', 'launcher_profiles.json');
  await put(
    profiles,
    JSON.stringify({
      profiles: {
        NeoForge: { name: 'NeoForge', lastVersionId: NEOFORGE },
        cosmiocraft: { name: 'CosmioCraft', lastVersionId: NEOFORGE },
        vanilla: { name: 'Latest release', lastVersionId: '1.21.1' },
      },
    }),
  );
  const current = at('.minecraft', 'instances', 'CosmioCraft');
  await put(join(current, 'options.txt'), markers);
  await put(at('.minecraft', 'instances', 'Old pack copy', 'options.txt'), markers);
  await put(at('.minecraft', 'instances', 'Old pack copy', 'saves', 'A', 'level.dat'), 'w');
  await put(at('.minecraft', 'instances', 'Old pack copy', 'screenshots', '1.png'), 'png');
  const backup = at('.minecraft', 'instances', 'CosmioCraft (before reinstall 2026-12-05 12-00)');
  await put(join(backup, 'options.txt'), markers);

  const places: LeftoverPlaces = {
    dirs,
    userFolders: [at('Downloads'), at('Desktop'), at('Documents')],
    temp: at('Temp'),
    oldMenuFolder: at('Programs', 'CosmioCraft'),
    oldMenuState: at('Local', 'CosmioCraft', 'state.json'),
    minecraftDir: at('.minecraft'),
  };
  return { root, dirs, places, current, profiles };
}

async function scan(r: Rig): Promise<Leftover[]> {
  return await scanLeftovers({
    places: r.places,
    currentGameDir: r.current,
    neoForgeVersionIds: [NEOFORGE],
  });
}

describe('looking for leftovers', () => {
  it('finds what older installs left behind', async () => {
    const r = await rig();
    const found = await scan(r);
    const rel = (l: Leftover) => relative(r.root, l.path).split(/[\\/]/).join('/');

    expect(found.filter((l) => l.kind !== 'launcher-profile').map((l) => [l.kind, rel(l)])).toEqual(
      [
        ['release-download', 'Downloads/CosmioCraft-1.0.2.zip'],
        ['release-download', 'Downloads/CosmioCraft-1.0.1'],
        ['helper-script', 'Downloads/CosmioCraft for your friend/Reinstalar-CosmioCraft.ps1'],
        ['helper-script', 'Desktop/Install-CosmioCraft.ps1'],
        ['temp-files', 'Temp/cosmiocraft-install-1a2b3c4d'],
        ['temp-files', 'Temp/neoforge_installer123'],
        ['old-menu', 'Programs/CosmioCraft/client'],
        ['old-menu', 'Programs/CosmioCraft/KEYBINDS.txt'],
        ['old-menu', 'Programs/CosmioCraft.old-2026'],
        ['old-menu', 'Local/CosmioCraft/state.json'],
        ['other-game-folder', '.minecraft/instances/Old pack copy'],
      ],
    );
    const [zip] = found;
    expect(zip).toMatchObject({
      name: 'CosmioCraft-1.0.2.zip',
      folder: false,
      size: 3,
      ticked: true,
    });
    expect(found.find((l) => l.name === 'client')).toMatchObject({ folder: true, size: 2 });

    const profile = found.find((l) => l.kind === 'launcher-profile');
    expect(profile).toMatchObject({
      path: r.profiles,
      key: 'NeoForge',
      name: 'NeoForge',
      versionId: NEOFORGE,
      ticked: true,
    });
    const other = found.find((l) => l.kind === 'other-game-folder');
    expect(other).toMatchObject({
      ticked: false,
      worlds: 1,
      screenshots: 1,
      name: 'Old pack copy',
    });
    expect(new Set(found.map((l) => l.id)).size).toBe(found.length);
  });

  it("doesn't tick an installation with a game folder of its own, which may be another modpack's", async () => {
    const r = await rig();
    await writeFile(
      r.profiles,
      JSON.stringify({
        profiles: {
          other: { name: 'Other pack', lastVersionId: NEOFORGE, gameDir: join(r.root, 'other') },
        },
      }),
    );
    const found = (await scan(r)).filter((l) => l.kind === 'launcher-profile');
    expect(found).toMatchObject([{ name: 'Other pack', ticked: false }]);
  });

  it('never lists the current game folder, what holds it, or the Minecraft folder', async () => {
    const r = await rig();
    // A temporary folder named like a leftover that is the game folder itself.
    const game = join(r.root, 'Temp', 'cosmiocraft-game');
    await put(join(game, 'options.txt'), markers);
    await put(join(r.places.minecraftDir, 'options.txt'), markers);
    const found = await scanLeftovers({
      places: r.places,
      currentGameDir: game,
      neoForgeVersionIds: [],
    });
    const paths = found.map((l) => l.path);
    expect(paths).not.toContain(game);
    expect(paths).toContain(r.current);
    expect(paths).not.toContain(r.places.minecraftDir);
    expect(found.some((l) => l.kind === 'launcher-profile')).toBe(false);
  });

  it('knows an unzipped release at the top or one folder down', async () => {
    const root = await tempFolder();
    await put(join(root, 'a', 'CosmioCraft.cmd'), 'cmd');
    await mkdir(join(root, 'a', 'pack'));
    await put(join(root, 'b', 'CosmioCraft', 'client', 'CosmioCraft.ps1'), 'ps');
    await put(join(root, 'c', 'CosmioCraft.cmd'), 'cmd');
    expect(await isUnzippedRelease(join(root, 'a'))).toBe(true);
    expect(await isUnzippedRelease(join(root, 'b'))).toBe(true);
    expect(await isUnzippedRelease(join(root, 'c'))).toBe(false);
    expect(await sizeOf(root)).toBe(8);
    expect(await sizeOf(join(root, 'gone'))).toBe(0);
  });
});

describe('removing leftovers', () => {
  it('sends files to the Trash and takes the installation out of its profiles file', async () => {
    const r = await rig();
    const ticked = (await scan(r)).filter((l) => l.ticked);
    const { trash, trashed } = fakeTrash(join(r.root, 'Trash'));
    const steps: (number | null | undefined)[] = [];

    const result = await removeLeftovers({
      items: ticked,
      dirs: r.dirs,
      probe: fakeProbe(),
      gameDir: r.current,
      trash,
      report: (_, done) => steps.push(done),
    });

    expect(result.failed).toEqual([]);
    expect(result.removed).toEqual(ticked);
    expect(trashed).toEqual(ticked.filter((l) => l.kind !== 'launcher-profile').map((l) => l.path));
    const profiles = await readFile(r.profiles, 'utf8');
    expect(profiles).not.toContain('"NeoForge"');
    expect(profiles).toContain('"cosmiocraft"');
    expect(profiles).toContain('"vanilla"');
    const copy = join(r.current, 'backups', 'launcher_profiles.json-before-cleanup');
    expect(await readFile(copy, 'utf8')).toContain('"NeoForge"');
    expect(steps.at(-1)).toBe(ticked.length);
    // The other game folder wasn't ticked, and the menu's license stays.
    expect(await has(join(r.root, '.minecraft', 'instances', 'Old pack copy'))).toBe(true);
    expect(await has(join(r.root, 'Programs', 'CosmioCraft', 'LICENSE.txt'))).toBe(true);
  });

  it('takes the Quick Play shortcuts to a removed installation out too', async () => {
    const r = await rig();
    const quickPlay = join(dirname(r.profiles), 'launcher_quick_play.json');
    const shortcuts = (...ids: string[]) =>
      JSON.stringify({
        quickPlayData: { a: ids.map((configId) => ({ javaInstance: { configId } })) },
      });
    await put(quickPlay, shortcuts('NeoForge', 'cosmiocraft', 'vanilla'));
    const neoforge = (await scan(r)).filter((l) => l.kind === 'launcher-profile');
    expect(neoforge).toHaveLength(1);

    await removeLeftovers({
      items: neoforge,
      dirs: r.dirs,
      probe: fakeProbe(),
      gameDir: r.current,
      trash: () => Promise.reject(new Error('nothing goes to the Trash')),
      report: () => undefined,
    });

    const left = JSON.parse(await readFile(quickPlay, 'utf8')) as unknown;
    expect(JSON.stringify(left)).toBe(shortcuts('cosmiocraft', 'vanilla'));
    const copy = join(r.current, 'backups', 'launcher_quick_play.json-before-cleanup');
    expect(await readFile(copy, 'utf8')).toContain('NeoForge');
  });

  it('counts what the Trash refused, and goes on with the rest', async () => {
    const r = await rig();
    const files = (await scan(r)).filter((l) => l.kind === 'temp-files' || l.kind === 'old-menu');
    const { trash, trashed } = fakeTrash(join(r.root, 'Trash'));
    const refused = files[0]?.path;

    const result = await removeLeftovers({
      items: files,
      dirs: r.dirs,
      probe: fakeProbe(),
      gameDir: null,
      trash: (path) => (path === refused ? Promise.reject(new Error('no')) : trash(path)),
      report: () => undefined,
    });

    expect(result.failed.map((l) => l.path)).toEqual([refused]);
    expect(result.removed).toHaveLength(files.length - 1);
    expect(trashed).toHaveLength(files.length - 1);
  });

  it('waits for the launcher to close before changing its profiles file', async () => {
    const r = await rig();
    const items = await scan(r);
    const { trash, trashed } = fakeTrash(join(r.root, 'Trash'));

    await expect(
      removeLeftovers({
        items,
        dirs: r.dirs,
        probe: fakeProbe(true),
        gameDir: r.current,
        trash,
        report: () => undefined,
      }),
    ).rejects.toBeInstanceOf(GameOpenError);
    expect(trashed).toEqual([]);
    expect(await readFile(r.profiles, 'utf8')).toContain('"NeoForge"');
  });
});
