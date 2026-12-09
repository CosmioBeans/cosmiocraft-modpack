// The Screenshots page: the pictures in the game folder's screenshots folder. The screens name a picture by its file
// name, which is checked here every time: a plain name of a picture file in that folder, never a path.
import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { ActionError, attempt } from './problems.ts';
import type { Log } from '../log.ts';
import { isSafeFileName } from '../pack/data.ts';
import { readInstalledPack } from '../pack/installed.ts';
import { RequestError } from '../request-error.ts';
import type { SettingsStore } from '../settings.ts';
import type { Trash } from '../install/keep.ts';
import type { Handlers } from '../../shared/ipc.ts';
import type { Screenshot, ScreenshotsState } from '../../shared/types.ts';

/** What the page needs from the computer's own picture handling. */
export interface Pictures {
  /** A copy about `width` pixels wide, as a data: address; null when the file can't be read as a picture. */
  thumbnail(path: string, width: number): Promise<string | null>;
  /** Puts the picture on the clipboard; false when it can't be read as a picture. */
  copy(path: string): Promise<boolean>;
}

export interface ScreenshotParts {
  settings: SettingsStore;
  pictures: Pictures;
  trash: Trash;
  /** Opens a file or folder with the computer's own program for it. Rejects if it can't. */
  openPath: (path: string) => Promise<void>;
  showItem: (path: string) => void;
  log: Log;
}

type ScreenshotHandlers = Pick<
  Handlers,
  | 'shots:list'
  | 'shots:thumbnail'
  | 'shots:picture'
  | 'shots:copy'
  | 'shots:open'
  | 'shots:show'
  | 'shots:trash'
  | 'shots:open-folder'
>;

/** Minecraft saves PNG; JPEG is there for pictures the player put in the folder. */
const TYPES: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

/** Wide enough for the grid's tiles on a high-density screen. */
const THUMBNAIL_WIDTH = 480;
/** Thumbnails kept in memory, so going back to the grid doesn't make them again. */
const KEPT_THUMBNAILS = 400;
/** Larger pictures are opened in the computer's own viewer instead. */
const MAX_PICTURE_BYTES = 64 * 1024 * 1024;

export function screenshotHandlers(parts: ScreenshotParts): ScreenshotHandlers {
  const { settings, log } = parts;
  const thumbnails = new Map<string, string>();

  /** The screenshots folder of the game folder the pack is installed in, or null without one. */
  async function folder(): Promise<string | null> {
    const { gameDir } = settings.current;
    if (gameDir === null || (await readInstalledPack(gameDir)) === null) return null;
    return join(gameDir, 'screenshots');
  }

  /** The picture's full path, after checking the name: a plain picture file name of a file in the folder. */
  async function pictureFile(name: unknown): Promise<{ path: string; size: number; at: number }> {
    if (typeof name !== 'string' || !isSafeFileName(name) || !isPictureName(name)) {
      throw new RequestError(`Not a screenshot name: ${JSON.stringify(name)}`);
    }
    const shots = await folder();
    if (shots === null) throw new ActionError('not-installed', 'No game folder');
    const path = join(shots, name);
    const info = await stat(path).catch(() => null);
    if (info?.isFile() !== true) throw new ActionError('disk', `No screenshot ${name}`);
    return { path, size: info.size, at: info.mtimeMs };
  }

  async function list(): Promise<ScreenshotsState> {
    const shots = await folder();
    if (shots === null) return { state: 'not-installed' };
    return { state: 'ready', shots: await readShots(shots) };
  }

  return {
    'shots:list': list,

    'shots:thumbnail': async (name) => {
      const file = await pictureFile(name);
      const key = `${name}\n${String(file.at)}\n${String(file.size)}`;
      const kept = thumbnails.get(key);
      if (kept !== undefined) return kept;
      const made = await parts.pictures.thumbnail(file.path, THUMBNAIL_WIDTH).catch(() => null);
      if (made === null) return null;
      if (thumbnails.size >= KEPT_THUMBNAILS) {
        const oldest = thumbnails.keys().next().value;
        if (oldest !== undefined) thumbnails.delete(oldest);
      }
      thumbnails.set(key, made);
      return made;
    },

    'shots:picture': async (name) => {
      const file = await pictureFile(name);
      if (file.size > MAX_PICTURE_BYTES) return null;
      const type = TYPES[extname(file.path).toLowerCase()] ?? 'image/png';
      try {
        const bytes = await readFile(file.path);
        return `data:${type};base64,${bytes.toString('base64')}`;
      } catch (error) {
        log.warn(`The screenshot ${file.path} couldn't be read`, error);
        return null;
      }
    },

    'shots:copy': (name) =>
      attempt(log, 'Copying a screenshot', async () => {
        const file = await pictureFile(name);
        if (!(await parts.pictures.copy(file.path))) {
          throw new ActionError('disk', `${file.path} isn't a picture the app can read`);
        }
        return null;
      }),

    'shots:open': (name) =>
      attempt(log, 'Opening a screenshot', async () => {
        await parts.openPath((await pictureFile(name)).path);
        return null;
      }),

    'shots:show': async (name) => {
      parts.showItem((await pictureFile(name)).path);
      return undefined;
    },

    'shots:trash': (name) =>
      attempt(log, 'Moving a screenshot to the Trash', async () => {
        const file = await pictureFile(name);
        await parts.trash(file.path);
        log.info(`Moved the screenshot ${file.path} to the Trash`);
        return await list();
      }),

    'shots:open-folder': () =>
      attempt(log, 'Opening the screenshots folder', async () => {
        const shots = await folder();
        if (shots === null) throw new ActionError('not-installed', 'No game folder');
        // The game makes the folder with its first screenshot; until then the game folder opens.
        const info = await stat(shots).catch(() => null);
        await parts.openPath(info?.isDirectory() === true ? shots : join(shots, '..'));
        return null;
      }),
  };
}

export function isPictureName(name: string): boolean {
  return Object.hasOwn(TYPES, extname(name).toLowerCase());
}

/** The pictures in a folder, newest first; none when the folder isn't there. */
export async function readShots(folder: string): Promise<Screenshot[]> {
  const names = await readdir(folder).catch((): string[] => []);
  const found = await Promise.all(
    names
      .filter((name) => isPictureName(name) && isSafeFileName(name))
      .map(async (name): Promise<Screenshot | null> => {
        const info = await stat(join(folder, name)).catch(() => null);
        return info?.isFile() === true ? { name, at: info.mtimeMs, size: info.size } : null;
      }),
  );
  return found
    .filter((shot) => shot !== null)
    .sort((a, b) => b.at - a.at || b.name.localeCompare(a.name));
}
