// GitHub's release list is asked for with the ETag of the copy the app has, and an unchanged list comes from that copy.
import { describe, expect, it, vi } from 'vitest';
import { HttpError, type Http, type Revalidated } from '../src/core/http.ts';
import { withRevalidation } from '../src/core/http-cache.ts';
import { fakeHttp, tempFolder } from './helpers.ts';

const LIST = 'https://api.github.com/repos/x/y/releases';

/** GitHub as far as the list goes: it answers 304 to the ETag of the current list. */
function fakeGitHub() {
  const state = { text: '[1]', etag: '"a"', fail: null as HttpError | null };
  const asked: (string | null)[] = [];
  const getTextIfChanged = vi.fn<Http['getTextIfChanged']>(
    (_url, { etag }): Promise<Revalidated> => {
      asked.push(etag);
      if (state.fail !== null) return Promise.reject(state.fail);
      if (etag === state.etag) return Promise.resolve({ changed: false });
      return Promise.resolve({ changed: true, text: state.text, etag: state.etag });
    },
  );
  const getText = vi.fn<Http['getText']>(() => Promise.resolve('other'));
  return { http: fakeHttp({ getText, getTextIfChanged }), state, asked, getText };
}

describe('asking again for a text', () => {
  it('sends the ETag of the copy, and uses the copy when GitHub says it is unchanged', async () => {
    const folder = await tempFolder();
    const github = fakeGitHub();
    let clock = 0;
    const options = { folder, keeps: (url: string) => url === LIST, now: () => clock };
    const http = withRevalidation(github.http, options);

    expect(await http.getText(LIST)).toBe('[1]');
    // A minute later the copy is asked about, not fetched whole.
    clock += 120_000;
    expect(await http.getText(LIST)).toBe('[1]');
    expect(github.asked).toEqual([null, '"a"']);

    // The list changed: the new one replaces the copy.
    github.state.text = '[1,2]';
    github.state.etag = '"b"';
    clock += 120_000;
    expect(await http.getText(LIST)).toBe('[1,2]');

    // After a restart, the copy on disk is asked about.
    const again = fakeGitHub();
    again.state.text = '[1,2]';
    again.state.etag = '"b"';
    const restarted = withRevalidation(again.http, options);
    expect(await restarted.getText(LIST)).toBe('[1,2]');
    expect(again.asked).toEqual(['"b"']);
  });

  it('uses a copy fetched moments ago without asking, and shares one request', async () => {
    const github = fakeGitHub();
    const http = withRevalidation(github.http, {
      folder: await tempFolder(),
      keeps: () => true,
      now: () => 0,
    });
    const [a, b] = await Promise.all([http.getText(LIST), http.getText(LIST)]);
    expect([a, b]).toEqual(['[1]', '[1]']);
    expect(await http.getText(LIST)).toBe('[1]');
    expect(github.asked).toEqual([null]);
  });

  it('passes a failure on rather than answering with an old copy', async () => {
    const github = fakeGitHub();
    let clock = 0;
    const http = withRevalidation(github.http, {
      folder: await tempFolder(),
      keeps: () => true,
      now: () => clock,
    });
    await http.getText(LIST);
    github.state.fail = new HttpError('rate-limited', 'limited', { status: 403 });
    clock += 120_000;
    await expect(http.getText(LIST)).rejects.toMatchObject({ problem: 'rate-limited' });
  });

  it('leaves other addresses alone', async () => {
    const github = fakeGitHub();
    const http = withRevalidation(github.http, {
      folder: await tempFolder(),
      keeps: (url) => url === LIST,
    });
    expect(await http.getText('https://github.com/x/SHA256SUMS')).toBe('other');
    expect(github.asked).toEqual([]);
  });
});
