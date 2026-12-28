// The made-up computer behind `npm run pages`: a home folder in the system's temporary folder, a web that holds
// made-up pack releases, and stand-ins for what Electron and the system give the app. The core that runs on it is
// the real one (src/core/service.ts), so a screen shows what the app shows for these files, and what a screen
// changes is changed in the scratch folder. Nothing here reads the player's own folders or reaches the internet.
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readZip } from '../../src/core/archive/zip.ts';
import { defaultMinecraftDir, packInstanceDir, userDirs } from '../../src/core/game/folders.ts';
import type { DiskLook, LauncherPlaces } from '../../src/core/game/open-launcher.ts';
import type { SystemProbe } from '../../src/core/game/running.ts';
import { HttpError, type DownloadOptions, type Http } from '../../src/core/http.ts';
import type { InstallEnv } from '../../src/core/install/installer.ts';
import { neoForgeClientJar, neoForgeVersionJson } from '../../src/core/install/neoforge.ts';
import {
  PackDataError,
  packDataFromTexts,
  packDataFromZip,
  readPackData,
  type PackData,
} from '../../src/core/pack/data.ts';
import { releasePage } from '../../src/core/pack/releases.ts';
import type { PackReleaseRef, PackSource } from '../../src/core/pack/source.ts';
import type { PerfSystem } from '../../src/core/perf/sampler.ts';
import { createService } from '../../src/core/service.ts';
import { SettingsStore } from '../../src/core/settings.ts';
import { compareVersions } from '../../src/core/versions.ts';
import { PACK_NAME } from '../../src/shared/app.ts';
import type { EventName, Events, Handlers } from '../../src/shared/ipc.ts';
import type { Language, Platform, ServerStatus } from '../../src/shared/types.ts';

const APP = fileURLToPath(new URL('../..', import.meta.url));
const REPOSITORY = join(APP, '..');
const GB = 1024 ** 3;

/** The files are real, so the folders follow this computer's rules. */
export const PLATFORM: Platform =
  process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

/** The two pack versions of the made-up web: the repository's pack now, and one made from it to update from. */
export const CURRENT = '1.6.3';
export const OLDER = '1.6.2';

/** The made-up releases: each version's data, its notes, and what every pinned address answers with. */
export interface SamplePacks {
  versions: ReadonlyMap<string, PackData>;
  notes: ReadonlyMap<string, string>;
  /** By address: a few bytes in place of each mod file, with the checksum the release pins. */
  files: ReadonlyMap<string, Buffer>;
  /** Where the pack's data came from, to say when the pages start. */
  from: string;
}

interface RawMod {
  slug?: unknown;
  version?: unknown;
  filename?: unknown;
  url?: unknown;
  sha512?: unknown;
  size?: unknown;
  status?: unknown;
  requires?: unknown;
}

/**
 * The repository's pack as a release: the zip `python tools/build-release.py` leaves in dist/, which has the mods'
 * pages and the quest chapters; without one, or when `small` asks for it, the small sample release of
 * tools/release-samples.
 */
async function repositoryPack(
  appVersion: string,
  small: boolean,
): Promise<{ data: PackData; from: string }> {
  const dist = join(REPOSITORY, 'dist');
  const zips = small
    ? []
    : (await readdir(dist).catch(() => [])).filter(
        (name) => name.startsWith(`${PACK_NAME}-`) && name.endsWith('.zip'),
      );
  let newest: { file: string; at: number } | null = null;
  for (const name of zips) {
    const file = join(dist, name);
    const at = (await stat(file)).mtimeMs;
    if (newest === null || at > newest.at) newest = { file, at };
  }
  if (newest === null) {
    const folder = join(REPOSITORY, 'tools', 'release-samples', 'valid', 'pack');
    return {
      data: await readPackData(folder, appVersion),
      from: small
        ? 'tools/release-samples'
        : 'tools/release-samples (dist/ has no release zip: python tools/build-release.py makes one)',
    };
  }
  return {
    data: packDataFromZip(readZip(await readFile(newest.file)), appVersion),
    from: `dist/${newest.file.slice(dist.length + 1)}`,
  };
}

/** A version number one lower in its last part: "2.4.1" for "2.4.2". null when it has no such part. */
function versionBefore(version: string): string | null {
  const match = /^(.*?)(\d+)(\D*)$/.exec(version);
  if (match === null || Number(match[2]) === 0) return null;
  return `${match[1] ?? ''}${Number(match[2]) - 1}${match[3] ?? ''}`;
}

