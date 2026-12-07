// The app's long jobs (installs, updates, repairs) run here, one at a time: two jobs changing the same game folder
// at once could leave it half one and half the other. While a job runs, its progress goes to the screens.
import type { Emit } from '../shared/ipc.ts';
import type { TaskKind, TaskProgress, TaskStep } from '../shared/types.ts';

/** What a running job uses to say how far it is. */
export type Report = (step: TaskStep, done?: number | null, total?: number | null) => void;

export class BusyError extends Error {
  override name = 'BusyError';
  readonly running: TaskKind;

  constructor(running: TaskKind) {
    super(`Another job is running: ${running}`);
    this.running = running;
  }
}

export interface Tasks {
  /** The job running now, or null. */
  readonly current: TaskKind | null;
  /** Runs a job, unless another one is running. */
  run<T>(kind: TaskKind, job: (report: Report, signal: AbortSignal) => Promise<T>): Promise<T>;
  /** Asks the running job to stop at its next safe point. */
  stop(): void;
}

/** Progress is sent at most this often per step, so a fast download doesn't flood the screens. */
const PROGRESS_INTERVAL_MS = 100;

export function createTasks(emit: Emit, now: () => number = Date.now): Tasks {
  let current: { kind: TaskKind; stop: AbortController } | null = null;

  return {
    get current() {
      return current?.kind ?? null;
    },

    async run(kind, job) {
      if (current !== null) throw new BusyError(current.kind);
      const stop = new AbortController();
      current = { kind, stop };
      let last: { step: TaskStep; at: number } | null = null;
      const report: Report = (step, done = null, total = null) => {
        const at = now();
        const finished = done !== null && total !== null && done >= total;
        // A new step, or the end of one, is always sent; the counting in between is thinned out.
        if (last?.step === step && !finished && at - last.at < PROGRESS_INTERVAL_MS) return;
        last = { step, at };
        const progress: TaskProgress = { task: kind, step, done, total };
        emit('task:progress', progress);
      };
      try {
        return await job(report, stop.signal);
      } finally {
        current = null;
      }
    },

    stop() {
      current?.stop.abort();
    },
  };
}
