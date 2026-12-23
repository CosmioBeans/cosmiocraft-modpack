// Reads how the running game is doing: its busiest thread, its memory, the graphics card and the computer's memory.
// Each system is asked its own way, and none of them is asked for another program's command line (the game's holds
// the player's login):
// - Windows: one Windows PowerShell that stays open for the check. It picks the game (the process the pack's mod
//   names in its breadcrumb, or without one the Java process with a window that uses the most memory), then answers
//   each request with the game's thread times and memory (Get-Process)
//   and its use of the graphics card (the GPU Engine figures through CIM, whose names are the same in every
//   language of Windows). Memory read back from the disk and the processor's speed come the same way, in turns: each
//   of these questions keeps a processor core busy for a third of a second or more.
// - macOS: ps for the game's threads and memory, ioreg for the graphics card, vm_stat for the computer's memory and
//   what it reads back from the disk.
// - Linux: /proc for the game's threads and memory and for what is read back from the disk; nvidia-smi, or the
//   kernel's gpu_busy_percent for AMD cards.
import { spawn } from 'node:child_process';
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { freemem, totalmem } from 'node:os';
import { join, posix, win32 } from 'node:path';
import type { CommandRunner } from '../game/running.ts';
import type { CheckReading, Platform } from '../../shared/types.ts';

/** A program that answers each line written to it with one line. */
export interface Conversation {
  /** Writes a line and waits for the next line the program prints; null when it has ended or took too long. */
  ask(line: string, timeoutMs: number): Promise<string | null>;
  close(): void;
}

/** What the readers use from the computer. Tests replace all of it. */
export interface PerfSystem {
  platform: Platform;
  run: CommandRunner;
  readFile: (path: string) => Promise<string>;
  readdir: (path: string) => Promise<string[]>;
  converse: (file: string, args: readonly string[]) => Conversation;
  /** Written once, then run: Windows' reader. */
  writeScript: (name: string, text: string) => Promise<string>;
  /** The computer's memory in bytes, as the system counts it free for programs to use. */
  memory: () => { total: number; available: number };
  /** Whether the computer runs on its battery; null when the system doesn't say. */
  onBattery: () => boolean | null;
  /** Milliseconds, from any fixed start. */
  clock: () => number;
  /** Windows' own folder, where powershell.exe is. */
  systemRoot: string;
}

export interface Sampler {
  /** One reading; null when the game's process has ended. */
  read(): Promise<CheckReading | null>;
  /** The computer's graphics cards by name; empty where the system isn't asked. */
  cards(): Promise<string[]>;
  /** Why no reading had the graphics card's use; null when one had it. */
  graphicsMissing(): GraphicsMissing | null;
  close(): void;
}

/** no-counters: the system has no figure for this card or driver. failed: it has, but reading it failed. */
export type GraphicsMissing = 'no-counters' | 'failed';

/** How a reader couldn't start: no game process found, or the system won't say how it is doing. */
export type SamplerProblem = 'game-not-running' | 'cant-measure';

export type SamplerStart = { ok: true; sampler: Sampler } | { ok: false; problem: SamplerProblem };

/**
 * `pid` is the game's process where something names it: the system on macOS and Linux, the pack's mod on Windows,
 * which finds the game itself without one.
 */
export async function openSampler(system: PerfSystem, pid: number | null): Promise<SamplerStart> {
  switch (system.platform) {
    case 'windows':
      return await openWindows(system, pid);
    case 'mac':
      return pid === null ? { ok: false, problem: 'game-not-running' } : await openMac(system, pid);
    case 'linux':
      return pid === null
        ? { ok: false, problem: 'game-not-running' }
        : await openLinux(system, pid);
  }
}

// ---------------------------------------------------------------- the busiest thread

/** Thread ids and the processor time each has used so far, in milliseconds. */
export type ThreadTimes = ReadonlyMap<string, number>;

/**
 * The busiest thread between two readings, as a share of one processor core (0 to 100). Threads that started
 * between the two count from zero. null without time between them.
 */
