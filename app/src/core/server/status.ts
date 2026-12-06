// The server's status, from the address the player typed.
import { promises as dns, type SrvRecord } from 'node:dns';
import { isIP } from 'node:net';
import { ping as realPing, PingError, type PingAnswer } from './ping.ts';
import { DEFAULT_SERVER_PORT, parseServerAddress } from '../../shared/server-address.ts';
import type { ServerStatus } from '../../shared/types.ts';

export interface ServerCheckTools {
  ping: (host: string, port: number) => Promise<PingAnswer>;
  resolveSrv: (name: string) => Promise<SrvRecord[]>;
}

const realTools: ServerCheckTools = {
  ping: realPing,
  resolveSrv: (name) => dns.resolveSrv(name),
};

export async function checkServer(
  address: string | null,
  tools: ServerCheckTools = realTools,
): Promise<ServerStatus> {
  if (address === null) return { state: 'no-address' };
  const parsed = parseServerAddress(address);
  if (parsed === null) return { state: 'offline', address, problem: 'not-found' };

  let { host } = parsed;
  let port = parsed.port ?? DEFAULT_SERVER_PORT;
  // Like the game: a name without a port may have a DNS record saying where the server really is.
  if (parsed.port === null && isIP(host) === 0) {
    const target = await srvTarget(host, tools);
    if (target !== null) ({ host, port } = target);
  }

  try {
    const answer = await tools.ping(host, port);
    return { state: 'online', address, ...answer };
  } catch (error) {
    if (error instanceof PingError) return { state: 'offline', address, problem: error.problem };
    throw error;
  }
}

async function srvTarget(
  host: string,
  tools: ServerCheckTools,
): Promise<{ host: string; port: number } | null> {
  try {
    const records = await tools.resolveSrv(`_minecraft._tcp.${host}`);
    const best = records.toSorted((a, b) => a.priority - b.priority || b.weight - a.weight)[0];
    return best === undefined ? null : { host: best.name.replace(/\.$/, ''), port: best.port };
  } catch {
    // Most servers have no such record.
    return null;
  }
}