/**
 * A pack version on the made-up web: the given data under another version number, every pinned file a few bytes
 * of text with its own checksum and size, so that an install downloads, checks and places real files.
 */
function release(
  data: PackData,
  version: string,
  appVersion: string,
  files: Map<string, Buffer>,
  edit: (mods: RawMod[]) => RawMod[] = (mods) => mods,
): PackData {
  const releaseJson = JSON.parse(data.texts['release.json']) as Record<string, unknown>;
  const modsJson = JSON.parse(data.texts['mods.json']) as { mods: RawMod[] };
  const mods = edit(modsJson.mods).map((mod) => {
    if (typeof mod.url !== 'string' || typeof mod.sha512 !== 'string') return mod;
    const bytes = Buffer.from(`${String(mod.slug)} ${String(mod.version)}\n`);
    files.set(mod.url, bytes);
    return {
      ...mod,
      sha512: createHash('sha512').update(bytes).digest('hex'),
      size: bytes.length,
    };
  });
  return {
    ...packDataFromTexts(
      {
        ...data.texts,
        'release.json': JSON.stringify({ ...releaseJson, version }, null, 2),
        'mods.json': JSON.stringify({ ...modsJson, mods }, null, 2),
      },
      appVersion,
    ),
    quests: data.quests,
    crashRules: data.crashRules,
  };
}

/** The older version: without the newest two mods, and with three mods one version behind. */
function olderMods(mods: RawMod[]): RawMod[] {
  const needed = new Set(
    mods.flatMap((mod) => (Array.isArray(mod.requires) ? (mod.requires as unknown[]) : [])),
  );
  const included = mods.filter(
    (mod) => mod.status === 'included' && typeof mod.url === 'string' && !needed.has(mod.slug),
  );
  const dropped = new Set(included.slice(-2));
  const behind = new Map<RawMod, string>();
  for (const mod of included) {
    if (behind.size === 3) break;
    const before = typeof mod.version === 'string' ? versionBefore(mod.version) : null;
    if (before !== null && !dropped.has(mod)) behind.set(mod, before);
  }
  return mods
    .filter((mod) => !dropped.has(mod))
    .map((mod) => {
      const before = behind.get(mod);
      if (before === undefined || typeof mod.url !== 'string') return mod;
      // The older build is another file at another address, as a mod's versions are.
      const name = String(mod.filename);
      const filename = name.includes(String(mod.version))
        ? name.replace(String(mod.version), before)
        : `older-${name}`;
      const url = new URL(mod.url);
      url.pathname = [...url.pathname.split('/').slice(0, -1), encodeURIComponent(filename)].join(
        '/',
      );
      return { ...mod, version: before, filename, url: url.href };
    });
}

const NOTES: Readonly<Record<string, string>> = {
  [CURRENT]: [
    'Two more mods, three updates and a fix for the server list.',
    '',
    '### For Players',
    '',
    '- Two mods join the pack, each with a quest chapter of its own.',
    '- Three mods are updated to their newest versions.',
    "- The server's entry in the multiplayer list keeps its place after an update.",
    '',
    '### For Servers',
    '',
    '- The server files follow the same mod list.',
  ].join('\n'),
  [OLDER]: ['### For Players', '', '- The first release of the sample.'].join('\n'),
};

/**
 * Reads the repository's pack once and makes the web's two releases from it. `small` takes the small sample
 * release whatever dist/ holds, which is the same on every computer: the tests' choice.
 */
export async function loadSamplePacks(appVersion: string, small = false): Promise<SamplePacks> {
  const { data, from } = await repositoryPack(appVersion, small);
  const files = new Map<string, Buffer>();
  const versions = new Map([
    [CURRENT, release(data, CURRENT, appVersion, files)],
    [OLDER, release(data, OLDER, appVersion, files, olderMods)],
  ]);
  for (const pack of versions.values()) {
    files.set(pack.release.neoForge.installerUrl, Buffer.from('a stand-in for the installer\n'));
  }
  return { versions, notes: new Map(Object.entries(NOTES)), files, from };
}

/** What a state can change about the web and the server while the pages run. */
export interface World {
  /** false: GitHub and every download fail as without a connection. */
  online: boolean;
  /** The newest release GitHub lists. */
  newest: string;
  /** A pause before each downloaded file, so that an install can be watched. */
  fileDelayMs: number;
  /** What the server answers for the address in the settings. */
  server: (address: string) => ServerStatus;
}