export function busiestThread(before: ThreadTimes, after: ThreadTimes, elapsedMs: number) {
  if (elapsedMs <= 0) return null;
  let busiest = 0;
  for (const [id, time] of after) {
    const used = time - (before.get(id) ?? 0);
    if (used > busiest) busiest = used;
  }
  return Math.min(100, (busiest / elapsedMs) * 100);
}

/** Turns cumulative thread times into a reading of the busiest thread since the last call. */
function threadMeter(clock: () => number) {
  let last: { at: number; times: ThreadTimes } | null = null;
  return (times: ThreadTimes): number | null => {
    const at = clock();
    const busiest = last === null ? null : busiestThread(last.times, times, at - last.at);
    last = { at, times };
    return busiest;
  };
}

/** Turns a count that only grows into what it grew by each second since the last call. */
function rateMeter(clock: () => number) {
  let last: { at: number; count: number } | null = null;
  return (count: number | null): number | null => {
    if (count === null) return null;
    const at = clock();
    const before = last;
    last = { at, count };
    if (before === null || at <= before.at || count < before.count) return null;
    return ((count - before.count) * 1000) / (at - before.at);
  };
}

// ---------------------------------------------------------------- Windows

/**
 * Windows PowerShell 5.1, ASCII. "find" picks the game and prints "pid <id>" or "none"; "find <id>" takes that process
 * when it is a Java program that runs (the one the pack's mod names: with two games open, the larger one may be the
 * other). "cards" prints the graphics cards' names between bars. "read" prints "gone" once the game has ended, else
 * "m <bytes> g <percent> x <why> p <pages> c <percent> t <id>:<ms>,<id>:<ms>...", where a value the computer didn't
 * give is empty: the game's memory, its use of the graphics card, why that is missing (none: Windows has no figure;
 * failed), the pages read back from the disk since Windows started, the processor's speed, and the thread times.
 * The graphics card is left alone after five failed readings in a row, not after the first: one can fail while the
 * computer is busy. p comes with every second reading, c with every fourth.
 */
export const WINDOWS_READER = `$ErrorActionPreference = 'SilentlyContinue'
$game = $null
$misses = 0
$why = ''
$turn = 0
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if ($line -eq 'find' -or $line.StartsWith('find ')) {
    $game = $null
    $named = 0
    if ($line.Length -gt 5 -and [int]::TryParse($line.Substring(5), [ref]$named) -and $named -gt 0) {
      $game = Get-Process -Id $named | Where-Object { $_.ProcessName -eq 'java' -or $_.ProcessName -eq 'javaw' } |
        Select-Object -First 1
    }
    if ($null -eq $game) {
      $game = Get-Process -Name java, javaw | Where-Object { $_.MainWindowHandle -ne 0 } |
        Sort-Object -Property WorkingSet64 -Descending | Select-Object -First 1
    }
    if ($null -eq $game) { [Console]::Out.WriteLine('none') } else { [Console]::Out.WriteLine('pid ' + $game.Id) }
  } elseif ($line -eq 'cards') {
    $cards = @(Get-CimInstance -ClassName Win32_VideoController -Property Name | ForEach-Object { $_.Name -replace '[|\r\n]', ' ' })
    [Console]::Out.WriteLine('cards ' + ($cards -join '|'))
  } elseif ($null -ne $game) {
    $p = Get-Process -Id $game.Id
    if ($null -eq $p) {
      [Console]::Out.WriteLine('gone')
    } else {
      $times = foreach ($t in $p.Threads) {
        try { [string]$t.Id + ':' + [string][long]$t.TotalProcessorTime.TotalMilliseconds } catch { }
      }
      $g = ''
      if ($misses -lt 5) {
        try {
          $filter = "Name LIKE 'pid[_]" + $game.Id + "[_]%engtype[_]3D%'"
          $engines = @(Get-CimInstance -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -Filter $filter -ErrorAction Stop)
          if ($engines.Count -eq 0) {
            $misses++
            $why = 'none'
          } else {
            $busiest = 0
            foreach ($e in $engines) { if ([long]$e.UtilizationPercentage -gt $busiest) { $busiest = [long]$e.UtilizationPercentage } }
            $g = [string]$busiest
            $misses = 0
            $why = ''
          }
        } catch {
          $misses++
          $why = 'failed'
        }
      }
      $pages = ''
      $speed = ''
      if ($turn % 2 -eq 0) {
        $m = Get-CimInstance -ClassName Win32_PerfRawData_PerfOS_Memory -Property PagesInputPersec
        if ($null -ne $m) { $pages = [string][long]$m.PagesInputPersec }
      } elseif ($turn % 4 -eq 1) {
        $c = Get-CimInstance -ClassName Win32_PerfFormattedData_Counters_ProcessorInformation -Filter "Name='_Total'" -Property PercentProcessorPerformance
        if ($null -ne $c) { $speed = [string][long]$c.PercentProcessorPerformance }
      }
      $turn++
      [Console]::Out.WriteLine('m ' + [string]$p.WorkingSet64 + ' g ' + $g + ' x ' + $why + ' p ' + $pages + ' c ' + $speed + ' t ' + ($times -join ','))
    }
  } else {
    [Console]::Out.WriteLine('gone')
  }
  [Console]::Out.Flush()
}
`;

