import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempFolder } from './helpers.ts';
import { defaultMinecraftDir, userDirs, type UserDirs } from '../src/core/game/folders.ts';
import {
  findLauncherStart,
  LauncherNotSeenError,
  launcherPlaces,
  openLauncher,
  SEEN_WITHIN_MS,
  STORE_LAUNCHER_APP,
  STORE_LAUNCHER_PACKAGE,
  type DiskLook,
  type LauncherPlaces,
  type LauncherStart,
} from '../src/core/game/open-launcher.ts';
import { PROFILES_FILE } from '../src/core/game/profiles.ts';
import type { SystemProbe } from '../src/core/game/running.ts';
import { launcherHandlers } from '../src/core/service/launcher.ts';
import { SettingsStore } from '../src/core/settings.ts';
import type { Platform } from '../src/shared/types.ts';

/** Tests that use real temporary folders follow this computer's rules. */
const here: Platform =
  process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

/** A stand-in disk: these files and folders, and nothing else. */
function disk(files: string[], folders: string[] = []): DiskLook {
  return {
    kind: (path) =>
      Promise.resolve(files.includes(path) ? 'file' : folders.includes(path) ? 'folder' : null),
    files: (folder) =>
      Promise.resolve(
        files
          .filter((file) => file.startsWith(`${folder}\\`) || file.startsWith(`${folder}/`))
          .map((file) => file.slice(folder.length + 1)),
      ),
  };
}

const windows = userDirs('windows', 'C:\\Users\\Sam', {
  APPDATA: 'C:\\Users\\Sam\\AppData\\Roaming',
});
const mac = userDirs('mac', '/Users/sam', {});
const linux = userDirs('linux', '/home/sam', {});

const windowsPlaces: LauncherPlaces = {
  localAppData: 'C:\\Users\\Sam\\AppData\\Local',
  programFiles: ['C:\\Program Files (x86)', 'C:\\Program Files'],
  systemRoot: 'C:\\Windows',
  path: [],
};
const otherPlaces: LauncherPlaces = {
  localAppData: null,
  programFiles: [],
  systemRoot: 'C:\\Windows',
  path: ['/usr/local/bin', '/usr/bin'],
};

const STORE_FOLDER = `C:\\Users\\Sam\\AppData\\Local\\Packages\\${STORE_LAUNCHER_PACKAGE}`;
const OLDER_PROGRAM = 'C:\\Program Files (x86)\\Minecraft Launcher\\MinecraftLauncher.exe';

