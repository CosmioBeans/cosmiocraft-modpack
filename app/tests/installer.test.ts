import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fakeHttp, tempFolder } from './helpers.ts';
import { packFile, releaseJson } from './pack-fixtures.ts';
import { userDirs } from '../src/core/game/folders.ts';
import { getOption, readOptions } from '../src/core/game/options.ts';
import type { ProcReader, SystemProbe } from '../src/core/game/running.ts';
import { HttpError, type DownloadOptions, type Http } from '../src/core/http.ts';
import { findModBackups, pruneModBackups } from '../src/core/install/backups.ts';
import { asInstallError, InstallError } from '../src/core/install/errors.ts';
import {
  planInstall,
  runInstall,
  STAGING_FOLDER,
  type InstallAnswers,
  type InstallEnv,
  type InstallRequest,
} from '../src/core/install/installer.ts';
import type { JavaFinder, JavaInstall } from '../src/core/install/java.ts';
import { RELEASE_COPY_FOLDER } from '../src/core/install/release-copy.ts';
import {
  neoForgeClientJar,
  neoForgeVersionId,
  neoForgeVersionJson,
  type NeoForgeRunner,
} from '../src/core/install/neoforge.ts';
import { readPackRecord } from '../src/core/keys/record.ts';
import { packDataFromTexts, type PackData } from '../src/core/pack/data.ts';
import { readInstallerState } from '../src/core/pack/installed.ts';
import type { LauncherId } from '../src/shared/types.ts';

const NEOFORGE = '21.1.267';
const INSTALLER_JAR = Buffer.from('pretend NeoForge installer');
const GB = 1024 ** 3;

interface TestMod {
  slug: string;
  text: string;
  extra?: boolean;
  requires?: string[];
  /** Left out, a mod. */
  type?: 'shaderpack' | 'gunpack';
  side?: 'client' | 'both';
}

/** A small pack whose files the stand-in web serves, with the real keys and settings. */
function makePack(
  version: string,
  mods: TestMod[],
): { data: PackData; files: Map<string, Buffer> } {
  const files = new Map<string, Buffer>();
  const entries = mods.map((m) => {
    const bytes = Buffer.from(m.text);
    const fileName = `${m.slug}${m.type === undefined ? '.jar' : '.zip'}`;
    const url = `https://cdn.modrinth.com/data/${m.slug}/${fileName}`;
    files.set(url, bytes);
    return {
      name: m.slug.toUpperCase(),
      slug: m.slug,
      ...(m.type === undefined ? {} : { type: m.type }),
      version: '1',
      filename: fileName,
      url,
      sha512: createHash('sha512').update(bytes).digest('hex'),
      size: bytes.length,
      side: m.side ?? 'both',
      status: m.extra === true ? 'optional' : 'included',
      requires: m.requires ?? [],
      notes: m.extra === true ? 'An extra.' : '',
    };
  });
  const installerUrl = `https://maven.neoforged.net/releases/net/neoforged/neoforge/${NEOFORGE}/neoforge-${NEOFORGE}-installer.jar`;
  files.set(installerUrl, INSTALLER_JAR);
  const release = releaseJson(version, {
    neoforge: {
      version: NEOFORGE,
      installer_url: installerUrl,
      installer_sha256: createHash('sha256').update(INSTALLER_JAR).digest('hex'),
    },
  });
  const data = packDataFromTexts(
    {
      'release.json': release,
      'mods.json': JSON.stringify({ name: 'CosmioCraft', minecraft: '1.21.1', mods: entries }),
      'keybinds.json': packFile('keybinds.json'),
      'settings.json': packFile('settings.json'),
    },
    '99.0.0',
  );
  return { data, files };
}

const THREE_MODS: TestMod[] = [
  { slug: 'alpha', text: 'alpha v1' },
  { slug: 'beta', text: 'beta v1' },
  { slug: 'gamma', text: 'gamma v1', extra: true },
];

/** A stand-in for the web, which checks every download as the real one does. */
function fakeWeb(
  files: () => Map<string, Buffer>,
  failing: (url: string) => boolean = () => false,
) {
  const requests: string[] = [];
  const http: Http = fakeHttp({
    download: async (url: string, file: string, options: DownloadOptions) => {
      requests.push(url);
      if (options.signal?.aborted === true) throw new HttpError('cancelled', 'Stopped');
      const bytes = files().get(url);
      if (failing(url)) throw new HttpError('status', `${url} answered 500`, { status: 500 });
      if (bytes === undefined)
        throw new HttpError('status', `${url} answered 404`, { status: 404 });
      if (createHash(options.hash.algorithm).update(bytes).digest('hex') !== options.hash.hex) {
        throw new HttpError('damaged', `${url} arrived damaged`);
      }
      options.onProgress?.(bytes.length, bytes.length);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, bytes);
    },
  });
  return { http, requests };
}

