// Web requests. The app talks only to the sites below, only over HTTPS, and sends nothing about the player:
// its User-Agent names the program and its version, nothing more. In the app, the main process also refuses every
// request to another site, which covers each step of a redirect (src/main/security.ts).

import { createHash, type Hash } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { dirname } from 'node:path';

/** Every site the app may contact. A new one needs a reason in the privacy notes. */
export const ALLOWED_HOSTS: ReadonlySet<string> = new Set([
  'github.com',
  'api.github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'github-releases.githubusercontent.com',
  'cdn.modrinth.com',
  'maven.neoforged.net',
  'maven.ftb.dev',
  'maven.tamaized.com',
  'api.adoptium.net',
  // The log upload on Help (help/log-upload.ts), only when the player sends a cleaned log.
  'api.mclo.gs',
]);

export type HttpProblem =
  | 'not-allowed'
  | 'offline'
  /** The site answered that this address sent too many requests (GitHub's hourly limit). */
  | 'rate-limited'
  | 'status'
  | 'too-big'
  | 'damaged'
  | 'cancelled'
  | 'disk';

export class HttpError extends Error {
  readonly problem: HttpProblem;
  /** The HTTP status, when the problem is 'status' or 'rate-limited'. */
  readonly status: number | null;
  /** For 'rate-limited': when the site takes requests again (ms since 1970), when it says. */
  readonly retryAt: number | null;

  constructor(
    problem: HttpProblem,
    message: string,
    options?: ErrorOptions & { status?: number; retryAt?: number | null },
  ) {
    super(message, options);
    this.name = 'HttpError';
    this.problem = problem;
    this.status = options?.status ?? null;
    this.retryAt = options?.retryAt ?? null;
  }
}

/**
 * Whether an answer says too many requests came from this address. GitHub answers 429, or 403 with
 * x-ratelimit-remaining at 0 or a retry-after header; another 403 is a refusal. The time to try again comes from
 * retry-after (seconds), else from x-ratelimit-reset (seconds since 1970). null when the answer isn't a rate limit.
 */
export function rateLimitOf(
  status: number,
  headers: Headers,
  now: number,
): { retryAt: number | null } | null {
  if (status !== 403 && status !== 429) return null;
  const remaining = headers.get('x-ratelimit-remaining')?.trim() ?? null;
  const retryAfter = headers.get('retry-after')?.trim() ?? null;
  if (status === 403 && remaining !== '0' && retryAfter === null) return null;
  const reset = headers.get('x-ratelimit-reset')?.trim() ?? null;
  if (retryAfter !== null && /^\d{1,7}$/.test(retryAfter)) {
    return { retryAt: now + Number(retryAfter) * 1000 };
  }
  if (reset !== null && /^\d{1,12}$/.test(reset)) return { retryAt: Number(reset) * 1000 };
  return { retryAt: null };
}

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** The checksum a downloaded file must have. */
export interface ExpectedHash {
  algorithm: 'sha256' | 'sha512';
  /** Lowercase hex. */
  hex: string;
}

export interface DownloadOptions {
  hash: ExpectedHash;
  /** The size the file must have, when it is known. */
  size?: number;
  /** Refuses anything larger. Defaults to the size when known, otherwise 512 MB. */
  maxBytes?: number;
  /** Called as bytes arrive, with the bytes so far and the total when known. */
  onProgress?: (received: number, total: number | null) => void;
  signal?: AbortSignal;
}

export interface GetOptions {
  accept?: string;
  maxBytes?: number;
  /** Tries again after a network failure or a server error, as downloads do. For small files such as SHA256SUMS. */
  retry?: boolean;
}

/** A text asked for again: unchanged since the copy the app has, or its new content. */
export type Revalidated = { changed: false } | { changed: true; text: string; etag: string | null };

export interface Http {
  getText(url: string, options?: GetOptions): Promise<string>;
  getBytes(url: string, options?: GetOptions): Promise<Uint8Array>;
  /**
   * Asks whether a text changed since the copy with this ETag (If-None-Match). GitHub answers an unchanged list
   * with a short 304, which counts against its hourly limit too. Without an ETag it is an ordinary request.
   */
  getTextIfChanged(
    url: string,
    options: { etag: string | null; accept?: string; maxBytes?: number },
  ): Promise<Revalidated>;
  /**
   * Downloads to `${file}.part`, checks size and checksum, and only then moves it to `file`. A broken-off download
   * is tried again from where it stopped (an HTTP range), or from the start when the server won't send a range; the
   * whole file's checksum is checked either way. A file that arrives damaged is never kept.
   */
  download(url: string, file: string, options: DownloadOptions): Promise<void>;
  /**
   * Sends a form (application/x-www-form-urlencoded) once, never again by itself, and answers with the text that
   * comes back.
   */
  postForm(
    url: string,
    fields: Record<string, string>,
    options?: { maxBytes?: number },
  ): Promise<string>;
}

