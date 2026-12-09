// Pack releases on GitHub. App releases ("app-v...") live in the same repository, so the release list is read
// rather than GitHub's "latest".
import { isObject, stringOrNull } from '../files.ts';
import type { Http } from '../http.ts';
import { compareVersions } from '../versions.ts';
import { REPOSITORY } from '../../shared/app.ts';
import type { Release } from '../../shared/types.ts';

/** Pack tags are "v1.2.3" or "v1.2.3-beta.1"; the version is the part after the "v". */
export const PACK_TAG = /^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;

export const RELEASE_LIST_URL = `https://api.github.com/repos/${REPOSITORY}/releases?per_page=50`;

/** The newest pack release on GitHub, or null if there is none. Throws HttpError when GitHub can't be reached. */
export async function fetchLatestPackRelease(http: Http): Promise<Release | null> {
  const text = await http.getText(RELEASE_LIST_URL, { accept: 'application/vnd.github+json' });
  let list: unknown;
  try {
    list = JSON.parse(text);
  } catch {
    return null;
  }
  return pickLatestPackRelease(list);
}

/** The newest published pack release in GitHub's release list. Drafts and pre-releases are skipped. */
export function pickLatestPackRelease(list: unknown): Release | null {
  const newest = findNewestPackRelease(list);
  if (newest === null) return null;
  return { version: newest.version, page: newest.page, ...parseReleaseNotes(newest.notes) };
}

/** A pack release in GitHub's release list, with its notes as Markdown. */
export interface PackReleaseEntry {
  version: string;
  /** The release's page on GitHub. */
  page: string;
  /** The release notes: the release's section of CHANGELOG.md, or "". */
  notes: string;
}

/** The newest published pack release in GitHub's release list, before its notes are read. */
export function findNewestPackRelease(list: unknown): PackReleaseEntry | null {
  if (!Array.isArray(list)) return null;
  let best: PackReleaseEntry | null = null;
  for (const entry of list) {
    if (!isObject(entry) || entry.draft === true || entry.prerelease === true) continue;
    const match = PACK_TAG.exec(stringOrNull(entry.tag_name) ?? '');
    const version = match?.[1];
    if (version === undefined) continue;
    if (best !== null && compareVersions(version, best.version) <= 0) continue;
    best = {
      version,
      page: stringOrNull(entry.html_url) ?? releasePage(version),
      notes: stringOrNull(entry.body) ?? '',
    };
  }
  return best;
}

/** The newest published pack release older than `version`, or null when there is none. */
export function findPackReleaseBefore(list: unknown, version: string): string | null {
  if (!Array.isArray(list)) return null;
  let best: string | null = null;
  for (const entry of list) {
    if (!isObject(entry) || entry.draft === true || entry.prerelease === true) continue;
    const found = PACK_TAG.exec(stringOrNull(entry.tag_name) ?? '')?.[1];
    if (found === undefined || compareVersions(found, version) >= 0) continue;
    if (best === null || compareVersions(found, best) > 0) best = found;
  }
  return best;
}

/** The pack release before `version`, from GitHub's list. Throws HttpError when GitHub can't be reached. */
export async function fetchPackReleaseBefore(http: Http, version: string): Promise<string | null> {
  const text = await http.getText(RELEASE_LIST_URL, { accept: 'application/vnd.github+json' });
  try {
    return findPackReleaseBefore(JSON.parse(text), version);
  } catch {
    return null;
  }
}

/** The GitHub page of a pack version's release. */
export function releasePage(version: string): string {
  return `https://github.com/${REPOSITORY}/releases/tag/v${version}`;
}

/**
 * The parts of a release's notes that players read: the opening paragraph and the "For players" list. The notes
 * are the release's section of CHANGELOG.md. Without a "For players" heading, every list item counts.
 */
export function parseReleaseNotes(markdown: string): { summary: string; forPlayers: string[] } {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');

  const summaryLines: string[] = [];
  for (const line of lines) {
    if (line.trim() === '') {
      if (summaryLines.length > 0) break;
      continue;
    }
    if (/^\s*(?:[-*]\s|#)/.test(line)) break;
    summaryLines.push(line.trim());
  }

  const hasPlayerSection = lines.some((l) => /^###\s+For players\s*$/i.test(l));
  const items: string[] = [];
  let inSection = !hasPlayerSection;
  for (const line of lines) {
    if (/^#{1,6}\s/.test(line)) {
      inSection = !hasPlayerSection || /^###\s+For players\s*$/i.test(line);
      continue;
    }
    if (!inSection) continue;
    const item = /^[-*]\s+(.*)$/.exec(line);
    if (item !== null) items.push(item[1] ?? '');
    else if (/^\s{2,}\S/.test(line) && items.length > 0)
      items.push(`${items.pop() ?? ''} ${line.trim()}`);
  }

  return { summary: plainText(summaryLines.join(' ')), forPlayers: items.map(plainText) };
}

/** Markdown links, code and emphasis as plain text. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(^|\W)[*_]([^*_]+)[*_](?=\W|$)/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}
