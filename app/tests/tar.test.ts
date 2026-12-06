import { lstat, mkdir, readFile, readlink, stat, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Archive, ArchiveEntry } from '../src/core/archive/common.ts';
import { extractTarGz, readTar, readTarGz } from '../src/core/archive/tar.ts';
import { tempFolder } from './helpers.ts';

interface Item {
  name: string;
  /** The tar type flag: "0" file, "1" hard link, "2" link, "3" device, "5" folder, "x" pax, "L" GNU long name. */
  type?: string;
  data?: string | Uint8Array;
  mode?: number;
  link?: string;
  /** The ustar prefix, for names longer than 100 bytes. */
  prefix?: string;
  /** A GNU header (its magic differs and it has no prefix). */
  gnu?: boolean;
}

function header(item: Item, size: number): Buffer {
  const h = Buffer.alloc(512);
  h.write(item.name, 0, 100, 'utf8');
  h.write(`${(item.mode ?? 0o644).toString(8).padStart(7, '0')}\0`, 100, 'latin1');
  h.write('0001750\0', 108, 'latin1');
  h.write('0001750\0', 116, 'latin1');
  h.write(`${size.toString(8).padStart(11, '0')}\0`, 124, 'latin1');
  h.write('14707734560\0', 136, 'latin1');
  h.write(item.type ?? '0', 156, 'latin1');
  h.write(item.link ?? '', 157, 100, 'utf8');
  h.write(item.gnu === true ? 'ustar  \0' : 'ustar\x0000', 257, 'latin1');
  h.write(item.prefix ?? '', 345, 155, 'utf8');
  h.write('        ', 148, 'latin1');
  let sum = 0;
  for (const b of h) sum += b;
  h.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'latin1');
  return h;
}

