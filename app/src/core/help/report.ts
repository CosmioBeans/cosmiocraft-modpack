// The problem report: one file with the game's logs and crash reports, the pack's details and the app's logs, for
// the player to send to whoever runs the server. Every text in it goes through redact, so sign-in tokens, the
// player's name and the user's folder names stay on this computer. This returns the files; the caller zips them.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { readJsonObject, stringOrNull } from '../files.ts';
import { STATE_FILE } from '../pack/installed.ts';
import type { Platform } from '../../shared/types.ts';
import {
  lastGame,
  listCrashFiles,
  readHeadAndTail,
  type LastGame,
  type ReadText,
} from './crashes.ts';
import { findPlayerNames, findPlayerUuids, redact, type RedactOptions } from './redact.ts';
import { findSignedIn, NONE_SIGNED_IN } from './signed-in.ts';

export interface ReportAbout {
  appVersion: string;
  platform: Platform;
  /** The system's name and version, such as "Windows 11 10.0.26100", when known. */
  system?: string | undefined;
  /** The computer's memory, in bytes. */
  totalMemoryBytes: number;
  /** The memory the game is given (-Xmx), in MB, when known. */
  gameMemoryMB?: number | null | undefined;
  /** The Java the game uses, such as "21.0.5", when known. */
  java?: string | null | undefined;
}

export interface ReportRequest {
  /** The folder the pack is installed in, or null when there is none. */
  gameDir: string | null;
  /** The app's logs folder (cosmiocraft.log and cosmiocraft.old.log). */
  appLogFolder: string;
  /** The user's home folder, taken out of every path. */
  homeDir: string;
  /** The player's Minecraft name and account id, taken out wherever they show. */
  userName?: string | undefined;
  userUuid?: string | undefined;
  now: number;
  about: ReportAbout;
}

export interface ReportFile {
  /** A path inside the report, such as "game/logs/latest.log". */
  name: string;
  data: Uint8Array;
}

const KB = 1024;
const MB = 1024 * KB;

/** How much of each file goes in: a crash's story is at a log's start and end, and at a crash file's top. */
export const REPORT_LIMITS = {
  latestLogHead: 1 * MB,
  latestLogTail: 3 * MB,
  debugLogTail: 2 * MB,
  crashReports: 3,
  crashReportBytes: 1 * MB,
  jvmCrashes: 2,
  jvmCrashBytes: 1 * MB,
  packRecordBytes: 256 * KB,
  appLogTail: 1 * MB,
  modFiles: 2000,
} as const;

/** The files for a problem report, about.txt first. */
export async function gatherReport(request: ReportRequest): Promise<ReportFile[]> {
  const { gameDir, appLogFolder, now } = request;
  // Every text is read first, so the names it shows signing in are hidden in all of them, not only in the log
  // that names them.
  const read: { name: string; text: string }[] = [];
  const contents: string[] = [];
  const add = (name: string, text: string, note: string): void => {
    read.push({ name, text });
    contents.push(`${name} (${note})`);
  };
  const addRead = (name: string, read: ReadText | null): void => {
    if (read !== null) add(name, read.text, describeCut(read));
  };

  let game: LastGame | null = null;
  let packVersion: string | null = null;
  if (gameDir !== null) {
    const limits = REPORT_LIMITS;
    game = await lastGame(gameDir, now);
    const logs = join(gameDir, 'logs');
    addRead(
      'game/logs/latest.log',
      await readHeadAndTail(join(logs, 'latest.log'), limits.latestLogHead, limits.latestLogTail),
    );
    // NeoForge's debug log repeats latest.log with more detail; its end helps only when the game didn't close.
    if (game.state !== 'normal') {
      addRead(
        'game/logs/debug.log',
        await readHeadAndTail(join(logs, 'debug.log'), 0, limits.debugLogTail),
      );
    }

    const crashFiles = await listCrashFiles(gameDir);
    const reports = crashFiles
      .filter((f) => f.kind === 'crash-report')
      .slice(0, limits.crashReports);
    const jvmCrashes = crashFiles.filter((f) => f.kind === 'jvm-crash').slice(0, limits.jvmCrashes);
    for (const file of reports) {
      addRead(
        `game/crash-reports/${file.name}`,
        await readHeadAndTail(file.path, limits.crashReportBytes, 0),
      );
    }
    for (const file of jvmCrashes) {
      addRead(`game/${file.name}`, await readHeadAndTail(file.path, limits.jvmCrashBytes, 0));
    }

    const record = join(gameDir, STATE_FILE);
    addRead(`game/${STATE_FILE}`, await readHeadAndTail(record, limits.packRecordBytes, 0));
    packVersion = stringOrNull((await readJsonObject(record))?.version);

    const mods = await listMods(join(gameDir, 'mods'));
    add('game/mods.txt', mods.text, mods.count === null ? 'no mods folder' : `${mods.count} files`);
  }

  for (const name of ['cosmiocraft.log', 'cosmiocraft.old.log']) {
    addRead(
      `app/${name}`,
      await readHeadAndTail(join(appLogFolder, name), 0, REPORT_LIMITS.appLogTail),
    );
  }

  // The report reads the end of debug.log, and latest.log may have begun at midnight: the starts of the game's logs
  // name who signed in.
  const signedIn = gameDir === null ? NONE_SIGNED_IN : await findSignedIn(gameDir);
  const options: RedactOptions = {
    homeDir: request.homeDir,
    userName: request.userName,
    userNames: [
      ...new Set([...read.flatMap((file) => findPlayerNames(file.text)), ...signedIn.names]),
    ],
    userUuid: request.userUuid,
    userUuids: [
      ...new Set([...read.flatMap((file) => findPlayerUuids(file.text)), ...signedIn.uuids]),
    ],
  };
  const utf8 = new TextEncoder();
  const about = aboutText(request, game, packVersion, contents);
  return [
    { name: 'about.txt', data: utf8.encode(redact(about, options)) },
    ...read.map((file) => ({ name: file.name, data: utf8.encode(redact(file.text, options)) })),
  ];
}

