import { randomBytes } from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  insideLinkTarget,
  isWindowsSafeName,
  safeEntryName,
  type Archive,
  type ArchiveEntry,
} from '../src/core/archive/common.ts';
import { extractZip, readZip, writeZip } from '../src/core/archive/zip.ts';
import { tempFolder } from './helpers.ts';

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

function entryOf(archive: Archive, name: string): ArchiveEntry {
  const entry = archive.find(name);
  if (entry === undefined) throw new Error(`${name} is not in the archive`);
  return entry;
}

const readText = (archive: Archive, name: string) => text(archive.read(entryOf(archive, name)));

/** Replaces every copy of `from` with `to`, which must be as long. */
function patch(bytes: Uint8Array, from: string, to: string): Uint8Array {
  const out = Buffer.from(bytes);
  const find = Buffer.from(from, 'latin1');
  const put = Buffer.from(to, 'latin1');
  expect(put.length).toBe(find.length);
  for (let at = out.indexOf(find); at >= 0; at = out.indexOf(find, at + 1)) put.copy(out, at);
  return out;
}

/** Changes a field of the first entry in the zip's index (its central directory). */
function patchIndex(bytes: Uint8Array, offset: number, value: number, width: 2 | 4): Uint8Array {
  const out = Buffer.from(bytes);
  const index = out.readUInt32LE(out.length - 22 + 16);
  if (width === 2) out.writeUInt16LE(value, index + offset);
  else out.writeUInt32LE(value, index + offset);
  return out;
}

/** The same zip with zip64 end records, as large zips have. */
function asZip64(bytes: Uint8Array): Uint8Array {
  const zip = Buffer.from(bytes);
  const endAt = zip.length - 22;
  const count = zip.readUInt16LE(endAt + 10);
  const end64 = Buffer.alloc(56);
  end64.writeUInt32LE(0x06064b50, 0);
  end64.writeBigUInt64LE(44n, 4);
  end64.writeUInt16LE(45, 12);
  end64.writeUInt16LE(45, 14);
  end64.writeBigUInt64LE(BigInt(count), 24);
  end64.writeBigUInt64LE(BigInt(count), 32);
  end64.writeBigUInt64LE(BigInt(zip.readUInt32LE(endAt + 12)), 40);
  end64.writeBigUInt64LE(BigInt(zip.readUInt32LE(endAt + 16)), 48);
  const locator = Buffer.alloc(20);
  locator.writeUInt32LE(0x07064b50, 0);
  locator.writeBigUInt64LE(BigInt(endAt), 8);
  locator.writeUInt32LE(1, 16);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0xffff, 8);
  end.writeUInt16LE(0xffff, 10);
  end.writeUInt32LE(0xffffffff, 12);
  end.writeUInt32LE(0xffffffff, 16);
  return Buffer.concat([zip.subarray(0, endAt), end64, locator, end]);
}

describe('entry names', () => {
  it('are normalised, and refused when they could leave the folder', () => {
    expect(safeEntryName('./bin//java')).toBe('bin/java');
    expect(safeEntryName('jdk\\bin\\java.exe')).toBe('jdk/bin/java.exe');
    expect(safeEntryName('folder/')).toBe('folder');
    expect(safeEntryName('./')).toBe('');
    for (const bad of [
      '../evil',
      'a/../../evil',
      'a\\..\\evil',
      '/etc/passwd',
      '\\\\server\\share\\x',
      'C:/Windows/x',
      'c:evil',
      'file.txt:stream',
      'nul\0byte',
      'line\nbreak',
    ]) {
      expect(safeEntryName(bad), bad).toBeNull();
    }
  });

  it('are checked against what Windows refuses', () => {
    expect(isWindowsSafeName('jdk-21.0.5+11-jre/bin/java.exe')).toBe(true);
    expect(isWindowsSafeName('legal/aux.txt')).toBe(false);
    expect(isWindowsSafeName('CON')).toBe(false);
    expect(isWindowsSafeName('com1.log')).toBe(false);
    expect(isWindowsSafeName('trailing./x')).toBe(false);
    expect(isWindowsSafeName('space /x')).toBe(false);
    expect(isWindowsSafeName('what?.txt')).toBe(false);
    expect(isWindowsSafeName('console.txt')).toBe(true);
  });

  it('let links point only inside the folder', () => {
    expect(insideLinkTarget('Contents/MacOS/libjli.dylib', '../Home/lib/libjli.dylib')).toBe(
      '../Home/lib/libjli.dylib',
    );
    expect(insideLinkTarget('legal/java.desktop/LICENSE', '../java.base/LICENSE')).toBe(
      '../java.base/LICENSE',
    );
    expect(insideLinkTarget('a/link', 'b/./c')).toBe('b/c');
    expect(insideLinkTarget('a/link', '..')).toBe('..');
    expect(insideLinkTarget('link', '../outside')).toBeNull();
    expect(insideLinkTarget('a/link', '../../outside')).toBeNull();
    expect(insideLinkTarget('a/link', 'b/../../x')).toBeNull();
    expect(insideLinkTarget('a/link', '/etc/passwd')).toBeNull();
    expect(insideLinkTarget('a/link', 'C:/Windows')).toBeNull();
    expect(insideLinkTarget('a/link', '')).toBeNull();
  });
});

