// App releases on GitHub. They are tagged "app-vX.Y.Z" in the pack's repository, are never GitHub's "latest" (the
// server's updaters read that for the pack), and carry one file per system plus SHA256SUMS. The file names are set
// in electron-builder.yml.
import { isObject, stringOrNull } from '../files.ts';
import { isNewer, parseVersion } from '../versions.ts';
import { REPOSITORY } from '../../shared/app.ts';
import type { Platform } from '../../shared/types.ts';

export const APP_TAG = /^app-v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;

export const CHECKSUMS_FILE = 'SHA256SUMS';

export interface AppReleaseFile {
  name: string;
  url: string;
  size: number;
}

export interface AppRelease {
  version: string;
  /** The release's page on GitHub. */
  page: string;
  files: AppReleaseFile[];
}

/**
 * The file a computer updates from: the Windows setup, the Mac app zipped (the .dmg is for the first install) or
 * the Linux AppImage. null where there is no build.
 */
export function updateFileName(platform: Platform, arch: string): string | null {
  switch (platform) {
    case 'windows':
      return 'CosmioCraft-Setup.exe';
    case 'mac':
      return arch === 'arm64' ? 'CosmioCraft-mac-arm64.zip' : 'CosmioCraft-mac-x64.zip';
    case 'linux':
      return arch === 'x64' ? 'CosmioCraft-linux-x86_64.AppImage' : null;
  }
}

/**
 * The newest app release newer than `current`, or null. Drafts are skipped. Versions before 1.0 are released as
 * pre-releases, so a pre-release counts when its version starts with 0, or when this copy is a pre-release itself.
 */
export function findNewestAppRelease(list: unknown, current: string): AppRelease | null {
  if (!Array.isArray(list)) return null;
  let best: AppRelease | null = null;
  for (const entry of list) {
    const version = appVersionFor(entry, current);
    if (version === null || !isObject(entry) || !isNewer(version, current)) continue;
    if (best !== null && !isNewer(version, best.version)) continue;
    best = {
      version,
      page:
        stringOrNull(entry.html_url) ??
        `https://github.com/${REPOSITORY}/releases/tag/app-v${version}`,
      files: releaseFiles(entry.assets),
    };
  }
  return best;
}

/**
 * Whether the list holds an app release this copy takes updates from, newer or not. GitHub lists releases newest
 * first and the pack's and the mods' releases share the list, so the list is read on until this is true.
 */
export function hasAppRelease(list: readonly unknown[], current: string): boolean {
  return list.some((entry) => appVersionFor(entry, current) !== null);
}

/** The version of an entry of GitHub's list when it is an app release this copy takes updates from, or null. */
function appVersionFor(entry: unknown, current: string): string | null {
  if (!isObject(entry) || entry.draft === true) return null;
  const version = APP_TAG.exec(stringOrNull(entry.tag_name) ?? '')?.[1];
  if (version === undefined) return null;
  const onPreRelease = current.includes('-');
  if (entry.prerelease === true && !onPreRelease && parseVersion(version)?.[0] !== 0) return null;
  return version;
}

function releaseFiles(assets: unknown): AppReleaseFile[] {
  if (!Array.isArray(assets)) return [];
  const files: AppReleaseFile[] = [];
  for (const asset of assets) {
    if (!isObject(asset)) continue;
    const name = stringOrNull(asset.name);
    const url = stringOrNull(asset.browser_download_url);
    const size = asset.size;
    if (name === null || url === null || typeof size !== 'number' || size <= 0) continue;
    files.push({ name, url, size });
  }
  return files;
}

/** SHA256SUMS as file name to lowercase hex. Lines are "<hash>  <name>" (or "<hash> *<name>"). */
export function parseChecksums(text: string): Map<string, string> {
  const sums = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = /^([0-9a-fA-F]{64}) [ *](.+)$/.exec(line.trim());
    if (match?.[1] !== undefined && match[2] !== undefined) {
      sums.set(match[2].trim(), match[1].toLowerCase());
    }
  }
  return sums;
}
