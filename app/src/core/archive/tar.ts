// Tar archives (.tar.gz), read whole from memory: ustar, pax and GNU long names. Java for macOS and Linux comes as
// a .tar.gz, so files keep their executable bit when extracted, and links that stay inside the folder are kept.
import { gunzipSync } from 'node:zlib';
import {
  ArchiveError,
  archiveOf,
  budget,
  DEFAULT_LIMITS,
  extractArchive,
  safeEntryName,
  type Archive,
  type ArchiveEntry,
  type ArchiveEntryType,
  type ArchiveLimits,
  type ExtractOptions,
} from './common.ts';

const BLOCK = 512;
/** Pax records and GNU long names are a few hundred bytes; anything this big isn't one. */
const MAX_META_BYTES = 1024 * 1024;

/** Unpacks the gzip layer and reads the tar inside. */
export function readTarGz(bytes: Uint8Array, limits?: Partial<ArchiveLimits>): Archive {
  const l = { ...DEFAULT_LIMITS, ...limits };
  // Besides the files, a tar holds a header block per entry (two with a pax header) and padding.
  const maxTarBytes = l.maxTotalBytes + l.maxEntries * 4 * BLOCK + MAX_META_BYTES;
  let tar: Uint8Array;
  try {
    tar = gunzipSync(bytes, { maxOutputLength: maxTarBytes });
  } catch (error) {
    if (error instanceof RangeError) {
      throw new ArchiveError(
        'too-big',
        `Unpacked, the archive is larger than ${maxTarBytes} bytes`,
        {
          cause: error,
        },
      );
    }
    throw new ArchiveError('damaged', 'Not a .tar.gz, or cut short', { cause: error });
  }
  return readTar(tar, l);
}

/** Reads a .tar.gz and writes its entries under `folder` (see extractArchive). */
export async function extractTarGz(
  bytes: Uint8Array,
  folder: string,
  options: ExtractOptions & { limits?: Partial<ArchiveLimits> } = {},
): Promise<string[]> {
  return await extractArchive(readTarGz(bytes, options.limits), folder, options);
}

/** Reads an uncompressed tar. Names are checked here, so an archive with an unsafe name is refused as a whole. */
export function readTar(tar: Uint8Array, limits?: Partial<ArchiveLimits>): Archive {
  const tally = budget({ ...DEFAULT_LIMITS, ...limits });
  const entries: ArchiveEntry[] = [];
  const contents = new Map<ArchiveEntry, Uint8Array>();
  // What pax headers and GNU long-name entries say about the entry that follows them.
  let pax = new Map<string, string>();
  let longName: string | null = null;
  let longLink: string | null = null;

  for (let at = 0; at + BLOCK <= tar.length;) {
    const header = tar.subarray(at, at + BLOCK);
    if (header.every((b) => b === 0)) break;
    checkHeader(header);
    const flag = String.fromCharCode(header[156] ?? 0);
    const isMeta = flag === 'x' || flag === 'g' || flag === 'L' || flag === 'K';
    const paxSize = isMeta ? undefined : pax.get('size');
    const size = paxSize === undefined ? number(header.subarray(124, 136)) : decimal(paxSize);
    const type = typeOf(flag);
    // As other tar readers do: links, folders and devices have no data, whatever their size says.
    const hasData = !'123456'.includes(flag);
    const start = at + BLOCK;
    const end = start + (hasData ? size : 0);
    if (end > tar.length) throw new ArchiveError('damaged', 'The tar is cut short');
    at = start + Math.ceil((end - start) / BLOCK) * BLOCK;
    const data = tar.subarray(start, end);

    if (isMeta) {
      if (size > MAX_META_BYTES) throw new ArchiveError('too-big', 'A tar header is too large');
      if (flag === 'x') pax = readPax(data);
      else if (flag === 'L') longName = cString(data);
      else if (flag === 'K') longLink = cString(data);
      // 'g' (global pax header) says nothing the app uses.
      continue;
    }

    const rawName = pax.get('path') ?? longName ?? ustarName(header);
    const rawLink = pax.get('linkpath') ?? longLink ?? cString(header.subarray(157, 257));
    const mtime = pax.get('mtime');
    const seconds = mtime === undefined ? number(header.subarray(136, 148)) : Number(mtime);
    pax = new Map();
    longName = null;
    longLink = null;

    if (flag === 'S' || flag === 'M') {
      throw new ArchiveError('unsupported', `${rawName} is a sparse or split file`);
    }
    const name = safeEntryName(rawName);
    if (name === null) throw new ArchiveError('unsafe', `Unsafe name in the tar: ${rawName}`);
    // Old tars mark folders only by the "/" at the end of the name.
    const entryType: ArchiveEntryType =
      type === 'file' && rawName.endsWith('/') ? 'directory' : type;
    if (name === '') {
      if (entryType === 'directory') continue;
      throw new ArchiveError('unsafe', `Unsafe name in the tar: ${rawName}`);
    }
    tally(name, entryType === 'file' ? size : 0);
    const mode = number(header.subarray(100, 108));
    const entry: ArchiveEntry = {
      name,
      type: entryType,
      size: entryType === 'file' ? size : 0,
      executable: entryType === 'file' && (mode & 0o111) !== 0,
      modified: Number.isFinite(seconds) ? new Date(seconds * 1000) : null,
      linkTarget: entryType === 'symlink' || entryType === 'hardlink' ? rawLink : null,
    };
    entries.push(entry);
    if (entryType === 'file') contents.set(entry, data);
  }

  return archiveOf(entries, (entry) => {
    if (entry.type !== 'file') return new Uint8Array(0);
    const data = contents.get(entry);
    if (data === undefined) throw new Error(`${entry.name} is not in this tar`);
    return data;
  });
}