/** A stand-in for Linux's /proc: the processes the test says are running. */
function fakeProc(processes: Record<number, { comm: string; files?: string[] }>): ProcReader {
  const missing = (path: string) => Promise.reject(new Error(`ENOENT ${path}`));
  const parse = (path: string) => /^\/proc\/(\d+)\/(comm|exe|fd)(?:\/(\d+))?$/.exec(path);
  return {
    readdir: (path) => {
      if (path === '/proc') return Promise.resolve(Object.keys(processes));
      const m = parse(path);
      const files = m?.[2] === 'fd' ? processes[Number(m[1])]?.files : undefined;
      return files === undefined ? missing(path) : Promise.resolve(files.map((_, i) => String(i)));
    },
    readFile: (path) => {
      const m = parse(path);
      const p = m?.[2] === 'comm' ? processes[Number(m[1])] : undefined;
      return p === undefined ? missing(path) : Promise.resolve(`${p.comm}\n`);
    },
    readlink: (path) => {
      const m = parse(path);
      const p = m === null ? undefined : processes[Number(m[1])];
      const link = m?.[2] === 'fd' ? p?.files?.[Number(m[3])] : undefined;
      return link === undefined ? missing(path) : Promise.resolve(link);
    },
  };
}

class Rig {
  pack: { data: PackData; files: Map<string, Buffer> };
  readonly root: string;
  readonly minecraft: string;
  readonly game: string;
  readonly web: ReturnType<typeof fakeWeb>;
  processes: Record<number, { comm: string; files?: string[] }> = {};
  neoForgeWorks = true;
  neoForgeRuns = 0;
  java: JavaInstall | null;
  javaDownloads = 0;
  free: number | null = null;
  now = new Date(2026, 11, 5, 12, 0, 0);
  failing: (url: string) => boolean = () => false;

  constructor(root: string, pack = makePack('1.0.0', THREE_MODS)) {
    this.root = root;
    this.pack = pack;
    this.minecraft = join(root, '.minecraft');
    this.game = join(this.minecraft, 'instances', 'CosmioCraft');
    this.java = {
      home: join(root, 'jdk'),
      exe: join(root, 'jdk', 'bin', 'java'),
      major: 21,
      source: 'launcher',
    };
    this.web = fakeWeb(
      () => this.pack.files,
      (url) => this.failing(url),
    );
  }

  static async make(pack?: { data: PackData; files: Map<string, Buffer> }): Promise<Rig> {
    return new Rig(await tempFolder(), pack);
  }

  get mods(): string {
    return join(this.game, 'mods');
  }

  get profilesFile(): string {
    return join(this.minecraft, 'launcher_profiles.json');
  }

  async write(path: string, text: string): Promise<void> {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text);
  }

  env(): InstallEnv {
    const probe: SystemProbe = {
      run: (file) => Promise.reject(new Error(`The test didn't expect ${file} to run`)),
      proc: fakeProc(this.processes),
      heldElsewhere: () => Promise.resolve(false),
      wait: () => Promise.resolve(),
      ownPid: 1,
      systemRoot: 'C:\\Windows',
    };
    const java: JavaFinder = {
      folder: join(this.root, 'app', 'java'),
      find: () => Promise.resolve(this.java),
      download: () => {
        this.javaDownloads++;
        this.java = {
          home: join(this.root, 'app', 'java', '21'),
          exe: 'java',
          major: 21,
          source: 'app',
        };
        return Promise.resolve(this.java);
      },
    };
    const neoForge: NeoForgeRunner = async ({ minecraftDir, version }) => {
      this.neoForgeRuns++;
      // What the real installer does to the launcher's file: it adds (or points again) a "NeoForge" installation.
      const root = JSON.parse(
        await readFile(join(minecraftDir, 'launcher_profiles.json'), 'utf8'),
      ) as {
        profiles: Record<string, unknown>;
      };
      root.profiles.NeoForge = { name: 'NeoForge', lastVersionId: neoForgeVersionId(version) };
      await writeFile(join(minecraftDir, 'launcher_profiles.json'), JSON.stringify(root));
      if (!this.neoForgeWorks) {
        return {
          ok: false,
          exitCode: 1,
          timedOut: false,
          logFile: 'log',
          lastLines: ['it failed'],
        };
      }
      await this.write(neoForgeVersionJson(minecraftDir, version), '{}');
      await this.write(neoForgeClientJar(minecraftDir, version), 'jar');
      return { ok: true, exitCode: 0, timedOut: false, logFile: 'log', lastLines: [] };
    };
    return {
      http: this.web.http,
      log: { info: () => undefined, warn: () => undefined },
      probe,
      java,
      neoForge,
      cacheDir: join(this.root, 'app', 'cache'),
      computer: { totalMemoryBytes: 16 * GB, cpuCores: 8 },
      now: () => this.now,
      freeBytes: () => Promise.resolve(this.free),
      trash: (path) => rm(path, { recursive: true, force: true }),
    };
  }

  request(launcher: LauncherId, more: Partial<InstallRequest> = {}): InstallRequest {
    return {
      pack: this.pack.data,
      launcher,
      dirs: userDirs('linux', join(this.root, 'home'), {}),
      minecraftDir: this.minecraft,
      gameDir: this.game,
      extras: [],
      ...more,
    };
  }

  async install(request: InstallRequest, answers: InstallAnswers = {}, signal?: AbortSignal) {
    const env = this.env();
    const plan = await planInstall(env, request);
    return { plan, result: await runInstall(env, plan, answers, () => undefined, signal) };
  }
}