describe("the launcher's program", () => {
  it('is the Microsoft Store app on Windows, started by its name in the Apps folder', async () => {
    const found = await findLauncherStart(
      windows,
      'official',
      windowsPlaces,
      disk([OLDER_PROGRAM], [STORE_FOLDER]),
    );
    expect(found).toEqual({
      file: 'C:\\Windows\\explorer.exe',
      args: [`shell:AppsFolder\\${STORE_LAUNCHER_APP}`],
    });
    expect(STORE_LAUNCHER_APP).toBe('Microsoft.4297127D64EC6_8wekyb3d8bbwe!Minecraft');
  });

  it('is the older launcher under Program Files when the Store one is not installed', async () => {
    expect(
      await findLauncherStart(windows, 'official', windowsPlaces, disk([OLDER_PROGRAM])),
    ).toEqual({ file: OLDER_PROGRAM, args: [] });
    // An install whose record names no launcher is the Minecraft Launcher's.
    expect(await findLauncherStart(windows, null, windowsPlaces, disk([OLDER_PROGRAM]))).toEqual({
      file: OLDER_PROGRAM,
      args: [],
    });
    expect(await findLauncherStart(windows, 'official', windowsPlaces, disk([]))).toBeNull();
  });

  it('is SKlauncher.exe in its own folder on Windows, whatever its capitals', async () => {
    const program = 'C:\\Users\\Sam\\AppData\\Roaming\\sklauncher\\SKlauncher.exe';
    expect(
      await findLauncherStart(
        windows,
        'sklauncher',
        windowsPlaces,
        disk([program], [STORE_FOLDER]),
      ),
    ).toEqual({ file: program, args: [] });
    expect(
      await findLauncherStart(windows, 'sklauncher', windowsPlaces, disk([], [STORE_FOLDER])),
    ).toBeNull();
  });

  it('is Minecraft.app on macOS, opened by the system', async () => {
    expect(
      await findLauncherStart(
        mac,
        'official',
        otherPlaces,
        disk([], ['/Applications/Minecraft.app']),
      ),
    ).toEqual({ file: '/usr/bin/open', args: ['-a', '/Applications/Minecraft.app'] });
    expect(
      await findLauncherStart(
        mac,
        'official',
        otherPlaces,
        disk([], ['/Users/sam/Applications/Minecraft.app']),
      ),
    ).toEqual({ file: '/usr/bin/open', args: ['-a', '/Users/sam/Applications/Minecraft.app'] });
    expect(await findLauncherStart(mac, 'official', otherPlaces, disk([]))).toBeNull();
  });

  it('is minecraft-launcher in a folder of the path on Linux', async () => {
    expect(
      await findLauncherStart(
        linux,
        'official',
        otherPlaces,
        disk(['/usr/bin/minecraft-launcher']),
      ),
    ).toEqual({ file: '/usr/bin/minecraft-launcher', args: [] });
    expect(await findLauncherStart(linux, 'official', otherPlaces, disk([]))).toBeNull();
  });

  it('is not looked for where the app starts none', async () => {
    const everything = disk(
      [OLDER_PROGRAM, '/usr/bin/minecraft-launcher'],
      [STORE_FOLDER, '/Applications/Minecraft.app'],
    );
    expect(await findLauncherStart(windows, 'other', windowsPlaces, everything)).toBeNull();
    expect(await findLauncherStart(mac, 'other', otherPlaces, everything)).toBeNull();
    expect(await findLauncherStart(linux, 'other', otherPlaces, everything)).toBeNull();
    // SKlauncher on macOS and Linux is a jar run with the player's own Java.
    expect(await findLauncherStart(mac, 'sklauncher', otherPlaces, everything)).toBeNull();
    expect(await findLauncherStart(linux, 'sklauncher', otherPlaces, everything)).toBeNull();
  });

  it('is looked for in the places the system names', () => {
    expect(
      launcherPlaces(windows, {
        LOCALAPPDATA: 'C:\\Users\\Sam\\AppData\\Local',
        'ProgramFiles(x86)': 'C:\\Program Files (x86)',
        ProgramFiles: 'C:\\Program Files',
        SystemRoot: 'D:\\Windows',
        PATH: 'C:\\Windows;C:\\Tools',
      }),
    ).toEqual({
      localAppData: 'C:\\Users\\Sam\\AppData\\Local',
      programFiles: ['C:\\Program Files (x86)', 'C:\\Program Files'],
      systemRoot: 'D:\\Windows',
      path: [],
    });
    expect(launcherPlaces(windows, {})).toEqual({
      localAppData: null,
      programFiles: [],
      systemRoot: 'C:\\Windows',
      path: [],
    });
    expect(launcherPlaces(linux, { PATH: '/usr/local/bin::/usr/bin', LOCALAPPDATA: 'x' })).toEqual({
      localAppData: null,
      programFiles: [],
      systemRoot: 'C:\\Windows',
      path: ['/usr/local/bin', '/usr/bin'],
    });
  });
});

type Seen = 'closed' | 'open' | 'unknown';

/** A stand-in computer that shows the Minecraft Launcher the way this system does: tasklist, ps or /proc. */
function probeSeeing(seen: () => Seen): SystemProbe & { looks: number } {
  const probe = {
    looks: 0,
    run: (file: string) => {
      if (file.endsWith('lsof')) return Promise.resolve({ code: 1, stdout: '' });
      probe.looks++;
      const state = seen();
      if (state === 'unknown')
        return Promise.reject(new Error("The list of programs can't be read"));
      const open = state === 'open';
      const stdout = file.endsWith('tasklist.exe')
        ? open
          ? '"Minecraft.exe","600","Console","1","1 K"\r\n'
          : '"explorer.exe","500","Console","1","1 K"\r\n'
        : open
          ? '  600 /Applications/Minecraft.app/Contents/MacOS/launcher\n'
          : '  500 /sbin/launchd\n';
      return Promise.resolve({ code: 0, stdout });
    },
    proc: {
      readdir: (path: string) => {
        if (path !== '/proc') return Promise.resolve([]);
        probe.looks++;
        const state = seen();
        if (state === 'unknown') return Promise.reject(new Error("/proc can't be read"));
        return Promise.resolve(state === 'open' ? ['600'] : ['500']);
      },
      readFile: (path: string) =>
        Promise.resolve(path.startsWith('/proc/600/') ? 'minecraft-launc\n' : 'bash\n'),
      readlink: (path: string) =>
        Promise.resolve(path === '/proc/600/exe' ? '/usr/bin/minecraft-launcher' : '/bin/bash'),
    },
    heldElsewhere: () => Promise.resolve(false),
    wait: () => Promise.resolve(),
    ownPid: 1,
    systemRoot: 'C:\\Windows',
  };
  return probe;
}

