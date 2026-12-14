import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { packageName, writeNotices } from '../scripts/notices.ts';

describe('third-party notices', () => {
  it('names the package a bundled module comes from', () => {
    expect(packageName('C:\\app\\node_modules\\react\\cjs\\react.production.js')).toBe('react');
    expect(packageName('/app/node_modules/@fontsource/pixelify-sans/600.css')).toBe(
      '@fontsource/pixelify-sans',
    );
    expect(packageName('/app/node_modules/a/node_modules/b/index.js')).toBe('b');
    expect(packageName('/app/src/renderer/main.tsx')).toBeNull();
    expect(packageName('\0vite/preload-helper.js')).toBeNull();
  });

  it('writes each listed package with its license text, and removes the lists', async () => {
    const root = await tempFolder();
    const pkg = join(root, 'node_modules', '@scope', 'font');
    await mkdir(pkg, { recursive: true });
    await writeFile(
      join(pkg, 'package.json'),
      JSON.stringify({ version: '1.2.3', license: 'OFL-1.1' }),
    );
    await writeFile(
      join(pkg, 'LICENSE'),
      'Copyright the font authors.\n\nSIL Open Font License 1.1\n',
    );
    await mkdir(join(root, 'out', 'renderer'), { recursive: true });
    await writeFile(
      join(root, 'out', 'renderer', 'third-party.json'),
      JSON.stringify(['@scope/font']),
    );

    expect(writeNotices(root)).toEqual(['@scope/font']);
    const text = await readFile(join(root, 'out', 'THIRD-PARTY-NOTICES.txt'), 'utf8');
    expect(text).toContain('@scope/font 1.2.3 (OFL-1.1)');
    expect(text).toContain('SIL Open Font License 1.1');
    await expect(readFile(join(root, 'out', 'renderer', 'third-party.json'))).rejects.toThrow();
  });

  it('stops the build when a bundled package has no license file', async () => {
    const root = await tempFolder();
    await mkdir(join(root, 'node_modules', 'bare'), { recursive: true });
    await writeFile(
      join(root, 'node_modules', 'bare', 'package.json'),
      JSON.stringify({ version: '1.0.0' }),
    );
    await mkdir(join(root, 'out', 'main'), { recursive: true });
    await writeFile(join(root, 'out', 'main', 'third-party.json'), JSON.stringify(['bare']));
    expect(() => writeNotices(root)).toThrow(
      'bare is bundled into the app but has no license file.',
    );
  });
});
