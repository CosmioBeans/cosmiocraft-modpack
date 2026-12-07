// Zip archives, read whole from memory: stored and deflated entries, which is what pack releases, Java for
// Windows and the app's own problem reports use. Sizes come from the central directory and are checked against
// the limits before anything is unpacked, and every file is checked against its size and CRC as it is read.
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';
import {
  ArchiveError,
  archiveOf,
  budget,
  DEFAULT_LIMITS,
  extractArchive,
  safeEntryName,
  type Archive,
  type ArchiveEntry,
  type ArchiveLimits,
  type ExtractOptions,
} from './common.ts';

const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END = 0x06054b50;
const END64 = 0x06064b50;
const END64_LOCATOR = 0x07064b50;
const ZIP64_EXTRA = 0x0001;
const STORED = 0;
const DEFLATED = 8;
const ENCRYPTED_FLAG = 0x0001;
const UTF8_FLAG = 0x0800;
const MAX16 = 0xffff;
const MAX32 = 0xffffffff;
/** A Unix link's target is its data; anything longer than this isn't a path. */
const MAX_LINK_BYTES = 4096;

/** Where a file's data is, and what it must turn out to be. */
interface Stored {
  headerOffset: number;
  compressedSize: number;
  method: number;
  size: number;
  crc: number;
}

/** Reads a zip. Names are checked here, so an archive with an unsafe name is refused as a whole. */
export function readZip(bytes: Uint8Array, limits?: Partial<ArchiveLimits>): Archive {
  try {
    return parseZip(bytes, { ...DEFAULT_LIMITS, ...limits });
  } catch (error) {
    throw asArchiveError(error);
  }
}

/** Reads a zip and writes its entries under `folder` (see extractArchive). */
export async function extractZip(
  bytes: Uint8Array,
  folder: string,
  options: ExtractOptions & { limits?: Partial<ArchiveLimits> } = {},
): Promise<string[]> {
  return await extractArchive(readZip(bytes, options.limits), folder, options);
}

/** Bounds checks are DataView's own: reading past the end is a zip cut short. */
function asArchiveError(error: unknown): unknown {
  if (error instanceof RangeError) {
    return new ArchiveError('damaged', 'The zip is cut short or damaged', { cause: error });
  }
  return error;
}

