import { describe, expect, it } from 'vitest';
import {
  findNewestPackRelease,
  findPackReleaseBefore,
  parseReleaseNotes,
  pickLatestPackRelease,
  plainText,
} from '../src/core/pack/releases.ts';

/** Notes in the shape of a CHANGELOG.md section, as the release workflow publishes them. */
const NOTES = `Fixes for the menu, the server installer and the server updater. The mods are the same as
in 1.0.1.

### For players

- On a server, Open Parties and Claims now uses [FTB Teams](https://example.com) parties, so one party shares
  both land claims and quest progress.
- Problem reports no longer include the game's \`login token\`.

### For servers

- The updater keeps **every** backup.
`;

const release = (tag: string, extra: Record<string, unknown> = {}) => ({
  tag_name: tag,
  html_url: `https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/${tag}`,
  body: NOTES,
  draft: false,
  prerelease: false,
  ...extra,
});

describe('release notes', () => {
  it('keeps the opening paragraph and the list for players', () => {
    expect(parseReleaseNotes(NOTES)).toEqual({
      summary:
        'Fixes for the menu, the server installer and the server updater. The mods are the same as in 1.0.1.',
      forPlayers: [
        {
          text: 'On a server, Open Parties and Claims now uses FTB Teams parties, so one party shares both land claims and quest progress.',
          points: [],
        },
        { text: "Problem reports no longer include the game's login token.", points: [] },
      ],
    });
  });

  it('takes every list item when there is no section for players', () => {
    expect(parseReleaseNotes('- One\n- Two\n\n## Other\n\n* Three')).toEqual({
      summary: '',
      forPlayers: [
        { text: 'One', points: [] },
        { text: 'Two', points: [] },
        { text: 'Three', points: [] },
      ],
    });
  });

  it('keeps the points of a change under it', () => {
    const notes = [
      '### For players',
      '',
      '- Quests that could not be finished',
      '  can be now:',
      '  - **Matrix** asks for the table to be',
      '    opened.',
      '  - `Runes` counts any rune.',
      '- Another change.',
    ].join('\n');
    expect(parseReleaseNotes(notes).forPlayers).toEqual([
      {
        text: 'Quests that could not be finished can be now:',
        points: ['Matrix asks for the table to be opened.', 'Runes counts any rune.'],
      },
      { text: 'Another change.', points: [] },
    ]);
  });

  it('turns Markdown into plain text', () => {
    expect(plainText('A [link](https://x), `code`, **bold** and _soft_ words')).toBe(
      'A link, code, bold and soft words',
    );
    expect(plainText('snake_case_name stays')).toBe('snake_case_name stays');
  });
});

describe('the newest pack release', () => {
  it('skips app releases, drafts and pre-releases, and compares versions as numbers', () => {
    const list = [
      release('app-v0.2.0'),
      release('v1.0.9'),
      release('v1.0.10'),
      release('v1.1.0', { draft: true }),
      release('v1.2.0-beta.1', { prerelease: true }),
      release('nightly'),
    ];
    expect(pickLatestPackRelease(list)?.version).toBe('1.0.10');
    expect(pickLatestPackRelease(list)?.page).toBe(
      'https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.0.10',
    );
  });

  it('has none when GitHub lists none', () => {
    expect(pickLatestPackRelease([])).toBeNull();
    expect(pickLatestPackRelease([release('app-v0.1.0')])).toBeNull();
    expect(pickLatestPackRelease({ message: 'Not Found' })).toBeNull();
  });

  it('keeps the notes as Markdown, and makes up the page when GitHub gives none', () => {
    expect(findNewestPackRelease([release('v1.0.2', { html_url: null, body: null })])).toEqual({
      version: '1.0.2',
      page: 'https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.0.2',
      notes: '',
    });
    expect(findNewestPackRelease([release('v1.0.2')])?.notes).toBe(NOTES);
  });
});

describe('the pack release before a version', () => {
  it('is the newest published pack release older than it', () => {
    const list = [
      release('v1.1.1'),
      release('v1.0.10'),
      release('v1.1.0'),
      release('v1.0.9'),
      release('app-v0.1.0'),
      release('v1.0.11', { draft: true }),
    ];
    expect(findPackReleaseBefore(list, '1.1.1')).toBe('1.1.0');
    expect(findPackReleaseBefore(list, '1.1.0')).toBe('1.0.10');
    expect(findPackReleaseBefore(list, '1.0.9')).toBeNull();
    expect(findPackReleaseBefore({ message: 'rate limited' }, '1.1.1')).toBeNull();
  });
});
