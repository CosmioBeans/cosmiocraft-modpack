// What an install, update or repair does in a mods folder, and in the folders of the pack's other files (shader packs
// in shaderpacks, gun packs in tacz), worked out before anything changes. The pack's own old files go to a backup
// folder, files the player added are left alone, and nothing is ever deleted. Also which extras to ask the player
// about, and a quick check of the pack's files for "Check and repair" and the home page.
import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  comesWithExtra,
  extraMods,
  isCoreMod,
  isExtraMod,
  PACK_FILE_TYPES,
  TYPE_ENDINGS,
  TYPE_FOLDERS,
  typeFolder,
  wantedMods,
  type ModEntry,
  type PackData,
} from '../pack/data.ts';
import {
  hasModList,
  PACK_FOLDERS,
  readInstallerState,
  type InstallerState,
} from '../pack/installed.ts';
import type { Log } from '../log.ts';
import type { Report } from '../tasks.ts';
import { fileMatches } from './hash.ts';
import type { LauncherId } from '../../shared/types.ts';

export const MODS_FOLDER = TYPE_FOLDERS.mod;

/** The entries whose file goes in `folder`. */
export function inFolder(folder: string): (mod: ModEntry) => boolean {
  return (mod) => typeFolder(mod) === folder;
}

/** The ending of the files the pack puts in `folder`: ".jar" in mods, ".zip" in shaderpacks and tacz. */
export function folderEnding(folder: string): string {
  const type = PACK_FILE_TYPES.find((t) => TYPE_FOLDERS[t] === folder);
  return type === undefined ? '' : TYPE_ENDINGS[type];
}

export interface ModPlan {
  /** Every mod the game has afterwards, in mods.json order. */
  wanted: ModEntry[];
  /** Already there and intact. */
  keep: ModEntry[];
  /** To download: missing, or there but damaged. */
  toGet: ModEntry[];
  /** Files to move to backups/mods-<stamp>: old pack files, and damaged copies of wanted ones. */
  toMove: string[];
  /** The player's own files, left where they are. */
  theirs: string[];
  /**
   * On a first install into another launcher's folder: files that were already there. The player decides whether
   * they move (see withForeign).
   */
  foreign: string[];
}

const lower = (name: string): string => name.toLowerCase();

