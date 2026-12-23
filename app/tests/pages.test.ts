// The requests of Help, Extras & graphics and Settings: the last game, the problem report, the game's memory, the
// graphics level, the game folder, cleaning up and uninstalling.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fakeHttp, quietParts, tempFolder } from './helpers.ts';
import { breadcrumbJson, isoTime, sessionJson, writeSessionFiles } from './session-fixtures.ts';
import { readZip } from '../src/core/archive/zip.ts';
import { defaultMinecraftDir, userDirs } from '../src/core/game/folders.ts';
import type { SystemProbe } from '../src/core/game/running.ts';
import { packTexts } from './pack-fixtures.ts';
import { packDataFromTexts } from '../src/core/pack/data.ts';
import type { PackReleaseRef, PackSource } from '../src/core/pack/source.ts';
import type { InstallEnv } from '../src/core/install/installer.ts';
import { createService } from '../src/core/service.ts';
import { SettingsStore } from '../src/core/settings.ts';
import type { Platform } from '../src/shared/types.ts';

/** Tests that use real temporary folders follow this computer's rules. */
const here: Platform =
  process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

const GB = 1024 ** 3;

const pack = packDataFromTexts(packTexts(), '0.2.0');
const packSource = {
  findVersion: () => Promise.resolve({ version: '1.0.2' } as PackReleaseRef),
  load: () => Promise.resolve(pack),
  loadNewestCached: () => Promise.resolve(null),
} as unknown as PackSource;

interface SetUp {
  installed?: boolean;
  desktop?: boolean;
  gameHeld?: boolean;
  profile?: boolean;
  launcher?: 'official' | 'other';
}

async function setUp({
  installed = true,
  desktop = true,
  gameHeld = false,
  profile = true,
  launcher = 'official',
}: SetUp = {}) {
  const home = await tempFolder();
  // The folders follow this computer's rules, as the files are real.
  const dirs = userDirs(here, home, { APPDATA: join(home, 'AppData', 'Roaming') });
  const minecraft = defaultMinecraftDir(dirs);
  const gameDir = join(minecraft, 'instances', 'CosmioCraft');
  const settings = await SettingsStore.open(join(home, 'settings.json'));
  await settings.update({ gameDir, launcher });
  await mkdir(join(gameDir, 'logs'), { recursive: true });
  // A running game holds its log open.
  if (gameHeld) await writeFile(join(gameDir, 'logs', 'latest.log'), '');
  if (installed) {
    await writeFile(
      join(gameDir, 'cosmiocraft-installer.json'),
      JSON.stringify({ pack: 'CosmioCraft', version: '1.0.2', installed: ['a.jar'] }),
    );
  }
  const profiles = profile
    ? { cosmiocraft: { name: 'CosmioCraft', javaArgs: '-Xmx4G -XX:+UseG1GC' } }
    : {};
  await writeFile(join(minecraft, 'launcher_profiles.json'), JSON.stringify({ profiles }));
  await mkdir(join(gameDir, 'mods'));
  await writeFile(join(gameDir, 'mods', 'a.jar'), 'pack mod');
  await writeFile(join(gameDir, 'mods', 'mine.jar'), "the player's mod");
  await mkdir(join(gameDir, 'saves', 'World'), { recursive: true });
  if (desktop) await mkdir(join(home, 'Desktop'));
  // A running game, seen the way each system shows it: its log held open (Windows), lsof (Mac), /proc (Linux).
  const gameLog = join(gameDir, 'logs', 'latest.log');
  const probe: SystemProbe = {
    run: (file) =>
      Promise.resolve({
        code: 0,
        stdout: gameHeld && file.endsWith('lsof') ? 'p4321\ncjava\n' : '',
      }),
    proc: {
      readdir: (path) =>
        Promise.resolve(
          path === '/proc' && gameHeld ? ['4321'] : path.endsWith('/fd') ? ['0'] : [],
        ),
      readFile: () => Promise.resolve('java\n'),
      readlink: (path) => Promise.resolve(path.endsWith('/fd/0') ? gameLog : '/bin/java'),
    },
    heldElsewhere: (file) => Promise.resolve(gameHeld && file === gameLog),
    wait: () => Promise.resolve(),
    ownPid: 1,
    systemRoot: 'C:/Windows',
  };
  const showItem = vi.fn();
  const handlers = createService({
    appInfo: { version: '0.2.0', platform: here, systemLanguage: 'en', settingsSetAside: null },
    settings,
    http: fakeHttp({}),
    log: { info: vi.fn(), warn: vi.fn() },
    packSource,
    dirs,
    probe,
    emit: vi.fn(),
    showItem,
    openFolder: vi.fn(() => Promise.resolve()),
    installEnv: {} as InstallEnv,
    pickFolder: vi.fn(() => Promise.resolve(null)),
    trash: vi.fn((path: string) => rm(path, { recursive: true })),
    places: {
      documents: join(home, 'Documents'),
      userFolders: [join(home, 'Downloads')],
      temp: null,
      localAppData: null,
    },
    logFolder: join(home, 'logs'),
    reportFolders: { desktop: join(home, 'Desktop'), downloads: join(home, 'Downloads') },
    computer: { totalMemoryBytes: 16 * GB, cpuCores: 8, system: 'Windows_NT 10.0' },
    openLink: vi.fn(),
    ...quietParts(home),
    now: () => new Date(2026, 11, 6, 12, 0, 0).getTime(),
  });
  return { handlers, home, gameDir, minecraft, showItem };
}

