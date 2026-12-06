// Free space on the drive that holds a folder, so an install stops before it starts when the drive is too full.
import { statfs } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

/**
 * The bytes the user may still write on the drive that holds `path`, or null if the system can't say. A folder
 * that doesn't exist yet counts as the nearest one above it that does.
 */
export async function freeBytes(path: string): Promise<number | null> {
  let folder = resolve(path);
  for (;;) {
    try {
      const info = await statfs(folder);
      return info.bavail * info.bsize;
    } catch {
      const parent = dirname(folder);
      if (parent === folder) return null;
      folder = parent;
    }
  }
}
