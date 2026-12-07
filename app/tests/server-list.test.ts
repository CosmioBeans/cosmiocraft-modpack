import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  NbtError,
  decodeModifiedUtf8,
  encodeModifiedUtf8,
  readNbt,
  writeNbt,
  type Tag,
} from '../src/core/game/nbt.ts';
import {
  SERVERS_FILE,
  addToServerList,
  putServerInGame,
  sameServer,
} from '../src/core/game/server-list.ts';
import type { Log } from '../src/core/log.ts';

// NBT bytes made by hand from the format's rules, so the reader is checked against the format, not against the writer.
const bytes = (...parts: number[][]) => Uint8Array.from(parts.flat());
const str = (s: string) => {
  const encoded = [...Buffer.from(s, 'ascii')];
  return [encoded.length >> 8, encoded.length & 0xff, ...encoded];
};
const named = (id: number, name: string) => [id, ...str(name)];
const int = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];

/** servers.dat as the game writes it: a server with an icon and a resource pack answer, and a hidden one. */
const GAME_FILE = bytes(
  [10, ...str('')],
  [...named(9, 'servers'), 10, ...int(2)],
  [...named(8, 'name'), ...str('Home')],
  [...named(8, 'ip'), ...str('play.example.com')],
  [...named(8, 'icon'), ...str('iVBORw0KGgo=')],
  [...named(1, 'acceptTextures'), 1],
  [0],
  [...named(8, 'name'), ...str('Quick play')],
  [...named(8, 'ip'), ...str('cosmio.example.net')],
  [...named(1, 'hidden'), 1],
  [0],
  [0],
);

function serversIn(file: Uint8Array): { name: string; ip: string; hidden: boolean }[] {
  const list = readNbt(file).get('servers');
  if (list?.type !== 'list') throw new Error('no list');
  return list.value.map((entry) => {
    if (entry.type !== 'compound') throw new Error('not a server');
    const get = (key: string) => {
      const tag = entry.value.get(key);
      return tag?.type === 'string' ? tag.value : '';
    };
    const hidden = entry.value.get('hidden');
    return {
      name: get('name'),
      ip: get('ip'),
      hidden: hidden?.type === 'byte' && hidden.value === 1,
    };
  });
}

const quietLog = () => ({ info: vi.fn<Log['info']>(), warn: vi.fn<Log['warn']>() });

describe('NBT', () => {
  it("reads the game's servers.dat and writes it back byte for byte", () => {
    const root = readNbt(GAME_FILE);
    expect(serversIn(GAME_FILE)).toEqual([
      { name: 'Home', ip: 'play.example.com', hidden: false },
      { name: 'Quick play', ip: 'cosmio.example.net', hidden: true },
    ]);
    expect(writeNbt(root)).toEqual(GAME_FILE);
  });

  it('keeps every kind of value as it was', () => {
    const root = new Map<string, Tag>([
      ['byte', { type: 'byte', value: -5 }],
      ['short', { type: 'short', value: -300 }],
      ['int', { type: 'int', value: 2_000_000_000 }],
      ['long', { type: 'long', value: -9_000_000_000_000_000_000n }],
      ['float', { type: 'float', value: 1.5 }],
      ['double', { type: 'double', value: Math.PI }],
      ['bytes', { type: 'byteArray', value: Int8Array.from([1, -2, 3]) }],
      ['text', { type: 'string', value: 'Hola, ñandú 😀' }],
      ['empty', { type: 'list', of: 'end', value: [] }],
      [
        'nested',
        {
          type: 'list',
          of: 'list',
          value: [{ type: 'list', of: 'int', value: [{ type: 'int', value: 7 }] }],
        },
      ],
      ['inner', { type: 'compound', value: new Map([['x', { type: 'short', value: 1 }]]) }],
      ['ints', { type: 'intArray', value: Int32Array.from([1, -1]) }],
      ['longs', { type: 'longArray', value: BigInt64Array.from([1n, -1n]) }],
    ]);
    const once = writeNbt(root);
    expect(readNbt(once)).toEqual(root);
    expect(writeNbt(readNbt(once))).toEqual(once);
  });

  it("writes text in Java's modified UTF-8", () => {
    expect([...encodeModifiedUtf8('\0')]).toEqual([0xc0, 0x80]);
    expect([...encodeModifiedUtf8('é€')]).toEqual([0xc3, 0xa9, 0xe2, 0x82, 0xac]);
    // A character outside the first 65536 goes as its two UTF-16 halves, three bytes each.
    expect([...encodeModifiedUtf8('😀')]).toEqual([0xed, 0xa0, 0xbd, 0xed, 0xb8, 0x80]);
    expect(decodeModifiedUtf8(encodeModifiedUtf8('a\0é€😀'))).toBe('a\0é€😀');
  });

  it('refuses bytes that are not NBT', () => {
    expect(() => readNbt(GAME_FILE.subarray(0, 40))).toThrow(NbtError);
    expect(() => readNbt(Uint8Array.from([1, 2, 3]))).toThrow(NbtError);
    expect(() => readNbt(new Uint8Array(0))).toThrow(NbtError);
    // A list that claims far more items than the file has bytes.
    expect(() => readNbt(bytes([10, ...str(''), ...named(9, 'x'), 10, ...int(1_000_000)]))).toThrow(
      NbtError,
    );
  });
});

