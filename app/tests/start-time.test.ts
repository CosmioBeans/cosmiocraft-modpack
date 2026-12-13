// How long the game took to start, from latest.log and the archived log from before the last update.
import { mkdir, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { readStartTimes, startSeconds } from '../src/core/help/start-time.ts';
import { STATE_FILE } from '../src/core/pack/installed.ts';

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
