// What happened to the player's last game, from the files Minecraft, NeoForge and Java leave in the game folder:
// logs/latest.log (each start of the game begins a new one), crash-reports/crash-*.txt (Minecraft's crash
// reports, and NeoForge's -fml.txt when mods fail to load) and hs_err_pid*.log (Java's own crash files, written
// to the folder the game runs in). The answer is codes and facts; the Help page words them.
import { open, readdir, stat, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';
import { matchCrashRules, type CrashRule } from './crash-rules.ts';
import { redactSecrets } from './redact.ts';
import { listModFiles } from '../install/plan.ts';
import { readInstallerState } from '../pack/installed.ts';
import type {
  CrashCause,
  CrashFileKind,
  GpuVendor,
  LastGame,
  MissingMod,
  ModRef,
} from '../../shared/types.ts';

export type { CrashCause, CrashFileKind, GpuVendor, LastGame, MissingMod, ModRef };

/** NeoForge 1.21.1 needs Java 21. */
export const PACK_JAVA = 21;

export interface CrashFile {
  path: string;
  name: string;
  kind: 'crash-report' | 'jvm-crash';
  /** When it was last written, in milliseconds. */
  mtime: number;
  size: number;
}

export interface CrashTexts {
  /** A Minecraft or NeoForge crash report. */
  report?: string | undefined;
  /** A Java crash file (hs_err_pid*.log). */
  jvm?: string | undefined;
  /** The game's log from the same start of the game. */
  log?: string | undefined;
}

export interface CrashExplanation {
  cause: CrashCause;
  excerpt: string[];
}

const MB = 1024 * 1024;
/** File times on some disks are only exact to 2 seconds. */
const SLACK_MS = 2000;
/** When a log's first line has no time, a crash file this close to the log's end counts as the same game. */
const SESSION_FALLBACK_MS = 10 * 60 * 1000;
const MAYBE_RUNNING_MS = 5 * 60 * 1000;
const LOG_HEAD = 2 * MB;
const LOG_TAIL = 6 * MB;
const CRASH_FILE_BYTES = 4 * MB;
const EXCERPT_LINES = 12;
const EXCERPT_LINE_CHARS = 200;

/** What happened to the last game played from this folder. Only crashes after the last normal close count. */
export async function lastGame(
  gameDir: string,
  now: number = Date.now(),
  rules: readonly CrashRule[] = [],
): Promise<LastGame> {
  const game = await findLastGame(gameDir, now);
  if (game.state !== 'crashed' || rules.length === 0) return game;
  const report = game.fileKind === 'log' ? '' : await readCrashText(game.file);
  const log = (await readGameLog(gameDir))?.text ?? '';
  const facts = {
    text: `${report}
${log}`,
    ...(await modsFacts(gameDir)),
  };
  return { ...game, rule: matchCrashRules(rules, facts) };
}

/** The jars in mods/ the app didn't install, and the ones it installed that are gone (or turned off). */
async function modsFacts(
  gameDir: string,
): Promise<{ addedJars: string[]; missingPinnedJars: string[] }> {
  const state = await readInstallerState(gameDir);
  const files = await listModFiles(gameDir).catch(() => []);
  const present = new Set(files.map((f) => f.toLowerCase()));
  const pinned = new Set((state?.installed ?? []).map((f) => f.toLowerCase()));
  return {
    addedJars: files.filter(
      (f) => f.toLowerCase().endsWith('.jar') && !pinned.has(f.toLowerCase()),
    ),
    missingPinnedJars: (state?.installed ?? []).filter((f) => !present.has(f.toLowerCase())),
  };
}

async function readCrashText(path: string): Promise<string> {
  return (await readHeadAndTail(path, CRASH_FILE_BYTES, 0))?.text ?? '';
}

async function findLastGame(gameDir: string, now: number): Promise<LastGame> {
  const [files, log] = await Promise.all([listCrashFiles(gameDir), readGameLog(gameDir)]);
  if (log === null) {
    const newest = files[0];
    return newest === undefined
      ? { state: 'unknown', reason: 'never-played' }
      : await crashedWith(newest, null);
  }

  const facts = logFacts(log.text);
  if (facts.stopped && !facts.failedLoading && !facts.outOfMemory) {
    // A crash file newer than the normal close comes from a later start that crashed before it could log.
    const later = files.find((f) => f.mtime > log.mtime + SLACK_MS);
    return later === undefined
      ? { state: 'normal', at: log.mtime }
      : await crashedWith(later, null);
  }

  const start = sessionStart(log.text, log.mtime) ?? log.mtime - SESSION_FALLBACK_MS;
  const sameGame = files.filter((f) => f.mtime >= start - SLACK_MS);
  const named =
    facts.savedReport === null ? undefined : files.find((f) => f.name === facts.savedReport);
  const file = named ?? sameGame[0];
  if (file !== undefined) return await crashedWith(file, log.text);

  if (facts.crashed || facts.failedLoading || facts.outOfMemory) {
    const { cause, excerpt } = explainCrash({ log: log.text });
    return {
      state: 'crashed',
      at: log.mtime,
      file: log.path,
      fileKind: 'log',
      cause,
      excerpt,
      rule: null,
    };
  }
  return {
    state: 'unknown',
    reason: 'unfinished',
    at: log.mtime,
    maybeRunning: now - log.mtime < MAYBE_RUNNING_MS,
  };
}

async function crashedWith(file: CrashFile, log: string | null): Promise<LastGame> {
  const text = await readCrashText(file.path);
  const { cause, excerpt } = explainCrash({
    ...(file.kind === 'crash-report' ? { report: text } : { jvm: text }),
    ...(log === null ? {} : { log }),
  });
  return {
    state: 'crashed',
    at: file.mtime,
    file: file.path,
    fileKind: file.kind,
    cause,
    excerpt,
    rule: null,
  };
}

/** Crash reports and Java crash files in a game folder, newest first. */
export async function listCrashFiles(gameDir: string): Promise<CrashFile[]> {
  const found = await Promise.all([
    filesIn(join(gameDir, 'crash-reports'), /^crash-.+\.txt$/i, 'crash-report'),
    filesIn(gameDir, /^hs_err_pid\d+\.log$/i, 'jvm-crash'),
  ]);
  return found.flat().sort((a, b) => b.mtime - a.mtime);
}

async function filesIn(
  folder: string,
  pattern: RegExp,
  kind: CrashFile['kind'],
): Promise<CrashFile[]> {
  let names: string[];
  try {
    names = await readdir(folder);
  } catch {
    return [];
  }
  const files = await Promise.all(
    names
      .filter((name) => pattern.test(name))
      .map(async (name): Promise<CrashFile | null> => {
        const path = join(folder, name);
        try {
          const s = await stat(path);
          return s.isFile() ? { path, name, kind, mtime: s.mtimeMs, size: s.size } : null;
        } catch {
          return null;
        }
      }),
  );
  return files.filter((f) => f !== null);
}

interface GameLog {
  path: string;
  text: string;
  mtime: number;
}

/** latest.log, or debug.log when it is newer (or the only one): both start again with each game. */
async function readGameLog(gameDir: string): Promise<GameLog | null> {
  const logs = join(gameDir, 'logs');
  const [latest, debug] = await Promise.all([
    fileTime(join(logs, 'latest.log')),
    fileTime(join(logs, 'debug.log')),
  ]);
  const chosen =
    latest !== null && (debug === null || latest.mtime >= debug.mtime - SLACK_MS) ? latest : debug;
  if (chosen === null) return null;
  const read = await readHeadAndTail(chosen.path, LOG_HEAD, LOG_TAIL);
  return read === null
    ? null
    : { path: chosen.path, text: unixLines(read.text), mtime: chosen.mtime };
}

async function fileTime(path: string): Promise<{ path: string; mtime: number } | null> {
  try {
    const s = await stat(path);
    return s.isFile() ? { path, mtime: s.mtimeMs } : null;
  } catch {
    return null;
  }
}

/** Java writes the system's line ends, so logs from Windows have CRLF. */
function unixLines(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

export interface ReadText {
  text: string;
  /** The file's size in bytes. */
  size: number;
  /** How many bytes in the middle (or at the end, with no tail) were left out. */
  leftOut: number;
}

/**
 * A text file, or its first and last bytes when it is bigger than both together. Cuts fall at line ends, so no
 * line or character is cut in half, and a line in the middle says how much was left out. Null if it can't be read.
 */
export async function readHeadAndTail(
  path: string,
  headBytes: number,
  tailBytes: number,
): Promise<ReadText | null> {
  let handle: FileHandle;
  try {
    handle = await open(path, 'r');
  } catch {
    return null;
  }
  try {
    const { size } = await handle.stat();
    if (size <= headBytes + tailBytes) {
      const bytes = await readAt(handle, 0, size);
      return { text: decodeText(bytes), size, leftOut: 0 };
    }
    let head = await readAt(handle, 0, headBytes);
    head = head.subarray(0, head.lastIndexOf(10) + 1 || head.length);
    let tail =
      tailBytes === 0 ? new Uint8Array(0) : await readAt(handle, size - tailBytes, tailBytes);
    tail = tail.subarray(tail.indexOf(10) + 1);
    const leftOut = size - head.length - tail.length;
    const note = `[... ${leftOut} bytes left out ...]\n`;
    return { text: decodeText(head) + note + decodeText(tail), size, leftOut };
  } catch {
    return null;
  } finally {
    await handle.close();
  }
}

async function readAt(handle: FileHandle, position: number, length: number): Promise<Uint8Array> {
  const bytes = new Uint8Array(length);
  const { bytesRead } = await handle.read(bytes, 0, length, position);
  return bytes.subarray(0, bytesRead);
}

/**
 * Logs and crash reports are UTF-8; Java crash files on Windows use the system's code page. A UTF-8 text with a
 * few stray bytes (a mod logging in the code page) stays UTF-8.
 */
export function decodeText(bytes: Uint8Array): string {
  let text = new TextDecoder('utf-8').decode(bytes);
  const broken = text.split('\uFFFD').length - 1;
  if (broken > 0) {
    const high = bytes.reduce((count, b) => count + (b >= 0x80 ? 1 : 0), 0);
    if (broken * 4 > high) text = new TextDecoder('latin1').decode(bytes);
  }
  return text.replace(/^\uFEFF/, '');
}

// The log.

interface LogFacts {
  /** Minecraft logs "Stopping!" when it closes normally. */
  stopped: boolean;
  /** The log shows a crash: Minecraft's "exception thrown!" lines, or a crash report being saved. */
  crashed: boolean;
  /** NeoForge couldn't load the mods; the player then closes its error screen, which logs "Stopping!". */
  failedLoading: boolean;
  /** Minecraft's out-of-memory screen; the player may close the game normally after it. */
  outOfMemory: boolean;
  /** The file name of the crash report the log says was saved. */
  savedReport: string | null;
}

const STOPPED = /\]: Stopping!\s*$/m;
const CRASH_MARKERS =
  /\]: (?:Reported exception thrown!|Unreported exception thrown!|Unhandled game exception|Preparing crash report with UUID|Crash report saved to|This crash report has been saved to)|#@!@# Game crashed!/;