describe("the game's server list", () => {
  it('starts a list when the game has none', async () => {
    const dir = await tempFolder();
    expect(await addToServerList(dir, 'play.example.com')).toBe('added');
    expect(serversIn(await readFile(join(dir, SERVERS_FILE)))).toEqual([
      { name: 'CosmioCraft', ip: 'play.example.com', hidden: false },
    ]);
    expect(await readdir(dir)).toEqual([SERVERS_FILE]);
  });

  it('puts the server at the top and keeps the rest exactly, with a copy of the old list', async () => {
    const dir = await tempFolder();
    await writeFile(join(dir, SERVERS_FILE), GAME_FILE);
    const now = new Date(2026, 11, 6, 18, 30, 0);
    expect(await addToServerList(dir, 'mc.example.org:25566', null, now)).toBe('added');

    const after = await readFile(join(dir, SERVERS_FILE));
    expect(serversIn(after).map((s) => s.ip)).toEqual([
      'mc.example.org:25566',
      'play.example.com',
      'cosmio.example.net',
    ]);
    // The old servers are the same NBT, icon and answers included.
    const list = readNbt(after).get('servers');
    const before = readNbt(GAME_FILE).get('servers');
    expect(list?.type === 'list' && list.value.slice(1)).toEqual(
      before?.type === 'list' && before.value,
    );
    expect(await readFile(join(dir, 'backups', 'servers-2026-12-06_18-30-00.dat'))).toEqual(
      Buffer.from(GAME_FILE),
    );
  });

  it('leaves the list alone when it already shows the server', async () => {
    const dir = await tempFolder();
    await writeFile(join(dir, SERVERS_FILE), GAME_FILE);
    expect(await addToServerList(dir, 'PLAY.example.com:25565')).toBe('already-there');
    expect(await readFile(join(dir, SERVERS_FILE))).toEqual(Buffer.from(GAME_FILE));
    expect(await readdir(dir)).toEqual([SERVERS_FILE]);
  });

  it("adds a server the game only keeps hidden, from a launcher's Quick Play", async () => {
    const dir = await tempFolder();
    await writeFile(join(dir, SERVERS_FILE), GAME_FILE);
    expect(await addToServerList(dir, 'cosmio.example.net')).toBe('added');
    expect(serversIn(await readFile(join(dir, SERVERS_FILE)))[0]).toEqual({
      name: 'CosmioCraft',
      ip: 'cosmio.example.net',
      hidden: false,
    });
  });

  it("corrects its own entry when the address changes, and no one else's", async () => {
    const dir = await tempFolder();
    await addToServerList(dir, 'old.example.com');
    expect(await addToServerList(dir, 'new.example.com', 'old.example.com')).toBe('changed');
    expect(serversIn(await readFile(join(dir, SERVERS_FILE)))).toEqual([
      { name: 'CosmioCraft', ip: 'new.example.com', hidden: false },
    ]);

    // The player's own entry for the old address keeps it; the new one is added.
    await writeFile(join(dir, SERVERS_FILE), GAME_FILE);
    expect(await addToServerList(dir, 'new.example.com', 'play.example.com')).toBe('added');
    expect(serversIn(await readFile(join(dir, SERVERS_FILE))).map((s) => s.ip)).toEqual([
      'new.example.com',
      'play.example.com',
      'cosmio.example.net',
    ]);
  });

  it("never changes a file it can't read", async () => {
    const dir = await tempFolder();
    const damaged = Uint8Array.from([10, 0, 0, 9, 0, 7, 115]);
    await writeFile(join(dir, SERVERS_FILE), damaged);
    await expect(addToServerList(dir, 'play.example.com')).rejects.toThrow(NbtError);
    expect(await readFile(join(dir, SERVERS_FILE))).toEqual(Buffer.from(damaged));

    const log = quietLog();
    await putServerInGame(dir, 'play.example.com', log);
    expect(log.warn).toHaveBeenCalledOnce();
    expect(await readFile(join(dir, SERVERS_FILE))).toEqual(Buffer.from(damaged));
  });

  it('does nothing without a game folder or an address', async () => {
    const dir = await tempFolder();
    const log = quietLog();
    await putServerInGame(null, 'play.example.com', log);
    await putServerInGame(dir, null, log);
    await putServerInGame(join(dir, 'not-there'), 'play.example.com', log);
    expect(await readdir(dir)).toEqual([]);
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('counts addresses the same when the game would reach the same server', () => {
    expect(sameServer('Play.Example.com', 'play.example.com:25565')).toBe(true);
    expect(sameServer('play.example.com.', 'play.example.com')).toBe(true);
    expect(sameServer('play.example.com:25566', 'play.example.com')).toBe(false);
    expect(sameServer('play.example.com', 'example.com')).toBe(false);
  });
});
