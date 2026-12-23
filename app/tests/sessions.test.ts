// The files the pack's CosmioCraft mod writes in the game folder: session files, the breadcrumb and the live lines,
// and the Performance page's requests for them.
import { access, appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  breadcrumbJson,
  isoTime,
  liveLine,
  sessionJson,
  writeSessionFiles,
} from './session-fixtures.ts';
import {
  createLiveFeed,
  liveRequestFile,
  parseLiveLine,
  readLiveLines,
} from '../src/core/game/live.ts';
import type { SystemProbe } from '../src/core/game/running.ts';
import {
  lastStop,
  listSessionIds,
  parseSession,
  readBreadcrumb,
  readSessionRecords,
  withEnds,
} from '../src/core/game/sessions.ts';
import { STATE_FILE } from '../src/core/pack/installed.ts';
import { createReportFiles } from '../src/core/service/reports.ts';
import { sessionsHandlers } from '../src/core/service/sessions.ts';
import { SettingsStore } from '../src/core/settings.ts';

const quietLog = () => ({ info: vi.fn(), warn: vi.fn() });

async function exists(path: string): Promise<boolean> {
  return access(path).then(
    () => true,
    () => false,
  );
}

describe('a session file', () => {
  it('gives the figures of the example in the format description', () => {
    const record = parseSession(sessionJson('session-20261210-140305'), 'session-20261210-140305');
    expect(record?.cleanExit).toBe(true);
    expect(record?.previous).toBeNull();
    const session = record?.session;
    expect(session).toMatchObject({
      id: 'session-20261210-140305',
      started: Date.parse('2026-12-10T14:03:05+01:00'),
      updated: Date.parse('2026-12-10T15:10:40+01:00'),
      packVersion: '1.2.1',
      minecraft: '1.21.1',
      neoForge: '21.1.267',
      mods: 152,
      startupMs: 61234,
      extras: { iris: true, shaders: false, distantHorizons: true },
      settings: { renderDistance: 12, simulationDistance: 8, maxFps: 120, vsync: false },
      cpu: { processPercent: 31.2, renderThreadPercent: 78.4 },
    });
    expect(session?.frames).toEqual({
      counted: 214300,
      seconds: 3580.4,
      fpsAverage: 59.9,
      fpsLow1: 38.3,
      fpsLow01: 21.5,
      msP50: 16.5,
      msP95: 19,
      msP99: 26,
      msP999: 46.5,
      msLongest: 412.3,
    });
    expect(session?.memory).toEqual({
      heapUsedMbAverage: 3210,
      heapUsedMbMax: 5602,
      heapMaxMb: 8192,
      gcCount: 410,
      gcMs: 5230,
      gcMsWorst2s: 180,
    });
    expect(session?.worlds).toEqual([
      {
        kind: 'server',
        name: 'CosmioCraft',
        appServer: true,
        serverPack: '1.2.1',
        joined: Date.parse('2026-12-10T14:04:10+01:00'),
        joinMs: 18500,
        seconds: 3980,
        frames: expect.objectContaining({ fpsAverage: 59.9, msLongest: null }) as unknown,
        dimensions: [
          { id: 'minecraft:overworld', seconds: 3400 },
          { id: 'ad_astra:moon', seconds: 560 },
        ],
        serverTick: {
          reports: 795,
          msAverage: 21.4,
          msAverageWorst: 48,
          msTickWorst: 310.2,
          reportsOver50: 0,
        },
        voiceChat: 'connected',
      },
    ]);
  });

  it('takes null for what the game could not know, and skips what it does not know', () => {
    const record = parseSession(
      sessionJson('session-20261210-140305', {
        ended: null,
        startup_ms: null,
        frames: {
          counted: 0,
          seconds: 0,
          fps_average: null,
          fps_low_1pct: null,
          buckets: [],
        },
        worlds: [
          { kind: 'server', name: 'Other', join_ms: null, voice_chat: 'not connected' },
          { kind: 'realm', name: 'A later kind' },
        ],
        later_field: { anything: true },
        previous: JSON.parse(
          breadcrumbJson('session-20261210-120000.json', 'joining', 'CosmioCraft'),
        ) as unknown,
      }),
      'session-20261210-140305',
    );
    expect(record?.cleanExit).toBe(false);
    expect(record?.session.startupMs).toBeNull();
    expect(record?.session.frames?.fpsAverage).toBeNull();
    expect(record?.session.worlds).toHaveLength(1);
    expect(record?.session.worlds[0]).toMatchObject({
      kind: 'server',
      name: 'Other',
      appServer: false,
      joinMs: null,
      serverTick: null,
      voiceChat: 'not-connected',
    });
    expect(record?.previous).toEqual({
      phase: 'joining',
      where: 'CosmioCraft',
      since: Date.parse('2026-12-10T14:04:28+01:00'),
      session: 'session-20261210-120000.json',
    });
  });

  it('is skipped when it is of another format, not JSON, or has no start', () => {
    expect(parseSession(sessionJson('a', { format: 2 }), 'a')).toBeNull();
    expect(parseSession('{"format":1,', 'a')).toBeNull();
    expect(parseSession(sessionJson('a', { started: 'yesterday' }), 'a')).toBeNull();
    expect(parseSession('[1]', 'a')).toBeNull();
  });
});