export interface WindowsReading {
  memory: number;
  graphics: number | null;
  graphicsMissing: GraphicsMissing | null;
  /** Pages read back from the disk since Windows started. */
  pagesRead: number | null;
  /** The processor's speed, as a percentage of its rated one. */
  clock: number | null;
  threads: Map<string, number>;
}

/** Memory pages are 4 KB on the Windows and Linux computers the game runs on. */
const PAGE_BYTES = 4096;

/** One answer of WINDOWS_READER to "read"; 'gone' once the game has ended; null for anything else. */
export function parseWindowsReading(line: string): WindowsReading | 'gone' | null {
  if (line.trim() === 'gone') return 'gone';
  const match = /^m (\d+) g (\d*) x (none|failed|) p (\d*) c (\d*) t ?(.*)$/.exec(line.trim());
  if (match === null) return null;
  const threads = new Map<string, number>();
  for (const part of (match[6] ?? '').split(',')) {
    const [id, ms] = part.split(':');
    if (id !== undefined && ms !== undefined && /^\d+$/.test(id) && /^\d+$/.test(ms)) {
      threads.set(id, Number(ms));
    }
  }
  const value = (text: string | undefined) =>
    text === undefined || text === '' ? null : Number(text);
  const graphics = value(match[2]);
  return {
    memory: Number(match[1]),
    graphics: graphics === null ? null : Math.min(100, graphics),
    graphicsMissing: match[3] === 'none' ? 'no-counters' : match[3] === 'failed' ? 'failed' : null,
    pagesRead: value(match[4]),
    clock: value(match[5]),
    threads,
  };
}

/** PowerShell takes a few seconds to start on a busy computer, and the first CIM query is slow. */
const WINDOWS_ANSWER_MS = 20_000;

