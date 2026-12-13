// The copy of the installed release's data in the game folder, for the pack's CosmioCraft mod:
// <game>/cosmiocraft/release/pack/ holds release.json and mods.json as the release has them. The mod takes the pack
// version from release.json and works out the pack's fingerprint from mods.json; the server's mod compares that
// fingerprint with its own when the player joins (the mod's docs/session-files.md). Without a copy the mod falls back
// to the install record and a fingerprint the server lets through. A copy of another version would make the server
// refuse the join, so a copy that can't be written is removed.
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { writeFileAtomic } from '../files.ts';
import { fileStep } from '../game/options.ts';
import type { Log } from '../log.ts';
import type { PackData } from '../pack/data.ts';

/** Where the copy goes, inside the game folder. The app owns this folder; the mod only reads it. */
export const RELEASE_COPY_FOLDER = join('cosmiocraft', 'release', 'pack');

/** The release's files the mod reads, in the order they are written. */
export const RELEASE_COPY_FILES = ['mods.json', 'release.json'] as const;

/**
 * Writes the release's release.json and mods.json into the game folder. When they can't be written, whatever copy
 * is there goes, and only a copy that can't be removed either fails the step (as a GameFileError).
 */
export async function saveReleaseCopy(gameDir: string, pack: PackData, log: Log): Promise<void> {
  const folder = join(gameDir, RELEASE_COPY_FOLDER);
  try {
    await mkdir(folder, { recursive: true });
    for (const name of RELEASE_COPY_FILES) {
      await writeFileAtomic(join(folder, name), pack.texts[name]);
    }
  } catch (error) {
    log.warn(
      `The release data couldn't be copied to ${folder}; the game uses the install record instead`,
      error,
    );
    await fileStep(folder, () => rm(folder, { recursive: true, force: true }));
  }
}