async function list(dir: string): Promise<string[]> {
  return (await readdir(dir).catch((): string[] => [])).sort();
}

/** The release data the pack's own mod reads, as the install copied it into the game folder. */
async function releaseCopy(game: string): Promise<{ release: string; mods: string }> {
  const folder = join(game, RELEASE_COPY_FOLDER);
  return {
    release: await readFile(join(folder, 'release.json'), 'utf8'),
    mods: await readFile(join(folder, 'mods.json'), 'utf8'),
  };
}

async function exists(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null)) !== null;
}

async function failure(promise: Promise<unknown>): Promise<InstallError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(InstallError);
  return error as InstallError;
}

describe('a first install', () => {
  it('with the Minecraft Launcher does everything', async () => {
    const rig = await Rig.make();
    await rig.write(
      rig.profilesFile,
      '{"profiles":{"mine":{"name":"Mine","lastVersionId":"1.21.1"}}}',
    );
    const { plan, result } = await rig.install(rig.request('official', { extras: ['gamma'] }));

    expect(plan.kind).toBe('install');
    expect(plan.needNeoForge).toBe(true);
    expect(plan.questions).toEqual({ extras: [], foreign: [], downloadJava: false });
    expect(plan.memoryGb).toBe(6);
    expect(result.kind).toBe('install');
    expect(result.installedNeoForge).toBe(true);
    expect(result.added).toEqual(['alpha.jar', 'beta.jar', 'gamma.jar']);
    expect(result.memoryGb).toBe(6);
    expect(await list(rig.mods)).toEqual(['alpha.jar', 'beta.jar', 'gamma.jar']);
    expect(await exists(join(rig.game, STAGING_FOLDER))).toBe(false);

    const profiles = (
      JSON.parse(await readFile(rig.profilesFile, 'utf8')) as {
        profiles: Record<string, Record<string, string>>;
      }
    ).profiles;
    expect(profiles.NeoForge).toBeUndefined();
    expect(profiles.mine).toBeDefined();
    expect(profiles.cosmiocraft).toMatchObject({
      lastVersionId: 'neoforge-21.1.267',
      gameDir: rig.game,
    });
    expect(profiles.cosmiocraft?.javaArgs).toMatch(/^-Xmx6G /);
    expect(await exists(join(rig.game, 'backups', 'launcher_profiles-original.json'))).toBe(true);

    const state = await readInstallerState(rig.game);
    expect(state).toMatchObject({
      version: '1.0.0',
      launcher: 'official',
      installed: ['alpha.jar', 'beta.jar', 'gamma.jar'],
      extras: ['gamma'],
      extrasOffered: ['gamma'],
    });
    expect((await readPackRecord(rig.game)).keys.size).toBeGreaterThan(0);
    expect(await releaseCopy(rig.game)).toEqual({
      release: rig.pack.data.texts['release.json'],
      mods: rig.pack.data.texts['mods.json'],
    });

    // A new game starts with graphics for a 16 GB, 8-thread computer.
    expect(result.graphics).toBe('medium');
    expect(getOption((await readOptions(rig.game)).lines, 'renderDistance')).toBe('10');
  });

  it('asks about every extra when none were chosen yet, and records only what was asked', async () => {
    const rig = await Rig.make();
    await rig.write(rig.profilesFile, '{"profiles":{}}');
    const env = rig.env();
    const plan = await planInstall(env, rig.request('sklauncher', { extras: null }));
    expect(plan.questions.extras.map((c) => [c.mod.slug, c.ask, c.chosenBefore])).toEqual([
      ['gamma', true, false],
    ]);
    expect(plan.mods.toGet.map((m) => m.slug)).toEqual(['alpha', 'beta']);

    // Answered: the extra is installed with the core mods.
    const result = await runInstall(env, plan, { extras: ['GAMMA'] });
    expect(result.added).toEqual(['alpha.jar', 'beta.jar', 'gamma.jar']);
    expect(await readInstallerState(rig.game)).toMatchObject({
      extras: ['gamma'],
      extrasOffered: ['gamma'],
    });
  });

  it("doesn't count an extra as offered when the question was skipped", async () => {
    const rig = await Rig.make();
    const game = join(rig.root, 'prism', 'instance');
    const env = rig.env();
    const plan = await planInstall(env, rig.request('other', { gameDir: game, extras: null }));
    await runInstall(env, plan);
    expect(await readInstallerState(game)).toMatchObject({ extras: [], extrasOffered: [] });

    // The next update asks again.
    const again = await planInstall(env, rig.request('other', { gameDir: game, extras: null }));
    expect(again.kind).toBe('repair');
    expect(again.questions.extras.map((c) => c.mod.slug)).toEqual(['gamma']);
  });

  it("asks about mods already in another launcher's folder, and keeps its graphics", async () => {
    const rig = await Rig.make();
    const game = join(rig.root, 'curseforge', 'instance');
    await rig.write(join(game, 'mods', 'otherpack.jar'), 'x');
    await rig.write(join(game, 'options.txt'), 'version:3955\nrenderDistance:20\n');
    const env = rig.env();
    const plan = await planInstall(env, rig.request('other', { gameDir: game }));
    expect(plan.questions.foreign).toEqual(['otherpack.jar']);
    expect(plan.needNeoForge).toBe(false);
    expect(plan.memoryGb).toBeNull();

    const result = await runInstall(env, plan, { moveForeign: true });
    expect(result.moved).toEqual(['otherpack.jar']);
    expect(result.movedTo).toBe(join(game, 'backups', 'mods-2026-12-05_12-00-00'));
    expect(await exists(join(game, 'mods', 'otherpack.jar'))).toBe(false);
    expect(await exists(rig.profilesFile)).toBe(false);
    expect(result.updatedLauncher).toBe(false);
    expect(result.graphics).toBeNull();
    expect(getOption((await readOptions(game)).lines, 'renderDistance')).toBe('20');
  });

  it('leaves the mods already there when the player says so', async () => {
    const rig = await Rig.make();
    const game = join(rig.root, 'instance');
    await rig.write(join(game, 'mods', 'otherpack.jar'), 'x');
    const { result } = await rig.install(rig.request('other', { gameDir: game }), {
      moveForeign: false,
    });
    expect(result.theirs).toEqual(['otherpack.jar']);
    expect(await list(join(game, 'mods'))).toEqual(['alpha.jar', 'beta.jar', 'otherpack.jar']);
  });

  it("chooses no graphics when the player's own options come back afterwards", async () => {
    const rig = await Rig.make();
    await rig.write(rig.profilesFile, '{"profiles":{}}');
    const { result } = await rig.install(rig.request('official'), { optionsComeBack: true });
    expect(result.graphics).toBeNull();
    expect(getOption((await readOptions(rig.game)).lines, 'renderDistance')).toBeNull();
  });

  it('gives SKlauncher a profiles file, but needs the Minecraft Launcher set up', async () => {
    const rig = await Rig.make();
    await mkdir(rig.minecraft, { recursive: true });
    const env = rig.env();
    const plan = await planInstall(env, rig.request('official'));
    expect(plan.problems).toEqual([{ problem: 'launcher-not-set-up' }]);
    expect((await failure(runInstall(env, plan))).problem).toBe('launcher-not-set-up');

    const { result } = await rig.install(rig.request('sklauncher'));
    expect(result.updatedLauncher).toBe(true);
    expect(await readFile(rig.profilesFile, 'utf8')).toContain('cosmiocraft');
  });

  it('needs the Minecraft folder for a launcher', async () => {
    const rig = await Rig.make();
    const env = rig.env();
    const plan = await planInstall(env, rig.request('sklauncher'));
    expect(plan.problems).toEqual([{ problem: 'no-minecraft-folder', folder: rig.minecraft }]);
    expect((await failure(runInstall(env, plan))).problem).toBe('no-minecraft-folder');
  });

  it('changes nothing while planning', async () => {
    const rig = await Rig.make();
    await planInstall(rig.env(), rig.request('sklauncher'));
    expect(await exists(rig.minecraft)).toBe(false);
    expect(rig.web.requests).toEqual([]);
  });
});

