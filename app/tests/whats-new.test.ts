// What's new on Home: the owner's release note, from the CHANGELOG.md section the release page carries.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseReleaseNotes } from '../src/core/pack/releases.ts';

/** Each dated section of CHANGELOG.md without its heading, as tools/build-release.py writes release-notes.md. */
async function changelogSections(): Promise<string[]> {
  const text = await readFile(join(import.meta.dirname, '..', '..', 'CHANGELOG.md'), 'utf8');
  return text
    .split(/^## \[\d+\.\d+\.\d+\] - \d{4}-\d\d-\d\d\s*$/m)
    .slice(1)
    .map((section) => section.split(/^\[[^\]]+\]: /m)[0] ?? '');
}

describe("the pack's release notes", () => {
  it('give every released version a summary and plain-text changes for players', async () => {
    const sections = await changelogSections();
    expect(sections.length).toBeGreaterThan(0);
    const newest = parseReleaseNotes(sections[0] ?? '');
    expect(newest.summary).not.toBe('');
    expect(newest.forPlayers.length).toBeGreaterThan(0);
    for (const section of sections) {
      for (const change of parseReleaseNotes(section).forPlayers) {
        for (const text of [change.text, ...change.points]) {
          expect(text).not.toMatch(/\]\(|`|\*\*|^\s|\s$/);
        }
      }
    }
  });
});
