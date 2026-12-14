// Third-party notices: the packages bundled into the app (React, the typefaces) with their license texts, which those
// licenses (MIT, SIL Open Font License) require in every copy. Each production build lists the packages its bundle
// holds (bundledPackages); `npm run build` then writes out/THIRD-PARTY-NOTICES.txt from those lists (writeNotices),
// and the installer puts that file in the app's resources folder (electron-builder.yml). Electron's own licenses are
// already beside the app.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/** The list each build leaves in its output folder; writeNotices reads and removes it. */
const LIST = 'third-party.json';
const BUILDS = ['main', 'preload', 'renderer'];

/** The npm package a module comes from, by its path (the last node_modules in it), or null for the app's own. */
export function packageName(moduleId: string): string | null {
  const parts = moduleId.replace(/\\/g, '/').split('/node_modules/');
  if (parts.length < 2) return null;
  const rest = (parts[parts.length - 1] ?? '').split('/');
  const first = rest[0] ?? '';
  if (first === '') return null;
  if (!first.startsWith('@')) return first;
  return rest[1] ? `${first}/${rest[1]}` : null;
}

/** Lists the packages the build's bundle holds, in third-party.json beside it. */
export function bundledPackages(): Plugin {
  return {
    name: 'cosmiocraft-bundled-packages',
    apply: 'build',
    generateBundle(_options, bundle) {
      const names = new Set<string>();
      for (const file of Object.values(bundle)) {
        if (file.type !== 'chunk') continue;
        for (const id of file.moduleIds) {
          const name = packageName(id);
          if (name !== null) names.add(name);
        }
      }
      this.emitFile({ type: 'asset', fileName: LIST, source: JSON.stringify([...names].sort()) });
    },
  };
}

interface Manifest {
  version?: string;
  license?: string;
  homepage?: string;
}

/** The package's license text: its LICENSE (or LICENCE, OFL, COPYING) file. */
function licenseText(folder: string): string | null {
  const file = readdirSync(folder).find((f) => /^(licen[cs]e|ofl|copying)(\.(md|txt))?$/i.test(f));
  return file === undefined ? null : readFileSync(join(folder, file), 'utf8').trim();
}

/**
 * Writes out/THIRD-PARTY-NOTICES.txt from the builds' lists, and removes the lists. Stops the build when a bundled
 * package has no license text, so a new package can't ship without one.
 */
export function writeNotices(appRoot: string): string[] {
  const names = new Set<string>();
  for (const build of BUILDS) {
    const list = join(appRoot, 'out', build, LIST);
    if (!existsSync(list)) continue;
    for (const name of JSON.parse(readFileSync(list, 'utf8')) as string[]) names.add(name);
    rmSync(list);
  }
  const sections: string[] = [];
  for (const name of [...names].sort()) {
    const folder = join(appRoot, 'node_modules', ...name.split('/'));
    const manifest = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as Manifest;
    const text = licenseText(folder);
    if (text === null) throw new Error(`${name} is bundled into the app but has no license file.`);
    const heading = [name, manifest.version, `(${manifest.license ?? 'license below'})`]
      .filter(Boolean)
      .join(' ');
    const lines = [heading, '-'.repeat(heading.length)];
    if (manifest.homepage) lines.push(manifest.homepage);
    lines.push('', text);
    sections.push(lines.join('\n'));
  }
  const intro =
    'CosmioCraft includes the following third-party software, under the licenses below. Electron and Chromium, which ' +
    'the app runs on, have theirs in LICENSE.electron.txt and LICENSES.chromium.html, which come with the app.';
  writeFileSync(
    join(appRoot, 'out', 'THIRD-PARTY-NOTICES.txt'),
    [intro, ...sections].join('\n\n\n') + '\n',
  );
  return [...names].sort();
}
