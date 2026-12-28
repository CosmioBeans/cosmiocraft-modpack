// The app's own settings, in settings.json in its data folder. Fields this version doesn't know are kept.
import { readFile, rename } from 'node:fs/promises';
import { basename } from 'node:path';
import { isObject, stringOrNull, whenNotBusy, writeFileAtomic, type JsonObject } from './files.ts';
import { LANGUAGES, LAUNCHER_IDS, type Settings } from '../shared/types.ts';

/** What a settings file that can't be read is renamed to: the file's name with this after it. */
export const SET_ASIDE = '.damaged';

/**
 * The settings in a file: 'none' when there is no file (a first start), 'damaged' when there is one and it isn't a
 * JSON object (cut short by a full disk or a power cut, or edited by hand).
 */
async function readSettingsFile(file: string): Promise<JsonObject | 'none' | 'damaged'> {
  let text: string;
  try {
    text = await whenNotBusy(() => readFile(file, 'utf8'));
  } catch {
    return 'none';
  }
  try {
    // Windows PowerShell wrote some of these files with a byte order mark.
    const value: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
    return isObject(value) ? value : 'damaged';
  } catch {
    return 'damaged';
  }
}

export class SettingsStore {
  readonly #file: string;
  #data: JsonObject;
  /** The change being saved; the next waits for it. */
  #saving: Promise<unknown> = Promise.resolve();
  /**
   * The name a damaged settings file was kept under at this start, or null. The settings start anew then, and the
   * setup says why it is back.
   */
  readonly setAside: string | null;

  private constructor(file: string, data: JsonObject, setAside: string | null = null) {
    this.#file = file;
    this.#data = data;
    this.setAside = setAside;
  }

  /**
   * Opens the settings. When there are none yet, the ones `firstRun` gives are saved as a start: the settings of
   * the earlier Windows app, for example.
   */
  static async open(
    file: string,
    firstRun?: () => Promise<Partial<Settings> | null>,
  ): Promise<SettingsStore> {
    const data = await readSettingsFile(file);
    if (data !== 'none' && data !== 'damaged') return new SettingsStore(file, data);
    let setAside: string | null = null;
    if (data === 'damaged') {
      // Kept under another name: the first change saved would replace it, and with it what a person could still
      // read in it. Where it can't be renamed, it stays until then.
      const kept = file + SET_ASIDE;
      setAside = await whenNotBusy(() => rename(file, kept)).then(
        () => basename(kept),
        () => null,
      );
    }
    const store = new SettingsStore(file, {}, setAside);
    const start = firstRun === undefined ? null : await firstRun();
    if (start !== null) await store.update(start);
    return store;
  }

  get current(): Settings {
    const d = this.#data;
    return {
      language: LANGUAGES.find((l) => l === d.language) ?? null,
      serverAddress: stringOrNull(d.serverAddress),
      launcher: LAUNCHER_IDS.find((l) => l === d.launcher) ?? null,
      gameDir: stringOrNull(d.gameDir),
      minecraftDir: stringOrNull(d.minecraftDir),
      serverNotices: d.serverNotices === true,
    };
  }

  /**
   * Saves a change. Changes are saved one after another, each on top of the one before, so two at the same moment
   * both count. null removes a setting.
   */
  update(patch: Partial<Settings>): Promise<Settings> {
    const run = this.#saving.then(async () => {
      const next: JsonObject = Object.fromEntries(
        Object.entries({ ...this.#data, ...patch }).filter(([, value]) => value !== null),
      );
      await writeFileAtomic(this.#file, JSON.stringify(next, null, 2) + '\n');
      this.#data = next;
      return this.current;
    });
    this.#saving = run.catch(() => undefined);
    return run;
  }
}
