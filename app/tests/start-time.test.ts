// How long the game took to start, from latest.log and the archived log from before the last update.
import { mkdir, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { sessionJson } from './session-fixtures.ts';
import { parseSession } from '../src/core/game/sessions.ts';
import { readStartTimes, startSeconds } from '../src/core/help/start-time.ts';
import { STATE_FILE } from '../src/core/pack/installed.ts';
import { median, versionTimes } from '../src/shared/run-times.ts';

/** A session file as the mod writes it, read. */
function record(id: string, changes: Record<string, unknown>) {
  const parsed = parseSession(sessionJson(id, changes), id);
  if (parsed === null) throw new Error('Not a session');
  return parsed;
}

// ModernFix's line, as the pack's game logs it at the title screen.
const took = (seconds: string) =>
  `[09Dec2026 21:09:11.211] [Render thread/WARN] [ModernFix/]: Game took ${seconds} seconds to start`;

describe('the start time in a log', () => {
  it("reads ModernFix's line", () => {
    expect(startSeconds(`[21:07:45] [main/INFO]: ModLauncher running\n${took('85.558')}\n`)).toBe(
      85.558,
    );
    expect(startSeconds(took('92'))).toBe(92);
  });

  it('has none when the game never reached the title screen', () => {
    expect(startSeconds('[21:07:45] [main/INFO]: ModLauncher running\n')).toBeNull();
  });
});

describe('the start times of the game folder', () => {
  it("gives the last start with the installed version, and the previous version's from before the update", async () => {
    const game = await tempFolder();
    await mkdir(join(game, 'logs'));
    await writeFile(
      join(game, STATE_FILE),
      JSON.stringify({
        version: '1.2.1',
        previous: '1.2.0',
        updated: '2026-12-09T20:00:00',
        installed: [],
      }),
    );
    const at = (text: string) => new Date(text);

    // Two older sessions with 1.2.0 (the newest one counts), one after the update with 1.2.1.
    const old = join(game, 'logs', '2026-12-08-1.log.gz');
    const newer = join(game, 'logs', '2026-12-09-1.log.gz');
    await writeFile(old, gzipSync(took('70.0')));
    await writeFile(newer, gzipSync(`no start here\n${took('80.25')}`));
    await utimes(old, at('2026-12-08T10:00:00'), at('2026-12-08T10:00:00'));
    await utimes(newer, at('2026-12-09T10:00:00'), at('2026-12-09T10:00:00'));
    await writeFile(join(game, 'logs', 'latest.log'), took('85.558'));
    await utimes(
      join(game, 'logs', 'latest.log'),
      at('2026-12-09T21:10:00'),
      at('2026-12-09T21:10:00'),
    );

    expect(await readStartTimes(game)).toEqual({
      last: { seconds: 85.558, version: '1.2.1' },
      previous: { seconds: 80.25, version: '1.2.0' },
      versions: [],
    });
  });

  it('skips an archived log that unpacks to more than the limit', async () => {
    const game = await tempFolder();
    await mkdir(join(game, 'logs'));
    await writeFile(
      join(game, STATE_FILE),
      JSON.stringify({
        version: '1.2.1',
        previous: '1.2.0',
        updated: '2026-12-09T20:00:00',
        installed: [],
      }),
    );
    const at = (text: string) => new Date(text);
    // The newest archive from before the update unpacks to more than the limit (here 64 KB, to keep the test
    // quick): a log of the same line all evening packs to a thousandth of its size.
    const limit = 64 * 1024;
    const huge = join(game, 'logs', '2026-12-09-1.log.gz');
    const older = join(game, 'logs', '2026-12-08-1.log.gz');
    await writeFile(
      huge,
      gzipSync(Buffer.concat([Buffer.from(took('99.0')), Buffer.alloc(4 * limit, 0x20)])),
    );
    await writeFile(older, gzipSync(took('70.0')));
    await utimes(huge, at('2026-12-09T10:00:00'), at('2026-12-09T10:00:00'));
    await utimes(older, at('2026-12-08T10:00:00'), at('2026-12-08T10:00:00'));

    expect(await readStartTimes(game, [], limit)).toEqual({
      last: null,
      previous: { seconds: 70, version: '1.2.0' },
      versions: [],
    });
    // Within the limit, the same archive is read.
    expect((await readStartTimes(game, [], 8 * limit))?.previous).toEqual({
      seconds: 99,
      version: '1.2.0',
    });
  });

  it("takes the start times from the mod's session files when they cover the runs", async () => {
    const game = await tempFolder();
    await mkdir(join(game, 'logs'));
    await writeFile(
      join(game, STATE_FILE),
      JSON.stringify({
        version: '1.2.1',
        previous: '1.2.0',
        updated: '2026-12-09T20:00:00',
        installed: [],
      }),
    );
    const latest = join(game, 'logs', 'latest.log');
    await writeFile(latest, took('85.558'));
    await utimes(
      latest,
      new Date('2026-12-10T15:11:00+01:00'),
      new Date('2026-12-10T15:11:00+01:00'),
    );
    const sessions = [
      record('session-20261210-140305', { startup_ms: 61234 }),
      record('session-20261209-100000', {
        startup_ms: null,
        pack: { version: '1.2.0' },
      }),
      record('session-20261208-100000', { startup_ms: 70500, pack: { version: '1.2.0' } }),
    ];
    expect(await readStartTimes(game, sessions)).toEqual({
      last: { seconds: 61.234, version: '1.2.1' },
      previous: { seconds: 70.5, version: '1.2.0' },
      // Each session of the fixture joined its server once, in 18.5 s.
      versions: [
        {
          version: '1.2.1',
          starts: { seconds: 61.234, count: 1 },
          joins: { seconds: 18.5, count: 1 },
        },
        {
          version: '1.2.0',
          starts: { seconds: 70.5, count: 1 },
          joins: { seconds: 18.5, count: 2 },
        },
      ],
    });

    // A newest session that didn't reach the title screen leaves the log to say it.
    const unfinished = [record('session-20261210-140305', { startup_ms: null })];
    expect((await readStartTimes(game, unfinished))?.last?.seconds).toBe(85.558);

    // A log written long after the newest session is of a run without the mod.
    await utimes(
      latest,
      new Date('2026-12-11T09:00:00+01:00'),
      new Date('2026-12-11T09:00:00+01:00'),
    );
    expect((await readStartTimes(game, sessions))?.last).toEqual({
      seconds: 85.558,
      version: '1.2.1',
    });
  });

  it('has the medians of the sessions when neither the last start nor the logs say anything', async () => {
    const game = await tempFolder();
    // The newest session never reached the title screen and there are no logs; an older one did.
    const sessions = [
      record('session-20261210-140305', { startup_ms: null, worlds: [] }),
      record('session-20261209-100000', { startup_ms: 64000, worlds: [] }),
    ];
    expect(await readStartTimes(game, sessions)).toEqual({
      last: null,
      previous: null,
      versions: [{ version: '1.2.1', starts: { seconds: 64, count: 1 }, joins: null }],
    });
  });

  it('has nothing to say without a start time', async () => {
    const game = await tempFolder();
    expect(await readStartTimes(game)).toBeNull();
    await mkdir(join(game, 'logs'));
    await writeFile(join(game, 'logs', 'latest.log'), 'loading');
    expect(await readStartTimes(game)).toBeNull();
  });
});

describe('the start and join times by pack version', () => {
  const world = (kind: string, joinMs: number | null) => ({ kind, join_ms: joinMs });
  /** A session of a pack version with its start time and the join times of its worlds, as the mod's file read. */
  const run = (
    n: number,
    version: string | null,
    startupMs: number | null,
    worlds: unknown[] = [],
  ) =>
    record(`session-202612${String(n).padStart(2, '0')}-100000`, {
      startup_ms: startupMs,
      pack: { version },
      worlds,
    }).session;

  it('takes the median, which one slow run does not move', () => {
    expect(median([])).toBeNull();
    expect(median([80_000])).toEqual({ seconds: 80, count: 1 });
    expect(median([90_000, 80_000])).toEqual({ seconds: 85, count: 2 });
    // The 15 starts of the owner's logs ran from 77 to 132 seconds; one of 132 leaves the middle where it was.
    expect(median([78_000, 132_000, 77_000, 81_000, 79_000])).toEqual({ seconds: 79, count: 5 });
    // A time that is no time is left out.
    expect(median([0, -5, Number.NaN, 60_000])).toEqual({ seconds: 60, count: 1 });
  });

  it('gives the version of the newest session and the one played before it', () => {
    const sessions = [
      run(20, '1.6.3', 86_300, [world('server', 41_000)]),
      // A start that never reached the title screen, and a join that never finished, count for nothing.
      run(19, '1.6.3', null, [world('server', null)]),
      run(18, '1.6.3', 84_000, [world('server', 39_000), world('server', 45_000)]),
      // A world of one's own loads from the disk: not a server join.
      run(17, '1.6.3', 90_000, [world('singleplayer', 12_000)]),
      run(16, '1.6.1', 78_900, [world('server', 38_000)]),
      run(15, '1.6.1', 80_100),
      // A session of a game without the pack's version, and a third version, are left out.
      run(14, null, 50_000),
      run(13, '1.6.0', 70_000),
      run(12, '1.6.1', 79_000),
    ];
    expect(versionTimes(sessions)).toEqual([
      {
        version: '1.6.3',
        starts: { seconds: 86.3, count: 3 },
        joins: { seconds: 41, count: 3 },
      },
      {
        version: '1.6.1',
        starts: { seconds: 79, count: 3 },
        joins: { seconds: 38, count: 1 },
      },
    ]);
  });

  it('leaves out a version whose sessions have neither time', () => {
    expect(versionTimes([run(20, '1.6.3', null), run(19, '1.6.1', 70_000)])).toEqual([
      { version: '1.6.1', starts: { seconds: 70, count: 1 }, joins: null },
    ]);
    expect(versionTimes([])).toEqual([]);
  });
});
