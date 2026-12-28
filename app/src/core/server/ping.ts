// Asks a Minecraft server for its status, as the game's server list does. A CosmioCraft server may also say which
// pack version it runs, a planned restart, maintenance and the world's day, in a "cosmiocraft" object of its own
// in the status (see readAnnouncement); a server without it may name the version in its message instead. A server
// set to share them adds its world's firsts and Common Works to that object (see readMilestones).
import { connect } from 'node:net';
import { isObject } from '../files.ts';
import { readStatusAnswer, statusRequest } from './protocol.ts';
import type {
  CommonWork,
  ServerFirst,
  ServerMilestones,
  ServerProblem,
} from '../../shared/types.ts';

/** What a CosmioCraft server says about itself. Every field is null (or false) when it doesn't say. */
export interface PackAnnouncement {
  /** The pack version the server runs, such as "1.2.1". */
  pack: string | null;
  /** When the server plans to restart, in milliseconds since 1970. */
  restartAt: number | null;
  maintenance: boolean;
  /** The world's day. */
  day: number | null;
  /** The world's firsts and Common Works, when the server shares them. */
  milestones: ServerMilestones | null;
}

export interface PingAnswer extends PackAnnouncement {
  playersOnline: number;
  playersMax: number;
  players: string[];
  motd: string;
  /** The server's icon, a 64 by 64 PNG as a data: address, or null when it has none. */
  icon: string | null;
}

/**
 * The newest "cosmiocraft" object this app reads ("v"). A newer one is skipped whole: its fields may mean
 * something else. Servers add fields to version 1 freely; fields the app doesn't know are skipped.
 */
export const ANNOUNCEMENT_FORMAT = 1;

export class PingError extends Error {
  readonly problem: ServerProblem;

  constructor(problem: ServerProblem, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'PingError';
    this.problem = problem;
  }
}

/** NeoForge servers list their mods in the answer, so it can be large, but never this large. */
const MAX_ANSWER_BYTES = 4 * 1024 * 1024;

export function ping(host: string, port: number, timeoutMs = 6000): Promise<PingAnswer> {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port });
    let received = Buffer.alloc(0);
    const fail = (error: PingError): void => {
      socket.destroy();
      reject(error);
    };

    socket.setTimeout(timeoutMs, () => {
      fail(new PingError('no-answer', `No answer from ${host}:${port} in ${timeoutMs} ms`));
    });
    socket.once('connect', () => socket.write(statusRequest(host, port)));
    socket.on('data', (chunk: Buffer) => {
      received = Buffer.concat([received, chunk]);
      try {
        if (received.length > MAX_ANSWER_BYTES) throw new RangeError('The answer is too large');
        const text = readStatusAnswer(received);
        if (text === null) return;
        socket.destroy();
        resolve(parseStatus(text));
      } catch (error) {
        fail(
          new PingError('bad-reply', `${host}:${port} isn't a Minecraft server`, { cause: error }),
        );
      }
    });
    socket.once('error', (error: NodeJS.ErrnoException) => {
      fail(new PingError(problemOf(error.code), error.message, { cause: error }));
    });
    // A promise settles once, so this does nothing after an answer.
    socket.once('close', () => {
      fail(new PingError('bad-reply', `${host}:${port} hung up`));
    });
  });
}

function problemOf(code: string | undefined): ServerProblem {
  switch (code) {
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
    case 'EAI_FAIL':
      return 'not-found';
    case 'ECONNREFUSED':
      return 'refused';
    case 'ECONNRESET':
    case 'EPIPE':
      return 'bad-reply';
    default:
      return 'no-answer';
  }
}

export function parseStatus(text: string): PingAnswer {
  const status: unknown = JSON.parse(text);
  if (!isObject(status)) throw new TypeError('The status is not an object');
  const players = isObject(status.players) ? status.players : {};
  const sample = Array.isArray(players.sample) ? players.sample : [];
  const motd = chatText(status.description)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line !== '')
    .join('\n');
  return {
    playersOnline: count(players.online),
    playersMax: count(players.max),
    players: sample
      .map((p) => (isObject(p) && typeof p.name === 'string' ? stripFormatting(p.name) : ''))
      .filter((name) => name !== ''),
    motd,
    icon: serverIcon(status.favicon),
    ...readAnnouncement(status.cosmiocraft, motd),
  };
}

/** A pack version as a server states it: "1.2.1", or one with a pre-release part such as "1.3.0-beta.1". */
const PACK_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
/** "CosmioCraft 1.2.1" anywhere in the server's message; "1.2.1." at the end of a sentence counts too. */
const MOTD_VERSION = /\bCosmioCraft\s+v?(\d+\.\d+\.\d+)(?![\d-]|\.\d)/i;
/** Seconds since 1970 up to the year 5138; a larger number is not a time in seconds. */
const MAX_EPOCH_SECONDS = 1e11;

