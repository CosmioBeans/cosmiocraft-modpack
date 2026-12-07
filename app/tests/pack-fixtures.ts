// Pack data for tests: the real files in pack/, with a release.json made here, and release zips laid out as
// tools/build-release.py makes them.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeZip } from '../src/core/archive/zip.ts';
import type { PackFileName } from '../src/core/pack/data.ts';

const PACK = join(import.meta.dirname, '..', '..', 'pack');

export const packFile = (name: string): string => readFileSync(join(PACK, name), 'utf8');

/** release.json as the release build writes it, before "format" and "app_min" existed unless `extra` adds them. */
export function releaseJson(version = '1.0.2', extra: Record<string, unknown> = {}): string {
  const release = {
    name: 'CosmioCraft',
    version,
    repository: 'CosmioBeans/cosmiocraft-modpack',
    minecraft: '1.21.1',
    neoforge: {
      version: '21.1.267',
      installer_url:
        'https://maven.neoforged.net/releases/net/neoforged/neoforge/21.1.267/neoforge-21.1.267-installer.jar',
      installer_sha256: `25bbe66e${'0'.repeat(52)}abcd`,
    },
    client_java: '21',
    server_java: '25',
    ...extra,
  };
  return `${JSON.stringify(release, null, 2)}\n`;
}

/** The real pack files, with a release.json. */
export function packTexts(release = releaseJson()): Record<PackFileName, string> {
  return {
    'release.json': release,
    'mods.json': packFile('mods.json'),
    'keybinds.json': packFile('keybinds.json'),
    'settings.json': packFile('settings.json'),
  };
}

/** A release zip: one folder named after the pack, with the data files in its pack/ folder. */
export function releaseZip(texts: Record<string, string>, packName = 'CosmioCraft'): Uint8Array {
  return writeZip([
    { name: `${packName}/README.txt`, data: 'Read me' },
    { name: `${packName}/server/install.sh`, data: '#!/bin/sh\n' },
    ...Object.entries(texts).map(([name, data]) => ({ name: `${packName}/pack/${name}`, data })),
  ]);
}
