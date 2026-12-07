// Web requests. The app talks only to the sites below, only over HTTPS, and sends nothing about the player:
// its User-Agent names the program and its version, nothing more. In the app, the main process also refuses every
// request to another site, which covers each step of a redirect (src/main/security.ts).

import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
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
  'api.adoptium.net',
]);

export type HttpProblem =
  'not-allowed' | 'offline' | 'status' | 'too-big' | 'damaged' | 'cancelled' | 'disk';

export class HttpError extends Error {
  readonly problem: HttpProblem;
  /** The HTTP status, when the problem is 'status'. */
  readonly status: number | null;

  constructor(problem: HttpProblem, message: string, options?: ErrorOptions & { status?: number }) {
    super(message, options);
    this.name = 'HttpError';
    this.problem = problem;
    this.status = options?.status ?? null;
  }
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

export interface Http {
  getText(url: string, options?: { accept?: string; maxBytes?: number }): Promise<string>;
  getBytes(url: string, options?: { accept?: string; maxBytes?: number }): Promise<Uint8Array>;
  /**
   * Downloads to `${file}.part`, checks size and checksum, and only then moves it to `file`. A broken-off download
   * is tried again; a file that arrives damaged is never kept.
   */
  download(url: string, file: string, options: DownloadOptions): Promise<void>;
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
}: HttpOptions): Http {
  /** One request. The fetch follows redirects; where the answer finally came from is checked too. */
  async function open(url: string, accept: string | undefined, signal?: AbortSignal) {
    if (!isAllowedUrl(url)) throw new HttpError('not-allowed', `Not a site the app uses: ${url}`);
    const headers: Record<string, string> = { 'User-Agent': userAgent };
    if (accept !== undefined) headers.Accept = accept;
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
    if (!response.ok) {
      await response.body?.cancel();
      throw new HttpError('status', `${host(url)} answered ${response.status}`, {
        status: response.status,
      });
    }
    return response;
  }

  async function getBytes(
    url: string,
    { accept, maxBytes = 4 * 1024 * 1024 }: { accept?: string; maxBytes?: number } = {},
  ): Promise<Uint8Array> {
    const response = await open(url, accept);
    return await readLimited(response, maxBytes, url, stallMs);
  }

  async function downloadOnce(url: string, file: string, options: DownloadOptions): Promise<void> {
    const { hash, size, onProgress, signal } = options;
    const maxBytes = options.maxBytes ?? size ?? 512 * 1024 * 1024;
    const part = `${file}.part`;
    const response = await open(url, undefined, signal);
    const header = Number(response.headers.get('content-length'));
    const total = size ?? (Number.isFinite(header) && header > 0 ? header : null);
    if (total !== null && total > maxBytes) {
      await response.body?.cancel();
      throw new HttpError('too-big', `${url} is larger than ${maxBytes} bytes`);
    }
    try {
      await mkdir(dirname(file), { recursive: true });
    } catch (error) {
      await response.body?.cancel();
      throw new HttpError('disk', `Can't make the folder for ${file}`, { cause: error });
    }
    const digest = createHash(hash.algorithm);
    const out = createWriteStream(part);
    const written = new Promise<void>((resolve, reject) => {
      out.on('finish', resolve);
      out.on('error', reject);
    });
    let received = 0;
    let failure: unknown = null;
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
          if (!out.write(value)) {
            await new Promise<void>((resolve) => out.once('drain', resolve));
          }
          onProgress?.(received, total);
        }
      } catch (error) {
        failure = error;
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
      await rm(part, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  return {
    async getText(url, options) {
      return new TextDecoder().decode(await getBytes(url, options));
    },
    getBytes,
    async download(url, file, options) {
      for (let attempt = 1; ; attempt++) {
        try {
          await downloadOnce(url, file, options);
          return;
        } catch (error) {
          const again =
            error instanceof HttpError &&
            (error.problem === 'offline' ||
              error.problem === 'damaged' ||
              (error.problem === 'status' && (error.status ?? 0) >= 500));
          if (!again || attempt >= attempts) throw error;
          await wait(backoffMs(attempt + 1), options.signal);
        }
      }
    },
  };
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