const START: LauncherStart = { file: 'launcher-program', args: ['one'] };
const NOW = new Date(Date.UTC(2026, 11, 23, 20, 0, 0));
const EARLIER = '2026-12-01T10:00:00.000Z';

/** A stand-in home with a Minecraft folder whose list of installations has the pack's. */
async function home(pack = true): Promise<{ dirs: UserDirs; minecraftDir: string; file: string }> {
  const root = await tempFolder();
  const dirs = userDirs(here, root, { APPDATA: join(root, 'AppData', 'Roaming') });
  const minecraftDir = defaultMinecraftDir(dirs);
  await mkdir(minecraftDir, { recursive: true });
  const file = join(minecraftDir, PROFILES_FILE);
  const profiles = {
    mine: { name: 'Mine', lastUsed: '2026-12-20T10:00:00.000Z' },
    ...(pack ? { cosmiocraft: { name: 'CosmioCraft 1.6.4', lastUsed: EARLIER } } : {}),
  };
  await writeFile(file, JSON.stringify({ profiles }));
  return { dirs, minecraftDir, file };
}

async function lastUsed(file: string, key: string): Promise<unknown> {
  const root = JSON.parse(await readFile(file, 'utf8')) as {
    profiles: Record<string, { lastUsed?: string }>;
  };
  return root.profiles[key]?.lastUsed;
}

const quiet = { info: vi.fn(), warn: vi.fn() };

describe('opening the launcher', () => {
  it("marks the pack's installation as the last one used, starts the launcher and waits to see it", async () => {
    const { dirs, minecraftDir, file } = await home();
    let looks = 0;
    // Closed at the first look, and open from the third one.
    const probe = probeSeeing(() => (++looks >= 3 ? 'open' : 'closed'));
    const startProgram = vi.fn(() => Promise.resolve());
    await openLauncher({
      dirs,
      minecraftDir,
      launcher: 'official',
      start: START,
      startProgram,
      probe,
      log: quiet,
      now: NOW,
    });
    expect(startProgram).toHaveBeenCalledExactlyOnceWith('launcher-program', ['one']);
    expect(await lastUsed(file, 'cosmiocraft')).toBe(NOW.toISOString());
    expect(await lastUsed(file, 'mine')).toBe('2026-12-20T10:00:00.000Z');
    expect(looks).toBe(3);
  });

  it("leaves the list alone while a launcher is open, and brings the launcher's window forward", async () => {
    const { dirs, minecraftDir, file } = await home();
    const before = await readFile(file, 'utf8');
    const probe = probeSeeing(() => 'open');
    const startProgram = vi.fn(() => Promise.resolve());
    await openLauncher({
      dirs,
      minecraftDir,
      launcher: 'official',
      start: START,
      startProgram,
      probe,
      log: quiet,
      now: NOW,
    });
    expect(startProgram).toHaveBeenCalledOnce();
    expect(await readFile(file, 'utf8')).toBe(before);
    // One look before the start, none after it.
    expect(probe.looks).toBe(1);
  });

  it("leaves the list alone when the system can't list its programs, and counts the start as done", async () => {
    const { dirs, minecraftDir, file } = await home();
    const before = await readFile(file, 'utf8');
    const startProgram = vi.fn(() => Promise.resolve());
    await openLauncher({
      dirs,
      minecraftDir,
      launcher: 'official',
      start: START,
      startProgram,
      probe: probeSeeing(() => 'unknown'),
      log: quiet,
      now: NOW,
    });
    expect(startProgram).toHaveBeenCalledOnce();
    expect(await readFile(file, 'utf8')).toBe(before);
  });

  it('starts the launcher when its list has no CosmioCraft installation, or can not be read', async () => {
    for (const break_ of [false, true]) {
      const { dirs, minecraftDir, file } = await home(false);
      if (break_) await writeFile(file, 'not JSON');
      let looks = 0;
      const startProgram = vi.fn(() => Promise.resolve());
      await openLauncher({
        dirs,
        minecraftDir,
        launcher: 'official',
        start: START,
        startProgram,
        probe: probeSeeing(() => (++looks >= 2 ? 'open' : 'closed')),
        log: quiet,
        now: NOW,
      });
      expect(startProgram).toHaveBeenCalledOnce();
    }
  });

  it('says so when the launcher never appears, or its program can not be started', async () => {
    const { dirs, minecraftDir } = await home();
    const probe = probeSeeing(() => 'closed');
    const parts = { dirs, minecraftDir, launcher: 'official' as const, start: START, log: quiet };
    await expect(
      openLauncher({ ...parts, startProgram: () => Promise.resolve(), probe, now: NOW }),
    ).rejects.toBeInstanceOf(LauncherNotSeenError);
    // One look before the start, then one every half second for the whole wait.
    expect(probe.looks).toBe(1 + SEEN_WITHIN_MS / 500);
    await expect(
      openLauncher({
        ...parts,
        startProgram: () => Promise.reject(new Error("launcher-program didn't start")),
        probe: probeSeeing(() => 'closed'),
        now: NOW,
      }),
    ).rejects.toThrow("didn't start");
  });
});