/** The name to save a report under, with the local date: cosmiocraft-report-2026-12-06.zip. */
export function reportFileName(now: number | Date): string {
  const date = new Date(now);
  return `cosmiocraft-report-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.zip`;
}

function aboutText(
  request: ReportRequest,
  game: LastGame | null,
  packVersion: string | null,
  contents: string[],
): string {
  const { about, gameDir } = request;
  const gameMemory = about.gameMemoryMB ?? null;
  const lines = [
    'CosmioCraft problem report',
    `Made: ${localTime(request.now)}`,
    '',
    `App: CosmioCraft ${about.appVersion} on ${about.platform}${about.system === undefined ? '' : ` (${about.system})`}`,
    `Memory: ${Math.round(about.totalMemoryBytes / 1024 / MB)} GB in this computer${
      gameMemory === null ? '' : `, ${memory(gameMemory)} for the game`
    }`,
    `Java: ${about.java ?? 'not known'}`,
    `Pack: ${packVersion ?? 'not installed'}`,
    `Game folder: ${gameDir ?? 'none'}`,
    '',
    ...describeGame(game, gameDir),
    '',
    'In this report:',
    ...contents.map((c) => `  ${c}`),
    '',
    "Taken out: sign-in tokens and account ids, the player's name and id, and user names in folders.",
    '',
  ];
  return lines.join('\n');
}

function describeGame(game: LastGame | null, gameDir: string | null): string[] {
  if (game === null || gameDir === null) return ['Last game: no game folder'];
  switch (game.state) {
    case 'normal':
      return [`Last game: closed normally at ${localTime(game.at)}`];
    case 'unknown':
      return game.reason === 'never-played'
        ? ['Last game: none played from this folder']
        : [
            `Last game: its log stops at ${localTime(game.at)} without closing or crashing${
              game.maybeRunning ? ' (it may still be running)' : ''
            }`,
          ];
    case 'crashed': {
      const { code, ...facts } = game.cause;
      const file = relative(gameDir, game.file).split(sep).join('/');
      return [
        `Last game: crashed at ${localTime(game.at)}`,
        `Cause: ${code}${Object.keys(facts).length === 0 ? '' : ` ${JSON.stringify(facts)}`}`,
        `File: ${file}`,
        ...game.excerpt.map((line) => `  ${line}`),
      ];
    }
  }
}

function describeCut(read: ReadText): string {
  if (read.leftOut === 0) return `whole, ${size(read.size)}`;
  return `${size(read.size - read.leftOut)} of ${size(read.size)}`;
}

/** Each file in mods/ with its SHA-512 and size, so a damaged or changed file shows. */
async function listMods(folder: string): Promise<{ text: string; count: number | null }> {
  let names: string[];
  try {
    names = (await readdir(folder)).sort((a, b) => a.localeCompare(b, 'en'));
  } catch {
    return { text: 'There is no mods folder.\n', count: null };
  }
  const lines = ['SHA-512, size in bytes and name of each file in the mods folder.', ''];
  for (const name of names.slice(0, REPORT_LIMITS.modFiles)) {
    const path = join(folder, name);
    try {
      const s = await stat(path);
      if (s.isDirectory()) {
        lines.push(`(folder)  -  ${name}/`);
        continue;
      }
      lines.push(`${await sha512(path)}  ${s.size}  ${name}`);
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? String(error.code) : 'error';
      lines.push(`(can't be read: ${code})  -  ${name}`);
    }
  }
  const more = names.length - REPORT_LIMITS.modFiles;
  if (more > 0) lines.push(`... and ${more} more`);
  return { text: `${lines.join('\n')}\n`, count: names.length };
}

async function sha512(path: string): Promise<string> {
  const hash = createHash('sha512');
  await pipeline(createReadStream(path), hash);
  return hash.digest('hex');
}

function size(bytes: number): string {
  if (bytes < KB) return `${bytes} bytes`;
  if (bytes < MB) return `${(bytes / KB).toFixed(0)} KB`;
  return `${(bytes / MB).toFixed(1)} MB`;
}

function memory(mb: number): string {
  return mb % 1024 === 0 ? `${mb / 1024} GB` : `${mb} MB`;
}

/** A local time with its offset from UTC: 2026-12-05 21:41:07 -03:00. */
function localTime(ms: number): string {
  const d = new Date(ms);
  const offset = -d.getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  const zone = `${sign}${two(Math.floor(Math.abs(offset) / 60))}:${two(Math.abs(offset) % 60)}`;
  return (
    `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ` +
    `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())} ${zone}`
  );
}

function two(n: number): string {
  return String(n).padStart(2, '0');
}