function tar(items: Item[]): Buffer {
  const blocks: Buffer[] = [];
  for (const item of items) {
    const data = Buffer.from(item.data ?? '');
    blocks.push(header(item, data.length), data, Buffer.alloc((512 - (data.length % 512)) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  return Buffer.concat(blocks);
}

/** A pax header entry setting `records` for the entry after it. */
function pax(records: Record<string, string>): Item {
  const lines = Object.entries(records).map(([key, value]) => {
    const rest = Buffer.byteLength(` ${key}=${value}\n`);
    let length = rest + String(rest).length;
    if (String(length).length !== String(rest).length) length = rest + String(length).length;
    return `${length} ${key}=${value}\n`;
  });
  return { name: 'PaxHeader', type: 'x', data: lines.join('') };
}

function entryOf(archive: Archive, name: string): ArchiveEntry {
  const entry = archive.find(name);
  if (entry === undefined) throw new Error(`${name} is not in the archive`);
  return entry;
}

const readText = (archive: Archive, name: string) =>
  new TextDecoder().decode(archive.read(entryOf(archive, name)));

const LONG = `jdk-21/${'deep/'.repeat(30)}file.txt`;

describe('tar files', () => {
  it('read ustar, pax and GNU names, folders and modes', () => {
    const archive = readTarGz(
      gzipSync(
        tar([
          { name: './', type: '5', mode: 0o755 },
          { name: './jdk-21/', type: '5', mode: 0o755 },
          { name: './jdk-21/bin/java', data: 'run me', mode: 0o755 },
          { name: 'file.txt', prefix: 'jdk-21/legal', data: 'notice' },
          pax({ path: LONG, mtime: '1700000000.5' }),
          { name: 'ignored-short-name', data: 'long' },
          { name: '././@LongLink', type: 'L', data: `${LONG}.gnu\0`, gnu: true },
          { name: 'ignored', data: 'gnu long', gnu: true },
          { name: 'old-style-folder/', type: '0' },
        ]),
      ),
    );
    expect(archive.entries.map((e) => [e.name, e.type])).toEqual([
      ['jdk-21', 'directory'],
      ['jdk-21/bin/java', 'file'],
      ['jdk-21/legal/file.txt', 'file'],
      [LONG, 'file'],
      [`${LONG}.gnu`, 'file'],
      ['old-style-folder', 'directory'],
    ]);
    expect(entryOf(archive, 'jdk-21/bin/java')).toMatchObject({ executable: true, size: 6 });
    expect(entryOf(archive, 'jdk-21/legal/file.txt').executable).toBe(false);
    expect(readText(archive, 'jdk-21/legal/file.txt')).toBe('notice');
    expect(readText(archive, LONG)).toBe('long');
    expect(entryOf(archive, LONG).modified).toEqual(new Date(1_700_000_000_500));
    expect(readText(archive, `${LONG}.gnu`)).toBe('gnu long');
  });

  it('refuse names that would leave their folder', () => {
    for (const name of ['../evil', '/etc/evil', 'a/../../evil', 'C:/evil']) {
      expect(() => readTar(tar([{ name, data: 'x' }])), name).toThrow(
        expect.objectContaining({ problem: 'unsafe' }),
      );
    }
    expect(() => readTar(tar([pax({ path: '../evil' }), { name: 'fine', data: 'x' }]))).toThrow(
      expect.objectContaining({ problem: 'unsafe' }),
    );
  });

  it('refuse damaged headers, short data and what is not gzip', () => {
    const good = tar([{ name: 'a.txt', data: 'hello' }]);
    const damaged = Buffer.from(good);
    damaged[0] = 'b'.charCodeAt(0);
    expect(() => readTar(damaged)).toThrow(expect.objectContaining({ problem: 'damaged' }));
    expect(() => readTar(good.subarray(0, 514))).toThrow(
      expect.objectContaining({ problem: 'damaged' }),
    );
    expect(() => readTarGz(good)).toThrow(expect.objectContaining({ problem: 'damaged' }));
    const packed = gzipSync(good);
    expect(() => readTarGz(packed.subarray(0, packed.length - 10))).toThrow(
      expect.objectContaining({ problem: 'damaged' }),
    );
    expect(() => readTar(tar([{ name: 'sparse', type: 'S', data: 'x' }]))).toThrow(
      expect.objectContaining({ problem: 'unsupported' }),
    );
    for (const records of ['garbage', '99 path=x\n', '8 path=x\n', `${'1'.repeat(400)} path=x\n`]) {
      const broken = tar([
        { name: 'PaxHeader', type: 'x', data: records },
        { name: 'a', data: 'x' },
      ]);
      expect(() => readTar(broken), records.slice(0, 12)).toThrow(
        expect.objectContaining({ problem: 'damaged' }),
      );
    }
  });

  it('stop at the limits', () => {
    const items = [
      { name: 'a', data: 'a'.repeat(3000) },
      { name: 'b', data: 'b'.repeat(3000) },
    ];
    expect(() => readTar(tar(items), { maxEntryBytes: 2000 })).toThrow(
      expect.objectContaining({ problem: 'too-big' }),
    );
    expect(() => readTar(tar(items), { maxTotalBytes: 5000 })).toThrow(
      expect.objectContaining({ problem: 'too-big' }),
    );
    expect(() => readTar(tar(items), { maxEntries: 1 })).toThrow(
      expect.objectContaining({ problem: 'too-big' }),
    );
    // A gzip bomb: 20 MB of zeros in a few KB stops at the unpacked size, before the tar is read.
    const bomb = gzipSync(new Uint8Array(20 * 1024 * 1024));
    expect(() => readTarGz(bomb, { maxTotalBytes: 1024 * 1024, maxEntries: 10 })).toThrow(
      expect.objectContaining({ problem: 'too-big' }),
    );
  });
});

describe('unpacking a tar.gz', () => {
  it('writes files and folders, keeping the executable bit', async () => {
    const dir = await tempFolder();
    const archive = gzipSync(
      tar([
        { name: 'jdk/', type: '5', mode: 0o755 },
        { name: 'jdk/bin/java', data: '#!/bin/sh\n', mode: 0o755 },
        { name: 'jdk/release', data: 'JAVA_VERSION="21"\n', mode: 0o644 },
        { name: 'jdk/dev/null', type: '3' },
        { name: 'jdk/lib/copy', type: '1', link: 'jdk/release' },
      ]),
    );
    const written = await extractTarGz(archive, dir);
    expect(written).toEqual(['jdk', 'jdk/bin/java', 'jdk/release', 'jdk/lib/copy']);
    expect(await readFile(join(dir, 'jdk', 'lib', 'copy'), 'utf8')).toBe('JAVA_VERSION="21"\n');
    await expect(stat(join(dir, 'jdk', 'dev'))).rejects.toThrow();
    if (process.platform !== 'win32') {
      expect((await stat(join(dir, 'jdk', 'bin', 'java'))).mode & 0o111).not.toBe(0);
      expect((await stat(join(dir, 'jdk', 'release'))).mode & 0o111).toBe(0);
    }
  });

  it('refuses a link that points outside the folder, whether links are made or not', async () => {
    const dir = await tempFolder();
    for (const link of ['../../outside', '/etc/passwd', 'lib/../../../x']) {
      const archive = gzipSync(tar([{ name: 'jdk/escape', type: '2', link }]));
      for (const links of ['inside', 'skip'] as const) {
        await expect(
          extractTarGz(archive, join(dir, 'out'), { links }),
          link,
        ).rejects.toMatchObject({
          problem: 'unsafe',
        });
      }
    }
    await expect(lstat(join(dir, 'out', 'jdk', 'escape'))).rejects.toThrow();
  });

  it('leaves links out when asked', async () => {
    const dir = await tempFolder();
    const archive = gzipSync(
      tar([
        { name: 'Home/lib/libjli.dylib', data: 'lib' },
        { name: 'MacOS/libjli.dylib', type: '2', link: '../Home/lib/libjli.dylib' },
      ]),
    );
    expect(await extractTarGz(archive, dir, { links: 'skip' })).toEqual(['Home/lib/libjli.dylib']);
    await expect(lstat(join(dir, 'MacOS', 'libjli.dylib'))).rejects.toThrow();
  });

  // Windows needs special rights to make links, so this runs on macOS and Linux.
  it.skipIf(process.platform === 'win32')('makes links that stay inside the folder', async () => {
    const dir = await tempFolder();
    const archive = gzipSync(
      tar([
        { name: 'Home/lib/libjli.dylib', data: 'lib' },
        { name: 'MacOS/libjli.dylib', type: '2', link: '../Home/lib/libjli.dylib' },
      ]),
    );
    await extractTarGz(archive, dir);
    expect(await readlink(join(dir, 'MacOS', 'libjli.dylib'))).toBe('../Home/lib/libjli.dylib');
    expect(await readFile(join(dir, 'MacOS', 'libjli.dylib'), 'utf8')).toBe('lib');
  });

  it('never writes through a link that was already in the folder', async () => {
    const dir = await tempFolder();
    const elsewhere = join(dir, 'elsewhere');
    const out = join(dir, 'out');
    await mkdir(elsewhere);
    await mkdir(out);
    // A junction needs no special rights on Windows; elsewhere this makes an ordinary link.
    await symlink(elsewhere, join(out, 'jdk'), 'junction');
    const archive = gzipSync(tar([{ name: 'jdk/bin/java', data: 'x' }]));
    await expect(extractTarGz(archive, out)).rejects.toMatchObject({ problem: 'unsafe' });
    await expect(stat(join(elsewhere, 'bin'))).rejects.toThrow();
  });
});
