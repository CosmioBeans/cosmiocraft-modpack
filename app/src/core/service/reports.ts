// The reports the player saves to send to whoever runs the server: files on the desktop, or in the downloads folder
// where there is no desktop.
import { access, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { writeFileAtomic } from '../files.ts';
import type { SavedReport } from '../../shared/types.ts';

/** The desktop when there is one, else the downloads folder. */
export interface ReportFolders {
  desktop: string | null;
  downloads: string;
}

export interface ReportFiles {
  /** Saves a report over an older one of the same name; with `keepOlder`, as "name (2).zip" and so on beside it. */
  save(
    fileName: string,
    content: string | Uint8Array,
    options?: { keepOlder?: boolean },
  ): Promise<SavedReport>;
  /** Shows the report saved last in the computer's file manager. */
  show(): void;
}

export function createReportFiles(options: {
  folders: ReportFolders;
  showItem: (path: string) => void;
}): ReportFiles {
  let last: string | null = null;

  async function target(): Promise<{ path: string; folder: SavedReport['folder'] }> {
    const { desktop, downloads } = options.folders;
    if (desktop !== null && (await exists(desktop))) return { path: desktop, folder: 'desktop' };
    // No desktop folder, as on some Linux systems.
    await mkdir(downloads, { recursive: true });
    return { path: downloads, folder: 'downloads' };
  }

  return {
    async save(name, content, { keepOlder = false } = {}) {
      const { path, folder } = await target();
      const fileName = keepOlder ? await freeName(path, name) : name;
      last = join(path, fileName);
      await writeFileAtomic(last, content);
      return { fileName, folder };
    },
    show() {
      if (last !== null) options.showItem(last);
    },
  };
}

/** The name, or "name (2).zip" and so on when a report of that name is already there. */
async function freeName(folder: string, name: string): Promise<string> {
  const dot = name.lastIndexOf('.');
  let candidate = name;
  for (let n = 2; await exists(join(folder, candidate)); n++) {
    candidate = `${name.slice(0, dot)} (${String(n)})${name.slice(dot)}`;
  }
  return candidate;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}