export interface HttpOptions {
  userAgent: string;
  /** Electron's net.fetch in the app, so the computer's proxy settings apply; a stand-in in tests. */
  fetch: FetchLike;
  /** How long to wait for an answer to start. Once it has, it may take as long as it needs. */
  timeoutMs?: number;
  /** How long an answer may send nothing before it counts as broken off (and a download is tried again). */
  stallMs?: number;
  /** How many times a download is tried before giving up. */
  attempts?: number;
  /** The wait before try number `attempt` (2, 3, ...). */
  backoffMs?: (attempt: number) => number;
  /** The clock, for the time a rate limit ends. */
  now?: () => number;
}

export function isAllowedUrl(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const u = new URL(url);
  return (
    u.protocol === 'https:' &&
    u.port === '' &&
    u.username === '' &&
    u.password === '' &&
    ALLOWED_HOSTS.has(u.hostname)
  );
}

const host = (url: string): string => new URL(url).hostname;

export function createHttp({
  userAgent,
  fetch,
  timeoutMs = 20_000,
  stallMs = 60_000,
  attempts = 3,
  backoffMs = (attempt) => 2000 * (attempt - 1),
  now = Date.now,
}: HttpOptions): Http {
  interface OpenOptions {
    accept?: string | undefined;
    signal?: AbortSignal | undefined;
    /** More request headers: If-None-Match, Range. */
    headers?: Record<string, string>;
    /** Answers besides 2xx that the caller handles itself: 304 for If-None-Match. */
    allow?: readonly number[];
    /** A form to send (POST); without one, the request is a GET. */
    form?: string;
  }

  /** One request. The fetch follows redirects; where the answer finally came from is checked too. */
  async function open(url: string, options: OpenOptions = {}): Promise<Response> {
    const { accept, signal } = options;
    if (!isAllowedUrl(url)) throw new HttpError('not-allowed', `Not a site the app uses: ${url}`);
    const headers: Record<string, string> = { 'User-Agent': userAgent, ...options.headers };
    if (accept !== undefined) headers.Accept = accept;
    if (options.form !== undefined) headers['Content-Type'] = 'application/x-www-form-urlencoded';
    // The time limit is only for the answer to start. A fetch's signal also cuts off the answer's body, so the limit
    // ends once the answer is here: after that, an answer takes as long as it needs while something keeps arriving
    // (stallMs), as a big mod on a slow connection does.
    const deadline = new AbortController();
    const timer = setTimeout(() => {
      deadline.abort();
    }, timeoutMs);
    let response: Response;
    try {
      response = await fetch(url, {
        ...(options.form === undefined ? {} : { method: 'POST', body: options.form }),
        headers,
        redirect: 'follow',
        signal: signal === undefined ? deadline.signal : AbortSignal.any([signal, deadline.signal]),
      });
    } catch (error) {
      if (signal?.aborted === true) throw new HttpError('cancelled', 'Stopped', { cause: error });
      throw new HttpError('offline', `No answer from ${host(url)}`, { cause: error });
    } finally {
      clearTimeout(timer);
    }
    // Electron's fetch leaves the final address empty; there the main process checks every hop instead.
    if (response.url !== '' && !isAllowedUrl(response.url)) {
      await response.body?.cancel();
      throw new HttpError('not-allowed', `${host(url)} sent the app to ${response.url}`);
    }
    if (!response.ok && options.allow?.includes(response.status) !== true) {
      await response.body?.cancel();
      const limit = rateLimitOf(response.status, response.headers, now());
      if (limit !== null) {
        throw new HttpError('rate-limited', `${host(url)} limits requests from this address`, {
          status: response.status,
          retryAt: limit.retryAt,
        });
      }
      throw new HttpError('status', `${host(url)} answered ${response.status}`, {
        status: response.status,
      });
    }
    return response;
  }

  /** Runs a request again after a network failure or a server error, `attempts` times in all. */
  async function withRetries<T>(
    retry: boolean,
    signal: AbortSignal | undefined,
    request: () => Promise<T>,
  ): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await request();
      } catch (error) {
        if (!retry || !worthRetrying(error, false) || attempt >= attempts) throw error;
        await wait(backoffMs(attempt + 1), signal);
      }
    }
  }

  async function getBytes(url: string, options: GetOptions = {}): Promise<Uint8Array> {
    const { accept, maxBytes = 4 * 1024 * 1024, retry = false } = options;
    return await withRetries(retry, undefined, async () => {
      const response = await open(url, { accept });
      return await readLimited(response, maxBytes, url, stallMs);
    });
  }

  async function getTextIfChanged(
    url: string,
    options: { etag: string | null; accept?: string; maxBytes?: number },
  ): Promise<Revalidated> {
    const { etag, accept, maxBytes = 4 * 1024 * 1024 } = options;
    const response = await open(url, {
      accept,
      ...(etag === null ? {} : { headers: { 'If-None-Match': etag } }),
      allow: etag === null ? [] : [304],
    });
    if (response.status === 304) {
      await response.body?.cancel();
      return { changed: false };
    }
    const text = new TextDecoder().decode(await readLimited(response, maxBytes, url, stallMs));
    return { changed: true, text, etag: response.headers.get('etag') };
  }

  /**
   * One try at a download, continuing `part` when it holds the start of the file and `ranges` allows it. The part
   * stays after a broken-off answer, for the next try to continue; anything else that fails removes it.
   */
  async function downloadOnce(
    url: string,
    file: string,
    part: string,
    options: DownloadOptions,
    ranges: { ok: boolean },
  ): Promise<void> {
    const { hash, size, onProgress, signal } = options;
    const maxBytes = options.maxBytes ?? size ?? 512 * 1024 * 1024;
    const have = ranges.ok ? await fileBytes(part) : 0;
    let response: Response;
    try {
      response = await open(url, {
        signal,
        ...(have > 0 ? { headers: { Range: `bytes=${String(have)}-` }, allow: [206] } : {}),
      });
    } catch (error) {
      // The part is longer than the file, or the file changed: it is fetched whole.
      if (error instanceof HttpError && error.status === 416) {
        await rm(part, { force: true }).catch(() => undefined);
        throw new HttpError('damaged', `${url} has no bytes past ${String(have)}`, {
          cause: error,
        });
      }
      throw error;
    }
    let start = 0;
    if (response.status === 206) {
      const range = parseContentRange(response.headers.get('content-range'));
      const encoding = response.headers.get('content-encoding')?.trim().toLowerCase() ?? '';
      if (range?.start !== have || (encoding !== '' && encoding !== 'identity')) {
        // A range other than the one asked for: this server's ranges aren't used again.
        ranges.ok = false;
        await response.body?.cancel();
        await rm(part, { force: true }).catch(() => undefined);
        throw new HttpError('offline', `${host(url)} sent another range than the one asked for`);
      }
      start = have;
    }
    // A 200 is the whole file: the server sends no ranges, and the part starts again.
    const header = Number(response.headers.get('content-length'));
    const total = size ?? (Number.isFinite(header) && header > 0 ? start + header : null);
    if (total !== null && total > maxBytes) {
      await response.body?.cancel();
      await rm(part, { force: true }).catch(() => undefined);
      throw new HttpError('too-big', `${url} is larger than ${maxBytes} bytes`);
    }
    try {
      await mkdir(dirname(file), { recursive: true });
    } catch (error) {
      await response.body?.cancel();
      throw new HttpError('disk', `Can't make the folder for ${file}`, { cause: error });
    }
    const digest = createHash(hash.algorithm);
    if (start > 0) {
      try {
        await hashFile(part, digest);
      } catch (error) {
        await response.body?.cancel();
        await rm(part, { force: true }).catch(() => undefined);
        throw new HttpError('disk', `Can't read ${part}`, { cause: error });
      }
    }
    const out = createWriteStream(part, { flags: start > 0 ? 'a' : 'w' });
    const written = new Promise<void>((resolve, reject) => {
      out.on('finish', resolve);
      out.on('error', reject);
    });
    // Awaited once everything has arrived; a failure before that ends the loop below.
    written.catch(() => undefined);
    let received = start;
    let failure: unknown = null;
    if (start > 0) onProgress?.(received, total);
    if (response.body !== null) {
      const reader = (response.body as ReadableStream<Uint8Array>).getReader();
      try {
        for (;;) {
          if (signal?.aborted === true) throw new HttpError('cancelled', 'Stopped');
          const { done, value } = await nextPiece(reader, stallMs, url);
          if (done) break;
          received += value.byteLength;
          if (received > maxBytes) {
            throw new HttpError('too-big', `${url} is larger than ${maxBytes} bytes`);
          }
          digest.update(value);
          // A stream that failed never drains.
          if (!out.write(value)) {
            await Promise.race([
              once(out, 'drain', signal === undefined ? {} : { signal }),
              written,
            ]);
          }
          onProgress?.(received, total);
        }
      } catch (error) {
        failure =
          out.errored === null
            ? error
            : new HttpError('disk', `Can't write ${part}`, { cause: out.errored });
        await reader.cancel().catch(() => undefined);
      }
    }
    out.end();
    try {
      await written;
    } catch (error) {
      failure ??= new HttpError('disk', `Can't write ${part}`, { cause: error });
    }
    try {
      if (failure !== null) {
        if (failure instanceof HttpError) throw failure;
        if (signal?.aborted === true)
          throw new HttpError('cancelled', 'Stopped', { cause: failure });
        throw new HttpError('offline', `The download from ${host(url)} broke off`, {
          cause: failure,
        });
      }
      if (size !== undefined && received !== size) {
        throw new HttpError('damaged', `${url} arrived with ${received} bytes, not ${size}`);
      }
      const actual = digest.digest('hex');
      if (actual !== hash.hex.toLowerCase()) {
        throw new HttpError('damaged', `${url} arrived damaged (its ${hash.algorithm} is wrong)`);
      }
      try {
        await rename(part, file);
      } catch (error) {
        throw new HttpError('disk', `Can't put ${file} in place`, { cause: error });
      }
    } catch (error) {
      // What arrived before a broken-off answer is kept for the next try; anything else starts again.
      const keep = error instanceof HttpError && error.problem === 'offline' && ranges.ok;
      if (!keep) await rm(part, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  return {
    async getText(url, options) {
      return new TextDecoder().decode(await getBytes(url, options));
    },
    async postForm(url, fields, options = {}) {
      const response = await open(url, {
        accept: 'application/json',
        form: new URLSearchParams(fields).toString(),
      });
      const bytes = await readLimited(response, options.maxBytes ?? 64 * 1024, url, stallMs);
      return new TextDecoder().decode(bytes);
    },
    getBytes,
    getTextIfChanged,
    async download(url, file, options) {
      const part = `${file}.part`;
      // A part left from an earlier run isn't trusted: this download starts from nothing.
      await rm(part, { force: true }).catch(() => undefined);
      const ranges = { ok: true };
      // A try that adds to the part doesn't count against `attempts`: a slow connection that breaks off now and
      // then still gets there. The cap keeps a server that never finishes from being asked forever.
      let failed = 0;
      let longest = 0;
      for (let tries = 1; ; tries++) {
        try {
          await downloadOnce(url, file, part, options, ranges);
          return;
        } catch (error) {
          const have = await fileBytes(part);
          const progressed = have > longest;
          if (progressed) longest = have;
          else failed++;
          if (!worthRetrying(error, true) || failed >= attempts || tries >= attempts * 4) {
            await rm(part, { force: true }).catch(() => undefined);
            throw error;
          }
          await wait(backoffMs(failed + 1), options.signal);
        }
      }
    },
  };
}

/** A network failure or a server error is worth another try; for a download, a damaged file is too. */
function worthRetrying(error: unknown, download: boolean): boolean {
  if (!(error instanceof HttpError)) return false;
  switch (error.problem) {
    case 'offline':
      return true;
    case 'damaged':
      return download;
    case 'status':
      return (error.status ?? 0) >= 500;
    default:
      return false;
  }
}

/** "bytes 100-999/1000": where the range starts, and the file's whole size when known. */
export function parseContentRange(
  value: string | null,
): { start: number; total: number | null } | null {
  const match = /^bytes\s+(\d+)-(\d+)\/(\d+|\*)$/i.exec(value?.trim() ?? '');
  if (match === null) return null;
  const start = Number(match[1]);
  const total = match[3] === '*' ? null : Number(match[3]);
  return Number.isSafeInteger(start) ? { start, total } : null;
}

/** A file's size, or 0 when it isn't there. */
async function fileBytes(path: string): Promise<number> {
  return (await stat(path).catch(() => null))?.size ?? 0;
}

async function hashFile(path: string, digest: Hash): Promise<void> {
  for await (const chunk of createReadStream(path)) digest.update(chunk as Buffer);
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new HttpError('cancelled', 'Stopped'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new HttpError('cancelled', 'Stopped'));
      },
      { once: true },
    );
  });
}

/** The next piece of an answer. Fails when nothing arrives for `stallMs`. */
async function nextPiece(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  stallMs: number,
  url: string,
): ReturnType<ReadableStreamDefaultReader<Uint8Array>['read']> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stalled = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new HttpError('offline', `${host(url)} stopped sending`));
    }, stallMs);
  });
  try {
    return await Promise.race([reader.read(), stalled]);
  } finally {
    clearTimeout(timer);
  }
}

async function readLimited(
  response: Response,
  maxBytes: number,
  url: string,
  stallMs: number,
): Promise<Uint8Array> {
  if (response.body === null) return new Uint8Array(0);
  const reader = (response.body as ReadableStream<Uint8Array>).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await nextPiece(reader, stallMs, url);
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        throw new HttpError('too-big', `${url} is larger than ${maxBytes} bytes`);
      }
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    if (error instanceof HttpError) throw error;
    throw new HttpError('offline', `The answer from ${host(url)} broke off`, { cause: error });
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return all;
}
