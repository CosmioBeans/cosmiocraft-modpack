// The app's own settings, in settings.json in its data folder. Fields this version doesn't know are kept.
import { readJsonObject, stringOrNull, writeFileAtomic, type JsonObject } from './files.ts';
import { LANGUAGES, LAUNCHER_IDS, type Settings } from '../shared/types.ts';

export class SettingsStore {
  readonly #file: string;
  #data: JsonObject;

  private constructor(file: string, data: JsonObject) {
    this.#file = file;
    this.#data = data;
  }

  /**
   * Opens the settings. When there are none yet, the ones `firstRun` gives are saved as a start: the settings of
   * the earlier Windows app, for example.
   */
  static async open(
    file: string,
    firstRun?: () => Promise<Partial<Settings> | null>,
  ): Promise<SettingsStore> {
    const data = await readJsonObject(file);
    if (data !== null) return new SettingsStore(file, data);
    const store = new SettingsStore(file, {});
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
    };
  }

  async update(patch: Partial<Settings>): Promise<Settings> {
    // null removes a setting.
    const next: JsonObject = Object.fromEntries(
      Object.entries({ ...this.#data, ...patch }).filter(([, value]) => value !== null),
    );
    await writeFileAtomic(this.#file, JSON.stringify(next, null, 2) + '\n');
    this.#data = next;
    return this.current;
  }
}
