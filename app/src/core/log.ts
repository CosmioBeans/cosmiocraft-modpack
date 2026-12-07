// The app's log, cosmiocraft.log in its logs folder. Problem reports include it, so it never holds tokens or
// anything about the player beyond folder paths. At 1 MB it becomes cosmiocraft.old.log and a new one starts.
import { appendFile, mkdir, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';

export interface Log {
  info(message: string): void;
  warn(message: string, error?: unknown): void;
}

const MAX_BYTES = 1024 * 1024;

export function createFileLog(folder: string): Log {
  const file = join(folder, 'cosmiocraft.log');
  let queue = mkdir(folder, { recursive: true }).then(rotateIfLarge, () => undefined);

  async function rotateIfLarge(): Promise<void> {
    const size = await stat(file).then(
      (s) => s.size,
      () => 0,
    );
    if (size > MAX_BYTES) await rename(file, join(folder, 'cosmiocraft.old.log'));
  }

  function write(level: string, message: string): void {
    const line = `${new Date().toISOString()} ${level} ${message}\n`;
    // Lines are written in order, and a failed write never stops the app.
    queue = queue.then(() => appendFile(file, line, 'utf8')).catch(() => undefined);
  }

  return {
    info: (message) => {
      write('INFO', message);
    },
    warn: (message, error) => {
      write('WARN', error === undefined ? message : `${message}: ${describe(error)}`);
    },
  };
}

function describe(error: unknown): string {
  if (error instanceof Error) {
    const cause = error.cause === undefined ? '' : ` (${describe(error.cause)})`;
    return `${error.name}: ${error.message}${cause}`;
  }
  return String(error);
}