export interface Computer {
  home: string;
  /** The pack's folder for the Minecraft Launcher, where the sample installs it. */
  gameDir: string;
  minecraftDir: string;
  /** Where the app keeps finished performance checks. */
  checksFolder: string;
  settings: SettingsStore;
  world: World;
  handlers: Handlers;
  /** Installs or updates to a pack version as the screens do, with the launcher's steps standing in. */
  install(version: string): Promise<void>;
  /** Hears what the core tells the screens without being asked. */
  listen(listener: Listener): () => void;
}

export type Listener = <E extends EventName>(event: E, payload: Events[E]) => void;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function ref(version: string, packs: SamplePacks): PackReleaseRef {
  return {
    version,
    tag: `v${version}`,
    zipName: `${PACK_NAME}-${version}.zip`,
    zipUrl: `https://github.com/CosmioBeans/cosmiocraft-modpack/releases/download/v${version}/${PACK_NAME}-${version}.zip`,
    zipSha256: createHash('sha256').update(version).digest('hex'),
    page: releasePage(version),
    notes: packs.notes.get(version) ?? '',
  };
}

function offline(): HttpError {
  return new HttpError('offline', 'The sample has no connection');
}

/** GitHub's releases, from the made-up web: the newest the state names, and every version up to it. */
function packSource(packs: SamplePacks, world: World, installed: () => string | null): PackSource {
  const known = (version: string) =>
    packs.versions.has(version) && compareVersions(version, world.newest) <= 0;
  const cached = () => {
    const version = installed();
    return version === null ? null : (packs.versions.get(version) ?? null);
  };
  const find = (version: string) => {
    if (!world.online) throw offline();
    if (!known(version)) throw new PackDataError('no-release', `No release ${version}`);
    return ref(version, packs);
  };
  const load = (version: string) => {
    const data = packs.versions.get(version);
    if (data === undefined) throw new PackDataError('no-release', `No release ${version}`);
    return data;
  };
  return {
    findLatest: async () => Promise.resolve(find(world.newest)),
    findVersion: async (version) => Promise.resolve(find(version)),
    load: async (release, options) => {
      const data = cached()?.release.version === release.version ? cached() : null;
      if (data !== null) return data;
      if (!world.online) throw offline();
      options?.onProgress?.(1, 1);
      return Promise.resolve(load(release.version));
    },
    loadNewestCached: async () => Promise.resolve(cached()),
    loadCached: async (version) =>
      Promise.resolve(cached()?.release.version === version ? cached() : null),
    loadLatest: async () => {
      if (!world.online) {
        return Promise.resolve({
          data: null,
          release: null,
          problem: 'offline',
          appMin: null,
          retryAt: null,
          cached: cached(),
        });
      }
      return Promise.resolve({
        data: load(world.newest),
        release: ref(world.newest, packs),
        problem: null,
        appMin: null,
        retryAt: null,
        cached: null,
      });
    },
  };
}

/** The web as the core asks it: GitHub's release list, the pinned files, and the log upload. */
function web(packs: SamplePacks, world: World): Http {
  const getText: Http['getText'] = async (url) => {
    if (!world.online) throw offline();
    if (!url.startsWith('https://api.github.com/')) {
      throw new HttpError('status', `The sample's web has no ${url}`, { status: 404 });
    }
    const page = Number(/&page=(\d+)$/.exec(url)?.[1] ?? 1);
    const list = [...packs.versions.keys()]
      .filter((version) => compareVersions(version, world.newest) <= 0)
      .map((version) => ({
        tag_name: `v${version}`,
        html_url: releasePage(version),
        body: packs.notes.get(version) ?? '',
        draft: false,
        prerelease: false,
      }));
    return Promise.resolve(JSON.stringify(page === 1 ? list : []));
  };
  return {
    getText,
    getBytes: () => Promise.reject(offline()),
    getTextIfChanged: async (url, options) => ({
      changed: true,
      text: await getText(url, options),
      etag: null,
    }),
    download: async (url: string, file: string, options: DownloadOptions) => {
      if (!world.online) throw offline();
      const bytes = packs.files.get(url);
      if (bytes === undefined) {
        throw new HttpError('status', `The sample's web has no ${url}`, { status: 404 });
      }
      if (world.fileDelayMs > 0) await pause(world.fileDelayMs);
      if (options.signal?.aborted === true) throw new HttpError('cancelled', 'Stopped');
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, bytes);
      options.onProgress?.(bytes.length, bytes.length);
    },
    postForm: () =>
      world.online
        ? Promise.resolve(JSON.stringify({ success: true, url: 'https://mclo.gs/sAmPle1' }))
        : Promise.reject(offline()),
  };
}