describe('the Help page', () => {
  it("tells a game that crashed from one that didn't", async () => {
    const { handlers, gameDir } = await setUp();
    expect((await handlers['help:get']()).lastGame).toEqual({
      state: 'unknown',
      reason: 'never-played',
    });
    await writeFile(
      join(gameDir, 'logs', 'latest.log'),
      [
        '[06Dec2026 11:00:00.000] [Render thread/ERROR] [net.minecraft.client.Minecraft/FATAL]: Unreported exception thrown!',
        'java.lang.OutOfMemoryError: Java heap space',
        '',
      ].join('\n'),
    );
    const help = await handlers['help:get']();
    expect(help.lastGame).toMatchObject({ state: 'crashed', cause: { code: 'out-of-memory' } });
    expect(help.memory).toMatchObject({ computerGb: 16, gameGb: 4, canSet: true });
  });

  it("says where a game with the pack's mod stopped, and its start time", async () => {
    const { handlers, gameDir } = await setUp();
    await writeFile(
      join(gameDir, 'logs', 'latest.log'),
      [
        '[06Dec2026 11:00:00.000] [Render thread/ERROR] [net.minecraft.client.Minecraft/FATAL]: Unreported exception thrown!',
        'java.lang.OutOfMemoryError: Java heap space',
        '',
      ].join('\n'),
    );
    // The mod wrote the session's file a minute before the log's last line.
    await writeSessionFiles(gameDir, {
      'session-20261206-103000.json': sessionJson('session-20261206-103000', {
        ended: null,
        updated: isoTime(Date.now() - 60_000),
      }),
      'breadcrumb.json': breadcrumbJson('session-20261206-103000.json', 'in world', 'CosmioCraft'),
    });
    const help = await handlers['help:get']();
    expect(help.lastGame?.state).toBe('crashed');
    expect(help.stoppedAt).toEqual({
      phase: 'in-world',
      where: 'CosmioCraft',
      since: Date.parse('2026-12-10T14:04:28+01:00'),
    });
    expect(help.startTime).toMatchObject({
      last: { seconds: 61.234, version: '1.2.1' },
      previous: null,
    });
  });

  it('has no last game when the pack is not installed', async () => {
    const { handlers } = await setUp({ installed: false });
    expect((await handlers['help:get']()).lastGame).toBeNull();
  });

  it('saves a report on the desktop, and a second one beside it', async () => {
    const { handlers, home, showItem } = await setUp();
    const first = await handlers['help:make-report']();
    expect(first).toEqual({
      ok: true,
      value: { fileName: 'cosmiocraft-report-2026-12-06.zip', folder: 'desktop' },
    });
    const second = await handlers['help:make-report']();
    expect(second).toMatchObject({ value: { fileName: 'cosmiocraft-report-2026-12-06 (2).zip' } });
    const zip = await readFile(join(home, 'Desktop', 'cosmiocraft-report-2026-12-06.zip'));
    const names = readZip(new Uint8Array(zip)).entries.map((entry) => entry.name);
    expect(names[0]).toBe('about.txt');
    expect(names).toContain('game/mods.txt');
    await handlers['help:show-report']();
    expect(showItem).toHaveBeenCalledWith(
      join(home, 'Desktop', 'cosmiocraft-report-2026-12-06 (2).zip'),
    );
  });

  it('saves the report in downloads when there is no desktop', async () => {
    const { handlers, home } = await setUp({ desktop: false });
    expect(await handlers['help:make-report']()).toMatchObject({
      ok: true,
      value: { folder: 'downloads' },
    });
    expect(await readdir(join(home, 'Downloads'))).toEqual(['cosmiocraft-report-2026-12-06.zip']);
  });
});

