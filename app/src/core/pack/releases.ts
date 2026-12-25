// Pack releases on GitHub. App releases ("app-v...") and the mods' releases ("<mod id>-...") live in the same
// repository, so the release list is read rather than GitHub's "latest", and read on past its first page when
// that page lacks the release looked for.
import { isObject, stringOrNull } from '../files.ts';
import type { Http } from '../http.ts';
import { compareVersions } from '../versions.ts';
import { REPOSITORY } from '../../shared/app.ts';
import type { Release, ReleaseChange } from '../../shared/types.ts';

/** Pack tags are "v1.2.3" or "v1.2.3-beta.1"; the version is the part after the "v". */
export const PACK_TAG = /^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;

/** Releases on one page of GitHub's list. */
const PER_PAGE = 50;

/** The first page of GitHub's release list, newest first. */
export const RELEASE_LIST_URL = `https://api.github.com/repos/${REPOSITORY}/releases?per_page=${PER_PAGE}`;

/** Pages read at most: the newest 300 releases of all three kinds. */
export const RELEASE_PAGES = 6;

/** The address of a page of GitHub's release list; page 1 is RELEASE_LIST_URL. */
export function releaseListPage(page: number): string {
  return page <= 1 ? RELEASE_LIST_URL : `${RELEASE_LIST_URL}&page=${page}`;
}

/** Whether an address is a page of GitHub's release list. */
export function isReleaseListPage(url: string): boolean {
  return url === RELEASE_LIST_URL || url.startsWith(`${RELEASE_LIST_URL}&page=`);
}

/** GitHub answered the release list with something that isn't a list of releases. */
export class ReleaseListError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ReleaseListError';
  }
}

/**
 * GitHub's release list, newest first: pages are read until `found` accepts the entries read so far, the list ends
 * or RELEASE_PAGES pages are read. Pack, app and mod releases share the list, so the release looked for can be
 * past the first page. Throws HttpError when GitHub can't be reached and ReleaseListError for an answer that isn't
 * a list.
 */
export async function readReleaseList(
  http: Http,
  found: (entries: readonly unknown[]) => boolean,
  options: { maxBytes?: number } = {},
): Promise<unknown[]> {
  const entries: unknown[] = [];
  for (let page = 1; page <= RELEASE_PAGES; page++) {
    const text = await http.getText(releaseListPage(page), {
      accept: 'application/vnd.github+json',
      ...(options.maxBytes === undefined ? {} : { maxBytes: options.maxBytes }),
    });
    let list: unknown;
    try {
      list = JSON.parse(text);
    } catch (error) {
      throw new ReleaseListError("GitHub's release list isn't JSON", { cause: error });
    }
    if (!Array.isArray(list)) throw new ReleaseListError("GitHub's release list is not a list");
    entries.push(...(list as unknown[]));
    if (list.length < PER_PAGE || found(entries)) break;
  }
  return entries;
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
  try {
    const list = await readReleaseList(
      http,
      (entries) => findPackReleaseBefore(entries, version) !== null,
    );
    return findPackReleaseBefore(list, version);
  } catch (error) {
    if (error instanceof ReleaseListError) return null;
    throw error;
  }
}

/** The GitHub page of a pack version's release. */
export function releasePage(version: string): string {
  return `https://github.com/${REPOSITORY}/releases/tag/v${version}`;
}

/**
 * The parts of a release's notes that players read: the opening paragraph and the "For Players" list. The notes
 * are the release's section of CHANGELOG.md. Without a "For Players" heading, every list item counts; releases up
 * to pack 1.8.1 write it "For players", so capitals don't count. A list under an item stays under it, one level
 * deep.
 */
export function parseReleaseNotes(markdown: string): {
  summary: string;
  forPlayers: ReleaseChange[];
} {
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
  const items: ReleaseChange[] = [];
  let inSection = !hasPlayerSection;
  for (const line of lines) {
    if (/^#{1,6}\s/.test(line)) {
      inSection = !hasPlayerSection || /^###\s+For players\s*$/i.test(line);
      continue;
    }
    if (!inSection) continue;
    const item = /^[-*]\s+(.*)$/.exec(line);
    if (item !== null) {
      items.push({ text: item[1] ?? '', points: [] });
      continue;
    }
    const last = items.at(-1);
    if (last === undefined || !/^\s{2,}\S/.test(line)) continue;
    const point = /^\s{2,}[-*]\s+(.*)$/.exec(line);
    if (point !== null) last.points.push(point[1] ?? '');
    // A wrapped line goes on with the point above it, which is indented further than the item.
    else if (last.points.length > 0 && /^\s{4,}/.test(line))
      last.points.push(`${last.points.pop() ?? ''} ${line.trim()}`);
    else last.text += ` ${line.trim()}`;
  }

  return {
    summary: plainText(summaryLines.join(' ')),
    forPlayers: items.map((item) => ({
      text: plainText(item.text),
      points: item.points.map(plainText),
    })),
  };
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
