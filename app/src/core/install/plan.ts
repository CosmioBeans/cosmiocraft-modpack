// What an install, update or repair does in a mods folder, worked out before anything changes. The pack's own old
// files go to a backup folder, files the player added are left alone, and nothing is ever deleted. Also which
// extras to ask the player about, and a quick check of the mods for "Check and repair" and the home page.
import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  extraMods,
  isCoreMod,
  isExtraMod,
  wantedMods,
  type ModEntry,
  type PackData,
} from '../pack/data.ts';
import { hasModList, readInstallerState, type InstallerState } from '../pack/installed.ts';
import type { Log } from '../log.ts';
import type { Report } from '../tasks.ts';
import { fileMatches } from './hash.ts';
import type { LauncherId } from '../../shared/types.ts';

export const MODS_FOLDER = 'mods';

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
  const entries = await readdir(join(gameDir, MODS_FOLDER), { withFileTypes: true }).catch(
    (): Dirent[] => [],
  );
  return entries
    .filter((e) => e.isFile() && lower(e.name).endsWith('.jar'))
    .map((e) => e.name)
    .sort(byName);
}

/**
 * The present files that are one of `mods`' files intact: the same size and, when `hashes` is true, the same
 * SHA-512. Reports 'checking' with files done and the total.
 */
export async function intactFiles(
  gameDir: string,
  present: readonly string[],
  mods: readonly ModEntry[],
  options: { hashes: boolean; report?: Report; signal?: AbortSignal; log?: Log },
): Promise<Set<string>> {
  const { hashes, report, signal, log } = options;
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
    if (await fileMatches(join(gameDir, MODS_FOLDER, file), expected, signal)) intact.add(file);
    else log?.info(`${file} isn't the pack's copy: it is damaged or another build.`);
    report?.('checking', ++done, toCheck.length);
  }
  return intact;
}

/** Every mod a player's game may have from this pack: core mods and extras. */
export function packModsForPlayers(pack: PackData): ModEntry[] {
  return pack.mods.mods.filter((m) => isCoreMod(m) || isExtraMod(m));
}

export interface ModCheckRequest {
  pack: PackData;
  gameDir: string;
  /** The extras the game should have, by slug; null for the ones its record says. */
  extras: readonly string[] | null;
  /** Also compare every file's SHA-512, which reads them all (a few seconds); otherwise sizes only. */
  hashes: boolean;
}

/** What is wrong with a game folder's mods. All lists hold file names. */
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

/** Checks a game folder's mods against the pack, changing nothing. */
export async function checkMods(
  request: ModCheckRequest,
  report?: Report,
  signal?: AbortSignal,
): Promise<ModCheck> {
  const { pack, gameDir } = request;
  const state = await readInstallerState(gameDir);
  const extras = request.extras ?? currentExtras(state, pack);
  const wanted = wantedMods(pack, extras);
  const present = await listModFiles(gameDir);
  const intact = await intactFiles(gameDir, present, wanted, {
    hashes: request.hashes,
    ...(report === undefined ? {} : { report }),
    ...(signal === undefined ? {} : { signal }),
  });
  const plan = makeModPlan({
    wanted,
    present,
    intact,
    state,
    launcher: state?.launcher ?? 'official',
  });
  const presentNames = new Set(present.map(lower));
  const wantedNames = new Set(wanted.map((m) => lower(m.fileName)));
  return {
    missing: plan.toGet.filter((m) => !presentNames.has(lower(m.fileName))).map((m) => m.fileName),
    damaged: plan.toGet.filter((m) => presentNames.has(lower(m.fileName))).map((m) => m.fileName),
    // Only a record of an install says which files were the pack's.
    old: hasModList(state) ? plan.toMove.filter((f) => !wantedNames.has(lower(f))) : [],
    intact: plan.keep.length,
  };
}
