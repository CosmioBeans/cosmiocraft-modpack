// Web requests. The app talks only to the sites below, only over HTTPS, and sends nothing about the player:
// its User-Agent names the program and its version, nothing more.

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

export type HttpProblem = 'not-allowed' | 'offline' | 'status' | 'too-big';

export class HttpError extends Error {
  readonly problem: HttpProblem;

  constructor(problem: HttpProblem, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'HttpError';
    this.problem = problem;
  }
}

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export interface Http {
  getText(url: string, options?: { accept?: string; maxBytes?: number }): Promise<string>;
}

export interface HttpOptions {
  userAgent: string;
  /** Electron's net.fetch in the app, so the computer's proxy settings apply; a stand-in in tests. */
  fetch: FetchLike;
  timeoutMs?: number;
}

export function isAllowedUrl(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const u = new URL(url);
  return u.protocol === 'https:' && u.port === '' && ALLOWED_HOSTS.has(u.hostname);
}

export function createHttp({ userAgent, fetch, timeoutMs = 20_000 }: HttpOptions): Http {
  return {
    async getText(url, { accept, maxBytes = 4 * 1024 * 1024 } = {}) {
      if (!isAllowedUrl(url)) throw new HttpError('not-allowed', `Not a site the app uses: ${url}`);
      const headers: Record<string, string> = { 'User-Agent': userAgent };
      if (accept !== undefined) headers.Accept = accept;
      let response: Response;
      try {
        response = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
      } catch (error) {
        throw new HttpError('offline', `No answer from ${new URL(url).hostname}`, { cause: error });
      }
      if (!response.ok) {
        throw new HttpError('status', `${new URL(url).hostname} answered ${response.status}`);
      }
      return await readLimited(response, maxBytes, url);
    },
  };
}

async function readLimited(response: Response, maxBytes: number, url: string): Promise<string> {
  if (response.body === null) return '';
  const reader = (response.body as ReadableStream<Uint8Array>).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new HttpError('too-big', `${url} is larger than ${maxBytes} bytes`);
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError('offline', `The answer from ${new URL(url).hostname} broke off`, {
      cause: error,
    });
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(all);
}