async function openWindows(system: PerfSystem, pid: number | null): Promise<SamplerStart> {
  let script: string;
  try {
    script = await system.writeScript('read-game.ps1', WINDOWS_READER.replace(/\r?\n/g, '\r\n'));
  } catch {
    return { ok: false, problem: 'cant-measure' };
  }
  const powershell = win32.join(
    system.systemRoot,
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe',
  );
  const talk = system.converse(powershell, [
    '-NoLogo',
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    script,
  ]);
  const found = await talk.ask(pid === null ? 'find' : `find ${pid}`, WINDOWS_ANSWER_MS);
  if (found?.startsWith('pid ') !== true) {
    talk.close();
    return { ok: false, problem: found === 'none' ? 'game-not-running' : 'cant-measure' };
  }
  const meter = threadMeter(system.clock);
  const read = async (): Promise<WindowsReading | 'gone' | null> => {
    const line = await talk.ask('read', WINDOWS_ANSWER_MS);
    return line === null ? null : parseWindowsReading(line);
  };
  // The first answer only sets where the thread times start.
  const first = await read();
  if (first === null || first === 'gone') {
    talk.close();
    return { ok: false, problem: first === 'gone' ? 'game-not-running' : 'cant-measure' };
  }
  meter(first.threads);
  const paging = rateMeter(system.clock);
  paging(first.pagesRead);
  let seen = first.graphics !== null;
  let missing = first.graphicsMissing;
  return {
    ok: true,
    sampler: {
      async cards() {
        const line = await talk.ask('cards', WINDOWS_ANSWER_MS);
        return line?.startsWith('cards ') === true
          ? line
              .slice(6)
              .split('|')
              .map((name) => name.trim())
              .filter((name) => name !== '')
          : [];
      },
      graphicsMissing: () => (seen ? null : missing),
      async read() {
        const answer = await read();
        // A reader that stopped answering ends the check the same way as a game that closed.
        if (answer === null || answer === 'gone') return null;
        seen ||= answer.graphics !== null;
        missing = answer.graphicsMissing ?? missing;
        const { total, available } = system.memory();
        const pages = paging(answer.pagesRead);
        return {
          thread: meter(answer.threads),
          graphics: answer.graphics,
          gameMemory: answer.memory,
          computerMemory: total - available,
          paging: pages === null ? null : pages * PAGE_BYTES,
          clock: answer.clock,
        };
      },
      close: () => {
        talk.close();
      },
    },
  };
}

// ---------------------------------------------------------------- macOS

/** `ps -M -o %cpu= -p <pid>`: one line per thread, with its recent share of a core. */
export function parsePsThreads(stdout: string): number | null {
  const shares = stdout
    .split('\n')
    .map((line) => /^\s*(\d+(?:[.,]\d+)?)\s*$/.exec(line)?.[1])
    .filter((value) => value !== undefined)
    .map((value) => Number(value.replace(',', '.')));
  return shares.length === 0 ? null : Math.min(100, Math.max(...shares));
}

/** `ps -o rss= -p <pid>`: the resident memory in KB; null when the process is gone. */
export function parseRss(stdout: string): number | null {
  const kb = /^\s*(\d+)\s*$/.exec(stdout.trim())?.[1];
  return kb === undefined ? null : Number(kb) * 1024;
}

/** ioreg's "Device Utilization %" of each graphics card (Apple's own chips and Intel and AMD cards alike). */
export function parseIoregUtilization(stdout: string): number | null {
  const values = [...stdout.matchAll(/"Device Utilization %"\s*=\s*(\d+)/g)].map((m) =>
    Number(m[1]),
  );
  return values.length === 0 ? null : Math.min(100, Math.max(...values));
}

/**
 * vm_stat: the memory in use, counted as Activity Monitor does: pages in active use, wired down and held by the
 * compressor. Free and cached pages are there for programs to use.
 */
export function parseVmStat(stdout: string): number | null {
  const pageSize = Number(/page size of (\d+) bytes/.exec(stdout)?.[1] ?? NaN);
  const pages = (label: string) => {
    const value = new RegExp(`^${label}:\\s+(\\d+)\\.?\\s*$`, 'm').exec(stdout)?.[1];
    return value === undefined ? NaN : Number(value);
  };
  const used =
    (pages('Pages active') + pages('Pages wired down') + pages('Pages occupied by compressor')) *
    pageSize;
  return Number.isFinite(used) ? used : null;
}

/** vm_stat: what was read back from the disk since the system started, in bytes. */
export function parseSwapins(stdout: string): number | null {
  const pageSize = /page size of (\d+) bytes/.exec(stdout)?.[1];
  const pages = /^Swapins:\s+(\d+)\.?\s*$/m.exec(stdout)?.[1];
  return pageSize === undefined || pages === undefined ? null : Number(pageSize) * Number(pages);
}

/** The parts of a reader that only Windows has, for the systems where the graphics card's use comes or doesn't. */
function plainSampler(read: () => Promise<CheckReading | null>, first: CheckReading): Sampler {
  let seen = first.graphics !== null;
  return {
    async read() {
      const reading = await read();
      seen ||= reading !== null && reading.graphics !== null;
      return reading;
    },
    cards: () => Promise.resolve([]),
    graphicsMissing: () => (seen ? null : 'no-counters'),
    close: () => undefined,
  };
}