describe('zip files', () => {
  it('are written and read back, deflated only when that makes them smaller', () => {
    const notes = 'The same line, again and again.\n'.repeat(200);
    const noise = randomBytes(1000);
    const when = new Date(2025, 2, 4, 5, 6, 8);
    const zip = writeZip([
      { name: 'notes/readme.txt', data: notes, modified: when },
      { name: 'noise.bin', data: noise },
      { name: 'empty.txt', data: '' },
    ]);
    // The repeated text shrinks; the noise is stored as it is.
    expect(zip.length).toBeLessThan(notes.length);
    expect(Buffer.from(zip).indexOf(noise)).toBeGreaterThan(0);

    const archive = readZip(zip);
    expect(archive.entries.map((e) => e.name)).toEqual([
      'notes/readme.txt',
      'noise.bin',
      'empty.txt',
    ]);
    const readme = archive.find('notes/readme.txt');
    expect(readme).toMatchObject({ type: 'file', size: notes.length, executable: false });
    expect(readme?.modified).toEqual(when);
    expect(readText(archive, 'notes/readme.txt')).toBe(notes);
    expect(Buffer.from(archive.read(entryOf(archive, 'noise.bin'))).equals(noise)).toBe(true);
    expect(readText(archive, './empty.txt')).toBe('');
    expect(archive.find('missing.txt')).toBeUndefined();
  });

  it('are read with zip64 end records too', () => {
    const archive = readZip(asZip64(writeZip([{ name: 'a.txt', data: 'hello' }])));
    expect(readText(archive, 'a.txt')).toBe('hello');
  });

  it('refuse names, links and folders that would leave their folder', () => {
    const zip = writeZip([{ name: 'xx/evil.txt', data: 'x' }]);
    for (const bad of ['../evil.txt', '/x/evil.txt', 'C:/evil.txt', 'a\0/evil.txt']) {
      expect(() => readZip(patch(zip, 'xx/evil.txt', bad)), bad).toThrow(
        expect.objectContaining({ problem: 'unsafe' }),
      );
    }
    expect(() => writeZip([{ name: '../evil.txt', data: 'x' }])).toThrow(
      expect.objectContaining({ problem: 'unsafe' }),
    );
    expect(() =>
      writeZip([
        { name: 'a.txt', data: 'x' },
        { name: './a.txt', data: 'y' },
      ]),
    ).toThrow(expect.objectContaining({ problem: 'unsafe' }));
  });

  it('refuse a file whose CRC is wrong', () => {
    // Noise is stored, so changing a byte of it changes the file without breaking the deflate stream.
    const noise = Buffer.concat([Buffer.from('MARKER'), randomBytes(200)]);
    const zip = patch(writeZip([{ name: 'n.bin', data: noise }]), 'MARKER', 'MARKEX');
    const archive = readZip(zip);
    expect(() => archive.read(entryOf(archive, 'n.bin'))).toThrow(
      expect.objectContaining({ problem: 'damaged' }),
    );
  });

  it('refuse a file larger than its index says', () => {
    // Size is at offset 24 of an index entry: a smaller size than the real one must not be believed.
    const zip = patchIndex(writeZip([{ name: 'big.txt', data: 'a'.repeat(10_000) }]), 24, 100, 4);
    const archive = readZip(zip);
    expect(() => archive.read(entryOf(archive, 'big.txt'))).toThrow(
      expect.objectContaining({ problem: 'damaged' }),
    );
  });

  it('stop at the limits before unpacking anything', () => {
    const zip = writeZip([
      { name: 'a.txt', data: 'a'.repeat(5000) },
      { name: 'b.txt', data: 'b'.repeat(5000) },
    ]);
    expect(() => readZip(zip, { maxEntryBytes: 4000 })).toThrow(
      expect.objectContaining({ problem: 'too-big' }),
    );
    expect(() => readZip(zip, { maxTotalBytes: 8000 })).toThrow(
      expect.objectContaining({ problem: 'too-big' }),
    );
    expect(() => readZip(zip, { maxEntries: 1 })).toThrow(
      expect.objectContaining({ problem: 'too-big' }),
    );
    // A zip bomb: a few KB that would unpack to 20 MB.
    const bomb = writeZip([{ name: 'zeros', data: new Uint8Array(20 * 1024 * 1024) }]);
    expect(bomb.length).toBeLessThan(50_000);
    expect(() => readZip(bomb, { maxTotalBytes: 5 * 1024 * 1024 })).toThrow(
      expect.objectContaining({ problem: 'too-big' }),
    );
  });

  it('refuse what is not a zip, is cut short, or is encrypted', () => {
    expect(() => readZip(new TextEncoder().encode('not a zip at all'))).toThrow(
      expect.objectContaining({ problem: 'damaged' }),
    );
    const zip = writeZip([{ name: 'a.txt', data: 'hello' }]);
    expect(() => readZip(zip.subarray(0, zip.length - 5))).toThrow(
      expect.objectContaining({ problem: 'damaged' }),
    );
    // Flags are at offset 8 of an index entry; bit 0 means encrypted.
    expect(() => readZip(patchIndex(zip, 8, 0x0801, 2))).toThrow(
      expect.objectContaining({ problem: 'unsupported' }),
    );
    // Method 12 is bzip2.
    expect(() => readZip(patchIndex(zip, 10, 12, 2))).toThrow(
      expect.objectContaining({ problem: 'unsupported' }),
    );
  });
});

