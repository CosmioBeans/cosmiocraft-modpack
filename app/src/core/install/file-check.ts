// The game's files against the release's pinned list: every mod file the pack puts in the mods folder, and every
// shader pack and gun pack it puts in shaderpacks and tacz, by name and SHA-512, and the NeoForge version the game
// starts with. It reads and changes nothing. Help runs it on request,
// and every install runs it at its end: the old mods are only let go of once the new set checks out.
import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { readMmcInstance } from '../game/folders.ts';
import { LauncherProfiles } from '../game/profiles.ts';
import { readHeadAndTail } from '../help/crashes.ts';
import type { Log } from '../log.ts';
import { wantedMods, type PackData } from '../pack/data.ts';
import { readInstallerState } from '../pack/installed.ts';
import type { Report } from '../tasks.ts';
import { isNeoForgeInstalled } from './neoforge.ts';
import { PACK_FOLDERS } from '../pack/installed.ts';
import {
  currentExtras,
  inFolder,
  intactFiles,
  listFolderFiles,
  listModFiles,
  MODS_FOLDER,
} from './plan.ts';
import type { FileCheckView, LauncherId, NeoForgeCheck, Platform } from '../../shared/types.ts';

/** A launcher such as Prism Launcher switches a mod off by adding this to its name. */
export const DISABLED_SUFFIX = '.disabled';

const lower = (name: string): string => name.toLowerCase();

export interface ModsFolderOptions {
  /** The extras the game should have, by slug; left out, the ones its record says. */
  extras?: readonly string[];
  report?: Report;
  signal?: AbortSignal;
  log?: Log;
}

/**
 * The mods folder against the pack's list: what is missing, changed, switched off, and not the pack's. The pack's
 * shader packs and gun packs count too, named with their folder ("tacz/name.zip"); the other files in those folders
 * are the player's own and are not listed.
 */
export async function checkModsFolder(
  gameDir: string,
  pack: PackData,
  options: ModsFolderOptions = {},
): Promise<Omit<FileCheckView, 'neoForge'>> {
  const { report, signal, log } = options;
  const extras = options.extras ?? currentExtras(await readInstallerState(gameDir, log), pack);
  const all = wantedMods(pack, extras);
  const wanted = all.filter(inFolder(MODS_FOLDER));
  const present = await listModFiles(gameDir);
  const switchedOff = await disabledJars(gameDir);
  const intact = await intactFiles(gameDir, present, wanted, {
    hashes: true,
    ...(report === undefined ? {} : { report }),
    ...(signal === undefined ? {} : { signal }),
    ...(log === undefined ? {} : { log }),
  });
  const intactNames = new Set([...intact].map(lower));
  const presentNames = new Set(present.map(lower));

  let intactCount = 0;
  const missing: string[] = [];
  const changed: string[] = [];
  const disabled: string[] = [];
  for (const mod of wanted) {
    const name = lower(mod.fileName);
    if (intactNames.has(name)) intactCount++;
    else if (presentNames.has(name)) changed.push(mod.fileName);
    else if (switchedOff.has(name)) disabled.push(mod.fileName);
    else missing.push(mod.fileName);
  }
  for (const folder of PACK_FOLDERS) {
    const mine = all.filter(inFolder(folder));
    if (mine.length === 0) continue;
    const files = await listFolderFiles(gameDir, folder);
    const good = await intactFiles(gameDir, files, mine, {
      hashes: true,
      folder,
      ...(signal === undefined ? {} : { signal }),
      ...(log === undefined ? {} : { log }),
    });
    const goodNames = new Set([...good].map(lower));
    const fileNames = new Set(files.map(lower));
    for (const mod of mine) {
      const name = lower(mod.fileName);
      if (goodNames.has(name)) intactCount++;
      else if (fileNames.has(name)) changed.push(`${folder}/${mod.fileName}`);
      else missing.push(`${folder}/${mod.fileName}`);
    }
  }
  const wantedNames = new Set(wanted.map((m) => lower(m.fileName)));
  return {
    version: pack.release.version,
    intact: intactCount,
    missing,
    changed,
    disabled,
    extra: present.filter((file) => !wantedNames.has(lower(file))),
  };
}

/** The .jar files switched off in the mods folder, by their lowercase .jar name. */
async function disabledJars(gameDir: string): Promise<Set<string>> {
  const entries = await readdir(join(gameDir, MODS_FOLDER), { withFileTypes: true }).catch(
    (): Dirent[] => [],
  );
  return new Set(
    entries
      .filter((e) => e.isFile() && lower(e.name).endsWith(`.jar${DISABLED_SUFFIX}`))
      .map((e) => lower(e.name).slice(0, -DISABLED_SUFFIX.length)),
  );
}

/** The pack's own files are all there, intact and switched on: the set checks out. Files added beside them don't count. */
export function packFilesCheckOut(check: Omit<FileCheckView, 'neoForge'>): boolean {
  return check.missing.length === 0 && check.changed.length === 0 && check.disabled.length === 0;
}

/** Nothing at all differs from the pack's list. */
export function matchesPack(check: FileCheckView): boolean {
  return packFilesCheckOut(check) && check.extra.length === 0 && check.neoForge === null;
}

export interface NeoForgeLookup {
  platform: Platform;
  minecraftDir: string;
  gameDir: string;
  launcher: LauncherId;
  /** The version the pack needs. */
  needed: string;
}

/**
 * The NeoForge the game starts with, when it isn't the one the pack needs: the launcher installation's version (or
 * Prism Launcher's and MultiMC's instance), else the one the last game loaded. Null when it is right, or when
 * nothing says.
 */
export async function checkNeoForge(lookup: NeoForgeLookup): Promise<NeoForgeCheck | null> {
  const { platform, minecraftDir, gameDir, launcher, needed } = lookup;
  let found: string | null | undefined;
  if (launcher === 'other') {
    const instance = await readMmcInstance(platform, gameDir);
    if (instance !== null) found = instance.neoForge;
  } else {
    const id = await new LauncherProfiles(platform, minecraftDir)
      .readPackVersionId()
      .catch(() => null);
    if (id !== null) {
      const version = /^neoforge-(.+)$/i.exec(id)?.[1] ?? null;
      found =
        version === needed && !(await isNeoForgeInstalled(minecraftDir, needed)) ? null : version;
    }
  }
  if (found === undefined) found = await neoForgeInLog(gameDir);
  if (found === undefined) return null;
  return found === needed ? null : { needed, found };
}

/** How much of latest.log the NeoForge version is looked for in: it is among the first lines. */
const LOG_HEAD_BYTES = 256 * 1024;

/** The NeoForge version the last game loaded, from latest.log; undefined when the log doesn't say. */
export async function neoForgeInLog(gameDir: string): Promise<string | undefined> {
  const log = await readHeadAndTail(join(gameDir, 'logs', 'latest.log'), LOG_HEAD_BYTES, 0);
  return log === null ? undefined : neoForgeVersionOf(log.text);
}

/** "NeoForge mod loading, version 21.1.267, for MC 1.21.1", or the launch line's "--fml.neoForgeVersion, 21.1.267". */
export function neoForgeVersionOf(log: string): string | undefined {
  return (
    /NeoForge mod loading, version ([0-9A-Za-z.+-]+), for MC/.exec(log)?.[1] ??
    /--fml\.neoForgeVersion, ([0-9A-Za-z.+-]+)[,\]]/.exec(log)?.[1]
  );
}