describe('an update and a repair', () => {
  it('move old pack files aside and leave the player alone', async () => {
    const rig = await Rig.make();
    await rig.write(rig.profilesFile, '{"profiles":{}}');
    await rig.install(rig.request('official'));
    await rig.write(join(rig.mods, 'mine.jar'), "the player's");
    const optionsBefore = await readFile(join(rig.game, 'options.txt'), 'utf8');

    // 1.1.0: beta is gone, alpha has a new build, delta is new.
    rig.pack = makePack('1.1.0', [
      { slug: 'alpha', text: 'alpha v2' },
      { slug: 'delta', text: 'delta v1' },
      { slug: 'gamma', text: 'gamma v1', extra: true },
    ]);
    rig.now = new Date(2026, 11, 6, 9, 0, 0);
    const neoForgeRuns = rig.neoForgeRuns;
    const { plan, result } = await rig.install(rig.request('official', { extras: null }));

    expect(plan.kind).toBe('update');
    expect(plan.installedVersion).toBe('1.0.0');
    expect(plan.needNeoForge).toBe(false);
    expect(rig.neoForgeRuns).toBe(neoForgeRuns);
    expect(await list(rig.mods)).toEqual(['alpha.jar', 'delta.jar', 'mine.jar']);
    expect(await readFile(join(rig.mods, 'alpha.jar'), 'utf8')).toBe('alpha v2');
    expect(result.moved).toEqual(['alpha.jar', 'beta.jar']);
    expect(result.movedTo).toBe(join(rig.game, 'backups', 'mods-2026-12-06_09-00-00'));
    expect(await list(result.movedTo ?? '')).toEqual(['alpha.jar', 'beta.jar']);
    expect(result.theirs).toEqual(['mine.jar']);
    expect(result.graphics).toBeNull();
    expect(await readFile(join(rig.game, 'options.txt'), 'utf8')).toBe(optionsBefore);
    expect(await readInstallerState(rig.game)).toMatchObject({
      version: '1.1.0',
      previous: '1.0.0',
    });
    expect((await releaseCopy(rig.game)).release).toBe(rig.pack.data.texts['release.json']);
    expect((await readPackRecord(rig.game)).keys.size).toBeGreaterThan(0);
    expect(result.removedBackups).toEqual([]);
    // The new set is checked once it is in: the player's own file is the only one not in the pack's list.
    expect(result.check).toEqual({
      version: '1.1.0',
      intact: 2,
      missing: [],
      changed: [],
      disabled: [],
      extra: ['mine.jar'],
      neoForge: null,
    });

    // 1.2.0: the newest backup of the mods folder stays, the one before goes to the Trash.
    rig.pack = makePack('1.2.0', [
      { slug: 'alpha', text: 'alpha v3' },
      { slug: 'delta', text: 'delta v1' },
      { slug: 'gamma', text: 'gamma v1', extra: true },
    ]);
    rig.now = new Date(2026, 11, 7, 9, 0, 0);
    // A backup folder of another kind, and a file, are never touched.
    await rig.write(join(rig.game, 'backups', 'options-2026-12-01_09-00-00.txt'), 'options');
    const again = await rig.install(rig.request('official', { extras: null }));
    expect(again.result.removedBackups).toEqual(['mods-2026-12-06_09-00-00']);
    expect(await findModBackups(rig.game)).toEqual(['mods-2026-12-07_09-00-00']);
    expect(await list(join(rig.game, 'backups'))).toContain('options-2026-12-01_09-00-00.txt');
    expect((await readInstallerState(rig.game))?.previous).toBe('1.1.0');

    // A repair keeps the version the update replaced, and moves the player's file aside when asked.
    rig.now = new Date(2026, 11, 8, 9, 0, 0);
    const repair = await rig.install(rig.request('official', { extras: null, moveAdded: true }));
    expect(repair.plan.kind).toBe('repair');
    expect(repair.result.movedAdded).toEqual(['mine.jar']);
    expect(repair.result.addedTo).toBe(join(rig.game, 'backups', 'added-mods-2026-12-08_09-00-00'));
    expect(await list(rig.mods)).toEqual(['alpha.jar', 'delta.jar']);
    expect(repair.result.check.extra).toEqual([]);
    expect((await readInstallerState(rig.game))?.previous).toBe('1.1.0');
    // A repair writes the copy of the release data again, damaged or not.
    await rig.write(join(rig.game, RELEASE_COPY_FOLDER, 'mods.json'), 'damaged');
    await rig.install(rig.request('official', { extras: null }));
    expect(await releaseCopy(rig.game)).toEqual({
      release: rig.pack.data.texts['release.json'],
      mods: rig.pack.data.texts['mods.json'],
    });
    // Moved-aside files are never in a folder the pruning of mod backups touches.
    expect(await findModBackups(rig.game)).toEqual(['mods-2026-12-07_09-00-00']);
  });

  it('goes back to the previous version with the mods from the newest backup', async () => {
    const rig = await Rig.make();
    await rig.write(rig.profilesFile, '{"profiles":{}}');
    const first = rig.pack;
    await rig.install(rig.request('official', { extras: [] }));
    rig.pack = makePack('1.1.0', [
      { slug: 'alpha', text: 'alpha v2' },
      { slug: 'beta', text: 'beta v1' },
    ]);
    rig.now = new Date(2026, 11, 6, 9, 0, 0);
    await rig.install(rig.request('official', { extras: null }));
    expect(await list(join(rig.game, 'backups', 'mods-2026-12-06_09-00-00'))).toEqual([
      'alpha.jar',
    ]);

    // Back to 1.0.0: alpha v1 comes from the backup, without a download; the backup keeps its copy.
    rig.pack = first;
    rig.now = new Date(2026, 11, 7, 9, 0, 0);
    const before = rig.web.requests.length;
    const env = rig.env();
    const plan = await planInstall(env, rig.request('official', { extras: null }));
    expect(plan.kind).toBe('update');
    expect([...plan.reuse.keys()]).toEqual(['alpha.jar']);
    expect(plan.downloadBytes).toBe(0);
    const result = await runInstall(env, plan);
    expect(rig.web.requests.slice(before).filter((url) => url.endsWith('.jar'))).toEqual([]);
    expect(await readFile(join(rig.mods, 'alpha.jar'), 'utf8')).toBe('alpha v1');
    expect(result.check.missing).toEqual([]);
    expect(await readInstallerState(rig.game)).toMatchObject({
      version: '1.0.0',
      previous: '1.1.0',
    });
    expect(await releaseCopy(rig.game)).toEqual({
      release: first.data.texts['release.json'],
      mods: first.data.texts['mods.json'],
    });
  });

  it('keeps older mod backups the Trash refuses, for the next install to try again', async () => {
    const game = await tempFolder();
    for (const name of ['mods-2026-12-01_09-00-00', 'mods-2026-12-02_09-00-00']) {
      await mkdir(join(game, 'backups', name), { recursive: true });
    }
    await mkdir(join(game, 'backups', 'mods-old-by-hand'), { recursive: true });
    const refused = await pruneModBackups(
      game,
      () => Promise.reject(new Error('the Trash said no')),
      { info: () => undefined, warn: () => undefined },
    );
    expect(refused).toEqual({ removed: [], failed: ['mods-2026-12-01_09-00-00'] });
    expect(await list(join(game, 'backups'))).toEqual([
      'mods-2026-12-01_09-00-00',
      'mods-2026-12-02_09-00-00',
      'mods-old-by-hand',
    ]);
  });

  it('asks an update only about extras never offered', async () => {
    const rig = await Rig.make();
    const game = join(rig.root, 'instance');
    await rig.install(rig.request('other', { gameDir: game, extras: ['gamma'] }));
    rig.pack = makePack('1.1.0', [...THREE_MODS, { slug: 'epsilon', text: 'eps', extra: true }]);
    const plan = await planInstall(
      rig.env(),
      rig.request('other', { gameDir: game, extras: null }),
    );
    expect(plan.extras).toEqual(['gamma']);
    expect(plan.questions.extras.map((c) => c.mod.slug)).toEqual(['epsilon']);
  });

  it('fetches only what is missing or damaged', async () => {
    const rig = await Rig.make();
    const game = join(rig.root, 'prism-instance');
    await rig.install(rig.request('other', { gameDir: game }));
    await writeFile(join(game, 'mods', 'beta.jar'), 'damaged!');
    await rm(join(game, 'mods', 'alpha.jar'));
    const before = rig.web.requests.length;

    const { plan, result } = await rig.install(
      rig.request('other', { gameDir: game, extras: null }),
    );
    expect(plan.kind).toBe('repair');
    expect(plan.mods.toGet.map((m) => m.slug)).toEqual(['alpha', 'beta']);
    expect(result.kind).toBe('repair');
    expect(result.moved).toEqual(['beta.jar']);
    expect(await readFile(join(game, 'mods', 'alpha.jar'), 'utf8')).toBe('alpha v1');
    expect(await readFile(join(game, 'mods', 'beta.jar'), 'utf8')).toBe('beta v1');
    expect(rig.web.requests.length - before).toBe(2);
    expect(result.updatedLauncher).toBe(false);
  });
});

