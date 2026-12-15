// Texts the app asks for again and again, such as GitHub's release list, are kept with the ETag they came with.
// Asking again sends that ETag; an unchanged list comes back as a short 304 instead of the whole list. GitHub counts
// a 304 against the address's hourly limit like any answer, so the callers space their looks (see service.ts). A
// copy is never used in place of an answer: when GitHub can't be asked, the caller hears why, as before.
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { readJsonObject, stringOrNull, writeFileAtomic } from './files.ts';
import type { GetOptions, Http } from './http.ts';
import type { Log } from './log.ts';

export interface RevalidationOptions {
  /** Where the copies are kept between runs. */
  folder: string;
  /** The addresses whose answers are kept. */
  keeps: (url: string) => boolean;
  /** A copy fetched or confirmed this recently is used without asking: one look serves the screens that ask. */
  freshMs?: number;
  now?: () => number;
  log?: Log;
}

interface Copy {
  etag: string | null;
  text: string;
  /** When GitHub last gave or confirmed it, in ms; 0 for a copy read from disk. */
  at: number;
}

export function withRevalidation(http: Http, options: RevalidationOptions): Http {
  const { folder, keeps, freshMs = 60_000, now = Date.now, log } = options;
  const copies = new Map<string, Copy>();
  const asking = new Map<string, Promise<string>>();

  const fileFor = (url: string) =>
    join(folder, `${createHash('sha256').update(url).digest('hex').slice(0, 24)}.json`);

  async function stored(url: string): Promise<Copy | null> {
    const kept = copies.get(url);
    if (kept !== undefined) return kept;
    const saved = await readJsonObject(fileFor(url)).catch(() => null);
    const text = stringOrNull(saved?.text);
    if (saved === null || text === null || saved.url !== url) return null;
    return { etag: stringOrNull(saved.etag), text, at: 0 };
  }

  async function keep(url: string, copy: Copy): Promise<void> {
    copies.set(url, copy);
    if (copy.etag === null) return;
    try {
      await writeFileAtomic(
        fileFor(url),
        `${JSON.stringify({ url, etag: copy.etag, text: copy.text })}\n`,
      );
    } catch (error) {
      log?.warn(`Couldn't keep a copy of ${url}`, error);
    }
  }

  async function revalidate(url: string, request: GetOptions): Promise<string> {
    const copy = await stored(url);
    if (copy !== null && now() - copy.at < freshMs) return copy.text;
    const answer = await http.getTextIfChanged(url, {
      etag: copy?.etag ?? null,
      ...(request.accept === undefined ? {} : { accept: request.accept }),
      ...(request.maxBytes === undefined ? {} : { maxBytes: request.maxBytes }),
    });
    if (!answer.changed && copy !== null) {
      copies.set(url, { ...copy, at: now() });
      return copy.text;
    }
    if (!answer.changed)
      throw new Error(`${url} answered "not changed" to a request without an ETag`);
    await keep(url, { etag: answer.etag, text: answer.text, at: now() });
    return answer.text;
  }

  return {
    ...http,
    getText(url, request = {}) {
      if (!keeps(url)) return http.getText(url, request);
      // Screens that ask at the same moment share one request.
      let running = asking.get(url);
      if (running === undefined) {
        running = revalidate(url, request).finally(() => asking.delete(url));
        asking.set(url, running);
      }
      return running;
    },
  };
}
