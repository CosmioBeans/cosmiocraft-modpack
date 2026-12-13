// The fixes the pack's crash rules offer on Help, and their undo. The fix to apply comes from the crash itself,
// matched again here, never from the screen: the screen only names the rule. Each fix remembers what it changed
// until the app closes, so the same place can put it back.
import { mkdir, readFile, readdir, rename, rm, rmdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { GameAccess } from './game.ts';
import { ActionError, attempt } from './problems.ts';
import { writeFileAtomic } from '../files.ts';
import { backupStamp } from '../game/options.ts';
import type { CrashRule } from '../help/crash-rules.ts';
import { lastGame } from '../help/crashes.ts';
import { ADDED_MODS_PREFIX, moveAside } from '../install/installer.ts';
import { MODS_FOLDER } from '../install/plan.ts';
import type { Log } from '../log.ts';
import { readInstalledPack } from '../pack/installed.ts';
import { RequestError } from '../request-error.ts';
import type { SettingsStore } from '../settings.ts';
import type { Tasks } from '../tasks.ts';
import type { Handlers } from '../../shared/ipc.ts';
import type { CrashFix, CrashFixDone, MemoryInfo, Outcome } from '../../shared/types.ts';

/** Iris's settings file, where shaders are turned on and off. */
export const IRIS_SETTINGS = 'config/iris.properties';
const SHADERS_LINE = /^(\s*enableShaders\s*[=:]).*$/m;

/** What a repair through the installer changed in the mods folder, for crash:undo to put back. */
export interface RepairRecord {
  gameDir: string;
  /** Pack files the repair downloaded into mods/. */
  added: string[];
  /** Files the repair moved from mods/ to `movedTo`. */
  moved: string[];
  movedTo: string | null;
}

export interface CrashFixParts {
  settings: SettingsStore;
  game: GameAccess;
  tasks: Tasks;
  memory: { info(): Promise<MemoryInfo> };
  setMemory: (gb: number) => Promise<Outcome<MemoryInfo>>;
  crashRules: () => Promise<readonly CrashRule[]>;
  now: () => number;
  log: Log;
}

type Undo =
  | { fix: 'move-added-jars'; gameDir: string; folder: string; files: string[] }
  | { fix: 'raise-memory'; fromGb: number }
  | { fix: 'shaders-off'; gameDir: string; before: string | null }
  | { fix: 'restore-pinned'; repair: RepairRecord };

const FIXES: readonly CrashFix[] = [
  'move-added-jars',
  'restore-pinned',
  'raise-memory',
  'shaders-off',
];

export function crashFixes(parts: CrashFixParts): {
  handlers: Pick<Handlers, 'crash:fix' | 'crash:undo'>;
  /** The installer's repair is the restore-pinned fix: its result is what crash:undo puts back. */
  noteRepair: (repair: RepairRecord) => void;
} {
  const { settings, game, tasks, log } = parts;
  const undos = new Map<CrashFix, Undo>();

  async function installedGameDir(): Promise<string> {
    const { gameDir } = settings.current;
    if (gameDir === null || (await readInstalledPack(gameDir)) === null) {
      throw new ActionError('not-installed', 'The pack is not installed');
    }
    return gameDir;
  }

  async function setMemory(gb: number): Promise<void> {
    const outcome = await parts.setMemory(gb);
    if (!outcome.ok)
      throw new ActionError(outcome.problem, `The memory couldn't be set to ${String(gb)} GB`);
  }

  async function fix(ruleId: string): Promise<CrashFixDone> {
    const gameDir = await installedGameDir();
    const last = await lastGame(gameDir, parts.now(), await parts.crashRules());
    const rule = last.state === 'crashed' ? last.rule : null;
    if (rule?.id !== ruleId || rule.fix === null || rule.fix === 'restore-pinned') {
      throw new ActionError(
        'unknown',
        `Crash rule ${ruleId} doesn't match the last crash any more`,
      );
    }
    switch (rule.fix) {
      case 'move-added-jars': {
        const jars = rule.jars;
        return await tasks.run('repair', async () => {
          await game.ensureClosed(gameDir);
          const stamp = backupStamp(new Date(parts.now()));
          const { moved, movedTo } = await moveAside(gameDir, jars, `${ADDED_MODS_PREFIX}${stamp}`);
          if (movedTo === null) throw new ActionError('unknown', 'None of the jars were there');
          undos.set('move-added-jars', {
            fix: 'move-added-jars',
            gameDir,
            folder: movedTo,
            files: moved,
          });
          log.info(`Moved ${moved.join(', ')} to ${movedTo} (crash rule ${ruleId})`);
          return { fix: 'move-added-jars' as const, moved, folder: basename(movedTo) };
        });
      }
      case 'raise-memory': {
        const memory = await parts.memory.info();
        if (!memory.canSet || memory.gameGb === null) {
          throw new ActionError('not-installed', "The app can't set this launcher's memory");
        }
        const from = memory.gameGb;
        const to = Math.min(memory.maxGb, Math.max(memory.suggestedGb, Math.floor(from) + 2));
        if (to <= from) throw new ActionError('unknown', 'The game has all the memory it can have');
        await setMemory(to);
        undos.set('raise-memory', { fix: 'raise-memory', fromGb: from });
        return { fix: 'raise-memory', fromGb: from, toGb: to };
      }
      case 'shaders-off':
        return await tasks.run('settings', async () => {
          await game.ensureClosed(gameDir);
          const path = join(gameDir, IRIS_SETTINGS);
          const before = await readFile(path, 'utf8').catch(() => null);
          await mkdir(join(gameDir, 'config'), { recursive: true });
          await writeFileAtomic(path, shadersOff(before ?? ''));
          undos.set('shaders-off', { fix: 'shaders-off', gameDir, before });
          log.info(`Turned shaders off in ${path} (crash rule ${ruleId})`);
          return { fix: 'shaders-off' as const };
        });
    }
  }

  async function undo(kind: CrashFix): Promise<null> {
    const record = undos.get(kind);
    if (record === undefined) throw new ActionError('unknown', `Nothing to undo for ${kind}`);
    // Setting the memory runs its own job; the file changes run as one.
    if (record.fix === 'raise-memory') await setMemory(record.fromGb);
    else
      await tasks.run(record.fix === 'shaders-off' ? 'settings' : 'repair', () =>
        undoFiles(record),
      );
    undos.delete(kind);
    log.info(`Undid the crash fix ${kind}`);
    return null;
  }

  async function undoFiles(record: Exclude<Undo, { fix: 'raise-memory' }>): Promise<void> {
    switch (record.fix) {
      case 'move-added-jars':
        await game.ensureClosed(record.gameDir);
        await moveBack(record.folder, join(record.gameDir, MODS_FOLDER), record.files);
        await rmdir(record.folder).catch(() => undefined);
        break;
      case 'shaders-off': {
        await game.ensureClosed(record.gameDir);
        const path = join(record.gameDir, IRIS_SETTINGS);
        if (record.before === null) await rm(path, { force: true });
        else await writeFileAtomic(path, record.before);
        break;
      }
      case 'restore-pinned': {
        const { repair } = record;
        await game.ensureClosed(repair.gameDir);
        const mods = join(repair.gameDir, MODS_FOLDER);
        const back = new Set(repair.moved.map((f) => f.toLowerCase()));
        // The pack files the repair added go, unless a moved-back file takes their place anyway.
        for (const file of repair.added) {
          if (!back.has(file.toLowerCase())) await rm(join(mods, file), { force: true });
        }
        if (repair.movedTo !== null) await moveBack(repair.movedTo, mods, repair.moved, true);
        break;
      }
    }
  }

  return {
    noteRepair: (repair) => {
      undos.set('restore-pinned', { fix: 'restore-pinned', repair });
    },
    handlers: {
      'crash:fix': async (ruleId) => {
        if (typeof ruleId !== 'string' || ruleId === '') {
          throw new RequestError(`Not a crash rule: ${JSON.stringify(ruleId)}`);
        }
        return await attempt(log, `Fixing the last crash (rule ${ruleId})`, () => fix(ruleId));
      },
      'crash:undo': async (kind) => {
        if (!FIXES.includes(kind)) {
          throw new RequestError(`Not a crash fix: ${JSON.stringify(kind)}`);
        }
        return await attempt(log, `Undoing the crash fix ${kind}`, () => undo(kind));
      },
    },
  };
}

/** iris.properties with shaders turned off; the other settings stay as they are. */
export function shadersOff(text: string): string {
  if (SHADERS_LINE.test(text)) return text.replace(SHADERS_LINE, '$1false');
  const end = text === '' || text.endsWith('\n') ? '' : '\n';
  return `${text}${end}enableShaders=false\n`;
}

/**
 * Moves files from a backup folder back into the mods folder. A file already in the mods folder stays, unless
 * `replace` says the moved-back copy takes its place.
 */
async function moveBack(
  folder: string,
  mods: string,
  files: readonly string[],
  replace = false,
): Promise<void> {
  const there = new Set(
    (await readdir(mods).catch(() => [] as string[])).map((f) => f.toLowerCase()),
  );
  for (const file of files) {
    if (!replace && there.has(file.toLowerCase())) continue;
    try {
      await rename(join(folder, file), join(mods, file));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}