/** Iris as an extra, with a mod and a shader pack that come with it, and TaCZ with a gun pack. */
const WITH_PACKS: TestMod[] = [
  { slug: 'alpha', text: 'alpha v1' },
  { slug: 'iris', text: 'iris v1', extra: true, side: 'client' },
  { slug: 'colorwheel', text: 'colorwheel v1', requires: ['iris'], side: 'client' },
  { slug: 'looks', text: 'looks v1', type: 'shaderpack', requires: ['iris'], side: 'client' },
  { slug: 'tacz', text: 'tacz v1' },
  { slug: 'guns', text: 'guns v1', type: 'gunpack', requires: ['tacz'] },
];

describe('shader packs, gun packs and what comes with an extra', () => {
  it('go in their folders with the extra they come with, and leave with it', async () => {
    const rig = await Rig.make(makePack('1.0.0', WITH_PACKS));
    await rig.write(rig.profilesFile, '{"profiles":{}}');
    // The player's own shader pack and gun pack, and TaCZ's own folder, are never touched.
    await rig.write(join(rig.game, 'shaderpacks', 'mine.zip'), 'my shaders');
    await rig.write(join(rig.game, 'tacz', 'my-guns.zip'), 'my guns');
    await rig.write(join(rig.game, 'tacz', 'tacz_default_gun', 'gunpack.meta.json'), '{}');

    // Without Iris: the gun pack, and nothing that comes with Iris.
    const first = await rig.install(rig.request('official', { extras: [] }));
    expect(first.result.added).toEqual(['alpha.jar', 'tacz.jar', 'tacz/guns.zip']);
    expect(await list(rig.mods)).toEqual(['alpha.jar', 'tacz.jar']);
    expect(await list(join(rig.game, 'tacz'))).toEqual([
      'guns.zip',
      'my-guns.zip',
      'tacz_default_gun',
    ]);
    expect(await list(join(rig.game, 'shaderpacks'))).toEqual(['mine.zip']);
    expect(first.result.check).toMatchObject({ intact: 3, missing: [], changed: [], extra: [] });
    const state = await readInstallerState(rig.game);
    expect(state?.installed).toEqual(['alpha.jar', 'tacz.jar']);
    expect(state?.installedPacks).toEqual({ tacz: ['guns.zip'] });

    // With Iris: Colorwheel and the shader pack come too.
    rig.now = new Date(2026, 11, 6, 9, 0, 0);
    const on = await rig.install(rig.request('official', { extras: ['iris'] }));
    expect(on.plan.kind).toBe('repair');
    expect(on.result.added).toEqual(['iris.jar', 'colorwheel.jar', 'shaderpacks/looks.zip']);
    expect(on.result.alreadyRight).toBe(3);
    expect(await list(rig.mods)).toEqual(['alpha.jar', 'colorwheel.jar', 'iris.jar', 'tacz.jar']);
    expect(await list(join(rig.game, 'shaderpacks'))).toEqual(['looks.zip', 'mine.zip']);
    expect((await readInstallerState(rig.game))?.installedPacks).toEqual({
      shaderpacks: ['looks.zip'],
      tacz: ['guns.zip'],
    });
    expect(on.result.check).toMatchObject({ intact: 6, missing: [], changed: [] });

    // Iris off again: everything that came with it goes to the backup, the player's own shader pack stays.
    rig.now = new Date(2026, 11, 7, 9, 0, 0);
    const off = await rig.install(rig.request('official', { extras: [] }));
    expect(off.result.moved).toEqual(['colorwheel.jar', 'iris.jar', 'shaderpacks/looks.zip']);
    const backup = join(rig.game, 'backups', 'mods-2026-12-07_09-00-00');
    expect(off.result.movedTo).toBe(backup);
    expect(await list(backup)).toEqual(['colorwheel.jar', 'iris.jar', 'shaderpacks']);
    expect(await list(join(backup, 'shaderpacks'))).toEqual(['looks.zip']);
    expect(await list(join(rig.game, 'shaderpacks'))).toEqual(['mine.zip']);
    expect(await list(rig.mods)).toEqual(['alpha.jar', 'tacz.jar']);
    expect((await readInstallerState(rig.game))?.installedPacks).toEqual({ tacz: ['guns.zip'] });

    // And on once more: all three come back from the newest backup, without a download.
    rig.now = new Date(2026, 11, 8, 9, 0, 0);
    const before = rig.web.requests.length;
    const env = rig.env();
    const plan = await planInstall(env, rig.request('official', { extras: ['iris'] }));
    expect([...plan.reuse.keys()].sort()).toEqual([
      'colorwheel.jar',
      'iris.jar',
      join('shaderpacks', 'looks.zip'),
    ]);
    expect(plan.downloadBytes).toBe(0);
    await runInstall(env, plan);
    expect(rig.web.requests.length).toBe(before);
    expect(await readFile(join(rig.game, 'shaderpacks', 'looks.zip'), 'utf8')).toBe('looks v1');
    expect(await readFile(join(rig.game, 'tacz', 'my-guns.zip'), 'utf8')).toBe('my guns');
  });

  it('repair a damaged gun pack and move aside one a release drops', async () => {
    const rig = await Rig.make(makePack('1.0.0', WITH_PACKS));
    const game = join(rig.root, 'prism-instance');
    await rig.install(rig.request('other', { gameDir: game }));
    await writeFile(join(game, 'tacz', 'guns.zip'), 'damaged!');

    const repair = await rig.install(rig.request('other', { gameDir: game, extras: null }));
    expect(repair.plan.packs.find((p) => p.folder === 'tacz')?.toMove).toEqual(['guns.zip']);
    expect(repair.result.added).toEqual(['tacz/guns.zip']);
    expect(repair.result.moved).toEqual(['tacz/guns.zip']);
    expect(await readFile(join(game, 'tacz', 'guns.zip'), 'utf8')).toBe('guns v1');

    // 1.1.0 drops the gun pack: it goes to the backup, and the record forgets it.
    rig.pack = makePack(
      '1.1.0',
      WITH_PACKS.filter((m) => m.slug !== 'guns'),
    );
    rig.now = new Date(2026, 11, 6, 9, 0, 0);
    const update = await rig.install(rig.request('other', { gameDir: game, extras: null }));
    expect(update.result.moved).toEqual(['tacz/guns.zip']);
    expect(await list(join(game, 'tacz'))).toEqual([]);
    expect((await readInstallerState(game))?.installedPacks).toEqual({});
  });
});