describe("the game's memory", () => {
  it("suits the computer and changes the pack's profile only", async () => {
    const { handlers, minecraft } = await setUp();
    expect(await handlers['memory:get']()).toEqual({
      computerGb: 16,
      gameGb: 4,
      suggestedGb: 6,
      minGb: 2,
      maxGb: expect.any(Number) as number,
      canSet: true,
    });
    expect(await handlers['memory:set'](6)).toMatchObject({ ok: true, value: { gameGb: 6 } });
    const file = JSON.parse(await readFile(join(minecraft, 'launcher_profiles.json'), 'utf8')) as {
      profiles: { cosmiocraft: { javaArgs: string } };
    };
    expect(file.profiles.cosmiocraft.javaArgs).toBe('-Xmx6G -XX:+UseG1GC');
  });

  it('refuses a size the computer cannot give', async () => {
    const { handlers } = await setUp();
    await expect(handlers['memory:set'](64)).rejects.toThrow();
    await expect(handlers['memory:set'](2.5)).rejects.toThrow();
  });

  it('waits for the game to close', async () => {
    const { handlers } = await setUp({ gameHeld: true });
    expect(await handlers['memory:set'](6)).toEqual({ ok: false, problem: 'game-running' });
  });

  it("says when the launcher has no pack profile, or isn't one the app can change", async () => {
    const noProfile = await setUp({ profile: false });
    expect(await noProfile.handlers['memory:set'](6)).toEqual({
      ok: false,
      problem: 'not-installed',
    });
    const other = await setUp({ launcher: 'other' });
    expect(await other.handlers['memory:get']()).toMatchObject({ canSet: false, gameGb: null });
  });
});