describe('the session files of a game folder', () => {
  it('are listed newest first, a second run of the same second after the first', async () => {
    const game = await tempFolder();
    await writeSessionFiles(game, {
      'session-20261210-140305.json': '',
      'session-20261210-140305-2.json': '',
      'session-20261209-235959.json': '',
      'session-20261210-140305-10.json': '',
      'breadcrumb.json': '',
      'session-20261210-140305.json.tmp': '',
      'notes.json': '',
    });
    expect(await listSessionIds(game)).toEqual([
      'session-20261210-140305-10',
      'session-20261210-140305-2',
      'session-20261210-140305',
      'session-20261209-235959',
    ]);
    expect(await listSessionIds(await tempFolder())).toEqual([]);
  });

  it('are read up to a limit, without the ones that cannot be read', async () => {
    const game = await tempFolder();
    await writeSessionFiles(game, {
      'session-20261210-140305.json': sessionJson('session-20261210-140305'),
      'session-20261211-090000.json': '{ broken',
      'session-20261209-100000.json': sessionJson('session-20261209-100000'),
      'session-20261208-100000.json': sessionJson('session-20261208-100000'),
    });
    const records = await readSessionRecords(game, 3);
    expect(records.map((r) => r.session.id)).toEqual([
      'session-20261210-140305',
      'session-20261209-100000',
    ]);
  });

  it('have a breadcrumb that says where the game is', async () => {
    const game = await tempFolder();
    expect(await readBreadcrumb(game)).toBeNull();
    await writeSessionFiles(game, {
      'breadcrumb.json': breadcrumbJson('session-20261210-140305.json', 'in world', 'CosmioCraft'),
    });
    expect(await readBreadcrumb(game)).toEqual({
      phase: 'in-world',
      where: 'CosmioCraft',
      since: Date.parse('2026-12-10T14:04:28+01:00'),
      session: 'session-20261210-140305.json',
      pid: 12345,
    });
    await writeSessionFiles(game, {
      'breadcrumb.json': breadcrumbJson('x.json', 'somewhere new', null),
    });
    expect(await readBreadcrumb(game)).toBeNull();
  });
});

