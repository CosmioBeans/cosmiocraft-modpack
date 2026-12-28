// The named states of `npm run pages`: what is on the made-up computer when a screen first asks. Each one is a
// few files in the scratch folder and what the web and the server answer; the app's own code makes the rest of
// it, as on a real computer. Player and server names are made up.
import { mkdir, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { isoTime, sessionJson } from '../../tests/session-fixtures.ts';
import { CURRENT, OLDER, type Computer } from './computer.ts';
import { judge } from '../../src/core/perf/judge.ts';
import { otherLevels } from '../../src/core/perf/levels.ts';
import { checkId } from '../../src/core/service/performance.ts';
import type {
  CheckReading,
  GraphicsLevel,
  PerformanceCheck,
  ServerMilestones,
  ServerStatus,
} from '../../src/shared/types.ts';

export interface State {
  name: string;
  /** What the state is for, in the list of states. */
  shows: string;
  make: (computer: Computer) => Promise<void>;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const ADDRESS = 'play.example.com';
const PLAYERS = ['Alder', 'Birch', 'Cedar', 'Dogwood', 'Elm', 'Fir', 'Ginkgo', 'Hazel'];

const online =
  (changes: Partial<Extract<ServerStatus, { state: 'online' }>> = {}) =>
  (address: string): ServerStatus => ({
    state: 'online',
    address,
    playersOnline: 3,
    playersMax: 20,
    players: PLAYERS.slice(0, 3),
    motd: 'CosmioCraft sample server',
    icon: null,
    pack: CURRENT,
    restartAt: null,
    maintenance: false,
    day: 412,
    milestones: null,
    ...changes,
  });

/** What a server set to share its milestones answers: firsts of each kind, newest first, and two goals. */
function sampleMilestones(): ServerMilestones {
  const ago = (days: number) => Date.now() - days * DAY;
  return {
    firsts: [
      { kind: 'dimension', id: 'northstar:mars', who: 'Cedar', time: ago(2) },
      { kind: 'chapter', id: '4C1D', title: 'To the Moon', who: 'The Orchard', time: ago(5) },
      { kind: 'dimension', id: 'northstar:moon', who: 'Alder', time: ago(9) },
      {
        kind: 'advancement',
        id: 'cosmiocraft:liftoff',
        title: 'Liftoff',
        who: 'Alder',
        time: ago(9),
      },
      { kind: 'dimension', id: 'aether:the_aether', who: 'Birch', time: ago(21) },
      { kind: 'dimension', id: 'minecraft:the_end', who: 'Dogwood', time: ago(34) },
      { kind: 'chapter', id: '1A2B', title: 'Getting Started', who: 'Birch', time: ago(58) },
      { kind: 'dimension', id: 'minecraft:the_nether', who: 'Alder', time: ago(64) },
    ],
    works: [
      { goal: 'moon_base', score: 1240, next: 2500 },
      { goal: 'railway', score: 2610, next: null },
    ],
  };
}

interface Run {
  /** How long ago the game started. */
  ago: number;
  version: string;
  /** null: the game never reached the title screen. */
  startMs: number | null;
  /** null: no server was joined. */
  joinMs: number | null;
  /** Minutes played. */
  minutes?: number;
  server?: string;
  /** false: the game didn't close normally. */
  clean?: boolean;
}

const two = (n: number) => String(n).padStart(2, '0');

/** A session file as the pack's mod writes it, for a run that started `ago` before now. */
function sessionFile(run: Run, now: number): { name: string; text: string; id: string } {
  const started = now - run.ago;
  const minutes = run.minutes ?? 55;
  const ended = started + minutes * MINUTE;
  const at = new Date(started);
  const id =
    `session-${at.getUTCFullYear()}${two(at.getUTCMonth() + 1)}${two(at.getUTCDate())}` +
    `-${two(at.getUTCHours())}${two(at.getUTCMinutes())}${two(at.getUTCSeconds())}`;
  const session = JSON.parse(sessionJson(id)) as {
    started: string;
    updated: string;
    ended: string | null;
    pack: { version: string };
    startup_ms: number | null;
    worlds: Record<string, unknown>[];
  };
  session.started = isoTime(started);
  session.updated = isoTime(ended);
  session.ended = run.clean === false ? null : 'clean exit';
  session.pack.version = run.version;
  session.startup_ms = run.startMs;
  const world = session.worlds[0];
  if (run.joinMs === null || run.startMs === null || world === undefined) {
    session.worlds = [];
  } else {
    const joined = started + run.startMs + MINUTE;
    world.name = run.server ?? 'CosmioCraft';
    world.server_pack = run.version;
    world.joined = isoTime(joined);
    world.join_ms = run.joinMs;
    world.left = isoTime(ended - 10_000);
    world.seconds = Math.round((ended - joined) / 1000);
  }
  return { name: `${id}.json`, text: JSON.stringify(session, null, 2) + '\n', id };
}

/** Writes the runs' session files; answers with the newest run's file name and when that run ended. */
async function writeSessions(
  computer: Computer,
  runs: readonly Run[],
): Promise<{ name: string; ended: number }> {
  const folder = join(computer.gameDir, 'cosmiocraft', 'sessions');
  await mkdir(folder, { recursive: true });
  const now = Date.now();
  let newest: { name: string; ago: number; ended: number } | null = null;
  for (const run of runs) {
    const file = sessionFile(run, now);
    await writeFile(join(folder, file.name), file.text);
    if (newest === null || run.ago < newest.ago) {
      newest = {
        name: file.name,
        ago: run.ago,
        ended: now - run.ago + (run.minutes ?? 55) * MINUTE,
      };
    }
  }
  if (newest === null) throw new Error('A state with sessions needs at least one run');
  return newest;
}

// The starts of one version spread as widely as two versions differ: 77 to 132 seconds.
const STARTS = [84_200, 79_100, 131_800, 77_400, 88_900, 81_300, 95_600, 80_200, 86_700];
const JOINS = [41_000, 38_200, 47_900, 36_400, 44_100, 39_800, 52_300, 40_600, 42_700];

/** Runs of a version, one or two a day, the newest `from` ago. */
function runsOf(version: string, count: number, from: number, server?: string): Run[] {
  return Array.from({ length: count }, (_, i) => ({
    ago: from + i * (DAY * 0.8),
    version,
    startMs: STARTS[(i * 4 + count) % STARTS.length] ?? null,
    // Every fifth run stayed in a singleplayer world or at the title screen.
    joinMs: i % 5 === 4 ? null : (JOINS[(i * 7 + count) % JOINS.length] ?? null),
    minutes: 25 + ((i * 37) % 140),
    ...(server === undefined ? {} : { server }),
  }));
}

/** Runs with their session files, and the game's log of the newest one, which closed normally. */
async function writePlayed(computer: Computer, runs: readonly Run[]): Promise<void> {
  const newest = await writeSessions(computer, runs);
  const logs = join(computer.gameDir, 'logs');
  await mkdir(logs, { recursive: true });
  const log = join(logs, 'latest.log');
  await writeFile(
    log,
    [
      '[23Dec2026 18:02:11.004] [main/INFO] [cpw.mods.modlauncher.Launcher/MODLAUNCHER]: ModLauncher running',
      '[23Dec2026 18:58:40.730] [Render thread/INFO] [net.minecraft.client.Minecraft/]: Stopping!',
      '',
    ].join('\n'),
  );
  // The log was last written when the game closed.
  await utimes(log, new Date(newest.ended), new Date(newest.ended));
}

const GB = 1024 ** 3;

/**
 * Performance checks of a computer whose graphics card is the limit at High: two at Medium on earlier days, then one
 * at High an hour ago, which names what Medium averaged. The app's own code judges the readings.
 */
async function writeChecks(computer: Computer): Promise<void> {
  const make = (ago: number, level: GraphicsLevel, fps: number, graphics: number) => {
    const startedAt = Date.now() - ago;
    const readings: CheckReading[] = Array.from({ length: 60 }, (_, i) => ({
      thread: 52 + (i % 5) * 4,
      graphics: Math.min(100, graphics + (i % 4) * 2),
      gameMemory: (4.2 + (i % 6) * 0.1) * GB,
      computerMemory: 9.5 * GB,
      fps: fps + ((i * 7) % 9) - 4,
      slowestMs: Math.round(1800 / fps) + (i % 3),
      notCounted: null,
      gcMs: 4,
    }));
    const result = judge({
      readings,
      computerMemoryBytes: 16 * GB,
      graphicsLevel: level,
      memory: { gameGb: 6, suggestedGb: 6, canSet: true },
      cap: null,
      low1: fps * 0.62,
    });
    if (result === null) throw new Error('A sample check has too few readings');
    const check: PerformanceCheck = {
      id: checkId(startedAt),
      startedAt,
      endedAt: startedAt + 2 * MINUTE,
      length: 2,
      endedEarly: false,
      packVersion: CURRENT,
      graphicsLevel: level,
      gameMemoryGb: 6,
      computerMemoryBytes: 16 * GB,
      cpuCores: 12,
      shaders: false,
      readings,
      result,
      source: 'mod',
      conditions: {
        renderDistance: level === 'high' ? 16 : 10,
        simulationDistance: 8,
        cap: null,
        capKnown: true,
        shaders: false,
        distantHorizons: false,
        graphicsCard: 'Radeon RX 6600',
        graphicsDriver: '24.12.1',
        strongerCard: null,
        onBattery: false,
        graphicsMissing: null,
      },
      freezes: [],
      test: null,
      session: null,
    };
    return check;
  };
  const earlier = [make(6 * DAY, 'medium', 74, 78), make(2 * DAY, 'medium', 71, 80)];
  const newest = make(HOUR, 'high', 52, 96);
  newest.otherLevels = otherLevels(newest, earlier);
  await mkdir(computer.checksFolder, { recursive: true });
  for (const check of [...earlier, newest]) {
    await writeFile(join(computer.checksFolder, `${check.id}.json`), JSON.stringify(check));
  }
}

/** A picture of a sky over ground, as a PNG: the sample's screenshots. */
function picture(sky: readonly number[], ground: readonly number[]): Buffer {
  const width = 320;
  const height = 180;
  const row = (colour: readonly number[]) =>
    Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, Buffer.from(colour))]);
  const rows = Array.from({ length: height }, (_, y) => row(y < height * 0.62 ? sky : ground));
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  // 8 bits a channel, red, green and blue.
  head[8] = 8;
  head[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const SKIES = [
  [126, 172, 232],
  [238, 170, 112],
  [28, 34, 68],
  [164, 190, 204],
  [92, 60, 118],
];
const GROUNDS = [
  [96, 142, 72],
  [198, 180, 126],
  [70, 82, 92],
  [232, 236, 240],
  [44, 96, 84],
];

/** Screenshots named as the game names them, one every few hours back from now. */
async function writeScreenshots(computer: Computer, count: number): Promise<void> {
  const folder = join(computer.gameDir, 'screenshots');
  await mkdir(folder, { recursive: true });
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const taken = new Date(now - 2 * HOUR - i * 7 * HOUR);
    const name =
      `${taken.getFullYear()}-${two(taken.getMonth() + 1)}-${two(taken.getDate())}` +
      `_${two(taken.getHours())}.${two(taken.getMinutes())}.${two(taken.getSeconds())}.png`;
    const file = join(folder, name);
    await writeFile(
      file,
      picture(SKIES[i % SKIES.length] ?? [0, 0, 0], GROUNDS[(i * 3) % GROUNDS.length] ?? [0, 0, 0]),
    );
    await utimes(file, taken, taken);
  }
}

