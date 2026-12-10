// Turns what went wrong in the core into one of the problems the screens can explain (ActionProblem). Every action
// a screen asks for answers with an Outcome instead of throwing, because an error that crosses to the screens
// loses everything but its message.
import { HttpError } from '../http.ts';
import { InstallError, type InstallProblem } from '../install/errors.ts';
import { ReinstallError } from '../install/reinstall.ts';
import type { Log } from '../log.ts';
import { GameFileError } from '../game/options.ts';
import { GameOpenError } from '../game/running.ts';
import { PackDataError } from '../pack/data.ts';
import { RequestError } from '../request-error.ts';
import { BusyError } from '../tasks.ts';
import type { ActionProblem, Outcome } from '../../shared/types.ts';

/** Something a screen asked for that can't be done as asked; it says which problem to show. */
export class ActionError extends Error {
  override name = 'ActionError';
  readonly problem: ActionProblem;

  constructor(problem: ActionProblem, message: string) {
    super(message);
    this.problem = problem;
  }
}

export function toProblem(error: unknown): ActionProblem {
  if (error instanceof ActionError) return error.problem;
  if (error instanceof InstallError) return INSTALL_PROBLEMS[error.problem];
  if (error instanceof BusyError) return 'busy';
  if (error instanceof ReinstallError) return reinstallProblem(error);
  if (error instanceof GameOpenError) {
    switch (error.problem) {
      case 'launcher-open':
        return 'launcher-running';
      case 'cant-tell':
        return 'cant-tell';
      default:
        return 'game-running';
    }
  }
  if (error instanceof GameFileError) {
    switch (error.problem) {
      case 'read-only':
        return 'read-only';
      case 'disk-full':
        return 'disk-full';
      case 'in-use':
        return 'game-running';
      default:
        return 'disk';
    }
  }
  if (error instanceof HttpError) {
    switch (error.problem) {
      case 'damaged':
        return 'damaged';
      case 'disk':
        return 'disk';
      case 'rate-limited':
        return 'rate-limited';
      case 'offline':
      case 'status':
      case 'too-big':
        return 'offline';
      default:
        return 'unknown';
    }
  }
  if (error instanceof PackDataError) {
    switch (error.problem) {
      case 'disk':
        return 'disk';
      case 'needs-newer-app':
        return 'needs-newer-app';
      default:
        return 'bad-release';
    }
  }
  return fileProblem(error) ?? 'unknown';
}

function reinstallProblem(error: ReinstallError): ActionProblem {
  switch (error.problem) {
    case 'not-installed':
      return 'not-installed';
    case 'shared-folder':
      return 'shared-folder';
    case 'set-aside':
      return toProblem(error.cause);
    case 'install':
      // With the old folder back, nothing changed: the install's own problem says why.
      return error.putBack ? toProblem(error.cause) : 'reinstall-stuck';
    case 'copy-back':
      return 'reinstall-copy-back';
    case 'trash':
      return 'disk';
    case 'not-a-backup':
      return 'unknown';
  }
}

const INSTALL_PROBLEMS: Record<InstallProblem, ActionProblem> = {
  'game-running': 'game-running',
  'launcher-open': 'launcher-running',
  // The player hasn't said the game is closed: the screens ask, then try again.
  'cant-tell': 'cant-tell',
  'no-minecraft-folder': 'no-minecraft-folder',
  'launcher-not-set-up': 'launcher-not-set-up',
  'launcher-file': 'launcher-file',
  'missing-requirement': 'missing-requirement',
  'not-enough-space': 'not-enough-space',
  'no-java': 'java-download',
  'java-download': 'java-download',
  neoforge: 'neoforge',
  offline: 'offline',
  damaged: 'damaged',
  'read-only': 'read-only',
  'disk-full': 'disk-full',
  disk: 'disk',
  cancelled: 'cancelled',
};

/** A file the system refused to change, by its error code. */
function fileProblem(error: unknown): ActionProblem | null {
  const code = error instanceof Error && 'code' in error ? error.code : null;
  switch (code) {
    case 'ENOSPC':
      return 'disk-full';
    case 'EROFS':
      return 'read-only';
    case 'EACCES':
    case 'EPERM':
    case 'EBUSY':
      return 'disk';
    default:
      return null;
  }
}

/** Runs an action and answers with its result, or the problem that stopped it (logged). */
export async function attempt<T>(
  log: Log,
  what: string,
  action: () => Promise<T>,
): Promise<Outcome<T>> {
  try {
    return { ok: true, value: await action() };
  } catch (error) {
    // Wrong arguments are the screens' mistake, not the player's: they fail the request as they would elsewhere.
    if (error instanceof RequestError) throw error;
    const problem = toProblem(error);
    log.warn(`${what} failed (${problem})`, error);
    return { ok: false, problem };
  }
}