describe('how a session ended', () => {
  const record = (id: string, changes: Record<string, unknown> = {}) => {
    const parsed = parseSession(sessionJson(id, changes), id);
    if (parsed === null) throw new Error('Not a session');
    return parsed;
  };

  it('is a clean exit, the running game, or a stop with the place it stopped at', () => {
    const crashed = record('session-20261208-100000', { ended: null });
    const killed = record('session-20261209-100000', {
      ended: null,
      previous: JSON.parse(
        breadcrumbJson('session-20261208-100000.json', 'in world', 'CosmioCraft'),
      ) as unknown,
    });
    const clean = record('session-20261210-100000', {
      previous: JSON.parse(
        breadcrumbJson('session-20261209-100000.json', 'loading', null),
      ) as unknown,
    });
    const newest = record('session-20261211-100000', { ended: null });
    const crumb = {
      phase: 'title-screen' as const,
      where: null,
      since: 1,
      session: 'session-20261211-100000.json',
      pid: 7,
    };

    const running = withEnds([newest, clean, killed, crashed], crumb, true);
    expect(
      running.map((s) => [s.end, s.stoppedAt?.phase ?? null, s.stoppedAt?.where ?? null]),
    ).toEqual([
      ['running', null, null],
      ['clean-exit', null, null],
      ['stopped', 'loading', null],
      ['stopped', 'in-world', 'CosmioCraft'],
    ]);

    // Closed, the newest one stopped where the breadcrumb says.
    const closed = withEnds([newest, clean], crumb, false);
    expect(closed[0]).toMatchObject({
      end: 'stopped',
      stoppedAt: { phase: 'title-screen', where: null, since: 1 },
    });

    // A breadcrumb of another session doesn't make the newest one the running game.
    const other = withEnds([newest], { ...crumb, session: 'session-20261212-100000.json' }, true);
    expect(other[0]?.end).toBe('stopped');
    expect(other[0]?.stoppedAt).toBeNull();
  });
});

describe('where the last run stopped', () => {
  const crumb = (phase: string, where: string | null) => {
    const parsed = parseSession(
      sessionJson('x', { previous: JSON.parse(breadcrumbJson('x.json', phase, where)) as unknown }),
      'x',
    )?.previous;
    if (parsed === undefined || parsed === null) throw new Error('Not a place');
    return { ...parsed, pid: 1 };
  };
  const updated = Date.parse('2026-12-10T15:10:40+01:00');

  it("is the breadcrumb's place, for a run that didn't close and stopped when its file says", () => {
    const record = parseSession(sessionJson('session-1', { ended: null }), 'session-1');
    if (record === null) throw new Error('Not a session');
    const breadcrumb = { ...crumb('joining', 'CosmioCraft'), session: 'session-1.json' };
    expect(lastStop([record], breadcrumb, updated + 50_000)).toMatchObject({
      phase: 'joining',
      where: 'CosmioCraft',
    });
    // A stop long after the file was last written is of a run the mod didn't record.
    expect(lastStop([record], breadcrumb, updated + 10 * 60_000)).toBeNull();
    // Nor is there a place after a normal close, or without sessions.
    const clean = parseSession(sessionJson('session-1'), 'session-1');
    expect(lastStop(clean === null ? [] : [clean], breadcrumb, updated)).toBeNull();
    expect(lastStop([], breadcrumb, updated)).toBeNull();
  });
});

