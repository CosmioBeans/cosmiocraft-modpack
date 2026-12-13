import { createServer, type AddressInfo, type Server } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import {
  chatText,
  parseStatus,
  ping,
  PingError,
  readAnnouncement,
  serverIcon,
} from '../src/core/server/ping.ts';
import {
  encodeVarInt,
  readStatusAnswer,
  readVarInt,
  statusRequest,
} from '../src/core/server/protocol.ts';

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (s) =>
        new Promise<void>((resolve) =>
          s.close(() => {
            resolve();
          }),
        ),
    ),
  );
});

/** A stand-in server on this computer that answers every connection with `reply`. */
async function standInServer(reply: (received: Buffer) => Buffer | null): Promise<number> {
  const server = createServer((socket) => {
    let received = Buffer.alloc(0);
    socket.on('data', (chunk: Buffer) => {
      received = Buffer.concat([received, chunk]);
      const answer = reply(received);
      if (answer !== null) socket.end(answer);
    });
    socket.on('error', () => undefined);
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return (server.address() as AddressInfo).port;
}

function statusAnswer(json: string): Buffer {
  const text = Buffer.from(json, 'utf8');
  const body = Buffer.concat([encodeVarInt(0), encodeVarInt(text.length), text]);
  return Buffer.concat([encodeVarInt(body.length), body]);
}

const STATUS = JSON.stringify({
  version: { name: 'NeoForge 1.21.1', protocol: 767 },
  players: {
    max: 20,
    online: 3,
    sample: [
      { name: 'Alex', id: '1' },
      { name: '§aSunny', id: '2' },
      { name: 'xX_DiamondDigger_Xx', id: '3' },
    ],
  },
  description: { text: '', extra: [{ text: 'A CosmioCraft ' }, { text: '§lserver' }] },
});

describe('the protocol', () => {
  it('writes and reads VarInts as Minecraft does', () => {
    expect([...encodeVarInt(0)]).toEqual([0x00]);
    expect([...encodeVarInt(300)]).toEqual([0xac, 0x02]);
    expect([...encodeVarInt(-1)]).toEqual([0xff, 0xff, 0xff, 0xff, 0x0f]);
    expect(readVarInt(Buffer.from([0xac, 0x02]))).toEqual({ value: 300, size: 2 });
    expect(readVarInt(Buffer.from([0xff, 0xff, 0xff, 0xff, 0x0f]))).toEqual({ value: -1, size: 5 });
    expect(readVarInt(Buffer.from([0xac]))).toBeNull();
    expect(() => readVarInt(Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff, 0x01]))).toThrow();
  });

  it('sends a handshake for the status, then asks for it', () => {
    const request = statusRequest('play.example.com', 25565);
    const length = readVarInt(request);
    expect(length).not.toBeNull();
    const handshake = request.subarray(length?.size, (length?.size ?? 0) + (length?.value ?? 0));
    expect(handshake[0]).toBe(0x00);
    expect(handshake.includes(Buffer.from('play.example.com'))).toBe(true);
    expect(handshake.at(-1)).toBe(1);
    expect([...request.subarray(-2)]).toEqual([0x01, 0x00]);
  });

  it('waits for the whole answer, then reads it', () => {
    const answer = statusAnswer('{"a":1}');
    expect(readStatusAnswer(answer.subarray(0, 4))).toBeNull();
    expect(readStatusAnswer(answer)).toBe('{"a":1}');
    expect(() => readStatusAnswer(Buffer.from([0x02, 0x05, 0x00]))).toThrow();
  });
});

describe('the status', () => {
  it('reads players, names and the message without colour codes', () => {
    expect(parseStatus(STATUS)).toEqual({
      playersOnline: 3,
      playersMax: 20,
      players: ['Alex', 'Sunny', 'xX_DiamondDigger_Xx'],
      motd: 'A CosmioCraft server',
      icon: null,
      pack: null,
      restartAt: null,
      maintenance: false,
      day: null,
    });
  });

  it('copes with servers that share little', () => {
    expect(parseStatus('{"description":"Hi"}')).toEqual({
      playersOnline: 0,
      playersMax: 0,
      players: [],
      motd: 'Hi',
      icon: null,
      pack: null,
      restartAt: null,
      maintenance: false,
      day: null,
    });
    expect(chatText([{ text: 'a' }, 'b', { extra: ['c'] }])).toBe('abc');
  });
});