/** The current version, installed over the older one as an update leaves it. */
async function installCurrent(computer: Computer): Promise<void> {
  await computer.install(OLDER);
  await computer.install(CURRENT);
}

export const STATES: readonly State[] = [
  {
    name: 'first-start',
    shows:
      'No pack yet. Setup finds the Minecraft Launcher; its install runs for real in the scratch folder, with a pause before each file.',
    make: (computer) => {
      computer.world.fileDelayMs = 150;
      return Promise.resolve();
    },
  },
  {
    name: 'empty',
    shows: 'Installed and never played: no server address, no sessions, no screenshots.',
    make: (computer) => computer.install(CURRENT),
  },
  {
    name: 'up-to-date',
    shows:
      'The newest version, a server with three players, sessions of two pack versions, a few screenshots, three performance checks at two graphics levels, a game that closed normally.',
    make: async (computer) => {
      await installCurrent(computer);
      await computer.settings.update({ serverAddress: ADDRESS });
      computer.world.server = online({ milestones: sampleMilestones() });
      await writePlayed(computer, [...runsOf(CURRENT, 9, 4 * HOUR), ...runsOf(OLDER, 6, 8 * DAY)]);
      await writeScreenshots(computer, 7);
      await writeChecks(computer);
    },
  },
  {
    name: 'update-available',
    shows: 'The version before the newest: Home offers the update, and the server already runs it.',
    make: async (computer) => {
      await computer.install(OLDER);
      await computer.settings.update({ serverAddress: ADDRESS });
      computer.world.server = online({ playersOnline: 1, players: PLAYERS.slice(0, 1) });
      await writePlayed(computer, runsOf(OLDER, 5, 4 * HOUR));
      await writeScreenshots(computer, 3);
    },
  },
  {
    name: 'offline',
    shows: "No connection: GitHub can't be reached and the server doesn't answer.",
    make: async (computer) => {
      await installCurrent(computer);
      await computer.settings.update({ serverAddress: ADDRESS });
      await writePlayed(computer, runsOf(CURRENT, 4, 4 * HOUR));
      computer.world.online = false;
    },
  },
  {
    name: 'crashed',
    shows:
      'The last game ran out of memory in a world on the server: Help names the cause and its fix.',
    make: async (computer) => {
      await installCurrent(computer);
      await computer.settings.update({ serverAddress: ADDRESS });
      computer.world.server = online();
      const newest = await writeSessions(computer, [
        {
          ago: 40 * MINUTE,
          version: CURRENT,
          startMs: 91_300,
          joinMs: 43_800,
          minutes: 39,
          clean: false,
        },
        ...runsOf(CURRENT, 5, DAY),
      ]);
      // The mod's note of where the game was, which a game that closes normally takes away again.
      await writeFile(
        join(computer.gameDir, 'cosmiocraft', 'sessions', 'breadcrumb.json'),
        JSON.stringify({
          format: 1,
          session: newest.name,
          phase: 'in world',
          where: 'CosmioCraft',
          since: isoTime(newest.ended - 36 * MINUTE),
          pid: 12345,
        }),
      );
      const logs = join(computer.gameDir, 'logs');
      await mkdir(logs, { recursive: true });
      await writeFile(
        join(logs, 'latest.log'),
        [
          '[23Dec2026 18:03:35.216] [Render thread/WARN] [ModernFix/]: Game took 91.300 seconds to start',
          '[23Dec2026 18:41:02.118] [Render thread/ERROR] [net.minecraft.client.Minecraft/FATAL]: Unreported exception thrown!',
          'java.lang.OutOfMemoryError: Java heap space',
          '',
        ].join('\n'),
      );
    },
  },
  {
    name: 'long-lists',
    shows:
      'Everything long: 30 kept sessions (the list shows the newest ten), 150 screenshots, a full server with a long name, address and message.',
    make: async (computer) => {
      await installCurrent(computer);
      await computer.settings.update({
        serverAddress: 'a-rather-long-server-name.play.example.com:25599',
      });
      computer.world.server = online({
        playersOnline: 60,
        playersMax: 60,
        players: Array.from(
          { length: 60 },
          (_, i) =>
            `${PLAYERS[i % PLAYERS.length] ?? 'Player'}${i < PLAYERS.length ? '' : String(i)}`,
        ),
        motd: 'CosmioCraft sample server, season three: the long message of the day that a server owner wrote in full',
        restartAt: Date.now() + 25 * MINUTE,
      });
      const name = 'A rather long server name that someone typed in full';
      await writePlayed(computer, [
        ...runsOf(CURRENT, 18, 4 * HOUR, name),
        ...runsOf(OLDER, 12, 16 * DAY, name),
      ]);
      await writeScreenshots(computer, 150);
    },
  },
];

export function findState(name: string): State | null {
  return STATES.find((state) => state.name === name) ?? null;
}