describe('the graphics level', () => {
  it('reads and sets the level, and suggests one for the computer', async () => {
    const { handlers, gameDir } = await setUp();
    // Without options.txt the game starts on its own defaults, which match no level.
    expect(await handlers['graphics:get']()).toEqual({
      state: 'ready',
      level: null,
      incomplete: false,
      suggested: 'medium',
    });
    expect(await handlers['graphics:set']('high')).toEqual({
      ok: true,
      value: { state: 'ready', level: 'high', incomplete: false, suggested: 'medium' },
    });
    const options = await readFile(join(gameDir, 'options.txt'), 'utf8');
    expect(options).toContain('renderDistance:16');
    expect(options).toMatch(/^version:\d+$/m);
  });

  it('sets the mod settings that go with Low, and puts them back with another level', async () => {
    const { handlers, gameDir } = await setUp();
    const modernFix = join(gameDir, 'config', 'modernfix-mixins.properties');
    expect(await handlers['graphics:set']('low')).toMatchObject({
      value: { level: 'low', incomplete: false },
    });
    expect(await readFile(modernFix, 'utf8')).toContain('mixin.perf.dynamic_resources=true');

    // As after an update by an app that doesn't know them: Low can be applied again.
    await writeFile(modernFix, '# nothing here\n');
    expect(await handlers['graphics:get']()).toMatchObject({ level: 'low', incomplete: true });
    await handlers['graphics:set']('low');
    expect(await handlers['graphics:get']()).toMatchObject({ level: 'low', incomplete: false });

    await handlers['graphics:set']('medium');
    expect(await readFile(modernFix, 'utf8')).toContain('mixin.perf.dynamic_resources=false');
    expect(await handlers['graphics:get']()).toMatchObject({ level: 'medium', incomplete: false });
  });

  it('changes nothing while the game is running', async () => {
    const { handlers } = await setUp({ gameHeld: true });
    expect(await handlers['graphics:set']('low')).toEqual({ ok: false, problem: 'game-running' });
  });

  it('refuses a level that is not one, and says when the pack is not installed', async () => {
    const { handlers } = await setUp({ installed: false });
    expect(await handlers['graphics:get']()).toEqual({ state: 'not-installed' });
    const anyArgs = handlers as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
    await expect(anyArgs['graphics:set']?.('ultra')).rejects.toThrow();
  });
});

describe('the game folder', () => {
  it('opens in the file manager, and only when it is there', async () => {
    const { handlers } = await setUp();
    expect(await handlers['game:open-folder']()).toEqual({ ok: true, value: null });
    const missing = await setUp();
    await rm(missing.gameDir, { recursive: true });
    expect(await missing.handlers['game:open-folder']()).toEqual({
      ok: false,
      problem: 'not-installed',
    });
  });
});

describe('cleaning up', () => {
  it('finds a downloaded release and sends only the ticked ones to the Trash', async () => {
    const { handlers, home } = await setUp();
    await mkdir(join(home, 'Downloads'));
    await writeFile(join(home, 'Downloads', 'CosmioCraft-1.0.0.zip'), 'old release');
    const scan = await handlers['cleanup:scan']();
    if (!scan.ok) throw new Error(scan.problem);
    const release = scan.value.find((item) => item.kind === 'release-download');
    expect(release).toMatchObject({ name: 'CosmioCraft-1.0.0.zip', ticked: true, size: 11 });
    expect(await handlers['cleanup:remove']([release?.id ?? '', 'made-up'])).toEqual({
      ok: true,
      value: { removed: 1, failed: [] },
    });
    expect(await readdir(join(home, 'Downloads'))).toEqual([]);
  });
});

describe('uninstalling', () => {
  it("takes the pack's mods and profile, keeps worlds, and forgets the game folder", async () => {
    const { handlers, gameDir, minecraft } = await setUp();
    expect(await handlers['uninstall:info']()).toEqual({
      installed: true,
      ownFolder: true,
      setAside: 0,
    });
    const outcome = await handlers['uninstall:run']({ removeGameFolder: false });
    expect(outcome).toMatchObject({
      ok: true,
      value: { removedProfile: true, modsRemoved: 1, gameFolderRemoved: false },
    });
    expect(await readdir(join(gameDir, 'mods'))).toEqual(['mine.jar']);
    expect(await readdir(join(gameDir, 'saves'))).toEqual(['World']);
    const profiles = JSON.parse(
      await readFile(join(minecraft, 'launcher_profiles.json'), 'utf8'),
    ) as { profiles: object };
    expect(profiles.profiles).toEqual({});
    expect((await handlers['settings:get']()).gameDir).toBeNull();
    expect(await handlers['uninstall:info']()).toEqual({
      installed: false,
      ownFolder: false,
      setAside: 0,
    });
  });

  it('says when there is nothing to uninstall', async () => {
    const { handlers } = await setUp({ installed: false });
    expect(await handlers['uninstall:run']({ removeGameFolder: false })).toEqual({
      ok: false,
      problem: 'not-installed',
    });
  });
});