describe('a live line', () => {
  it('gives the figures of the last 2 s and where the game is', () => {
    const line = parseLiveLine(liveLine('2026-12-10T14:20:02+01:00').trim());
    expect(line).toEqual({
      at: Date.parse('2026-12-10T14:20:02+01:00'),
      phase: 'in-world',
      where: 'CosmioCraft',
      notCounted: null,
      frames: 120,
      fps: 60.1,
      msP99: 18.5,
      msLongest: 21.2,
      heapUsedMb: 3120,
      heapMaxMb: 8192,
      gcMs: 6,
      cpuProcess: 30.5,
      cpuRenderThread: 80.2,
      serverTickMs: 19.6,
      dimension: 'minecraft:overworld',
      // A mod from before these fields.
      cpuComputer: null,
      graphicsLagMs: null,
      videoMemoryMb: null,
      videoMemoryFreeMb: null,
      buckets: [],
      settings: null,
      freezes: [],
      test: null,
    });
  });

  it("gives the freezes, the game's settings, the frames' lengths and the fixed test", () => {
    const line = parseLiveLine(
      liveLine('2026-12-10T14:20:02Z', {
        cpu_computer_percent: 61.2,
        graphics_lag_ms: 14.25,
        video_memory_mb: 4096,
        video_memory_free_mb: 1024,
        buckets: [[16.5, 118], [null, 1], ['x']],
        settings: { render_distance: 12, max_fps: 120, vsync: true, refresh_rate: 144 },
        freezes: [
          { time: '2026-12-10T14:20:01Z', ms: 1800, cause: 'graphics driver', mod: 'sodium' },
          { time: '2026-12-10T14:20:02Z', ms: 300, cause: 'a newer cause' },
          { ms: 300 },
        ],
        test: { state: 'running', seconds: 12, result: null },
      }),
    );
    const at = Date.parse('2026-12-10T14:20:01Z');
    expect(line).toMatchObject({
      cpuComputer: 61.2,
      graphicsLagMs: 14.25,
      videoMemoryMb: 4096,
      videoMemoryFreeMb: 1024,
      buckets: [
        [16.5, 118],
        [null, 1],
      ],
      settings: { renderDistance: 12, maxFps: 120, vsync: true, refreshRate: 144 },
      test: { state: 'running', result: null },
    });
    expect(line?.freezes).toEqual([
      { at, ms: 1800, cause: 'graphics-driver', dimension: null, mod: 'sodium' },
      { at: at + 1000, ms: 300, cause: 'game', dimension: null, mod: null },
    ]);
  });

  it('says why frames are not counted, and keeps a place with a colon whole', () => {
    const line = parseLiveLine(
      liveLine('2026-12-10T14:20:02Z', {
        phase: 'joining: My server: east',
        not_counted: 'screen open',
        frames: 0,
        fps: null,
        server_tick_ms: null,
      }).trim(),
    );
    expect(line).toMatchObject({
      phase: 'joining',
      where: 'My server: east',
      notCounted: 'screen-open',
      fps: null,
      serverTickMs: null,
    });
    expect(
      parseLiveLine(liveLine('2026-12-10T14:20:02Z', { phase: 'title screen' })),
    ).toMatchObject({ phase: 'title-screen', where: null });
  });

  it('is skipped when it is of another format or not a line of JSON', () => {
    expect(parseLiveLine(liveLine('2026-12-10T14:20:02Z', { format: 2 }))).toBeNull();
    expect(parseLiveLine('{"format":1')).toBeNull();
    expect(parseLiveLine(liveLine('not a time'))).toBeNull();
  });

  it('counts only once it is whole', async () => {
    const game = await tempFolder();
    const folder = await writeSessionFiles(game, {
      'live.jsonl': liveLine('2026-12-10T14:20:00Z') + liveLine('2026-12-10T14:20:02Z'),
    });
    await appendFile(join(folder, 'live.jsonl'), '{"format":1,"time":"2026-12-10T14:20:04Z","ph');
    const lines = await readLiveLines(game);
    expect(lines.map((l) => l.at)).toEqual([
      Date.parse('2026-12-10T14:20:00Z'),
      Date.parse('2026-12-10T14:20:02Z'),
    ]);
    expect(await readLiveLines(await tempFolder())).toEqual([]);
  });

  it('is read from the end of a long file', async () => {
    const game = await tempFolder();
    const start = Date.parse('2026-12-10T14:00:00Z');
    let text = '';
    for (let i = 0; i < 1200; i++) text += liveLine(isoTime(start + i * 2000));
    await writeSessionFiles(game, { 'live.jsonl': text });
    const lines = await readLiveLines(game);
    expect(lines.length).toBeGreaterThan(100);
    expect(lines.length).toBeLessThan(1200);
    expect(lines.at(-1)?.at).toBe(start + 1199 * 2000);
  });
});