describe('an install that stops', () => {
  it('changes nothing when a download fails', async () => {
    const rig = await Rig.make();
    rig.failing = (url) => url.includes('beta');
    await rig.write(rig.profilesFile, '{"profiles":{}}');
    await rig.write(join(rig.mods, 'old.jar'), 'x');
    const error = await failure(rig.install(rig.request('official')));
    expect(error.problem).toBe('offline');
    expect(await list(rig.mods)).toEqual(['old.jar']);
    expect(await readFile(rig.profilesFile, 'utf8')).toBe('{"profiles":{}}');
    expect(await exists(join(rig.game, STAGING_FOLDER))).toBe(false);
    expect(await readInstallerState(rig.game)).toBeNull();
  });

  it("puts the launcher back and leaves the mods when NeoForge's installer fails", async () => {
    const rig = await Rig.make();
    rig.neoForgeWorks = false;
    await rig.write(rig.profilesFile, '{"profiles":{}}');
    const error = await failure(rig.install(rig.request('official')));
    expect(error.problem).toBe('neoforge');
    expect(error.neoForge?.lastLines).toEqual(['it failed']);
    const profiles = (JSON.parse(await readFile(rig.profilesFile, 'utf8')) as { profiles: object })
      .profiles;
    expect(profiles).toEqual({});
    expect(await list(rig.mods)).toEqual([]);
  });

  it('does nothing while the game or a launcher is open', async () => {
    const rig = await Rig.make();
    await mkdir(rig.minecraft, { recursive: true });
    rig.processes = { 100: { comm: 'sklauncher' } };
    const error = await failure(rig.install(rig.request('sklauncher')));
    expect(error.problem).toBe('launcher-open');
    expect(error.launchers).toEqual(['sklauncher']);
    expect(rig.web.requests).toEqual([]);
    expect(await exists(rig.profilesFile)).toBe(false);

    const game = join(rig.root, 'instance');
    await rig.write(join(game, 'logs', 'latest.log'), 'running');
    rig.processes = {
      100: { comm: 'java', files: [await realpath(join(game, 'logs', 'latest.log'))] },
    };
    expect((await failure(rig.install(rig.request('other', { gameDir: game })))).problem).toBe(
      'game-running',
    );
  });

  it('stops before anything changes without Java, unless the player agreed to download it', async () => {
    const rig = await Rig.make();
    rig.java = null;
    await rig.write(rig.profilesFile, '{"profiles":{}}');
    const env = rig.env();
    const plan = await planInstall(env, rig.request('official'));
    expect(plan.questions.downloadJava).toBe(true);
    expect((await failure(runInstall(env, plan))).problem).toBe('no-java');
    expect(await exists(rig.mods)).toBe(false);
    expect(rig.web.requests).toEqual([]);
    expect(await readFile(rig.profilesFile, 'utf8')).toBe('{"profiles":{}}');

    const result = await runInstall(env, plan, { downloadJava: true });
    expect(result.downloadedJava).toBe(true);
    expect(rig.javaDownloads).toBe(1);
  });

  it('catches too little space first', async () => {
    const rig = await Rig.make();
    rig.free = 1000;
    const game = join(rig.root, 'x');
    const env = rig.env();
    const plan = await planInstall(env, rig.request('other', { gameDir: game }));
    expect(plan.problems.map((p) => p.problem)).toEqual(['not-enough-space']);
    const error = await failure(runInstall(env, plan));
    expect(error.problem).toBe('not-enough-space');
    expect(error.space?.freeBytes).toBe(1000);
    expect(rig.web.requests).toEqual([]);
  });

  it('changes nothing when stopped', async () => {
    const rig = await Rig.make();
    const game = join(rig.root, 'inst');
    const env = rig.env();
    const plan = await planInstall(env, rig.request('other', { gameDir: game }));
    const stop = new AbortController();
    stop.abort();
    expect((await failure(runInstall(env, plan, {}, () => undefined, stop.signal))).problem).toBe(
      'cancelled',
    );
    expect(await exists(join(game, 'mods'))).toBe(false);
    expect(await readInstallerState(game)).toBeNull();
  });

  it('refuses an extra that needs a mod that is not chosen', async () => {
    const rig = await Rig.make(
      makePack('1.0.0', [
        { slug: 'alpha', text: 'a' },
        { slug: 'iris', text: 'i', extra: true, requires: ['sodium'] },
      ]),
    );
    const env = rig.env();
    const game = join(rig.root, 'i');
    const plan = await planInstall(env, rig.request('other', { gameDir: game, extras: ['iris'] }));
    expect(plan.problems).toEqual([
      { problem: 'missing-requirement', missing: [{ mod: 'IRIS', needs: 'sodium' }] },
    ]);
    const error = await failure(runInstall(env, plan));
    expect(error.problem).toBe('missing-requirement');
    expect(rig.web.requests).toEqual([]);
  });
});

describe('install errors', () => {
  it('turn the errors of each step into problems the screens explain', () => {
    const disk = Object.assign(new Error('no space'), { code: 'ENOSPC', path: '/x' });
    expect(asInstallError(disk)).toMatchObject({ problem: 'disk-full', path: '/x' });
    expect(asInstallError(new HttpError('damaged', 'x'))).toMatchObject({ problem: 'damaged' });
    expect(asInstallError(new HttpError('cancelled', 'x'))).toMatchObject({ problem: 'cancelled' });
    const bug = new TypeError('a bug');
    expect(asInstallError(bug)).toBe(bug);
  });
});
