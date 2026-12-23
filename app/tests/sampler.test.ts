import { describe, expect, it } from 'vitest';
import {
  busiestThread,
  openSampler,
  parseIoregUtilization,
  parseNvidiaSmi,
  parseProcStat,
  parsePsThreads,
  parseRss,
  parseVmRss,
  parseVmStat,
  parseSwapins,
  parseWindowsReading,
  WINDOWS_READER,
  type Conversation,
} from '../src/core/perf/sampler.ts';
import { quietPerf } from './helpers.ts';

const GB = 1024 ** 3;

describe('the busiest thread', () => {
  it('is the thread that used the most processor time, as a share of one core', () => {
    const before = new Map([
      ['1', 1000],
      ['2', 5000],
    ]);
    const after = new Map([
      ['1', 1500],
      ['2', 6800],
      ['3', 300],
    ]);
    expect(busiestThread(before, after, 2000)).toBe(90);
  });

  it('counts a new thread from zero, stays within one core, and needs time between readings', () => {
    expect(busiestThread(new Map(), new Map([['9', 2500]]), 2000)).toBe(100);
    expect(busiestThread(new Map(), new Map(), 0)).toBeNull();
  });
});

describe("Windows' reader", () => {
  it('is ASCII, as Windows PowerShell 5.1 reads scripts', () => {
    const codes = Array.from({ length: WINDOWS_READER.length }, (_, i) =>
      WINDOWS_READER.charCodeAt(i),
    );
    expect(codes.every((c) => c === 9 || c === 10 || c === 13 || (c >= 32 && c <= 126))).toBe(true);
  });

  it('reads memory, the graphics card and thread times', () => {
    expect(parseWindowsReading('m 5368709120 g 87 x  p 120 c 96 t 101:2000,102:350,x:1')).toEqual({
      memory: 5368709120,
      graphics: 87,
      graphicsMissing: null,
      pagesRead: 120,
      clock: 96,
      threads: new Map([
        ['101', 2000],
        ['102', 350],
      ]),
    });
  });

  it('keeps an unread graphics card apart from an idle one', () => {
    expect(parseWindowsReading('m 1024 g  x none p  c  t 1:5')).toMatchObject({
      graphics: null,
      graphicsMissing: 'no-counters',
      pagesRead: null,
      clock: null,
    });
    expect(parseWindowsReading('m 1024 g  x failed p  c  t 1:5')).toMatchObject({
      graphicsMissing: 'failed',
    });
    expect(parseWindowsReading('m 1024 g 0 x  p  c  t ')).toMatchObject({ graphics: 0 });
  });

  it('tells a closed game from a line it does not know', () => {
    expect(parseWindowsReading('gone')).toBe('gone');
    expect(parseWindowsReading('Exception calling "GetProcessById"')).toBeNull();
  });
});

describe("macOS's readers", () => {
  it('takes the busiest thread from ps, in either decimal mark', () => {
    expect(parsePsThreads('  0.0\n 97.5\n 12,3\n')).toBe(97.5);
    expect(parsePsThreads('')).toBeNull();
  });

  it('reads the resident memory, and nothing once the game is gone', () => {
    expect(parseRss('  4194304\n')).toBe(4 * GB);
    expect(parseRss('')).toBeNull();
  });

  it("reads the graphics cards' use from ioreg", () => {
    const ioreg = `+-o AGXAcceleratorG13X  <class AGXAcceleratorG13X>
    {
      "PerformanceStatistics" = {"In use system memory"=1234,"Device Utilization %"=64,"Renderer Utilization %"=60}
    }
+-o AMDRadeonX6000  <class AMDRadeonX6000>
    {
      "PerformanceStatistics" = {"Device Utilization %"=12}
    }`;
    expect(parseIoregUtilization(ioreg)).toBe(64);
    expect(parseIoregUtilization('')).toBeNull();
  });

  it('counts memory in use as Activity Monitor does', () => {
    const vmStat = `Mach Virtual Memory Statistics: (page size of 16384 bytes)
Pages free:                               12345.
Pages active:                            300000.
Pages inactive:                          290000.
Pages wired down:                        100000.
Pages occupied by compressor:             50000.
`;
    expect(parseVmStat(vmStat)).toBe(450000 * 16384);
    expect(parseVmStat('nothing')).toBeNull();
  });

  it('reads what came back from the disk', () => {
    const vmStat = `Mach Virtual Memory Statistics: (page size of 16384 bytes)
Swapins:                                    1000.
Swapouts:                                   2000.
`;
    expect(parseSwapins(vmStat)).toBe(1000 * 16384);
    expect(parseSwapins('nothing')).toBeNull();
  });
});