async function openMac(system: PerfSystem, pid: number): Promise<SamplerStart> {
  const id = String(pid);
  const paging = rateMeter(system.clock);
  const ask = async (file: string, args: string[]) =>
    (await system.run(file, args).catch(() => null))?.stdout ?? '';
  const take = async (): Promise<CheckReading | null> => {
    const [threads, rss, ioreg, vmStat] = await Promise.all([
      ask('/bin/ps', ['-M', '-o', '%cpu=', '-p', id]),
      ask('/bin/ps', ['-o', 'rss=', '-p', id]),
      ask('/usr/sbin/ioreg', ['-r', '-d', '1', '-w', '0', '-c', 'IOAccelerator']),
      ask('/usr/bin/vm_stat', []),
    ]);
    const gameMemory = parseRss(rss);
    if (gameMemory === null) return null;
    const { total, available } = system.memory();
    return {
      thread: parsePsThreads(threads),
      graphics: parseIoregUtilization(ioreg),
      gameMemory,
      computerMemory: parseVmStat(vmStat) ?? total - available,
      paging: paging(parseSwapins(vmStat)),
    };
  };
  const first = await take();
  if (first === null) return { ok: false, problem: 'game-not-running' };
  return { ok: true, sampler: plainSampler(take, first) };
}

// ---------------------------------------------------------------- Linux

/** Linux counts processor time in clock ticks, 100 a second on every system the game runs on. */
const TICKS_PER_SECOND = 100;

/** A /proc/<pid>/task/<tid>/stat line: the user and system time, in ms. The name in brackets may hold spaces. */
export function parseProcStat(text: string): number | null {
  const after = text
    .slice(text.lastIndexOf(')') + 1)
    .trim()
    .split(/\s+/);
  // Fields 14 and 15 of the line (utime, stime), counted after the name, field 2.
  const utime = Number(after[11]);
  const stime = Number(after[12]);
  if (!Number.isFinite(utime) || !Number.isFinite(stime)) return null;
  return ((utime + stime) * 1000) / TICKS_PER_SECOND;
}

/** /proc/<pid>/status: the resident memory (VmRSS), in bytes. */
export function parseVmRss(status: string): number | null {
  const kb = /^VmRSS:\s+(\d+)\s+kB/m.exec(status)?.[1];
  return kb === undefined ? null : Number(kb) * 1024;
}

/** /proc/vmstat: the pages read back from swap since the system started. */
export function parsePagesSwappedIn(vmstat: string): number | null {
  const pages = /^pswpin (\d+)$/m.exec(vmstat)?.[1];
  return pages === undefined ? null : Number(pages);
}

/** nvidia-smi's utilization.gpu, one line per card. */
export function parseNvidiaSmi(stdout: string): number | null {
  const values = stdout
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^\d+$/.test(line))
    .map(Number);
  return values.length === 0 ? null : Math.min(100, Math.max(...values));
}

async function openLinux(system: PerfSystem, pid: number): Promise<SamplerStart> {
  const dir = posix.join('/proc', String(pid));
  const graphics = await linuxGraphics(system);
  const meter = threadMeter(system.clock);
  const paging = rateMeter(system.clock);

  const threads = async (): Promise<Map<string, number> | null> => {
    const ids = await system.readdir(posix.join(dir, 'task')).catch(() => null);
    if (ids === null) return null;
    const times = new Map<string, number>();
    await Promise.all(
      ids.map(async (tid) => {
        const text = await system.readFile(posix.join(dir, 'task', tid, 'stat')).catch(() => null);
        const ms = text === null ? null : parseProcStat(text);
        if (ms !== null) times.set(tid, ms);
      }),
    );
    return times;
  };

  const take = async (): Promise<CheckReading | null> => {
    const [times, status, card, vmstat] = await Promise.all([
      threads(),
      system.readFile(posix.join(dir, 'status')).catch(() => null),
      graphics(),
      system.readFile('/proc/vmstat').catch(() => ''),
    ]);
    const gameMemory = status === null ? null : parseVmRss(status);
    if (times === null || gameMemory === null) return null;
    const { total, available } = system.memory();
    const pages = paging(parsePagesSwappedIn(vmstat));
    return {
      thread: meter(times),
      graphics: card,
      gameMemory,
      computerMemory: total - available,
      paging: pages === null ? null : pages * PAGE_BYTES,
    };
  };

  const first = await take();
  if (first === null) return { ok: false, problem: 'game-not-running' };
  return { ok: true, sampler: plainSampler(take, first) };
}