/** A computer on which no game or launcher runs. */
const probe: SystemProbe = {
  // The system's list of programs, read without trouble, has neither the game nor a launcher in it.
  run: () => Promise.resolve({ code: 0, stdout: '' }),
  proc: {
    readdir: () => Promise.resolve([]),
    readFile: () => Promise.reject(new Error('The sample has no programs')),
    readlink: () => Promise.reject(new Error('The sample has no programs')),
  },
  heldElsewhere: () => Promise.resolve(false),
  wait: () => Promise.resolve(),
  ownPid: 1,
  systemRoot: 'C:\\Windows',
};

/**
 * The same computer with the made-up Minecraft Launcher on it: where its program is on the disk, and a list of
 * programs that names it whenever `shows` says so, the way this system lists it (tasklist, ps or /proc).
 */
function launcherOn(home: string, shows: () => boolean) {
  const program =
    PLATFORM === 'windows'
      ? join(home, 'Program Files', 'Minecraft Launcher', 'MinecraftLauncher.exe')
      : PLATFORM === 'mac'
        ? '/Applications/Minecraft.app'
        : '/usr/bin/minecraft-launcher';
  const places: LauncherPlaces = {
    localAppData: null,
    programFiles: [join(home, 'Program Files')],
    systemRoot: probe.systemRoot,
    path: ['/usr/bin'],
  };
  const disk: DiskLook = {
    kind: (path) =>
      Promise.resolve(path !== program ? null : PLATFORM === 'mac' ? 'folder' : 'file'),
    files: () => Promise.resolve([]),
  };
  const withLauncher: SystemProbe = {
    ...probe,
    run: (file) => {
      const listed =
        file.endsWith('tasklist.exe') && shows()
          ? '"MinecraftLauncher.exe","600","Console","1","1 K"\r\n'
          : file === '/bin/ps' && shows()
            ? '  600 /Applications/Minecraft.app/Contents/MacOS/launcher\n'
            : '';
      return Promise.resolve({ code: 0, stdout: listed });
    },
    proc: {
      readdir: (path) => Promise.resolve(path === '/proc' && shows() ? ['600'] : []),
      readFile: () => Promise.resolve('minecraft-launc\n'),
      readlink: () => Promise.resolve(program),
    },
  };
  return { places, disk, probe: withLauncher };
}

/** A computer whose running programs can't be measured: a performance check finds no game. */
function perf(): PerfSystem {
  const nothing = () => Promise.reject(new Error('The sample measures nothing'));
  return {
    platform: PLATFORM,
    run: nothing,
    readFile: nothing,
    readdir: nothing,
    converse: () => ({ ask: () => Promise.resolve(null), close: () => undefined }),
    writeScript: nothing,
    memory: () => ({ total: 16 * GB, available: 9 * GB }),
    onBattery: () => false,
    clock: () => Date.now(),
    systemRoot: probe.systemRoot,
  };
}

const quiet = { info: () => undefined, warn: () => undefined };

