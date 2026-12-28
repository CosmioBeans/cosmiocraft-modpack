import type { SrvRecord } from 'node:dns';
import { describe, expect, it, vi } from 'vitest';
import { PingError, type PingAnswer } from '../src/core/server/ping.ts';
import { checkServer, type ServerCheckTools } from '../src/core/server/status.ts';

const ONLINE: PingAnswer = {
  playersOnline: 1,
  playersMax: 10,
  players: ['Alex'],
  motd: 'Hi',
  icon: null,
  pack: '1.2.1',
  restartAt: null,
  maintenance: false,
  day: 12,
  milestones: null,
};

function tools(srv: SrvRecord[] | Error = new Error('none')): ServerCheckTools {
  return {
    ping: vi.fn(() => Promise.resolve(ONLINE)),
    resolveSrv: vi.fn(() => (srv instanceof Error ? Promise.reject(srv) : Promise.resolve(srv))),
  };
}

describe('checking the server', () => {
  it('has nothing to check without an address', async () => {
    expect(await checkServer(null, tools())).toEqual({ state: 'no-address' });
  });

  it('pings the address and port the player typed', async () => {
    const t = tools();
    expect(await checkServer('play.example.com:25570', t)).toEqual({
      state: 'online',
      address: 'play.example.com:25570',
      ...ONLINE,
    });
    expect(t.ping).toHaveBeenCalledWith('play.example.com', 25570);
    expect(t.resolveSrv).not.toHaveBeenCalled();
  });

  it('follows a DNS SRV record when there is no port, like the game', async () => {
    const t = tools([
      { name: 'backup.example.net.', port: 25590, priority: 20, weight: 0 },
      { name: 'mc.example.net.', port: 25580, priority: 10, weight: 5 },
    ]);
    await checkServer('example.com', t);
    expect(t.resolveSrv).toHaveBeenCalledWith('_minecraft._tcp.example.com');
    expect(t.ping).toHaveBeenCalledWith('mc.example.net', 25580);
  });

  it('uses port 25565 when there is no SRV record', async () => {
    const t = tools();
    await checkServer('example.com', t);
    expect(t.ping).toHaveBeenCalledWith('example.com', 25565);
  });

  it("doesn't look up SRV records for IP addresses", async () => {
    const t = tools();
    await checkServer('203.0.113.5', t);
    expect(t.resolveSrv).not.toHaveBeenCalled();
    expect(t.ping).toHaveBeenCalledWith('203.0.113.5', 25565);
  });

  it('passes on why the server could not be reached', async () => {
    const t = tools();
    vi.mocked(t.ping).mockRejectedValue(new PingError('refused', 'no'));
    expect(await checkServer('example.com', t)).toEqual({
      state: 'offline',
      address: 'example.com',
      problem: 'refused',
    });
  });

  it('treats an address it cannot read as one that leads nowhere', async () => {
    expect(await checkServer('not an address', tools())).toEqual({
      state: 'offline',
      address: 'not an address',
      problem: 'not-found',
    });
  });
});