function parseZip(bytes: Uint8Array, limits: ArchiveLimits): Archive {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (at: number) => view.getUint16(at, true);
  const u32 = (at: number) => view.getUint32(at, true);
  const u64 = (at: number) => {
    const value = view.getBigUint64(at, true);
    if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new ArchiveError('damaged', 'The zip has an impossible size');
    }
    return Number(value);
  };

  // The end record is the last thing in the file, followed only by a comment of up to 64 KB.
  let end = -1;
  for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 22 - MAX16); at--) {
    if (u32(at) === END && at + 22 + u16(at + 20) <= bytes.length) {
      end = at;
      break;
    }
  }
  if (end < 0) throw new ArchiveError('damaged', 'Not a zip');

  let disk = u16(end + 4);
  let directoryDisk = u16(end + 6);
  let count = u16(end + 10);
  let directorySize = u32(end + 12);
  let directoryOffset = u32(end + 16);
  if (count === MAX16 || directorySize === MAX32 || directoryOffset === MAX32) {
    // Zip64: the real numbers are in a second end record, which a locator just before this one points to.
    const locator = end - 20;
    if (locator < 0 || u32(locator) !== END64_LOCATOR) {
      throw new ArchiveError('damaged', 'The zip64 end record is missing');
    }
    const end64 = u64(locator + 8);
    if (u32(end64) !== END64) throw new ArchiveError('damaged', 'The zip64 end record is missing');
    disk = u32(end64 + 16);
    directoryDisk = u32(end64 + 20);
    count = u64(end64 + 32);
    directorySize = u64(end64 + 40);
    directoryOffset = u64(end64 + 48);
  }
  if (disk !== 0 || directoryDisk !== 0) {
    throw new ArchiveError('unsupported', 'The zip is split into parts');
  }
  if (count > limits.maxEntries) {
    throw new ArchiveError('too-big', `More than ${limits.maxEntries} entries`);
  }
  if (directoryOffset + directorySize > bytes.length) {
    throw new ArchiveError('damaged', 'The zip is cut short');
  }

  const tally = budget(limits);
  const names = new TextDecoder('utf-8');
  const entries: ArchiveEntry[] = [];
  const stored = new Map<ArchiveEntry, Stored>();
  let at = directoryOffset;
  for (let k = 0; k < count; k++) {
    if (u32(at) !== CENTRAL_HEADER) throw new ArchiveError('damaged', 'The zip index is damaged');
    const madeBy = u16(at + 4);
    const flags = u16(at + 8);
    const method = u16(at + 10);
    const time = u16(at + 12);
    const date = u16(at + 14);
    const crc = u32(at + 16);
    let compressedSize = u32(at + 20);
    let size = u32(at + 24);
    const nameLength = u16(at + 28);
    const extraLength = u16(at + 30);
    const commentLength = u16(at + 32);
    const external = u32(at + 38);
    let headerOffset = u32(at + 42);
    const nameStart = at + 46;
    const extraStart = nameStart + nameLength;
    at = extraStart + extraLength + commentLength;
    if (at > bytes.length) throw new ArchiveError('damaged', 'The zip index is cut short');

    // Zip64 sizes and offsets, in this order, for each field that says 0xFFFFFFFF.
    for (let x = extraStart; x + 4 <= extraStart + extraLength;) {
      const id = u16(x);
      const length = u16(x + 2);
      if (id === ZIP64_EXTRA) {
        let field = x + 4;
        if (size === MAX32) {
          size = u64(field);
          field += 8;
        }
        if (compressedSize === MAX32) {
          compressedSize = u64(field);
          field += 8;
        }
        if (headerOffset === MAX32) headerOffset = u64(field);
      }
      x += 4 + length;
    }

    // Names are UTF-8 when flagged so. Zips from Windows Explorer may use an old code page instead; those
    // names only matter if they hold more than ASCII, and they read as UTF-8 with replacement characters.
    const rawName = names.decode(bytes.subarray(nameStart, nameStart + nameLength));
    const name = safeEntryName(rawName);
    if (name === null) throw new ArchiveError('unsafe', `Unsafe name in the zip: ${rawName}`);
    if ((flags & ENCRYPTED_FLAG) !== 0) {
      throw new ArchiveError('unsupported', `${name} is encrypted`);
    }

    // Unix (3) and macOS (19) zips keep the file mode in the top half of the external attributes.
    const host = madeBy >> 8;
    const mode = host === 3 || host === 19 ? external >>> 16 : null;
    const kind = mode === null ? 0 : mode & 0o170000;
    const isDirectory =
      /[/\\]$/.test(rawName) || kind === 0o040000 || (mode === null && (external & 0x10) !== 0);
    const isLink = kind === 0o120000;
    if (name === '') {
      if (isDirectory) continue;
      throw new ArchiveError('unsafe', `Unsafe name in the zip: ${rawName}`);
    }

    const type = isDirectory ? 'directory' : isLink ? 'symlink' : 'file';
    if (type !== 'directory' && method !== STORED && method !== DEFLATED) {
      throw new ArchiveError('unsupported', `${name} is packed with method ${method}`);
    }
    tally(name, type === 'file' ? size : 0);
    const where = { headerOffset, compressedSize, method, size, crc };
    let linkTarget: string | null = null;
    if (isLink) {
      if (size > MAX_LINK_BYTES) throw new ArchiveError('damaged', `${name} is not a link`);
      linkTarget = names.decode(unpack(bytes, view, where, name));
    }
    const entry: ArchiveEntry = {
      name,
      type,
      size: type === 'file' ? size : 0,
      executable: type === 'file' && mode !== null && (mode & 0o111) !== 0,
      modified: fromDosTime(date, time),
      linkTarget,
    };
    entries.push(entry);
    stored.set(entry, where);
  }

  return archiveOf(entries, (entry) => {
    const where = stored.get(entry);
    if (where === undefined) throw new Error(`${entry.name} is not in this zip`);
    if (entry.type !== 'file') return new Uint8Array(0);
    try {
      return unpack(bytes, view, where, entry.name);
    } catch (error) {
      throw asArchiveError(error);
    }
  });
}

