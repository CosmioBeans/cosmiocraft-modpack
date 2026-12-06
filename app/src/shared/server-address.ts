// Server addresses as players type them: "play.example.com", "play.example.com:25566", "203.0.113.5",
// "[2001:db8::1]:25565" or a bare IPv6 address. Used by the core to connect and by the screens to check typing.

export const DEFAULT_SERVER_PORT = 25565;

export interface ServerAddress {
  host: string;
  /** null when the player gave none: the core then looks for a DNS SRV record, then uses 25565. */
  port: number | null;
}

const HOST_NAME =
  /^(?=.{1,253}$)[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?(?:\.[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?)*\.?$/;
const IPV6 = /^[0-9a-f:.]+$/;

export function parseServerAddress(text: string): ServerAddress | null {
  const s = text.trim().toLowerCase();
  if (s.length === 0 || s.length > 300) return null;

  if (s.startsWith('[')) {
    const end = s.indexOf(']');
    if (end < 0) return null;
    const host = s.slice(1, end);
    const rest = s.slice(end + 1);
    if (!isIpv6(host)) return null;
    if (rest === '') return { host, port: null };
    if (!rest.startsWith(':')) return null;
    const port = parsePort(rest.slice(1));
    return port === null ? null : { host, port };
  }

  const colons = s.split(':').length - 1;
  if (colons > 1) return isIpv6(s) ? { host: s, port: null } : null;
  if (colons === 1) {
    const [host = '', portText = ''] = s.split(':');
    const port = parsePort(portText);
    return port !== null && HOST_NAME.test(host) ? { host: host.replace(/\.$/, ''), port } : null;
  }

  return HOST_NAME.test(s) ? { host: s.replace(/\.$/, ''), port: null } : null;
}

function parsePort(text: string): number | null {
  if (!/^\d{1,5}$/.test(text)) return null;
  const port = Number(text);
  return port >= 1 && port <= 65535 ? port : null;
}

function isIpv6(text: string): boolean {
  return text.includes(':') && IPV6.test(text) && text.length <= 45;
}