/**
 * The server's "cosmiocraft" object: {"v": 1, "pack": "1.2.1", "restartAt": <seconds since 1970, or null>,
 * "maintenance": <true or false>, "day": <the world's day>}. Without one, or without a version in it, a
 * "CosmioCraft <x.y.z>" in the server's message stands in for the version.
 */
export function readAnnouncement(value: unknown, motd: string): PackAnnouncement {
  const known =
    isObject(value) &&
    typeof value.v === 'number' &&
    Number.isInteger(value.v) &&
    value.v >= 1 &&
    value.v <= ANNOUNCEMENT_FORMAT
      ? value
      : null;
  const pack = typeof known?.pack === 'string' && PACK_VERSION.test(known.pack) ? known.pack : null;
  const restart = known?.restartAt;
  const day = known?.day;
  return {
    pack: pack ?? MOTD_VERSION.exec(motd)?.[1] ?? null,
    restartAt: epochMs(restart),
    maintenance: known?.maintenance === true,
    day: typeof day === 'number' && Number.isInteger(day) && day >= 0 ? day : null,
    milestones: readMilestones(known?.milestones),
  };
}

/** The most firsts and goals the app takes from one answer. */
const MAX_FIRSTS = 12;
const MAX_WORKS = 8;
/** A name or title in the milestones: one line, no longer than a title is. */
const MAX_NAME_CHARS = 80;

function shortText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = stripFormatting(value).replace(/\s+/g, ' ').trim();
  return text === '' || text.length > MAX_NAME_CHARS ? null : text;
}

function epochMs(value: unknown): number | null {
  return typeof value === 'number' &&
    Number.isFinite(value) &&
    value > 0 &&
    value < MAX_EPOCH_SECONDS
    ? Math.round(value * 1000)
    : null;
}

/**
 * The object's "milestones", from a server that shares them: {"dimensions": [{id, name, time}], "advancements":
 * [{id, title, name, time}], "chapters": [{id, title, party, time}], "works": [{goal, score, next}]}, times in
 * seconds since 1970. An entry that isn't in that form is left out; null without the key.
 */
export function readMilestones(value: unknown): ServerMilestones | null {
  if (!isObject(value)) return null;
  const list = (key: string) => {
    const items = value[key];
    return Array.isArray(items) ? items.filter(isObject) : [];
  };
  const firsts: ServerFirst[] = [];
  for (const item of list('dimensions')) {
    const [id, who, time] = [shortText(item.id), shortText(item.name), epochMs(item.time)];
    if (id !== null && who !== null && time !== null)
      firsts.push({ kind: 'dimension', id, who, time });
  }
  for (const kind of ['advancement', 'chapter'] as const) {
    for (const item of list(`${kind}s`)) {
      const who = shortText(kind === 'chapter' ? item.party : item.name);
      const [id, title, time] = [shortText(item.id), shortText(item.title), epochMs(item.time)];
      if (id !== null && title !== null && who !== null && time !== null) {
        firsts.push({ kind, id, title, who, time });
      }
    }
  }
  const works: CommonWork[] = [];
  for (const item of list('works')) {
    const goal = shortText(item.goal);
    const { score, next } = item;
    if (goal === null || typeof score !== 'number' || !Number.isInteger(score) || score < 0)
      continue;
    works.push({
      goal,
      score,
      next: typeof next === 'number' && Number.isInteger(next) && next > score ? next : null,
    });
  }
  return {
    firsts: firsts.toSorted((a, b) => b.time - a.time).slice(0, MAX_FIRSTS),
    works: works.slice(0, MAX_WORKS),
  };
}

/** Minecraft's own icons are 64 by 64 pixels, a few kilobytes; a much larger answer is not one. */
const MAX_ICON_CHARS = 256 * 1024;

/** The status's icon as a data: address of a PNG, without the line breaks some servers put in; null otherwise. */
export function serverIcon(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > MAX_ICON_CHARS) return null;
  const data = /^data:image\/png;base64,([A-Za-z0-9+/=\s]+)$/.exec(value)?.[1]?.replace(/\s+/g, '');
  return data === undefined || data === '' ? null : `data:image/png;base64,${data}`;
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

/** A chat component ("text" and "extra") or a plain string, as plain text. */
export function chatText(value: unknown, depth = 0): string {
  if (depth > 16) return '';
  if (typeof value === 'string') return stripFormatting(value);
  if (Array.isArray(value)) return value.map((v) => chatText(v, depth + 1)).join('');
  if (!isObject(value)) return '';
  return chatText(value.text, depth + 1) + chatText(value.extra, depth + 1);
}

/** Removes the old "§" color and style codes. */
export function stripFormatting(text: string): string {
  return text.replace(/§./gu, '');
}