export async function createComputer(
  home: string,
  packs: SamplePacks,
  options: { appVersion: string; language: Language | null },
): Promise<Computer> {
  const dirs = userDirs(PLATFORM, home, { APPDATA: join(home, 'AppData', 'Roaming') });
  const minecraftDir = defaultMinecraftDir(dirs);
  const gameDir = packInstanceDir(PLATFORM, minecraftDir);
  const app = join(home, 'app');
  const checksFolder = join(app, 'performance', 'checks');
  // The Minecraft Launcher has run once: its folder and its list of installations are there.
  await mkdir(minecraftDir, { recursive: true });
  await writeFile(join(minecraftDir, 'launcher_profiles.json'), JSON.stringify({ profiles: {} }));
  for (const folder of ['Desktop', 'Downloads', 'Documents']) await mkdir(join(home, folder));

  const settings = await SettingsStore.open(join(app, 'settings.json'));
  if (options.language !== null) await settings.update({ language: options.language });
  const world: World = {
    online: true,
    newest: CURRENT,
    fileDelayMs: 0,
    server: (address) => ({ state: 'offline', address, problem: 'no-answer' }),
  };
  const http = web(packs, world);
  const listeners = new Set<Listener>();
  // The made-up launcher is among the running programs for one look after Home's button starts it, which ends
  // the button's wait; after that the computer has no launcher open again, and installs go on as before.
  let launcherShows = false;
  const launcher = launcherOn(home, () => {
    const shows = launcherShows;
    launcherShows = false;
    return shows;
  });
  const trash = (path: string) => rm(path, { recursive: true, force: true });
  const java = join(app, 'java', 'jdk-21');
  const installEnv: InstallEnv = {
    http,
    log: quiet,
    probe,
    java: {
      folder: join(app, 'java'),
      // Java 21 is on the computer, so no install asks to download it.
      find: () =>
        Promise.resolve({
          home: java,
          exe: join(java, 'bin', 'java'),
          major: 21,
          source: 'system',
        }),
      download: () => Promise.reject(new Error('The sample downloads no Java')),
    },
    // NeoForge's installer needs Java and a minute: here it has run, and left the two files the app looks for.
    neoForge: async (job) => {
      if (world.fileDelayMs > 0) await pause(world.fileDelayMs * 20);
      for (const file of [
        neoForgeVersionJson(job.minecraftDir, job.version),
        neoForgeClientJar(job.minecraftDir, job.version),
      ]) {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, 'a stand-in for what the installer makes\n');
      }
      return { ok: true, exitCode: 0, timedOut: false, logFile: null, lastLines: [] };
    },
    cacheDir: join(app, 'cache'),
    computer: { totalMemoryBytes: 16 * GB, cpuCores: 8 },
    now: () => new Date(),
    freeBytes: () => Promise.resolve(120 * GB),
    trash,
  };
  const handlers = createService({
    appInfo: {
      version: options.appVersion,
      platform: PLATFORM,
      systemLanguage: 'en',
      settingsSetAside: null,
    },
    settings,
    http,
    log: quiet,
    packSource: packSource(packs, world, () => installedVersion),
    dirs,
    probe: launcher.probe,
    emit: (event, payload) => {
      for (const listener of listeners) listener(event, payload);
    },
    openLink: () => Promise.resolve(),
    showItem: () => undefined,
    openFolder: () => Promise.resolve(),
    openFile: () => Promise.resolve(),
    launcher: {
      places: launcher.places,
      disk: launcher.disk,
      startProgram: () => {
        launcherShows = true;
        return Promise.resolve();
      },
    },
    pictures: {
      // The picture itself: the sample's screenshots are small.
      thumbnail: async (path) =>
        `data:image/png;base64,${(await readFile(path)).toString('base64')}`,
      copy: () => Promise.resolve(true),
    },
    perf: perf(),
    checksFolder,
    installEnv,
    pickFolder: () => Promise.resolve(null),
    trash,
    places: {
      documents: join(home, 'Documents'),
      userFolders: [join(home, 'Downloads'), join(home, 'Desktop'), join(home, 'Documents')],
      temp: null,
      localAppData: null,
    },
    logFolder: join(app, 'logs'),
    reportFolders: { desktop: join(home, 'Desktop'), downloads: join(home, 'Downloads') },
    // A browser has no page to hand over: the print dialog counts as used, and the saved sheet is a few bytes.
    paper: {
      print: () => Promise.resolve(true),
      pdf: () => Promise.resolve(Buffer.from('%PDF-1.4\n% The key sheet of the sample pages.\n')),
    },
    computer: { totalMemoryBytes: 16 * GB, cpuCores: 8, system: 'Sample 1.0' },
    checkServer: (address) =>
      Promise.resolve(address === null ? { state: 'no-address' } : world.server(address)),
  });
  /** What the app's cache holds: the version installed last. */
  let installedVersion: string | null = null;

  return {
    home,
    gameDir,
    minecraftDir,
    checksFolder,
    settings,
    world,
    handlers,
    install: async (version) => {
      const newest = world.newest;
      world.newest = version;
      try {
        const preview = await handlers['install:prepare'](
          installedVersion === null
            ? { kind: 'install', launcher: 'official', gameDir: null, extras: [], version }
            : { kind: 'update', version },
        );
        if (!preview.ok)
          throw new Error(`The sample couldn't prepare ${version}: ${preview.problem}`);
        const done = await handlers['install:run']({ extras: [] });
        if (!done.ok) throw new Error(`The sample couldn't install ${version}: ${done.problem}`);
        installedVersion = version;
      } finally {
        world.newest = newest;
      }
    },
    listen: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