describe("Home's launcher requests", () => {
  async function setUp({
    installed = true,
    found = true,
    busy = false,
    seen = 'open',
  }: { installed?: boolean; found?: boolean; busy?: boolean; seen?: Seen } = {}) {
    const { dirs, minecraftDir, file } = await home();
    const gameDir = join(minecraftDir, 'instances', 'CosmioCraft');
    await mkdir(gameDir, { recursive: true });
    if (installed) {
      await writeFile(
        join(gameDir, 'cosmiocraft-installer.json'),
        JSON.stringify({
          pack: 'CosmioCraft',
          version: '1.6.4',
          installed: ['a.jar'],
          launcher: 'official',
        }),
      );
    }
    const settings = await SettingsStore.open(join(dirs.home, 'settings.json'));
    await settings.update({ gameDir, launcher: 'official' });
    const startProgram = vi.fn(() => Promise.resolve());
    // The launcher's program is "found" through the stand-in disk, on whichever system the test runs.
    const program =
      here === 'windows'
        ? join(dirs.home, 'Program Files', 'Minecraft Launcher', 'MinecraftLauncher.exe')
        : here === 'mac'
          ? '/Applications/Minecraft.app'
          : '/usr/bin/minecraft-launcher';
    const places: LauncherPlaces = {
      localAppData: null,
      programFiles: [join(dirs.home, 'Program Files')],
      systemRoot: 'C:\\Windows',
      path: ['/usr/bin'],
    };
    let looks = 0;
    const handlers = launcherHandlers({
      settings,
      dirs,
      // Closed before the start; afterwards as the test says.
      probe: probeSeeing(() => (++looks === 1 ? 'closed' : seen)),
      places,
      startProgram,
      disk: found
        ? disk(here === 'mac' ? [] : [program], here === 'mac' ? [program] : [])
        : disk([]),
      busy: () => busy,
      log: quiet,
      now: () => NOW,
    });
    return { handlers, startProgram, file, program, settings, dirs, places };
  }

  it('say whether the launcher can be started, and start it', async () => {
    const { handlers, startProgram, file } = await setUp();
    expect(await handlers['game:can-open-launcher']()).toBe(true);
    expect(await handlers['game:open-launcher']()).toEqual({ ok: true, value: null });
    expect(startProgram).toHaveBeenCalledOnce();
    expect(await lastUsed(file, 'cosmiocraft')).toBe(NOW.toISOString());
  });

  it('offer nothing without the pack, without the launcher, or where the app starts no program', async () => {
    const notInstalled = await setUp({ installed: false });
    expect(await notInstalled.handlers['game:can-open-launcher']()).toBe(false);
    expect(await notInstalled.handlers['game:open-launcher']()).toEqual({
      ok: false,
      problem: 'not-installed',
    });
    const notFound = await setUp({ found: false });
    expect(await notFound.handlers['game:can-open-launcher']()).toBe(false);
    expect(await notFound.handlers['game:open-launcher']()).toEqual({
      ok: false,
      problem: 'launcher-start',
    });
    expect(notFound.startProgram).not.toHaveBeenCalled();
    const { settings, dirs, places } = await setUp();
    const none = launcherHandlers({
      settings,
      dirs,
      probe: probeSeeing(() => 'closed'),
      places,
      startProgram: null,
      busy: () => false,
      log: quiet,
      now: () => NOW,
    });
    expect(await none['game:can-open-launcher']()).toBe(false);
  });

  it('start nothing while an install or update runs, and say so when the launcher never appears', async () => {
    const busy = await setUp({ busy: true });
    expect(await busy.handlers['game:open-launcher']()).toEqual({ ok: false, problem: 'busy' });
    expect(busy.startProgram).not.toHaveBeenCalled();
    const unseen = await setUp({ seen: 'closed' });
    expect(await unseen.handlers['game:open-launcher']()).toEqual({
      ok: false,
      problem: 'launcher-start',
    });
    expect(unseen.startProgram).toHaveBeenCalledOnce();
  });
});
