// What zip and tar archives share: the entry model, the rules for safe names and links, and extraction. Archives
// are read whole from memory. Extraction writes only inside the folder it is given and never replaces a file.
import { lstat, mkdir, symlink, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

export type ArchiveProblem =
  /** Not an archive, cut short, or a check (CRC, header checksum, size) fails. */
  | 'damaged'
  /** Encrypted, split, or packed in a way the app doesn't read. */
  | 'unsupported'
  /** An entry would land outside the folder, or would replace a file. */
  | 'unsafe'
  /** More entries or bytes than the limits allow. */
  | 'too-big'
  /** The files can't be written. */
  | 'disk';

export class ArchiveError extends Error {
  readonly problem: ArchiveProblem;

  constructor(problem: ArchiveProblem, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ArchiveError';
    this.problem = problem;
  }
}

export type ArchiveEntryType = 'file' | 'directory' | 'symlink' | 'hardlink' | 'other';

export interface ArchiveEntry {
  /** The path inside the archive: parts joined by "/", without "./", a leading "/" or a trailing "/". */
  readonly name: string;
  /** 'other' is anything extraction leaves out, such as a device. */
  readonly type: ArchiveEntryType;
  /** Uncompressed size in bytes; 0 for anything but a file. */
  readonly size: number;
  /** A file marked executable (Unix permissions). Archives made on Windows never say so. */
  readonly executable: boolean;
  readonly modified: Date | null;
  /** For a link, where it points, as the archive says it. */
  readonly linkTarget: string | null;
}

export interface Archive {
  readonly entries: readonly ArchiveEntry[];
  /** The entry with this name. A name the archive has twice finds the last one, as tar does. */
  find(name: string): ArchiveEntry | undefined;
  /** A file's bytes, checked as the archive allows (zip has a CRC per file). */
  read(entry: ArchiveEntry): Uint8Array;
}

export interface ArchiveLimits {
  maxEntries: number;
  /** The largest file, uncompressed. */
  maxEntryBytes: number;
  /** All files together, uncompressed: a small archive can't fill the disk. */
  maxTotalBytes: number;
}

const MB = 1024 * 1024;

/** Room for a Java runtime, whose largest file is about 150 MB and which holds a few thousand files. */
export const DEFAULT_LIMITS: Readonly<ArchiveLimits> = {
  maxEntries: 20_000,
  maxEntryBytes: 512 * MB,
  maxTotalBytes: 1024 * MB,
};

/** Counts entries and bytes as an archive is read, and stops at the limits. */
export function budget(limits: ArchiveLimits): (name: string, size: number) => void {
  let entries = 0;
  let total = 0;
  return (name, size) => {
    entries++;
    total += size;
    if (entries > limits.maxEntries) {
      throw new ArchiveError('too-big', `More than ${limits.maxEntries} entries`);
    }
    if (size > limits.maxEntryBytes) {
      throw new ArchiveError('too-big', `${name} is larger than ${limits.maxEntryBytes} bytes`);
    }
    if (total > limits.maxTotalBytes) {
      throw new ArchiveError(
        'too-big',
        `The files add up to more than ${limits.maxTotalBytes} bytes`,
      );
    }
  };
}

function hasControlCharacter(text: string): boolean {
  for (let k = 0; k < text.length; k++) {
    const c = text.charCodeAt(k);
    if (c < 0x20 || c === 0x7f) return true;
  }
  return false;
}

/**
 * An entry's path in normal form, or null when it could lead out of the folder it is extracted to: an absolute
 * path, a drive letter or any ":", a "..", or a control character such as NUL. "\" counts as "/", and "." and empty
 * parts are dropped, so "./bin//java" is "bin/java". The archive's top folder itself is "".
 */
export function safeEntryName(raw: string): string | null {
  if (hasControlCharacter(raw)) return null;
  const path = raw.replaceAll('\\', '/');
  if (path.startsWith('/') || path.includes(':')) return null;
  const parts = path.split('/').filter((part) => part !== '' && part !== '.');
  if (parts.includes('..')) return null;
  return parts.join('/');
}

const WINDOWS_DEVICE = /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])$/i;

/**
 * Whether every part of a name can be a file name on Windows: no device names such as "CON", no characters
 * Windows refuses, and no trailing dot or space, which Windows drops (so two names could become one).
 */