function unpack(bytes: Uint8Array, view: DataView, where: Stored, name: string): Uint8Array {
  const at = where.headerOffset;
  if (view.getUint32(at, true) !== LOCAL_HEADER) {
    throw new ArchiveError('damaged', `${name} is damaged in the zip`);
  }
  const start = at + 30 + view.getUint16(at + 26, true) + view.getUint16(at + 28, true);
  const end = start + where.compressedSize;
  if (end > bytes.length) throw new ArchiveError('damaged', `${name} is cut short`);
  const packed = bytes.subarray(start, end);
  let data: Uint8Array;
  if (where.method === STORED) {
    data = packed;
  } else {
    try {
      // The output may not grow past the size the index promised: a lying entry can't fill memory.
      data = inflateRawSync(packed, { maxOutputLength: Math.max(1, where.size) });
    } catch (error) {
      throw new ArchiveError('damaged', `${name} is damaged in the zip`, { cause: error });
    }
  }
  if (data.length !== where.size || crc32(data) !== where.crc) {
    throw new ArchiveError('damaged', `${name} is damaged in the zip (its CRC is wrong)`);
  }
  return data;
}

function fromDosTime(date: number, time: number): Date | null {
  if (date === 0) return null;
  return new Date(
    1980 + (date >> 9),
    ((date >> 5) & 15) - 1,
    date & 31,
    time >> 11,
    (time >> 5) & 63,
    (time & 31) * 2,
  );
}

/** Zip times are local time in two-second steps, from 1980 to 2107. */
function toDosTime(when: Date): { date: number; time: number } {
  const year = when.getFullYear();
  if (Number.isNaN(year) || year < 1980) return { date: (1 << 5) | 1, time: 0 };
  if (year > 2107) return { date: (127 << 9) | (12 << 5) | 31, time: (23 << 11) | (59 << 5) | 29 };
  return {
    date: ((year - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate(),
    time: (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1),
  };
}

export interface ZipFileEntry {
  /** A path inside the zip, such as "logs/cosmiocraft.log". */
  name: string;
  /** Bytes, or text to store as UTF-8. */
  data: Uint8Array | string;
  /** Defaults to now. */
  modified?: Date;
}

/**
 * Makes a zip of files (no folders needed: unzip tools make them from the names). Each file is deflated, or
 * stored when deflating wouldn't make it smaller. Names are UTF-8. Only small zips: up to 4 GB and 65535 files.
 */
export function writeZip(files: readonly ZipFileEntry[]): Uint8Array {
  if (files.length > MAX16 - 1) throw new ArchiveError('too-big', 'Too many files for a zip');
  const utf8 = new TextEncoder();
  const now = new Date();
  const seen = new Set<string>();
  const parts: Uint8Array[] = [];
  const index: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = safeEntryName(file.name);
    if (name === null || name === '') {
      throw new ArchiveError('unsafe', `Not a name for a file in a zip: ${file.name}`);
    }
    if (seen.has(name)) throw new ArchiveError('unsafe', `${name} is in the zip twice`);
    seen.add(name);

    const nameBytes = utf8.encode(name);
    const data = typeof file.data === 'string' ? utf8.encode(file.data) : file.data;
    const deflated = deflateRawSync(data, { level: 9 });
    const method = deflated.length < data.length ? DEFLATED : STORED;
    const packed = method === DEFLATED ? deflated : data;
    if (data.length >= MAX32 || offset + 30 + nameBytes.length + packed.length >= MAX32) {
      throw new ArchiveError('too-big', 'The zip would be larger than 4 GB');
    }
    const { date, time } = toDosTime(file.modified ?? now);
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(LOCAL_HEADER, 0);
    local.writeUInt16LE(20, 4); // version needed: 2.0
    local.writeUInt16LE(UTF8_FLAG, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(CENTRAL_HEADER, 0);
    central.writeUInt16LE((3 << 8) | 20, 4); // made on Unix, so unzip tools give files mode 644
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(UTF8_FLAG, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);

    parts.push(local, nameBytes, packed);
    index.push(central, nameBytes);
    offset += local.length + nameBytes.length + packed.length;
  }

  const indexSize = index.reduce((sum, part) => sum + part.length, 0);
  if (offset + indexSize >= MAX32)
    throw new ArchiveError('too-big', 'The zip would be larger than 4 GB');
  const end = Buffer.alloc(22);
  end.writeUInt32LE(END, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(indexSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...index, end]);
}