const LOADING_FAILED =
  /\]: (?:Missing or unsupported mandatory dependencies:|Unsupported installed optional dependencies:|Incompatibilities between mods:|Crash report saved to .*-fml\.txt\s*$)|Mod loading failures have occurred|java\.lang\.module\.ResolutionException/m;
const OUT_OF_MEMORY_SCREEN = /\]: Out of memory\s*$/m;
const OUT_OF_MEMORY_CLASS = 'java.lang.OutOfMemoryError';
const OUT_OF_MEMORY_ERROR = /java\.lang\.OutOfMemoryError/;
const SAVED_REPORT =
  /(?:Crash report saved to:?|This crash report has been saved to:)\s*(?:#@!@#\s*)?(\S.*?)\s*$/gm;

function logFacts(log: string): LogFacts {
  let savedReport: string | null = null;
  for (const match of log.matchAll(SAVED_REPORT)) {
    savedReport = (match[1] ?? '').split(/[\\/]/).pop() ?? null;
  }
  return {
    stopped: STOPPED.test(log),
    crashed: CRASH_MARKERS.test(log),
    failedLoading: LOADING_FAILED.test(log),
    outOfMemory: OUT_OF_MEMORY_SCREEN.test(log) || log.includes(OUT_OF_MEMORY_CLASS),
    savedReport: savedReport === '' ? null : savedReport,
  };
}

/**
 * When the game started: the time on the log's first line, on the last day before the log ends that fits.
 * NeoForge writes "[05Dec2026 21:28:40.123]", with the month in the computer's language, so only the day and
 * time are read; plain Minecraft writes "[21:28:40]".
 */
function sessionStart(log: string, end: number): number | null {
  const first = /^\s*(\S[^\n]*)/.exec(log)?.[1] ?? '';
  const neo = /^\[(\d{1,2})\D{1,8}?\d{4} (\d{2}):(\d{2}):(\d{2})/.exec(first);
  const plain = /^\[()(\d{2}):(\d{2}):(\d{2})\]/.exec(first);
  const found = neo ?? plain;
  if (found === null) return null;
  const day = found[1] === undefined || found[1] === '' ? null : Number(found[1]);
  const [hours, minutes, seconds] = [found[2], found[3], found[4]].map(Number);
  if (hours === undefined || minutes === undefined || seconds === undefined) return null;
  const last = new Date(end + SLACK_MS);
  for (let back = 0; back <= 40; back++) {
    const candidate = new Date(
      last.getFullYear(),
      last.getMonth(),
      last.getDate() - back,
      hours,
      minutes,
      seconds,
    );
    if (candidate.getTime() > end + SLACK_MS) continue;
    if (day === null || candidate.getDate() === day) return candidate.getTime();
  }
  return null;
}

// Explaining a crash.

/**
 * Why the game crashed, from its crash report or Java crash file and its log. The crash file speaks first; the
 * log adds what only it has (the list of missing mods, the Java version) and explains a crash with no file.
 */
export function explainCrash(texts: CrashTexts): CrashExplanation {
  const report = unixLines(texts.report ?? '');
  const jvm = unixLines(texts.jvm ?? '');
  const log = unixLines(texts.log ?? '');
  const primary = report !== '' ? report : jvm;
  const names = modNames(report);
  const ref = (id: string): ModRef => ({ id, name: names.get(id) ?? null });

  const cause: CrashCause = wrongJava(report, jvm, log) ??
    outOfMemory(primary, report, jvm) ??
    missingMods(log, report, ref) ??
    loadingFailed(report, log, ref) ??
    graphicsDriver(jvm) ??
    graphicsInit(report) ??
    modError(report, ref) ??
    outOfMemory(log, report, jvm) ??
    graphicsInit(log) ??
    modError(log, ref) ?? { code: 'unknown' };

  const excerpt =
    report !== ''
      ? reportExcerpt(report)
      : jvm !== ''
        ? jvmExcerpt(jvm)
        : logExcerpt(log, cause.code);
  return {
    cause,
    excerpt: (excerpt.length > 0 || log === '' ? excerpt : logExcerpt(log, cause.code))
      .slice(0, EXCERPT_LINES)
      .map((line) => redactSecrets(shorten(line))),
  };
}

// Java.

function wrongJava(report: string, jvm: string, log: string): CrashCause | null {
  const all = `${report}\n${jvm}\n${log}`;
  const running = runningJava(report, jvm, log);
  // "...compiled by a more recent version of the Java Runtime (class file version 65.0), this version of the Java
  // Runtime only recognizes class file versions up to 61.0": class file version 65 is Java 21, 61 is Java 17.
  const tooOld =
    /class file version (\d+)(?:\.\d+)?\), this version of the Java Runtime only recognizes class file versions up to (\d+)/.exec(
      all,
    );
  if (tooOld !== null) {
    const needed = Number(tooOld[1]) - 44;
    const found = Number(tooOld[2]) - 44;
    if (found < needed) return { code: 'wrong-java', found, needed: Math.max(needed, PACK_JAVA) };
  }
  if (running !== null && running < PACK_JAVA) {
    return { code: 'wrong-java', found: running, needed: PACK_JAVA };
  }
  // The pack's mixin and ASM can't read the classes of a Java much newer than the one it was made for.
  const tooNew = /Unsupported class file major version (\d+)/.exec(all);
  if (tooNew !== null) {
    const found = running ?? Number(tooNew[1]) - 44;
    if (found > PACK_JAVA) return { code: 'wrong-java', found, needed: PACK_JAVA };
  }
  return null;
}

/** The Java the game ran on, from the crash report, the Java crash file or ModLauncher's first lines. */
function runningJava(report: string, jvm: string, log: string): number | null {
  const found =
    /^\s*Java Version: (\d+)(?:\.(\d+))?/m.exec(report) ??
    /JRE version:[^(\n]*\((\d+)(?:\.(\d+))?/.exec(jvm) ??
    /\bjava version (\d+)(?:\.(\d+))?/.exec(log);
  if (found === null) return null;
  const major = Number(found[1]);
  // Java 8 and older call themselves 1.8.
  return major === 1 && found[2] !== undefined ? Number(found[2]) : major;
}

// Memory.

function outOfMemory(text: string, report: string, jvm: string): CrashCause | null {
  if (text === '') return null;
  const memoryMB = gameMemoryMB(report, jvm);
  if (
    /There is insufficient memory for the Java Runtime Environment|Out of Memory Error \(/.test(
      text,
    )
  ) {
    return { code: 'computer-out-of-memory', memoryMB };
  }
  const error = /java\.lang\.OutOfMemoryError(?::\s*([^\r\n]*))?/.exec(text);
  if (error !== null) {
    // "unable to create native thread" means the computer, not the game's share, ran out.
    return /native thread/i.test(error[1] ?? '')
      ? { code: 'computer-out-of-memory', memoryMB }
      : { code: 'out-of-memory', memoryMB };
  }
  return OUT_OF_MEMORY_SCREEN.test(text) ? { code: 'out-of-memory', memoryMB } : null;
}

/**
 * The memory the game had, in MB: -Xmx from the crash report's JVM flags or the Java crash file's command line
 * (Java uses the last one), else the most the crash report says Java could use, else the Java crash file's heap.
 */
function gameMemoryMB(report: string, jvm: string): number | null {
  const lines = [
    /^\s*JVM Flags:.*$/m.exec(report)?.[0],
    /^jvm_args:.*$/m.exec(jvm)?.[0],
    /^Command Line:.*$/m.exec(jvm)?.[0],
  ];
  for (const line of lines) {
    const xmx = [...(line ?? '').matchAll(/-Xmx(\d+)([kKmMgGtT]?)(?![\w])/g)].pop();
    if (xmx !== undefined) return megabytes(Number(xmx[1]), xmx[2] ?? '');
  }
  const upTo = /^\s*Memory:.*\bup to (\d+) bytes/m.exec(report);
  if (upTo !== null) return Math.round(Number(upTo[1]) / MB);
  const heap = /^Heap address: \S+, size: (\d+) MB/m.exec(jvm);
  return heap === null ? null : Number(heap[1]);
}

function megabytes(amount: number, unit: string): number {
  switch (unit.toLowerCase()) {
    case 't':
      return amount * 1024 * 1024;
    case 'g':
      return amount * 1024;
    case 'm':
      return amount;
    case 'k':
      return Math.round(amount / 1024);
    default:
      return Math.round(amount / MB);
  }
}

// Mods that don't load.

// FML's log line for each dependency it can't meet, under "Missing or unsupported mandatory dependencies:".
const DEPENDENCY_LINE =
  /Mod ID: '([^']+)', Requested by: '([^']+)', Expected range: '([^']*)', Actual version: '([^']*)'/g;
// The same in a -fml.txt crash report: "Mod mowziesmobs requires geckolib 2.0.0 or above", then on the next line
// "Currently, geckolib is not installed".
const DEPENDENCY_MESSAGE =
  /Failure message: Mod (\S+) (?:requires|only supports) (\S+) ([^\r\n]*?)\s*[\r\n]+\s*Currently, \S+ is ([^\r\n]+)/g;

function missingMods(log: string, report: string, ref: (id: string) => ModRef): CrashCause | null {
  const mods: MissingMod[] = [];
  const add = (id: string, by: string, wanted: string, found: string | null): void => {
    if (mods.some((m) => m.mod.id === id && m.requiredBy?.id === by)) return;
    mods.push({ mod: ref(id), requiredBy: ref(by), wanted: wanted === '' ? null : wanted, found });
  };
  for (const m of log.matchAll(DEPENDENCY_LINE)) {
    const actual = m[4] ?? '';
    add(
      m[1] ?? '',
      m[2] ?? '',
      m[3] ?? '',
      actual === '[MISSING]' || actual === '' ? null : actual,
    );
  }
  if (mods.length === 0) {
    for (const m of report.matchAll(DEPENDENCY_MESSAGE)) {
      const current = (m[4] ?? '').trim();
      add(
        m[2] ?? '',
        m[1] ?? '',
        m[3] ?? '',
        /^(?:not installed|null)$/i.test(current) ? null : current,
      );
    }
  }
  return mods.length === 0 ? null : { code: 'mod-missing', mods };
}

function loadingFailed(
  report: string,
  log: string,
  ref: (id: string) => ModRef,
): CrashCause | null {
  const ids: string[] = [];
  const files: string[] = [];
  const addId = (id: string | undefined): void => {
    if (id !== undefined && id !== '' && !ids.includes(id)) ids.push(id);
  };
  const addFile = (file: string | undefined): void => {
    const name = file?.trim().split(/[\\/]/).pop() ?? '';
    if (name !== '' && !name.startsWith('<') && !files.includes(name)) files.push(name);
  };

  const fml =
    /^Description: Mod loading (?:failures have occurred|error has occurred)/m.test(report) ||
    /^-- (?:Mod loading issue|MOD \S+) /m.test(report);
  if (fml) {
    // NeoForge's "-- Mod loading issue for: create --"; Forge's older "-- MOD create --".
    for (const m of report.matchAll(/^-- (?:Mod loading issue for: |MOD )(\S+) --/gm)) addId(m[1]);
    for (const m of report.matchAll(/^\s*Mod file: (.+)$/gm)) addFile(m[1]);
    for (const m of report.matchAll(/Mod (\S+) is present in multiple files: ([^\r\n]+)/g)) {
      addId(m[1]);
      for (const file of (m[2] ?? '').split(',')) addFile(file);
    }
  }
  // FML's "Mod 'a' is incompatible with 'b', versions: ..." under "Incompatibilities between mods:".
  for (const m of log.matchAll(/Mod '([^']+)' is incompatible with '([^']+)'/g)) {
    addId(m[1]);
    addId(m[2]);
  }
  // Java's module system refuses two mods that hold the same package.
  for (const m of `${report}\n${log}`.matchAll(
    /Modules? ([\w.]+) and ([\w.]+) export package|Module ([\w.]+) reads more than one module named ([\w.]+)/g,
  )) {
    addId(m[1] ?? m[3]);
    addId(m[2] ?? m[4]);
  }
  if (!fml && ids.length === 0 && !LOADING_FAILED.test(log)) return null;
  return { code: 'mod-loading-failed', mods: ids.map(ref), files };
}

// Graphics.

const DRIVER_FILES: { pattern: RegExp; vendor: GpuVendor | null }[] = [
  {
    pattern:
      /^(?:nvoglv(?:32|64)\.dll|nvwgf2umx?\.dll|nvd3dumx?\.dll|libnvidia-|libGLX_nvidia|libEGL_nvidia|GeForceGLDriver)/i,
    vendor: 'nvidia',
  },
  {
    pattern:
      /^(?:atio(?:6axx|glxx)\.dll|atiumd|amdxc(?:32|64)\.dll|amdvlk|radeonsi_dri|r600_dri|amdgpu_dri|AMDRadeon|ATIRadeon)/i,
    vendor: 'amd',
  },
  {
    pattern:
      /^(?:ig\w*icd(?:32|64)\.dll|igd\w*(?:32|64)\.dll|iris_dri|i965_dri|crocus_dri|AppleIntel)/i,
    vendor: 'intel',
  },
  { pattern: /^(?:AppleMetalOpenGLRenderer|AGXMetal|GLEngine|libGL\.dylib)/i, vendor: 'apple' },
  {
    pattern:
      /^(?:opengl32\.dll|libgallium|libGLX_mesa|libGLX?\.so|libEGL|lwjgl_opengl|liblwjgl_opengl)|_dri\.so/i,
    vendor: null,
  },
];

function driverOf(file: string): { driver: string; vendor: GpuVendor | null } | null {
  const known = DRIVER_FILES.find((d) => d.pattern.test(file));
  return known === undefined ? null : { driver: file, vendor: known.vendor };
}

/** A Java crash in the graphics driver: its problematic frame, or one of the first native frames, is a driver. */
function graphicsDriver(jvm: string): CrashCause | null {
  if (jvm === '') return null;
  const problematic = /^#\s*Problematic frame:\s*[\r\n]+#\s+C\s+\[([^+\]\s]+)/m.exec(jvm)?.[1];
  const nativeFrames = /^Native frames:[^\n]*\n((?:[^\n]+\n?){1,12})/m.exec(jvm)?.[1] ?? '';
  const candidates = [
    problematic,
    ...[...nativeFrames.matchAll(/^C\s+\[([^+\]\s]+)/gm)].map((m) => m[1]),
  ];
  for (const file of candidates) {
    const driver = file === undefined ? null : driverOf(file);
    if (driver !== null) return { code: 'graphics-driver', ...driver };
  }
  return null;
}

/** The driver can't give Minecraft the OpenGL it needs, so the window never opens. */
const GL_INIT_FAILED =
  /WGL: The driver does not appear to support OpenGL|Pixel format not accelerated|GLFW error (?:65542|65543|65545)|GLFW error before init: \[0x1000[679]\]|Failed to create (?:the )?OpenGL context|graphics driver is not (?:compatible|supported)|incompatible graphics driver/i;

function graphicsInit(text: string): CrashCause | null {
  return GL_INIT_FAILED.test(text) ? { code: 'graphics-driver', driver: null, vendor: null } : null;
}

// Errors in mods.

const NOT_MODS = new Set(['minecraft', 'neoforge', 'forge', 'fml', 'javafml', 'lowcodefml', 'mcp']);
const MIXIN_ERROR =
  /org\.spongepowered\.asm\.mixin|Mixin apply (?:for mod \S+ )?failed|Critical injection failure|MixinApplyError|MixinTransformerError|InvalidInjectionException/;

/**
 * A crash in a mod's code. Mods are named, nearest the cause first, by mixin errors ("from mod create"), by the
 * stack's frames ("at TRANSFORMER/create@6.0.4/...") and by mixin handler methods ("handler$abc000$create$...").
 */
function modError(text: string, ref: (id: string) => ModRef): CrashCause | null {
  if (text === '') return null;
  const area = errorArea(text);
  const mixin = MIXIN_ERROR.test(area);
  const ids: string[] = [];
  const add = (id: string | undefined): void => {
    const clean = id?.toLowerCase() ?? '';
    if (/^[a-z][a-z0-9_]{1,63}$/.test(clean) && !NOT_MODS.has(clean) && !ids.includes(clean)) {
      ids.push(clean);
    }
  };
  if (mixin) {
    for (const m of area.matchAll(/(?:from mod|Mixin apply for mod) ([\w.-]+)/g)) add(m[1]);
    if (ids.length === 0) {
      // A mixin config is usually named after its mod: "create.mixins.json", "mixins.sodium.json".
      for (const m of area.matchAll(/\b(?:mixins\.([\w-]+)|([\w-]+)\.mixins)\.json/g)) {
        add((m[1] ?? m[2])?.replace(/-/g, '_'));
      }
    }
  }
  // The deepest "Caused by:" holds the real cause, so its frames come first.
  const blocks = area.split(/^\s*Caused by: /m).reverse();
  for (const block of blocks) {
    for (const frame of block.matchAll(/^\s*at (.+)$/gm)) {
      const line = frame[1] ?? '';
      add(/^TRANSFORMER\/([a-z][a-z0-9_]{1,63})@/.exec(line)?.[1]);
      add(
        /\b(?:handler|redirect|modify\w*|wrap\w*|localvar|constant)\$[a-z0-9]+\$([a-z][a-z0-9_]{1,63})\$/.exec(
          line,
        )?.[1],
      );
    }
    if (ids.length >= 3) break;
  }
  if (!mixin && ids.length === 0) return null;
  return { code: 'mod-error', mods: ids.slice(0, 3).map(ref), mixin };
}

/** Where the error is: a crash report's top part, or the lines after the log's crash line. */
function errorArea(text: string): string {
  const walkthrough = text.indexOf('A detailed walkthrough of the error');
  if (walkthrough > 0) return text.slice(0, walkthrough);
  const lines = text.split(/\r?\n/);
  const marker = lastIndexWhere(
    lines,
    (l) => CRASH_MARKERS.test(l) || OUT_OF_MEMORY_SCREEN.test(l),
  );
  return marker < 0 ? text : lines.slice(marker, marker + 400).join('\n');
}

/** Mod ids to names, from the crash report's mod list ("create-1.21.1-6.0.4.jar |Create |create |6.0.4 |..."). */
function modNames(report: string): Map<string, string> {
  const names = new Map<string, string>();
  for (const m of report.matchAll(/^\t\t[^|\n]+\|([^|\n]+)\|([^|\n]+)\|[^|\n]*\|Manifest:/gm)) {
    const name = (m[1] ?? '').trim();
    const id = (m[2] ?? '').trim();
    if (id !== '' && name !== '') names.set(id, name);
  }
  return names;
}

// Excerpts.

/** A crash report's description, its error with a few frames, and the deepest cause with a few frames. */
function reportExcerpt(report: string): string[] {
  const lines = report.split(/\r?\n/);
  const out: string[] = [];
  const description = lines.findIndex((l) => l.startsWith('Description: '));
  if (description >= 0) out.push(lines[description] ?? '');
  if (/^-- Mod loading issue/m.test(report)) {
    // NeoForge's mod loading report: each issue's message says it best; its top error is a placeholder.
    for (let i = 0; i < lines.length && out.length < EXCERPT_LINES; i++) {
      const line = lines[i] ?? '';
      if (!/^\s*Failure message: /.test(line)) continue;
      out.push(line.trim());
      for (let j = i + 1; j < lines.length && /^\t\t\S/.test(lines[j] ?? ''); j++) {
        out.push(lines[j]?.trim() ?? '');
      }
    }
    return out.filter((l) => l !== '');
  }
  const end = lines.findIndex((l) => l.startsWith('A detailed walkthrough of the error'));
  const block = lines.slice(description + 1, end < 0 ? lines.length : end);
  return [...out, ...summarizeError(block)];
}

/** A Java crash file's first lines: what went wrong, where, or how much memory Java couldn't get. */
function jvmExcerpt(jvm: string): string[] {
  const out: string[] = [];
  const lines = jvm.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (/^-{5,}\s+S U M M A R Y/.test(line)) break;
    if (!line.startsWith('#')) continue;
    const text = line.replace(/^#\s*/, '').trim();
    if (
      /^(?:EXCEPTION_\w+|SIG[A-Z]+ |Internal Error|Out of Memory Error|There is insufficient memory|Native memory allocation|java\.lang\.OutOfMemoryError)/.test(
        text,
      )
    ) {
      out.push(text);
    } else if (text === 'Problematic frame:') {
      out.push(text, (lines[i + 1] ?? '').replace(/^#\s*/, '').trim());
      i++;
    }
  }
  return out.filter((l) => l !== '');
}

/** The log lines about the crash: the list FML printed, or Minecraft's crash line and the error after it. */
function logExcerpt(log: string, code: CrashCause['code']): string[] {
  const lines = log.split(/\r?\n/);
  const find = (pattern: RegExp): number => lastIndexWhere(lines, (l) => pattern.test(l));
  if (code === 'mod-missing' || code === 'mod-loading-failed') {
    const list = find(
      /\]: (?:Missing or unsupported mandatory dependencies|Unsupported installed optional dependencies|Incompatibilities between mods):/,
    );
    if (list >= 0) {
      const after = lines.slice(list + 1, list + 9).filter((l) => /^\t\S/.test(l));
      return [logMessage(lines[list] ?? ''), ...after.map((l) => l.trim())];
    }
  }
  const anchors =
    code === 'out-of-memory' || code === 'computer-out-of-memory'
      ? [CRASH_MARKERS, OUT_OF_MEMORY_SCREEN, OUT_OF_MEMORY_ERROR]
      : code === 'graphics-driver'
        ? [GL_INIT_FAILED, CRASH_MARKERS]
        : [CRASH_MARKERS, MIXIN_ERROR, LOADING_FAILED, /\/(?:ERROR|FATAL)\]/];
  for (const anchor of anchors) {
    const at = find(anchor);
    if (at < 0) continue;
    const following = lines.slice(at + 1, at + 400);
    const stop = following.findIndex((l) => /^\[[^\]]+\] \[/.test(l));
    return [
      logMessage(lines[at] ?? ''),
      ...summarizeError(following.slice(0, stop < 0 ? undefined : stop)),
    ];
  }
  return [];
}

/** An error's first line and three frames, then its deepest cause and two frames. */
function summarizeError(block: string[]): string[] {
  const lines = block.map((l) => l.trim()).filter((l) => l !== '');
  const out: string[] = [];
  const first = lines.findIndex((l) => !l.startsWith('at ') && !l.startsWith('...'));
  if (first < 0) return out;
  out.push(lines[first] ?? '');
  out.push(...framesAfter(lines, first, 3));
  const cause = lastIndexWhere(lines, (l) => l.startsWith('Caused by: '));
  if (cause > first) {
    out.push(lines[cause] ?? '');
    out.push(...framesAfter(lines, cause, 2));
  }
  return out;
}

function framesAfter(lines: string[], index: number, count: number): string[] {
  const frames: string[] = [];
  for (let i = index + 1; i < lines.length && frames.length < count; i++) {
    const line = lines[i] ?? '';
    if (!line.startsWith('at ')) break;
    // Drop the jar and transformer notes NeoForge adds: "~[create-6.0.4.jar%23245!/:6.0.4] {re:classloading}".
    frames.push(line.replace(/\s+~?\[[^\]]*\](?:\s*\{[^}]*\})?\s*$/, ''));
  }
  return frames;
}

/** A log line without its time, thread and logger: "[05Dec2026 21:41:07.001] [Render thread/ERROR] [x/]: ". */
function logMessage(line: string): string {
  return line.replace(/^\[[^\]]*\] \[[^\]]*\/[A-Z]+\](?: \[[^\]]*\])?: /, '');
}

function shorten(line: string): string {
  const flat = line.replace(/\t/g, '  ').trimEnd();
  return flat.length <= EXCERPT_LINE_CHARS ? flat : `${flat.slice(0, EXCERPT_LINE_CHARS - 3)}...`;
}

function lastIndexWhere(lines: string[], test: (line: string) => boolean): number {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (test(lines[i] ?? '')) return i;
  }
  return -1;
}