/** Names in a stable order that ignores case, as the earlier app sorted them. */
function byName(a: string, b: string): number {
  const la = lower(a);
  const lb = lower(b);
  if (la !== lb) return la < lb ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export interface ModPlanInput {
  /** The core mods and the chosen extras, in mods.json order. */
  wanted: readonly ModEntry[];
  /** The names of the .jar files in the mods folder. */
  present: readonly string[];
  /** The present names that are the pack's file of that name, intact. */
  intact: ReadonlySet<string>;
  state: InstallerState | null;
  launcher: LauncherId;
}

/**
 * Sorts the mods folder out. Names are compared ignoring case, as Windows and macOS do; on Linux a second copy of
 * a pack file whose name differs only in case is moved aside, so the game never loads a mod twice.
 */
export function makeModPlan(input: ModPlanInput): ModPlan {
  const { wanted, intact, state, launcher } = input;
  const isUpdate = hasModList(state);
  const ours = new Set((state?.installed ?? []).map(lower));
  const present = input.present.filter((f) => lower(f).endsWith('.jar')).sort(byName);
  const { keep, toGet, kept } = sortWanted(wanted, present, intact);

  const wantedNames = new Set(wanted.map((m) => lower(m.fileName)));
  const toMove: string[] = [];
  const theirs: string[] = [];
  const foreign: string[] = [];
  for (const file of present) {
    if (kept.has(file)) continue;
    if (wantedNames.has(lower(file))) toMove.push(file);
    else if (isUpdate && !ours.has(lower(file))) theirs.push(file);
    else if (!isUpdate && launcher === 'other') foreign.push(file);
    else toMove.push(file);
  }
  return { wanted: [...wanted], keep, toGet, toMove, theirs, foreign };
}

/** The wanted files that are there intact (each kept under one name), and those to download. */
function sortWanted(
  wanted: readonly ModEntry[],
  present: readonly string[],
  intact: ReadonlySet<string>,
): { keep: ModEntry[]; toGet: ModEntry[]; kept: Set<string> } {
  const keep: ModEntry[] = [];
  const toGet: ModEntry[] = [];
  const kept = new Set<string>();
  for (const mod of wanted) {
    const copies = present.filter((f) => lower(f) === lower(mod.fileName) && intact.has(f));
    const name = copies.find((f) => f === mod.fileName) ?? copies[0];
    if (name === undefined) {
      toGet.push(mod);
    } else {
      keep.push(mod);
      kept.add(name);
    }
  }
  return { keep, toGet, kept };
}

// ---------------------------------------------------------------- shader packs and gun packs

/** What an install does in one folder of the pack's other files: shaderpacks or tacz. */
export interface PackFolderPlan {
  folder: string;
  /** The pack's files the folder has afterwards, in mods.json order. */
  wanted: ModEntry[];
  /** Already there and intact. */
  keep: ModEntry[];
  /** To download: missing, or there but damaged. */
  toGet: ModEntry[];
  /** Files to move to backups/mods-<stamp>/<folder>: the pack's old files, and damaged copies of wanted ones. */
  toMove: string[];
}

/** One such folder as an install found it. */
export interface PackFolderFiles {
  folder: string;
  /** The names of the files in it with the folder's ending (".zip"). */
  present: readonly string[];
  /** The present names that are the pack's file of that name, intact. */
  intact: ReadonlySet<string>;
}

/**
 * Sorts out a folder of shader packs or gun packs. Unlike in the mods folder, a file the pack didn't put there always
 * stays, on a first install too: the player's own shader packs and gun packs don't get in the pack's way. Only the
 * pack's old files (by its record) and damaged copies of its files are moved aside.
 */
export function makePackFolderPlan(
  files: PackFolderFiles,
  wanted: readonly ModEntry[],
  state: InstallerState | null,
): PackFolderPlan {
  const { folder, intact } = files;
  const mine = wanted.filter(inFolder(folder));
  const ours = new Set((state?.installedPacks[folder] ?? []).map(lower));
  const present = [...files.present].sort(byName);
  const { keep, toGet, kept } = sortWanted(mine, present, intact);
  const wantedNames = new Set(mine.map((m) => lower(m.fileName)));
  const toMove = present.filter(
    (file) => !kept.has(file) && (wantedNames.has(lower(file)) || ours.has(lower(file))),
  );
  return { folder, wanted: mine, keep, toGet, toMove };
}

/**
 * Reads the pack's other folders in a game folder: which files are there, and which of them are one of `entries`'
 * files intact (see intactFiles). A folder that isn't there has none.
 */
export async function readPackFolders(
  gameDir: string,
  entries: readonly ModEntry[],
  options: { hashes: boolean; signal?: AbortSignal; log?: Log },
): Promise<PackFolderFiles[]> {
  const folders: PackFolderFiles[] = [];
  for (const folder of PACK_FOLDERS) {
    const present = await listFolderFiles(gameDir, folder);
    const intact = await intactFiles(gameDir, present, entries.filter(inFolder(folder)), {
      ...options,
      folder,
    });
    folders.push({ folder, present, intact });
  }
  return folders;
}

/** The plan after the player answered whether to move the files that were already there. */
export function withForeign(plan: ModPlan, move: boolean): ModPlan {
  if (plan.foreign.length === 0) return plan;
  return move
    ? { ...plan, toMove: [...plan.toMove, ...plan.foreign].sort(byName), foreign: [] }
    : { ...plan, theirs: [...plan.theirs, ...plan.foreign].sort(byName), foreign: [] };
}

export function downloadBytes(plan: ModPlan): number {
  return plan.toGet.reduce((sum, mod) => sum + mod.size, 0);
}

export function changesNothing(plan: ModPlan): boolean {
  return plan.toGet.length === 0 && plan.toMove.length === 0;
}

// ---------------------------------------------------------------- extras

/** One extra, and whether to ask the player about it. */
export interface ExtraChoice {
  mod: ModEntry;
  /** Show the question; otherwise the last answer stands. */
  ask: boolean;
  /** The last answer, which is also the question's default. No on a first install. */
  chosenBefore: boolean;
}

/**
 * Which extras to ask about: on a first install (or when the player asks to choose again) every one; on an update
 * only those the player has never been offered. A record from before "extras" and "extras_offered" counts the
 * extras whose files it installed as chosen, and every extra as offered.
 */
export function extraChoices(
  extras: readonly ModEntry[],
  state: InstallerState | null,
  chooseAgain: boolean,
): ExtraChoice[] {
  const last = new Set<string>();
  const seen = new Set<string>();
  if (hasModList(state)) {
    const installed = new Set(state.installed.map(lower));
    for (const slug of state.extras ??
      extras.filter((e) => installed.has(lower(e.fileName))).map((e) => e.slug)) {
      last.add(lower(slug));
    }
    for (const slug of state.extrasOffered ?? extras.map((e) => e.slug)) seen.add(lower(slug));
  }
  const isUpdate = hasModList(state);
  return extras.map((mod) => ({
    mod,
    ask: chooseAgain || !isUpdate || !seen.has(lower(mod.slug)),
    chosenBefore: last.has(lower(mod.slug)),
  }));
}

/** The extras installed now, by slug; none when the pack isn't installed. */
export function currentExtras(state: InstallerState | null, pack: PackData): string[] {
  return extraChoices(extraMods(pack), state, false)
    .filter((c) => c.chosenBefore)
    .map((c) => c.mod.slug);
}

/** The pack's own spelling of the chosen extras that exist, in mods.json order. */
export function packExtras(pack: PackData, chosen: Iterable<string>): string[] {
  const slugs = new Set([...chosen].map(lower));
  return extraMods(pack)
    .filter((m) => slugs.has(lower(m.slug)))
    .map((m) => m.slug);
}

// ---------------------------------------------------------------- the files

/** The .jar files in a game folder's mods folder; none when there is no mods folder. */
export async function listModFiles(gameDir: string): Promise<string[]> {
  return listFolderFiles(gameDir, MODS_FOLDER);
}

/** The files with the folder's ending in one of the pack's folders of a game folder; none when it isn't there. */
export async function listFolderFiles(gameDir: string, folder: string): Promise<string[]> {
  const ending = folderEnding(folder);
  const entries = await readdir(join(gameDir, folder), { withFileTypes: true }).catch(
    (): Dirent[] => [],
  );
  return entries
    .filter((e) => e.isFile() && lower(e.name).endsWith(ending))
    .map((e) => e.name)
    .sort(byName);
}

/**
 * The present files that are one of `mods`' files intact: the same size and, when `hashes` is true, the same
 * SHA-512. The files are in `folder` of the game folder (mods unless it says). Reports 'checking' with files done
 * and the total.
 */
export async function intactFiles(
  gameDir: string,
  present: readonly string[],
  mods: readonly ModEntry[],
  options: { hashes: boolean; report?: Report; signal?: AbortSignal; log?: Log; folder?: string },
): Promise<Set<string>> {
  const { hashes, report, signal, log } = options;
  const folder = options.folder ?? MODS_FOLDER;
  const byFile = new Map(mods.map((m) => [lower(m.fileName), m]));
  const toCheck = present.filter((f) => byFile.has(lower(f)));
  const intact = new Set<string>();
  report?.('checking', 0, toCheck.length);
  let done = 0;
  for (const file of toCheck) {
    signal?.throwIfAborted();
    const mod = byFile.get(lower(file));
    if (mod === undefined) continue;
    const expected = hashes
      ? { size: mod.size, algorithm: 'sha512' as const, hex: mod.sha512 }
      : { size: mod.size };
    if (await fileMatches(join(gameDir, folder, file), expected, signal)) intact.add(file);
    else log?.info(`${file} isn't the pack's copy: it is damaged or another build.`);
    report?.('checking', ++done, toCheck.length);
  }
  return intact;
}

/** Every file a player's game may have from this pack: core mods, extras and what comes with them. */
export function packModsForPlayers(pack: PackData): ModEntry[] {
  return pack.mods.mods.filter((m) => isCoreMod(m) || isExtraMod(m) || comesWithExtra(m));
}

export interface ModCheckRequest {
  pack: PackData;
  gameDir: string;
  /** The extras the game should have, by slug; null for the ones its record says. */
  extras: readonly string[] | null;
  /** Also compare every file's SHA-512, which reads them all (a few seconds); otherwise sizes only. */
  hashes: boolean;
}

/**
 * What is wrong with a game folder's pack files. All lists hold file names: a mod's alone, any other file's with its
 * folder ("shaderpacks/name.zip").
 */
export interface ModCheck {
  /** Pack files the game should have and doesn't. */
  missing: string[];
  /** Pack files that are there with the wrong size or content. */
  damaged: string[];
  /** Files the pack put there before and no longer uses. */
  old: string[];
  /** Pack files that are fine. */
  intact: number;
}

/** A repair would change something. */
export function modsNeedRepair(check: ModCheck): boolean {
  return check.missing.length > 0 || check.damaged.length > 0 || check.old.length > 0;
}

/** Checks a game folder's mods, shader packs and gun packs against the pack, changing nothing. */
export async function checkMods(
  request: ModCheckRequest,
  report?: Report,
  signal?: AbortSignal,
): Promise<ModCheck> {
  const { pack, gameDir } = request;
  const state = await readInstallerState(gameDir);
  const extras = request.extras ?? currentExtras(state, pack);
  const wanted = wantedMods(pack, extras);
  const mods = wanted.filter(inFolder(MODS_FOLDER));
  const present = await listModFiles(gameDir);
  const intact = await intactFiles(gameDir, present, mods, {
    hashes: request.hashes,
    ...(report === undefined ? {} : { report }),
    ...(signal === undefined ? {} : { signal }),
  });
  const plan = makeModPlan({
    wanted: mods,
    present,
    intact,
    state,
    launcher: state?.launcher ?? 'official',
  });
  const check: ModCheck = { missing: [], damaged: [], old: [], intact: plan.keep.length };
  const add = (
    found: Omit<PackFolderPlan, 'folder' | 'keep'>,
    files: readonly string[],
    prefix: string,
  ) => {
    const presentNames = new Set(files.map(lower));
    const wantedNames = new Set(found.wanted.map((m) => lower(m.fileName)));
    for (const mod of found.toGet) {
      const list = presentNames.has(lower(mod.fileName)) ? check.damaged : check.missing;
      list.push(prefix + mod.fileName);
    }
    // Only a record of an install says which files were the pack's.
    if (hasModList(state)) {
      check.old.push(
        ...found.toMove.filter((f) => !wantedNames.has(lower(f))).map((f) => prefix + f),
      );
    }
  };
  add(plan, present, '');
  const folders = await readPackFolders(gameDir, wanted, {
    hashes: request.hashes,
    ...(signal === undefined ? {} : { signal }),
  });
  for (const files of folders) {
    const packs = makePackFolderPlan(files, wanted, state);
    check.intact += packs.keep.length;
    add(packs, files.present, `${files.folder}/`);
  }
  return check;
}
