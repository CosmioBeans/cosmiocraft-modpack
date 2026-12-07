// Why an install, update or repair couldn't be done, as codes the screens explain in each language. Every error the
// install steps raise (a running game, a failed download, a full drive) arrives as an InstallError; the original
// is its `cause`.
import { ArchiveError } from '../archive/common.ts';
import { isObject } from '../files.ts';
import { GameFileError } from '../game/options.ts';
import { LauncherFileError } from '../game/profiles.ts';
import { GameOpenError, type OpenLauncher } from '../game/running.ts';
import { HttpError } from '../http.ts';
import { JavaDownloadError } from './java.ts';
import type { NeoForgeRun } from './neoforge.ts';

export type InstallProblem =
  /** Minecraft is running from the game folder. */
  | 'game-running'
  /** The Minecraft Launcher or SKlauncher is open (see `launchers`), and would write over its profiles file. */
  | 'launcher-open'
  /** The app can't tell whether the game or a launcher is open; the player may say they are closed. */
  | 'cant-tell'
  /** The Minecraft folder isn't there: the launcher has never been started. */
  | 'no-minecraft-folder'
  /** The Minecraft Launcher has no launcher_profiles.json yet: it hasn't been set up. */
  | 'launcher-not-set-up'
  /** A launcher's profiles file can't be read or written (see `path`). */
  | 'launcher-file'
  /** An extra needs a mod that isn't chosen (see `missing`). */
  | 'missing-requirement'
  /** The drive is too full (see `space`). */
  | 'not-enough-space'
  /** NeoForge needs Java 21, there is none, and the player hasn't agreed to download it. */
  | 'no-java'
  /** Java couldn't be downloaded or unpacked. */
  | 'java-download'
  /** NeoForge's installer failed (see `neoForge` for its log and last lines). */
  | 'neoforge'
  /** A mod's site or NeoForge's couldn't be reached. */
  | 'offline'
  /** A download arrived damaged every time. */
  | 'damaged'
  /** A file in the game folder is read-only, or the player may not change it (see `path`). */
  | 'read-only'
  | 'disk-full'
  /** Any other problem reading or writing a file (see `path`). */
  | 'disk'
  /** The player stopped it before anything changed. */
  | 'cancelled';

/** An extra and the slug of the mod it needs. */
export interface MissingRequirement {
  /** The extra's name. */
  mod: string;
  needs: string;
}

export interface SpaceNeeded {
  /** The folder whose drive is too full. */
  folder: string;
  needBytes: number;
  freeBytes: number;
}

export interface InstallErrorDetails {
  launchers?: readonly OpenLauncher[];
  missing?: readonly MissingRequirement[];
  space?: SpaceNeeded;
  neoForge?: NeoForgeRun;
  path?: string | null;
}

export class InstallError extends Error {
  readonly problem: InstallProblem;
  /** For 'launcher-open': the launchers that are open. */
  readonly launchers: readonly OpenLauncher[];
  /** For 'missing-requirement'. */
  readonly missing: readonly MissingRequirement[];
  /** For 'not-enough-space'. */
  readonly space: SpaceNeeded | null;
  /** For 'neoforge': how the installer ran. */
  readonly neoForge: NeoForgeRun | null;
  /** The file or folder at fault, when there is one. */
  readonly path: string | null;

  constructor(
    problem: InstallProblem,
    message: string,
    options?: ErrorOptions & InstallErrorDetails,
  ) {
    super(message, options);
    this.name = 'InstallError';
    this.problem = problem;
    this.launchers = options?.launchers ?? [];
    this.missing = options?.missing ?? [];
    this.space = options?.space ?? null;
    this.neoForge = options?.neoForge ?? null;
    this.path = options?.path ?? null;
  }
}

function errnoProblem(code: string): InstallProblem {
  switch (code) {
    case 'EACCES':
    case 'EPERM':
    case 'EROFS':
      return 'read-only';
    case 'ENOSPC':
    case 'EDQUOT':
      return 'disk-full';
    default:
      return 'disk';
  }
}

/** The error as an InstallError, when it is one the install steps raise; anything else (a bug) as it is. */
export function asInstallError(error: unknown): unknown {
  if (error instanceof InstallError) return error;
  const message = error instanceof Error ? error.message : String(error);
  const cause = { cause: error };
  if (error instanceof GameOpenError) {
    const problem =
      error.problem === 'game-running'
        ? 'game-running'
        : error.problem === 'launcher-open'
          ? 'launcher-open'
          : 'cant-tell';
    return new InstallError(problem, message, { ...cause, launchers: error.launchers });
  }
  if (error instanceof HttpError) {
    switch (error.problem) {
      case 'cancelled':
        return new InstallError('cancelled', message, cause);
      case 'offline':
      case 'status':
        return new InstallError('offline', message, cause);
      case 'disk':
        return new InstallError('disk', message, cause);
      default:
        return new InstallError('damaged', message, cause);
    }
  }
  if (error instanceof JavaDownloadError || error instanceof ArchiveError) {
    return new InstallError('java-download', message, cause);
  }
  if (error instanceof LauncherFileError) {
    const problem = error.problem === 'missing' ? 'launcher-not-set-up' : 'launcher-file';
    return new InstallError(problem, message, { ...cause, path: error.file });
  }
  if (error instanceof GameFileError) {
    const problem =
      error.problem === 'read-only'
        ? 'read-only'
        : error.problem === 'disk-full'
          ? 'disk-full'
          : 'disk';
    return new InstallError(problem, message, { ...cause, path: error.path });
  }
  if (error instanceof Error && isObject(error) && typeof error.code === 'string') {
    const path = typeof error.path === 'string' ? error.path : null;
    return new InstallError(errnoProblem(error.code), message, { ...cause, path });
  }
  return error;
}
