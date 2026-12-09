// Where the pack's data comes from: the newest pack release on GitHub, its zip checked against the release's
// SHA256SUMS. The data is kept in a cache folder per version, so the app still knows the pack when GitHub can't be
// reached.
import { mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { ArchiveError } from '../archive/common.ts';
import { readZip } from '../archive/zip.ts';
import { writeFileAtomic } from '../files.ts';
import { HttpError, type DownloadOptions, type Http } from '../http.ts';
import type { Log } from '../log.ts';
import { compareVersions } from '../versions.ts';
import {
  isSafeFileName,
  packDataFromZip,
  PackDataError,
  readPackData,
  savePackData,
  type PackData,
} from './data.ts';
import {
  findNewestPackRelease,
  PACK_TAG,
  parseReleaseNotes,
  RELEASE_LIST_URL,
  releasePage,
} from './releases.ts';
import { PACK_NAME, REPOSITORY } from '../../shared/app.ts';
import type { Release } from '../../shared/types.ts';

/** A pack release on GitHub, with the checksum its zip must match. */
export interface PackReleaseRef {
  version: string;
  /** "v" and the version. */
  tag: string;
  /** "CosmioCraft-<version>.zip". */
  zipName: string;
  zipUrl: string;
  /** Lowercase hex, from the release's SHA256SUMS. */
  zipSha256: string;
  /** The release's page on GitHub. */
  page: string;
  /** The release notes as Markdown, when known. */
  notes: string | null;
}

/** Why the data isn't the newest release's: see loadLatest. */
export type LatestPackProblem =
  'offline' | 'no-release' | 'needs-newer-app' | 'bad-release' | 'disk';

export interface LatestPack {
  /** The newest pack data the app can use, or null when there is none at all. */
  data: PackData | null;
  /** The newest pack release, or null when GitHub couldn't tell. */
  release: PackReleaseRef | null;
  /** null when `data` is the newest release's; otherwise why not, and `data` is the newest cached copy. */
  problem: LatestPackProblem | null;
  /** For 'needs-newer-app': the oldest app version that reads the newest release, if it says. */
  appMin: string | null;
}

export interface LoadOptions {
  signal?: AbortSignal;
  /** Called as the zip arrives, with the bytes so far and the total when known. */
  onProgress?: (received: number, total: number | null) => void;
}

export interface PackSource {
  /**
   * The newest pack release and its zip's checksum. Throws HttpError, or PackDataError ('no-release',
   * 'no-checksum', 'bad-data').
   */
  findLatest(): Promise<PackReleaseRef>;
  /** A given pack version, for example to reinstall the one the player has. */
  findVersion(version: string): Promise<PackReleaseRef>;
  /**
   * The release's data: from the cache when a complete copy of that same zip is there, otherwise downloaded,
   * checked and kept in the cache. Throws HttpError or PackDataError ('needs-newer-app' among others).
   */
  load(release: PackReleaseRef, options?: LoadOptions): Promise<PackData>;
  /** The newest complete copy in the cache that this app can read, for when GitHub can't be reached. */
  loadNewestCached(): Promise<PackData | null>;
  /** The newest release's data; when that fails, the newest cached data and the reason. */
  loadLatest(options?: LoadOptions): Promise<LatestPack>;
}

export interface PackSourceOptions {
  http: Http;
  /** The app's cache folder for pack data; each version gets a folder in it. */
  cacheDir: string;
  /** The app's own version, to refuse releases made for a newer app. */
  appVersion: string;
  log?: Log;
}

/** Written last, holding the zip's SHA-256: a version folder without it is incomplete. */
const COMPLETE_MARKER = 'zip.sha256';
/** A pack zip holds a few small files; this is room to spare. */
const MAX_ZIP_BYTES = 64 * 1024 * 1024;

/**
 * Reads a SHA256SUMS file ("<64 hex>  <name>" per line, as sha256sum writes it): lowercase file name to lowercase
 * hash. Lines that don't fit are skipped; a name listed twice keeps its first hash.
 */
export function parseSha256Sums(text: string): Map<string, string> {
  const sums = new Map<string, string>();
  for (const raw of text.split('\n')) {
    const match = /^([0-9a-fA-F]{64})\s+\*?(.+)$/.exec(raw.replace(/[\r \t]+$/, ''));
    const hash = match?.[1];
    const name = match?.[2]?.trim().toLowerCase();
    if (hash === undefined || name === undefined || name === '' || sums.has(name)) continue;
    sums.set(name, hash.toLowerCase());
  }
  return sums;
}

/** The release as the screens show it. */
export function toRelease(release: PackReleaseRef): Release {
  return {
    version: release.version,
    page: release.page,
    ...parseReleaseNotes(release.notes ?? ''),
  };
}

export function createPackSource({
  http,
  cacheDir,
  appVersion,
  log,
}: PackSourceOptions): PackSource {
  async function resolveRelease(
    version: string,
    page: string | null,
    notes: string | null,
  ): Promise<PackReleaseRef> {
    const tag = `v${version}`;
    const base = `https://github.com/${REPOSITORY}/releases/download/${tag}/`;
    const sums = parseSha256Sums(await http.getText(`${base}SHA256SUMS`, { maxBytes: 64 * 1024 }));
    const zipName = `${PACK_NAME}-${version}.zip`;
    const zipSha256 = sums.get(zipName.toLowerCase());
    if (zipSha256 === undefined) {
      throw new PackDataError('no-checksum', `SHA256SUMS: has no line for ${zipName}`, {
        file: 'SHA256SUMS',
      });
    }
    return {
      version,
      tag,
      zipName,
      zipUrl: base + encodeURIComponent(zipName),
      zipSha256,
      page: page ?? releasePage(version),
      notes,
    };
  }

  async function findLatest(): Promise<PackReleaseRef> {
    const text = await http.getText(RELEASE_LIST_URL, {
      accept: 'application/vnd.github+json',
      maxBytes: 8 * 1024 * 1024,
    });
    let list: unknown;
    try {
      list = JSON.parse(text);
    } catch (error) {
      throw new PackDataError('bad-data', "GitHub's release list isn't JSON", { cause: error });
    }
    if (!Array.isArray(list))
      throw new PackDataError('bad-data', "GitHub's release list is not a list");
    const newest = findNewestPackRelease(list);
    if (newest === null) throw new PackDataError('no-release', 'GitHub has no pack release yet');
    return await resolveRelease(newest.version, newest.page, newest.notes);
  }

  async function findVersion(version: string): Promise<PackReleaseRef> {
    const match = PACK_TAG.exec(`v${version.replace(/^[vV]+/, '')}`);
    const plain = match?.[1];
    if (plain === undefined) throw new RangeError(`Not a pack version: ${version}`);
    return await resolveRelease(plain, null, null);
  }

  /** The data in a version folder, or null if it is incomplete, from another zip, or can't be read. */
  async function tryCached(folder: string, zipSha256: string | null): Promise<PackData | null> {
    let marker: string;
    try {
      marker = await readFile(join(folder, COMPLETE_MARKER), 'utf8');
    } catch {
      return null;
    }
    if (zipSha256 !== null && marker.trim().toLowerCase() !== zipSha256.toLowerCase()) return null;
    try {
      return await readPackData(folder, appVersion);
    } catch (error) {
      if (!(error instanceof PackDataError)) throw error;
      log?.warn(`The cached pack data in ${folder} can't be used`, error);
      return null;
    }
  }

  async function loadOnce(release: PackReleaseRef, options: LoadOptions): Promise<PackData> {
    // The version names a folder, so it must be a plain name.
    if (!PACK_TAG.test(`v${release.version}`) || !isSafeFileName(release.version)) {
      throw new PackDataError('bad-data', `Not a pack version: ${release.version}`);
    }
    const folder = join(cacheDir, release.version);
    const cached = await tryCached(folder, release.zipSha256);
    if (cached !== null && cached.quests !== null) return cached;
    // A cache an older app made has no quest chapters: the release is read again for them, and the cached copy
    // still serves if it can't be.
    if (cached !== null) {
      try {
        return await download(release, folder, options, true);
      } catch (error) {
        log?.warn(`Pack ${release.version}'s quest chapters couldn't be read`, error);
        return cached;
      }
    }
    return await download(release, folder, options, false);
  }

  /** `complete`: the folder already holds this zip's files, which stay usable if the download fails. */
  async function download(
    release: PackReleaseRef,
    folder: string,
    options: LoadOptions,
    complete: boolean,
  ): Promise<PackData> {
    const marker = join(folder, COMPLETE_MARKER);
    const zipFile = join(folder, release.zipName);
    try {
      await mkdir(folder, { recursive: true });
      if (!complete) await rm(marker, { force: true });
    } catch (error) {
      throw new PackDataError('disk', `Can't use the cache folder ${folder}`, { cause: error });
    }
    try {
      const download: DownloadOptions = {
        hash: { algorithm: 'sha256', hex: release.zipSha256 },
        maxBytes: MAX_ZIP_BYTES,
        ...options,
      };
      await http.download(release.zipUrl, zipFile, download);
      let bytes: Uint8Array;
      try {
        bytes = await readFile(zipFile);
      } catch (error) {
        throw new PackDataError('disk', `Can't read ${zipFile}`, { cause: error });
      }
      let data: PackData;
      try {
        data = packDataFromZip(readZip(bytes), appVersion);
      } catch (error) {
        if (!(error instanceof ArchiveError)) throw error;
        throw new PackDataError('bad-data', `${release.zipName}: ${error.message}`, {
          file: release.zipName,
          cause: error,
        });
      }
      if (data.release.version.toLowerCase() !== release.version.toLowerCase()) {
        throw new PackDataError(
          'wrong-version',
          `release.json: says version ${data.release.version}, but the release is ${release.version}`,
          { file: 'release.json' },
        );
      }
      // The cache only saves a download next time, so a copy that can't be kept doesn't stop anything.
      try {
        await savePackData(data, folder);
        await writeFileAtomic(marker, `${release.zipSha256}\n`);
        log?.info(`Pack ${release.version} data saved to the cache.`);
      } catch (error) {
        log?.warn(`Couldn't keep pack ${release.version} data in the cache`, error);
      }
      return data;
    } finally {
      await rm(zipFile, { force: true }).catch(() => undefined);
    }
  }

  // One load per version at a time: two would write the same files. A second caller shares the first one's
  // download, progress and cancelling included.
  const loading = new Map<string, Promise<PackData>>();
  function load(release: PackReleaseRef, options: LoadOptions = {}): Promise<PackData> {
    const key = release.version.toLowerCase();
    const running = loading.get(key);
    if (running !== undefined) return running;
    const started = loadOnce(release, options).finally(() => loading.delete(key));
    loading.set(key, started);
    return started;
  }

  async function loadNewestCached(): Promise<PackData | null> {
    let names: string[];
    try {
      names = await readdir(cacheDir);
    } catch {
      return null;
    }
    const versions = names
      .filter((name) => PACK_TAG.test(`v${name}`))
      .sort((a, b) => compareVersions(b, a));
    for (const version of versions) {
      const data = await tryCached(join(cacheDir, version), null);
      if (data !== null) return data;
    }
    return null;
  }

  async function loadLatest(options: LoadOptions = {}): Promise<LatestPack> {
    let release: PackReleaseRef | null = null;
    try {
      release = await findLatest();
      return { data: await load(release, options), release, problem: null, appMin: null };
    } catch (error) {
      const problem = latestProblem(error);
      log?.warn("Couldn't get the newest pack data", error);
      return {
        data: await loadNewestCached(),
        release,
        problem,
        appMin: error instanceof PackDataError ? error.appMin : null,
      };
    }
  }

  return { findLatest, findVersion, load, loadNewestCached, loadLatest };
}

/** What a failed load means for the player. Stopping, and errors that are bugs, are thrown on. */
function latestProblem(error: unknown): LatestPackProblem {
  if (error instanceof HttpError) {
    if (error.problem === 'cancelled') throw error;
    return error.problem === 'disk' ? 'disk' : 'offline';
  }
  if (error instanceof PackDataError) {
    switch (error.problem) {
      case 'needs-newer-app':
      case 'no-release':
      case 'disk':
        return error.problem;
      default:
        return 'bad-release';
    }
  }
  throw error;
}
