// Asks a Minecraft server for its status, as the game's server list does.
import { connect } from 'node:net';
import { isObject } from '../files.ts';
import { readStatusAnswer, statusRequest } from './protocol.ts';
import type { ServerProblem } from '../../shared/types.ts';

export interface PingAnswer {
  playersOnline: number;
  playersMax: number;
  players: string[];
  motd: string;
}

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
  return {
    playersOnline: count(players.online),
    playersMax: count(players.max),
    players: sample
      .map((p) => (isObject(p) && typeof p.name === 'string' ? stripFormatting(p.name) : ''))
      .filter((name) => name !== ''),
    motd: chatText(status.description)
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter((line) => line !== '')
      .join('\n'),
  };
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

/** Removes the old "§" colour and style codes. */
export function stripFormatting(text: string): string {
  return text.replace(/§./gu, '');
}