describe('the live request', () => {
  it('is there while anything holds it, and goes with the last hold', async () => {
    const game = await tempFolder();
    let time = 1000;
    const feed = createLiveFeed({ log: quietLog(), now: () => time });
    const file = liveRequestFile(game);
    expect(feed.since()).toBeNull();

    await feed.hold('page', game, Number.POSITIVE_INFINITY);
    expect(await exists(file)).toBe(true);
    expect(feed.since()).toBe(1000);
    time = 3000;
    await feed.hold('check', game, Number.POSITIVE_INFINITY);
    expect(feed.since()).toBe(1000);
    await feed.letGo('page');
    expect(await exists(file)).toBe(true);
    await feed.letGo('check');
    expect(await exists(file)).toBe(false);
    expect(feed.since()).toBeNull();
  });

  it('goes when a hold runs out, when the game stops and when the app quits', async () => {
    const game = await tempFolder();
    let time = 1000;
    const feed = createLiveFeed({ log: quietLog(), now: () => time });
    const file = liveRequestFile(game);

    await feed.hold('page', game, 5000);
    time = 6000;
    // Another holder's look lets go of the one whose time is up.
    await feed.hold('check', game, 9000);
    await feed.letGo('check');
    expect(await exists(file)).toBe(false);

    await feed.hold('page', game, Number.POSITIVE_INFINITY);
    await feed.pause();
    expect(await exists(file)).toBe(false);
    await feed.hold('page', game, Number.POSITIVE_INFINITY);
    expect(await exists(file)).toBe(true);

    feed.closeNow();
    expect(await exists(file)).toBe(false);
  });

  it('moves with the game folder', async () => {
    const first = await tempFolder();
    const second = await tempFolder();
    const feed = createLiveFeed({ log: quietLog(), now: () => 1 });
    await feed.hold('page', first, Number.POSITIVE_INFINITY);
    await feed.hold('page', second, Number.POSITIVE_INFINITY);
    expect(await exists(liveRequestFile(first))).toBe(false);
    expect(await exists(liveRequestFile(second))).toBe(true);
    feed.closeNow();
  });
});