export function isWindowsSafeName(name: string): boolean {
  return name
    .split('/')
    .every(
      (part) =>
        part !== '' &&
        !/[<>"|?*]/.test(part) &&
        !/[. ]$/.test(part) &&
        !WINDOWS_DEVICE.test((part.split('.')[0] ?? '').trimEnd()),
    );
}

/**
 * A link's target in normal form, or null unless it stays inside the folder. The target must be relative, and
 * any ".." must come first: "../lib/libjli.dylib" is fine, "lib/../../x" is not, because a ".." after a part
 * that is itself a link would climb from wherever that link points.
 */
export function insideLinkTarget(linkName: string, target: string): string | null {
  if (target === '' || hasControlCharacter(target)) return null;
  const path = target.replaceAll('\\', '/');
  if (path.startsWith('/') || path.includes(':')) return null;
  const parts = path.split('/').filter((part) => part !== '' && part !== '.');
  let up = 0;
  while (parts[up] === '..') up++;
  if (parts.slice(up).includes('..')) return null;
  const depth = linkName.split('/').length - 1;
  if (up > depth) return null;
  return parts.length === 0 ? '.' : parts.join('/');
}

/** An archive over its entries; `find` looks names up in normal form. */
export function archiveOf(
  entries: readonly ArchiveEntry[],
  read: (entry: ArchiveEntry) => Uint8Array,
): Archive {
  const byName = new Map(entries.map((entry) => [entry.name, entry]));
  return { entries, find: (name) => byName.get(safeEntryName(name) ?? name), read };
}

export interface ExtractOptions {
  /** Which entries to write. Every entry when left out. */
  filter?: (entry: ArchiveEntry) => boolean;
  /**
   * Links that stay inside the folder are made ('inside') or left out ('skip'). A link that would point outside
   * stops the extraction either way. Windows needs special rights to make links, so there it skips by default.
   */
  links?: 'inside' | 'skip';
}

function errorCode(error: unknown): string | undefined {
  return error instanceof Error && 'code' in error && typeof error.code === 'string'
    ? error.code
    : undefined;
}

const parentOf = (name: string): string => name.slice(0, Math.max(0, name.lastIndexOf('/')));

/**
 * Writes the archive's entries under `folder` and returns the names written. Every name is checked before
 * anything is written. Files get mode 755 when the archive marks them executable, else 644. Hard links become
 * copies. Devices and other special entries are left out. Nothing is ever replaced, so the folder should be new or
 * empty; after an error it may hold part of the archive, and the caller removes it.
 */
export async function extractArchive(
  archive: Archive,
  folder: string,
  options: ExtractOptions = {},
): Promise<string[]> {
  const root = resolve(folder);
  const windows = process.platform === 'win32';
  const makeLinks = (options.links ?? (windows ? 'skip' : 'inside')) === 'inside';
  const chosen =
    options.filter === undefined ? archive.entries : archive.entries.filter(options.filter);

  const linkTargets = new Map<ArchiveEntry, string>();
  const copies = new Map<ArchiveEntry, ArchiveEntry>();
  for (const entry of chosen) {
    if (entry.name === '' || (windows && !isWindowsSafeName(entry.name))) {
      throw new ArchiveError('unsafe', `"${entry.name}" can't be a file name here`);
    }
    if (entry.type === 'symlink') {
      const target = insideLinkTarget(entry.name, entry.linkTarget ?? '');
      if (target === null) {
        throw new ArchiveError('unsafe', `${entry.name} links outside its folder`);
      }
      linkTargets.set(entry, target);
    } else if (entry.type === 'hardlink') {
      const source = archive.find(entry.linkTarget ?? '');
      if (source?.type !== 'file') {
        throw new ArchiveError('damaged', `${entry.name} links to a file the archive doesn't have`);
      }
      copies.set(entry, source);
    }
  }

  const diskError = (error: unknown, name: string) =>
    errorCode(error) === 'EEXIST'
      ? new ArchiveError('unsafe', `${name} would replace something already there`, {
          cause: error,
        })
      : new ArchiveError('disk', `Can't write ${name}`, { cause: error });

  function pathOf(name: string): string {
    const path = join(root, ...name.split('/'));
    const rel = relative(root, path);
    if (rel === '' || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
      throw new ArchiveError('unsafe', `${name} would land outside its folder`);
    }
    return path;
  }

  try {
    await mkdir(root, { recursive: true });
  } catch (error) {
    throw new ArchiveError('disk', `Can't make ${root}`, { cause: error });
  }

  // Folders are made one level at a time and each is checked to be a real folder, so nothing is written
  // through a link, whether the archive made it or it was there before.
  const folders = new Set<string>(['']);
  async function makeFolder(name: string): Promise<void> {
    if (folders.has(name)) return;
    await makeFolder(parentOf(name));
    const path = pathOf(name);
    try {
      await mkdir(path);
    } catch (error) {
      if (errorCode(error) !== 'EEXIST') throw diskError(error, name);
    }
    let isFolder: boolean;
    try {
      isFolder = (await lstat(path)).isDirectory();
    } catch (error) {
      throw diskError(error, name);
    }
    if (!isFolder) throw new ArchiveError('unsafe', `${name} is in the way: it isn't a folder`);
    folders.add(name);
  }

  async function writeNew(name: string, data: Uint8Array, executable: boolean): Promise<void> {
    await makeFolder(parentOf(name));
    try {
      // "wx" never opens something already there, so not a link either.
      await writeFile(pathOf(name), data, { flag: 'wx', mode: executable ? 0o755 : 0o644 });
    } catch (error) {
      throw diskError(error, name);
    }
  }

  const written: string[] = [];
  for (const entry of chosen) {
    if (entry.type === 'directory') {
      await makeFolder(entry.name);
    } else if (entry.type === 'file') {
      await writeNew(entry.name, archive.read(entry), entry.executable);
    } else if (entry.type === 'hardlink') {
      const source = copies.get(entry);
      if (source === undefined) continue;
      await writeNew(entry.name, archive.read(source), source.executable);
    } else {
      continue;
    }
    written.push(entry.name);
  }

  // Links come last, so no file is ever written through one.
  if (makeLinks) {
    for (const [entry, target] of linkTargets) {
      await makeFolder(parentOf(entry.name));
      try {
        await symlink(target, pathOf(entry.name));
      } catch (error) {
        throw diskError(error, entry.name);
      }
      written.push(entry.name);
    }
  }
  return written;
}
