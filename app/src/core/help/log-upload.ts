// The game log, cleaned, for upload to mclo.gs: a paste site for Minecraft logs that answers with a link others can
// open. Nothing leaves the computer until the player has seen the cleaned text and sent it (see
// service/log-upload.ts). The log is data from the game and its mods: it is cleaned and sent, never acted on.
//
// This module, service/log-upload.ts and renderer/pages/help/LogUpload.tsx are the whole feature, with
// 'api.mclo.gs' in http.ts's ALLOWED_HOSTS and 'https://mclo.gs/' in shared/app.ts's links.
import { join } from 'node:path';
import { readHeadAndTail } from './crashes.ts';
import { findPlayerNames, findPlayerUuids, redact } from './redact.ts';
import { findSignedIn, NONE_SIGNED_IN, type SignedIn } from './signed-in.ts';
import type { Http } from '../http.ts';

export const UPLOAD_URL = 'https://api.mclo.gs/1/log';
/** Where mclo.gs's links point. */
export const LOG_PAGE_PREFIX = 'https://mclo.gs/';
/** mclo.gs keeps at most 25,000 lines and 10 MiB of a log; the start and the end of a longer one are sent. */
export const MAX_LINES = 25_000;
const HEAD_BYTES = 1024 * 1024;
const TAIL_BYTES = 4 * 1024 * 1024;

/** What takes the place of an address (an IP address, or a server's host name) in a cleaned log. */
export const ADDRESS = '<address>';
const PLAYER = '<player>';

// IPv4, not as part of a longer dotted number (a four-part version is taken out too, which is the safer mistake).
const IPV4 =
  /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.]*\d)/g;
// IPv6, written out (five groups or more) or shortened with "::"; times like 11:00:00 have fewer groups.
const IPV6 =
  /(?<![\w:])(?:(?:[0-9a-f]{1,4}:){4,7}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}:){1,6}:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})(?![\w:])/gi;
// The servers the game connects to, by name: Minecraft's "Connecting to host, port", Simple Voice Chat's server,
// and the launcher's quick-play arguments.
const CONNECTING = /(Connecting to )[^\s,]+(,\s*\d+)/g;
const VOICE_SERVER = /(voice chat server:?\s*'?)[^'\s]+/gi;
const SERVER_FLAGS = /(--(?:server|quickPlayMultiplayer)["']?[\s,=:"']+)[^\s,\]"']+/gi;
// Other players, as chat lines show them: "[CHAT] <Name> text" and "[CHAT] Name joined the game".
const CHAT_NAME = /(\[CHAT\]\s+(?:\[[^\]]*\]\s+)?<)[A-Za-z0-9_]{3,16}(>)/g;
const CHAT_EVENT =
  /(\[CHAT\]\s+)[A-Za-z0-9_]{3,16}( (?:joined the game|left the game|has made the advancement|has completed the challenge|has reached the goal|was |died|fell |drowned|burned|blew up|hit the ground))/g;

export interface CleanedLog {
  /** The file it came from, by name. */
  file: string;
  text: string;
  lines: number;
  /** The log was longer than mclo.gs keeps: its start or middle was left out. */
  cut: boolean;
}

/**
 * Takes out what a log shouldn't show strangers: sign-in tokens, session and account ids, the --accessToken and
 * --uuid arguments, player names (the signed-in ones everywhere, others in chat lines), the user's name in folder
 * paths, IP addresses and the servers' host names. signedIn: accounts known from the game's other logs, for a log
 * without a sign-in line of its own.
 */
export function cleanLog(
  text: string,
  homeDir: string,
  signedIn: SignedIn = NONE_SIGNED_IN,
): string {
  const others = chatNames(text);
  const cleaned = redact(text, {
    homeDir,
    userNames: [...findPlayerNames(text), ...signedIn.names],
    userUuids: [...findPlayerUuids(text), ...signedIn.uuids],
  })
    .replace(CONNECTING, `$1${ADDRESS}$2`)
    .replace(VOICE_SERVER, `$1${ADDRESS}`)
    .replace(SERVER_FLAGS, `$1${ADDRESS}`)
    .replace(IPV6, ADDRESS)
    .replace(IPV4, ADDRESS)
    .replace(CHAT_NAME, `$1${PLAYER}$2`)
    .replace(CHAT_EVENT, `$1${PLAYER}$2`);
  return hideInChat(cleaned, others);
}

/** The other players the chat lines name: who talked, joined, left or died. */
function chatNames(text: string): Set<string> {
  const names = new Set<string>();
  for (const pattern of [CHAT_NAME, CHAT_EVENT]) {
    for (const match of text.matchAll(pattern)) {
      const name = /[A-Za-z0-9_]{3,16}/.exec(match[0].slice(match[1]?.length ?? 0))?.[0];
      if (name !== undefined) names.add(name);
    }
  }
  return names;
}

/**
 * Those names in every chat line, whatever its form ("Teleported Name to Other", a mod's message), not only the forms
 * the patterns know. Outside chat lines a name may also be a word a mod logs, so it stays there.
 */
function hideInChat(text: string, names: Set<string>): string {
  if (names.size === 0) return text;
  // Minecraft names are letters, digits and underscores only: nothing to escape.
  const name = new RegExp(`(<[a-z-]+>)|(?<![\\w])(?:${[...names].join('|')})(?![\\w])`, 'gi');
  return text.replace(/^.*\[CHAT\].*$/gm, (line) =>
    line.replace(name, (_found, marker?: string) => marker ?? PLAYER),
  );
}

/** The game's latest.log, cleaned and cut to what mclo.gs keeps; null when the game folder has none. */
export async function readCleanLog(gameDir: string, homeDir: string): Promise<CleanedLog | null> {
  const read = await readHeadAndTail(join(gameDir, 'logs', 'latest.log'), HEAD_BYTES, TAIL_BYTES);
  if (read === null) return null;
  const signedIn = await findSignedIn(gameDir);
  // A log ends with a line break, which starts no line of its own.
  let lines = cleanLog(read.text, homeDir, signedIn)
    .replace(/\r?\n$/, '')
    .split('\n');
  let cut = read.leftOut > 0;
  if (lines.length > MAX_LINES) {
    // The start says how the game was set up and the end what went wrong: both stay.
    lines = [...lines.slice(0, 2_000), '', '[...]', '', ...lines.slice(-(MAX_LINES - 2_004))];
    cut = true;
  }
  return { file: 'latest.log', text: lines.join('\n'), lines: lines.length, cut };
}

export class LogUploadError extends Error {
  override name = 'LogUploadError';
}

/** Sends a cleaned log to mclo.gs; answers with the log's page. */
export async function uploadLog(http: Http, text: string): Promise<string> {
  const answer = await http.postForm(UPLOAD_URL, { content: text });
  let value: unknown;
  try {
    value = JSON.parse(answer);
  } catch (error) {
    throw new LogUploadError("mclo.gs's answer isn't JSON", { cause: error });
  }
  const result = value as { success?: unknown; url?: unknown; error?: unknown };
  if (result.success !== true || typeof result.url !== 'string') {
    const reason = typeof result.error === 'string' ? result.error : 'no reason given';
    throw new LogUploadError(`mclo.gs didn't take the log (${reason.slice(0, 200)})`);
  }
  if (!result.url.startsWith(LOG_PAGE_PREFIX) || !URL.canParse(result.url)) {
    throw new LogUploadError(
      `mclo.gs answered with an unexpected link: ${result.url.slice(0, 200)}`,
    );
  }
  return result.url;
}