describe("Linux's readers", () => {
  it('reads processor time from a thread stat line, even with spaces in the name', () => {
    const line = '4242 (Render thread) S 1 2 3 4 5 6 7 8 9 10 1500 250 0 0 20 0 60 0 100 0 0';
    expect(parseProcStat(line)).toBe(17500);
    expect(parseProcStat('garbage')).toBeNull();
  });

  it('reads the resident memory from status', () => {
    expect(parseVmRss('Name:\tjava\nVmRSS:\t 4194304 kB\n')).toBe(4 * GB);
    expect(parseVmRss('Name:\tjava\n')).toBeNull();
  });

  it("reads nvidia-smi's busiest card", () => {
    expect(parseNvidiaSmi('35\n91\n')).toBe(91);
    expect(parseNvidiaSmi('[N/A]\n')).toBeNull();
  });
});

/** A reader that answers from a script of lines, one per question. */
function scripted(answers: (string | null)[]): Conversation & { asked: string[]; closed: boolean } {
  const talk = {
    asked: [] as string[],
    closed: false,
    ask(line: string) {
      talk.asked.push(line);
      return Promise.resolve(answers.shift() ?? null);
    },
    close() {
      talk.closed = true;
    },
  };
  return talk;
}

describe('opening a reader', () => {
  it('on Windows, finds the game, starts the thread times, then reads', async () => {
    let now = 0;
    const talk = scripted([
      'pid 4242',
      'm 100 g  x failed p 1000 c  t 1:1000',
      'cards NVIDIA GeForce RTX 4070 SUPER| Intel(R) UHD Graphics 770|',
      'm 200 g 60 x  p 3048 c 88 t 1:2800',
      'gone',
    ]);
    const system = quietPerf({
      platform: 'windows',
      writeScript: () => Promise.resolve('C:\\data\\read-game.ps1'),
      converse: () => talk,
      clock: () => now,
      memory: () => ({ total: 16 * GB, available: 6 * GB }),
    });
    const start = await openSampler(system, null);
    if (!start.ok) throw new Error(start.problem);
    expect(await start.sampler.cards()).toEqual([
      'NVIDIA GeForce RTX 4070 SUPER',
      'Intel(R) UHD Graphics 770',
    ]);
    expect(start.sampler.graphicsMissing()).toBe('failed');
    now = 2000;
    expect(await start.sampler.read()).toEqual({
      thread: 90,
      graphics: 60,
      gameMemory: 200,
      computerMemory: 10 * GB,
      // 2048 pages of 4 KB in 2 s.
      paging: 4 * 1024 ** 2,
      clock: 88,
    });
    // One failed reading doesn't give the card up.
    expect(start.sampler.graphicsMissing()).toBeNull();
    expect(await start.sampler.read()).toBeNull();
    expect(talk.asked).toEqual(['find', 'read', 'cards', 'read', 'read']);
  });

  it("on Windows, asks for the process the pack's mod named", async () => {
    const talk = scripted(['pid 4242', 'gone']);
    const system = quietPerf({
      platform: 'windows',
      writeScript: () => Promise.resolve('x.ps1'),
      converse: () => talk,
    });
    await openSampler(system, 4242);
    expect(talk.asked[0]).toBe('find 4242');
    // The reader takes a named process only when it is a Java program, and falls back to the largest with a window.
    expect(WINDOWS_READER).toContain("$line.StartsWith('find ')");
    expect(WINDOWS_READER).toContain('Get-Process -Id $named');
  });

  it('on Windows, says when the game is not running or the reader cannot start', async () => {
    const none = scripted(['none']);
    const system = quietPerf({
      platform: 'windows',
      writeScript: () => Promise.resolve('x.ps1'),
      converse: () => none,
    });
    expect(await openSampler(system, null)).toEqual({ ok: false, problem: 'game-not-running' });
    expect(none.closed).toBe(true);
    expect(await openSampler({ ...system, converse: () => scripted([null]) }, null)).toEqual({
      ok: false,
      problem: 'cant-measure',
    });
    expect(await openSampler(quietPerf({ platform: 'windows' }), null)).toEqual({
      ok: false,
      problem: 'cant-measure',
    });
  });

  it('on macOS and Linux, needs the game process', async () => {
    expect(await openSampler(quietPerf({ platform: 'mac' }), null)).toEqual({
      ok: false,
      problem: 'game-not-running',
    });
    expect(await openSampler(quietPerf({ platform: 'linux' }), 4242)).toEqual({
      ok: false,
      problem: 'game-not-running',
    });
  });

  it("on Linux, reads the threads, the memory and an AMD card's use", async () => {
    let now = 0;
    let ticks = 100;
    let swapped = 500;
    const files: Record<string, () => string> = {
      '/proc/4242/status': () => 'VmRSS:\t2097152 kB\n',
      '/proc/4242/task/4242/stat': () => `4242 (java) S ${'0 '.repeat(10)}${String(ticks)} 0 0`,
      '/sys/class/drm/card0/device/gpu_busy_percent': () => '77\n',
      '/proc/vmstat': () => `pgpgin 5\npswpin ${String(swapped)}\npswpout 9\n`,
    };
    const system = quietPerf({
      platform: 'linux',
      clock: () => now,
      readFile: (path) => {
        const file = files[path];
        return file === undefined ? Promise.reject(new Error('none')) : Promise.resolve(file());
      },
      readdir: (path) =>
        Promise.resolve(
          path === '/proc/4242/task'
            ? ['4242']
            : path === '/sys/class/drm'
              ? ['card0', 'renderD128']
              : [],
        ),
      memory: () => ({ total: 32 * GB, available: 20 * GB }),
    });
    const start = await openSampler(system, 4242);
    if (!start.ok) throw new Error(start.problem);
    now = 2000;
    ticks = 280;
    swapped = 1012;
    expect(await start.sampler.read()).toEqual({
      thread: 90,
      graphics: 77,
      gameMemory: 2 * GB,
      computerMemory: 12 * GB,
      paging: 1024 ** 2,
    });
    expect(start.sampler.graphicsMissing()).toBeNull();
  });

  it("on Linux, doesn't take a graphics card without a figure for an idle one", async () => {
    const system = quietPerf({
      platform: 'linux',
      readFile: (path) =>
        path === '/proc/4242/status'
          ? Promise.resolve('VmRSS:\t2097152 kB\n')
          : path === '/proc/4242/task/4242/stat'
            ? Promise.resolve(`4242 (java) S ${'0 '.repeat(10)}100 0 0`)
            : Promise.reject(new Error('none')),
      readdir: (path) =>
        Promise.resolve(
          path === '/proc/4242/task' ? ['4242'] : path === '/sys/class/drm' ? ['card0'] : [],
        ),
    });
    const start = await openSampler(system, 4242);
    if (!start.ok) throw new Error(start.problem);
    expect((await start.sampler.read())?.graphics).toBeNull();
  });
});