/** How this computer's graphics card is read: nvidia-smi, the kernel's figure for AMD cards, or not at all. */
async function linuxGraphics(system: PerfSystem): Promise<() => Promise<number | null>> {
  const nvidia = async () => {
    const result = await system
      .run('nvidia-smi', ['--query-gpu=utilization.gpu', '--format=csv,noheader,nounits'])
      .catch(() => null);
    return result?.code === 0 ? parseNvidiaSmi(result.stdout) : null;
  };
  if ((await nvidia()) !== null) return nvidia;

  const cards = (await system.readdir('/sys/class/drm').catch((): string[] => []))
    .filter((name) => /^card\d+$/.test(name))
    .map((name) => posix.join('/sys/class/drm', name, 'device', 'gpu_busy_percent'));
  const amd = async () => {
    const texts = await Promise.all(
      cards.map(async (file) => (await system.readFile(file).catch(() => '')).trim()),
    );
    const read = texts
      .filter((text) => /^\d+$/.test(text))
      .map(Number)
      .filter((v) => v <= 100);
    return read.length === 0 ? null : Math.max(...read);
  };
  if (cards.length > 0 && (await amd()) !== null) return amd;
  return () => Promise.resolve(null);
}

// ---------------------------------------------------------------- the real computer

export function createPerfSystem(options: {
  platform: Platform;
  run: CommandRunner;
  scriptFolder: string;
  systemRoot: string;
  onBattery: () => boolean | null;
}): PerfSystem {
  return {
    platform: options.platform,
    run: options.run,
    readFile: (path) => readFile(path, 'utf8'),
    readdir: (path) => readdir(path),
    converse,
    writeScript: async (name, text) => {
      await mkdir(options.scriptFolder, { recursive: true });
      const file = join(options.scriptFolder, name);
      await writeFile(file, text, 'ascii');
      return file;
    },
    memory: () => ({ total: totalmem(), available: freemem() }),
    onBattery: options.onBattery,
    clock: () => performance.now(),
    systemRoot: options.systemRoot,
  };
}

function converse(file: string, args: readonly string[]): Conversation {
  // windowsHide: PowerShell is a console program; its answers are read here, so no window is shown.
  const child = spawn(file, args, { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
  let ended = false;
  let buffer = '';
  const lines: string[] = [];
  let waiting: ((line: string | null) => void) | null = null;

  const deliver = (line: string | null) => {
    const resolve = waiting;
    waiting = null;
    resolve?.(line);
  };
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk: string) => {
    buffer += chunk;
    let at: number;
    while ((at = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, at).replace(/\r$/, '');
      buffer = buffer.slice(at + 1);
      if (waiting === null) lines.push(line);
      else deliver(line);
    }
  });
  const end = () => {
    ended = true;
    deliver(null);
  };
  child.on('error', end);
  child.on('close', end);
  child.stdin.on('error', () => undefined);

  return {
    ask(line, timeoutMs) {
      if (ended) return Promise.resolve(null);
      // An answer left over from a request that took too long is dropped: it is about an earlier moment.
      lines.length = 0;
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          waiting = null;
          resolve(null);
        }, timeoutMs);
        waiting = (answer) => {
          clearTimeout(timer);
          resolve(answer);
        };
        child.stdin.write(`${line}\n`);
      });
    },
    close() {
      if (ended) return;
      child.stdin.end();
      child.kill();
    },
  };
}