describe("the Performance page's sessions and live figures", () => {
  async function setUp({ installed = true, held = false } = {}) {
    const game = await tempFolder();
    if (installed) {
      await writeFile(join(game, STATE_FILE), JSON.stringify({ version: '1.2.1', installed: [] }));
    }
    const settings = await SettingsStore.open(join(await tempFolder(), 'settings.json'));
    await settings.update({ gameDir: game });
    let time = Date.parse('2026-12-10T14:20:03Z');
    const feed = createLiveFeed({ log: quietLog(), now: () => time });
    // On Windows the running game holds its files open.
    const probe = {
      heldElsewhere: () => Promise.resolve(held),
      wait: () => Promise.resolve(),
    } as unknown as SystemProbe;
    const handlers = sessionsHandlers({
      platform: 'windows',
      settings,
      probe,
      feed,
      reports: createReportFiles({
        folders: { desktop: null, downloads: join(game, 'downloads') },
        showItem: () => undefined,
      }),
      log: quietLog(),
      now: () => time,
    });
    return {
      game,
      handlers,
      feed,
      at: (iso: string) => {
        time = Date.parse(iso);
      },
    };
  }

  it('save a session without the names of its servers', async () => {
    const { game, handlers } = await setUp();
    const id = 'session-20261210-140305';
    await writeSessionFiles(game, { [`${id}.json`]: sessionJson(id) });
    expect(await handlers['sessions:save-report'](id)).toEqual({
      ok: true,
      value: { fileName: `cosmiocraft-${id}.json`, folder: 'downloads' },
    });
    const text = await readFile(join(game, 'downloads', `cosmiocraft-${id}.json`), 'utf8');
    expect(JSON.parse(text)).toMatchObject({ id, worlds: [{ name: 'server', kind: 'server' }] });
    await expect(handlers['sessions:save-report']('../settings')).rejects.toThrow();
  });

  it('list the recent sessions with how they ended', async () => {
    const { game, handlers } = await setUp();
    expect(await handlers['sessions:list']()).toEqual({
      state: 'ready',
      game: 'closed',
      sessions: [],
      versions: [],
    });
    await writeSessionFiles(game, {
      'session-20261210-140305.json': sessionJson('session-20261210-140305', { ended: null }),
      'breadcrumb.json': breadcrumbJson('session-20261210-140305.json', 'in world', 'CosmioCraft'),
    });
    const list = await handlers['sessions:list']();
    if (list.state !== 'ready') throw new Error('Not ready');
    expect(list.sessions).toHaveLength(1);
    expect(list.sessions[0]).toMatchObject({
      end: 'stopped',
      stoppedAt: { phase: 'in-world', where: 'CosmioCraft' },
    });
    expect(list.versions).toEqual([
      {
        version: '1.2.1',
        starts: { seconds: 61.234, count: 1 },
        joins: { seconds: 18.5, count: 1 },
      },
    ]);

    // The list shows the newest ten; the times by version are of every session the mod keeps.
    const files: Record<string, string> = {};
    for (let day = 1; day <= 12; day++) {
      const id = `session-202611${String(day).padStart(2, '0')}-100000`;
      files[`${id}.json`] = sessionJson(id, { startup_ms: 60_000 + day * 1000 });
    }
    await writeSessionFiles(game, files);
    const many = await handlers['sessions:list']();
    if (many.state !== 'ready') throw new Error('Not ready');
    expect(many.sessions).toHaveLength(10);
    expect(many.versions[0]?.starts?.count).toBe(13);

    const none = await setUp({ installed: false });
    expect(await none.handlers['sessions:list']()).toEqual({ state: 'not-installed' });
  });

  it('ask nothing of a game that is not running', async () => {
    const { game, handlers } = await setUp();
    // Lines of an earlier game don't make it a running one.
    await writeSessionFiles(game, { 'live.jsonl': liveLine('2026-12-10T14:10:00Z') });
    expect(await handlers['live:read']()).toEqual({ state: 'closed' });
    expect(await exists(liveRequestFile(game))).toBe(false);
  });

  it('ask the running game for lines, and give those of the last two minutes', async () => {
    const { game, handlers, at } = await setUp({ held: true });
    await writeSessionFiles(game, {
      'live.jsonl': liveLine('2026-12-10T14:10:00Z') + liveLine('2026-12-10T14:20:02Z'),
    });
    const first = await handlers['live:read']();
    expect(first.state).toBe('running');
    expect(await exists(liveRequestFile(game))).toBe(true);
    if (first.state !== 'running') return;
    expect(first.since).toBe(Date.parse('2026-12-10T14:20:03Z'));
    expect(first.lines.map((l) => l.at)).toEqual([Date.parse('2026-12-10T14:20:02Z')]);

    expect(first.withoutMod).toBe(false);

    at('2026-12-10T14:20:05Z');
    await handlers['live:stop']();
    expect(await exists(liveRequestFile(game))).toBe(false);
  });

  it('tell a running game without the mod, which sends nothing for a minute', async () => {
    const { game, handlers, at } = await setUp({ held: true });
    // The game holds its log open while it runs.
    await mkdir(join(game, 'logs'));
    await writeFile(join(game, 'logs', 'latest.log'), '');
    expect(await handlers['live:read']()).toMatchObject({ state: 'running', withoutMod: false });
    at('2026-12-10T14:21:10Z');
    expect(await handlers['live:read']()).toMatchObject({ state: 'running', withoutMod: true });
    // A breadcrumb that says the game loads is of a game with the mod.
    await writeSessionFiles(game, {
      'breadcrumb.json': breadcrumbJson('session-20261210-142000.json', 'loading', null),
    });
    expect(await handlers['live:read']()).toMatchObject({ withoutMod: false });
  });
});
