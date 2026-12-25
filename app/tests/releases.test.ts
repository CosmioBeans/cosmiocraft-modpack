import { describe, expect, it } from 'vitest';
import {
  fetchPackReleaseBefore,
  findNewestPackRelease,
  findPackReleaseBefore,
  isReleaseListPage,
  parseReleaseNotes,
  pickLatestPackRelease,
  plainText,
  readReleaseList,
  RELEASE_LIST_URL,
  RELEASE_PAGES,
  ReleaseListError,
  releaseListPage,
} from '../src/core/pack/releases.ts';
import { fakeHttp, releaseListAnswer } from './helpers.ts';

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
      // The heading in Title Case, as the changelog writes it after pack 1.8.1; the notes above have the older one.
      '### For Players',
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

describe("GitHub's release list, page by page", () => {
  /** GitHub with this list; `asked` gets the number of each page asked for. */
  function gitHub(list: unknown, asked: number[] = []) {
    return fakeHttp({
      getText: (url) => {
        if (!isReleaseListPage(url)) return Promise.reject(new Error(`unexpected ${url}`));
        asked.push(Number(/&page=(\d+)$/.exec(url)?.[1] ?? 1));
        return Promise.resolve(releaseListAnswer(list, url));
      },
    });
  }
  /** Releases of the app and the mods, which share the list with the pack's. */
  const others = (count: number) =>
    Array.from({ length: count }, (_, i) =>
      release(i % 2 === 0 ? `app-v0.9.${i}` : `cosmiocraft-0.3.${i}`, { prerelease: true }),
    );
  const hasPack = (entries: readonly unknown[]) => findNewestPackRelease(entries) !== null;

  it('names its pages', () => {
    expect(releaseListPage(1)).toBe(RELEASE_LIST_URL);
    expect(releaseListPage(3)).toBe(`${RELEASE_LIST_URL}&page=3`);
    expect(isReleaseListPage(RELEASE_LIST_URL)).toBe(true);
    expect(isReleaseListPage(releaseListPage(2))).toBe(true);
    expect(isReleaseListPage(RELEASE_LIST_URL.replace('per_page=50', 'per_page=5'))).toBe(false);
  });

  it('asks for one page when the first holds the release', async () => {
    const asked: number[] = [];
    const list = await readReleaseList(gitHub([release('v1.2.0'), ...others(70)], asked), hasPack);
    expect(asked).toEqual([1]);
    expect(list).toHaveLength(50);
  });

  it('reads on when a first page of app and mod releases hides the pack release', async () => {
    const asked: number[] = [];
    const all = [...others(60), release('v1.2.0'), release('v1.1.0')];
    const list = await readReleaseList(gitHub(all, asked), hasPack);
    expect(asked).toEqual([1, 2]);
    expect(findNewestPackRelease(list)?.version).toBe('1.2.0');
    expect(await fetchPackReleaseBefore(gitHub(all), '1.2.0')).toBe('1.1.0');
  });

  it("stops at the list's end, and after its limit of pages", async () => {
    const short: number[] = [];
    expect(await readReleaseList(gitHub(others(120), short), hasPack)).toHaveLength(120);
    expect(short).toEqual([1, 2, 3]);
    const long: number[] = [];
    await readReleaseList(gitHub(others(50 * RELEASE_PAGES + 80), long), hasPack);
    expect(long).toEqual(Array.from({ length: RELEASE_PAGES }, (_, i) => i + 1));
    expect(await fetchPackReleaseBefore(gitHub(others(120)), '1.2.0')).toBeNull();
  });

  it('refuses an answer that is not a list of releases', async () => {
    await expect(readReleaseList(gitHub({ message: 'Not Found' }), hasPack)).rejects.toThrow(
      ReleaseListError,
    );
    const notJson = fakeHttp({ getText: () => Promise.resolve('<html>') });
    await expect(readReleaseList(notJson, hasPack)).rejects.toThrow(ReleaseListError);
    expect(await fetchPackReleaseBefore(notJson, '1.2.0')).toBeNull();
  });
});