function typeOf(flag: string): ArchiveEntryType {
  switch (flag) {
    case '0':
    case '\0':
    case '7':
      return 'file';
    case '1':
      return 'hardlink';
    case '2':
      return 'symlink';
    case '5':
      return 'directory';
    default:
      // Devices, FIFOs, volume labels and types this reader doesn't know are left out.
      return 'other';
  }
}

/** The header checksum: the sum of its bytes, with the checksum field counted as spaces. */
function checkHeader(header: Uint8Array): void {
  const stored = number(header.subarray(148, 156));
  let unsigned = 0;
  let signed = 0;
  for (let k = 0; k < BLOCK; k++) {
    const b = k >= 148 && k < 156 ? 0x20 : (header[k] ?? 0);
    unsigned += b;
    signed += b > 127 ? b - 256 : b;
  }
  // Some old tar programs summed signed bytes.
  if (stored !== unsigned && stored !== signed) {
    throw new ArchiveError('damaged', 'A tar header is damaged (its checksum is wrong)');
  }
}

/** A number field: octal text, or for large values GNU's base-256 with the top bit set. */
function number(field: Uint8Array): number {
  const first = field[0] ?? 0;
  if ((first & 0x80) !== 0) {
    if (first !== 0x80) throw new ArchiveError('damaged', 'A tar header has a negative number');
    let value = 0;
    for (const b of field.subarray(1)) {
      value = value * 256 + b;
      if (value > Number.MAX_SAFE_INTEGER)
        throw new ArchiveError('too-big', 'A tar size is too big');
    }
    return value;
  }
  const text = String.fromCharCode(...field)
    .replace(/[\0 ]+$/, '')
    .trimStart();
  if (text === '') return 0;
  if (!/^[0-7]+$/.test(text)) throw new ArchiveError('damaged', 'A tar header is damaged');
  return parseInt(text, 8);
}

function decimal(text: string): number {
  if (!/^\d{1,15}$/.test(text)) throw new ArchiveError('damaged', 'A pax header has a bad size');
  return Number(text);
}

const utf8 = new TextDecoder('utf-8');

/** Text up to the first NUL. */
function cString(field: Uint8Array): string {
  const nul = field.indexOf(0);
  return utf8.decode(nul < 0 ? field : field.subarray(0, nul));
}

/** POSIX ustar headers may split a long name into a prefix and a name. GNU headers use that space otherwise. */
function ustarName(header: Uint8Array): string {
  const name = cString(header.subarray(0, 100));
  const magic = String.fromCharCode(...header.subarray(257, 263));
  if (magic !== 'ustar\0') return name;
  const prefix = cString(header.subarray(345, 500));
  return prefix === '' ? name : `${prefix}/${name}`;
}

/** Pax records: "<length> <key>=<value>\n", where the length counts the whole record. */
function readPax(data: Uint8Array): Map<string, string> {
  const records = new Map<string, string>();
  let at = 0;
  while (at < data.length) {
    if (data[at] === 0) break;
    const space = data.indexOf(0x20, at);
    const digits =
      space < 0 || space - at > 9 ? '' : String.fromCharCode(...data.subarray(at, space));
    const length = /^\d+$/.test(digits) ? Number(digits) : NaN;
    if (Number.isNaN(length) || length <= space - at + 1 || at + length > data.length) {
      throw new ArchiveError('damaged', 'A pax header is damaged');
    }
    const record = utf8.decode(data.subarray(space + 1, at + length - 1));
    const equals = record.indexOf('=');
    if (equals <= 0 || data[at + length - 1] !== 0x0a) {
      throw new ArchiveError('damaged', 'A pax header is damaged');
    }
    records.set(record.slice(0, equals), record.slice(equals + 1));
    at += length;
  }
  return records;
}