describe("a CosmioCraft server's announcement", () => {
  it('reads the pack version, a planned restart, maintenance and the day', () => {
    const status = JSON.stringify({
      description: 'Welcome',
      players: { online: 0, max: 10 },
      cosmiocraft: { v: 1, pack: '1.2.1', restartAt: 1_800_000_000, maintenance: true, day: 412 },
    });
    expect(parseStatus(status)).toMatchObject({
      pack: '1.2.1',
      restartAt: 1_800_000_000_000,
      maintenance: true,
      day: 412,
    });
  });

  it('skips fields it does not know, and wrong values', () => {
    expect(
      readAnnouncement(
        { v: 1, pack: 'latest', restartAt: 'soon', maintenance: 'yes', day: -3, colour: 'red' },
        '',
      ),
    ).toEqual({ pack: null, restartAt: null, maintenance: false, day: null });
    expect(readAnnouncement({ v: 1, restartAt: null, day: 2.5 }, '')).toMatchObject({
      restartAt: null,
      day: null,
    });
    expect(readAnnouncement({ v: 1, pack: '1.3.0-beta.1' }, '').pack).toBe('1.3.0-beta.1');
  });

  it('skips an object of a newer format, or one without a format', () => {
    const newer = { v: 2, pack: '9.0.0', maintenance: true, day: 5 };
    expect(readAnnouncement(newer, '')).toEqual({
      pack: null,
      restartAt: null,
      maintenance: false,
      day: null,
    });
    expect(readAnnouncement({ pack: '1.2.1' }, '').pack).toBeNull();
    expect(readAnnouncement([1, 2], '').pack).toBeNull();
  });

  it("falls back to a version in the server's message", () => {
    expect(readAnnouncement(undefined, 'Welcome to CosmioCraft 1.2.1').pack).toBe('1.2.1');
    expect(readAnnouncement(undefined, 'cosmiocraft v1.2.0. Have fun').pack).toBe('1.2.0');
    expect(readAnnouncement(undefined, 'CosmioCraft 1.2.1-beta.1').pack).toBeNull();
    expect(readAnnouncement(undefined, 'CosmioCraft 1.2.1.4').pack).toBeNull();
    expect(readAnnouncement(undefined, 'A CosmioCraft server').pack).toBeNull();
    // The object's version wins; without one, the message still counts.
    expect(readAnnouncement({ v: 1, pack: '1.2.1' }, 'CosmioCraft 1.0.0').pack).toBe('1.2.1');
    expect(readAnnouncement({ v: 1, day: 3 }, 'CosmioCraft 1.0.0').pack).toBe('1.0.0');
    const status = JSON.stringify({
      description: { text: '', extra: [{ text: '§6CosmioCraft ' }, { text: '1.1.1' }] },
    });
    expect(parseStatus(status).pack).toBe('1.1.1');
  });

  it("keeps the server's icon only when it is a PNG", () => {
    expect(serverIcon('data:image/png;base64,iVBORw0K\nGgo=')).toBe(
      'data:image/png;base64,iVBORw0KGgo=',
    );
    expect(serverIcon('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
    expect(serverIcon('https://example.com/icon.png')).toBeNull();
    expect(serverIcon('data:image/png;base64,')).toBeNull();
    expect(serverIcon(42)).toBeNull();
    expect(serverIcon(`data:image/png;base64,${'A'.repeat(300_000)}`)).toBeNull();
  });
});

describe('ping', () => {
  it('asks a server for its status', async () => {
    const port = await standInServer((received) =>
      received.length >= statusRequest('127.0.0.1', 1).length ? statusAnswer(STATUS) : null,
    );
    const answer = await ping('127.0.0.1', port);
    expect(answer.playersOnline).toBe(3);
    expect(answer.players).toContain('Alex');
  });

  it('says when nothing is listening', async () => {
    const port = await standInServer(() => null);
    await new Promise<void>((resolve) =>
      servers.pop()?.close(() => {
        resolve();
      }),
    );
    await expect(ping('127.0.0.1', port)).rejects.toMatchObject({ problem: 'refused' });
  });

  it("says when the server doesn't answer in time", async () => {
    const port = await standInServer(() => null);
    await expect(ping('127.0.0.1', port, 200)).rejects.toMatchObject({ problem: 'no-answer' });
  });

  it("says when something answers that isn't a Minecraft server", async () => {
    const port = await standInServer(() => Buffer.from('HTTP/1.1 400 Bad Request\r\n\r\n'));
    const error: unknown = await ping('127.0.0.1', port).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PingError);
    expect(error).toMatchObject({ problem: 'bad-reply' });
  });
});