describe('unpacking a zip', () => {
  it('writes the chosen files under the folder', async () => {
    const dir = await tempFolder();
    const zip = writeZip([
      { name: 'jdk/bin/java.exe', data: 'x' },
      { name: 'jdk/lib/modules', data: 'modules' },
      { name: 'jdk/README', data: 'skip me' },
    ]);
    const out = join(dir, 'out');
    const written = await extractZip(zip, out, { filter: (e) => e.name !== 'jdk/README' });
    expect(written).toEqual(['jdk/bin/java.exe', 'jdk/lib/modules']);
    expect(await readFile(join(out, 'jdk', 'bin', 'java.exe'), 'utf8')).toBe('x');
    expect((await readdir(join(out, 'jdk'))).sort()).toEqual(['bin', 'lib']);
  });

  it('never replaces a file that is already there', async () => {
    const dir = await tempFolder();
    await mkdir(join(dir, 'a'));
    await writeFile(join(dir, 'a', 'b.txt'), 'mine');
    await expect(
      extractZip(writeZip([{ name: 'a/b.txt', data: 'theirs' }]), dir),
    ).rejects.toMatchObject({ problem: 'unsafe' });
    expect(await readFile(join(dir, 'a', 'b.txt'), 'utf8')).toBe('mine');
  });

  it('refuses a name Windows would misread, on Windows', async () => {
    const dir = await tempFolder();
    const zip = writeZip([{ name: 'aux.txt', data: 'x' }]);
    if (process.platform === 'win32') {
      await expect(extractZip(zip, dir)).rejects.toMatchObject({ problem: 'unsafe' });
    } else {
      await extractZip(zip, dir);
      expect((await stat(join(dir, 'aux.txt'))).isFile()).toBe(true);
    }
  });
});
