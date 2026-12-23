// `npm run pages`: the app's screens in a browser, on a made-up computer, without Electron and without the
// player's own folders. The screens are served by Vite as in `npm run dev`; their requests go to the real core
// (src/core/service.ts), which runs on a home folder in the system's temporary folder with a web of made-up pack
// releases (scripts/pages/computer.ts). Each named state (scripts/pages/states.ts) has a computer of its own, made
// when a page first asks for it: /sample/ lists them. Everything is removed when the server stops.
import { readFileSync, rmSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Plugin } from 'vite';
import { createComputer, loadSamplePacks, type Computer } from './pages/computer.ts';
import { findState, STATES } from './pages/states.ts';
import { appRoot, rendererConfig } from './targets.ts';
import { isChannel } from '../src/shared/ipc.ts';
import { LANGUAGES } from '../src/shared/types.ts';

/** Beside `npm run dev`'s 5173; the next free port when it is taken. */
const PORT = 5273;
/** The two languages the app's texts are written in; the others show English where they lack a text. */
const SHOWN_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español' },
] as const;

const { version: appVersion } = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8')) as {
  version: string;
};
const packs = await loadSamplePacks(appVersion);

/** The scratch folders' name in the system's temporary folder, and the file that says whose a folder is. */
const SCRATCH = 'cosmiocraft-pages-';
const OWNER = 'server.pid';

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // A process that may not be asked about is there all the same.
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** A server that was ended from outside couldn't remove its folder: the next one does. */
async function removeLeftFolders(): Promise<void> {
  for (const name of await readdir(tmpdir())) {
    if (!name.startsWith(SCRATCH)) continue;
    const folder = join(tmpdir(), name);
    const owner = Number(await readFile(join(folder, OWNER), 'utf8').catch(() => ''));
    if (Number.isInteger(owner) && owner > 0 && isRunning(owner)) continue;
    await rm(folder, { recursive: true, force: true }).catch(() => undefined);
  }
}

await removeLeftFolders();
const root = await mkdtemp(join(tmpdir(), SCRATCH));
await writeFile(join(root, OWNER), String(process.pid));
process.on('exit', () => {
  rmSync(root, { recursive: true, force: true });
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => process.exit(0));

/** The computers made so far, by state and language. */
const computers = new Map<string, Promise<Computer>>();

function keyOf(state: string, lang: string): string {
  return `${state}|${LANGUAGES.find((language) => language === lang) ?? ''}`;
}

function computerFor(stateName: string, lang: string): Promise<Computer> {
  const state = findState(stateName);
  if (state === null) return Promise.reject(new Error(`No state ${JSON.stringify(stateName)}`));
  const key = keyOf(state.name, lang);
  let made = computers.get(key);
  if (made === undefined) {
    made = (async () => {
      const home = await mkdtemp(join(root, `${state.name}-`));
      const computer = await createComputer(home, packs, {
        appVersion,
        language: LANGUAGES.find((language) => language === lang) ?? null,
      });
      await state.make(computer);
      return computer;
    })();
    computers.set(key, made);
    made.catch(() => computers.delete(key));
  }
  return made;
}

/**
 * Only the sample's own pages may ask: a request names this server as its host, and comes from it when the
 * browser says where it comes from. Another site open in the same browser gets nothing.
 */
function fromOwnPage(request: IncomingMessage): boolean {
  const host = request.headers.host ?? '';
  if (!/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(host)) return false;
  const { origin } = request.headers;
  return origin === undefined || origin === `http://${host}`;
}

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > 1024 * 1024) throw new Error('The request is too big');
    chunks.push(chunk as Buffer);
  }
  const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (typeof value !== 'object' || value === null) throw new Error('Not a request');
  return value as Record<string, unknown>;
}

/** A request of src/shared/ipc.ts, answered by the core of the computer the page names. */
async function answerRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
  if (
    request.method !== 'POST' ||
    !fromOwnPage(request) ||
    request.headers['content-type'] !== 'application/json'
  ) {
    send(response, 403, { error: "Only the sample's own pages may ask" });
    return;
  }
  try {
    const { state, lang, channel, args } = await readJson(request);
    if (!isChannel(channel) || !Array.isArray(args)) throw new Error('Not a request');
    const computer = await computerFor(String(state), String(lang));
    const handler = computer.handlers[channel] as (...given: unknown[]) => Promise<unknown>;
    send(response, 200, { result: await handler(...(args as unknown[])) });
  } catch (error) {
    send(response, 500, { error: error instanceof Error ? error.message : String(error) });
  }
}

/** What the core tells the screens without being asked, as server-sent events. */
function sendEvents(request: IncomingMessage, response: ServerResponse): void {
  const asked = new URL(request.url ?? '/', 'http://localhost').searchParams;
  if (!fromOwnPage(request)) {
    send(response, 403, { error: "Only the sample's own pages may listen" });
    return;
  }
  response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
  response.write(':\n\n');
  let stop = () => undefined as unknown;
  request.on('close', () => stop());
  computerFor(asked.get('state') ?? '', asked.get('lang') ?? '').then(
    (computer) => {
      stop = computer.listen((event, payload) => {
        response.write(`data: ${JSON.stringify({ event, payload })}\n\n`);
      });
      if (request.destroyed) stop();
    },
    () => response.end(),
  );
}

/** Forgets a state's computer, so the next page that asks gets it as it was at first. */
function startOver(request: IncomingMessage, response: ServerResponse): void {
  const asked = new URL(request.url ?? '/', 'http://localhost').searchParams;
  if (request.method !== 'POST' || !fromOwnPage(request)) {
    send(response, 403, { error: "Only the sample's own pages may ask" });
    return;
  }
  for (const { code } of SHOWN_LANGUAGES) computers.delete(keyOf(asked.get('state') ?? '', code));
  computers.delete(keyOf(asked.get('state') ?? '', ''));
  response.writeHead(303, { location: '/sample/' });
  response.end();
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${String(c.charCodeAt(0))};`);

/** The list of states, drawn with the app's own tokens and panel. */
function listPage(): string {
  const rows = STATES.map(
    (state) => `
        <tr>
          <th scope="row">${escape(state.name)}</th>
          <td>${escape(state.shows)}</td>
          <td class="actions">
            ${SHOWN_LANGUAGES.map(
              ({ code, name }) =>
                `<a class="button" href="/?state=${state.name}&amp;lang=${code}" lang="${code}">${name}</a>`,
            ).join('\n            ')}
            <form method="post" action="/sample/start-over?state=${state.name}">
              <button class="button" type="submit">Start over</button>
            </form>
          </td>
        </tr>`,
  ).join('');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Sample pages - CosmioCraft</title>
    <script type="module" src="/design/fonts.ts"></script>
    <link rel="stylesheet" href="/design/tokens.css" />
    <link rel="stylesheet" href="/design/base.css" />
    <link rel="stylesheet" href="/design/panel.css" />
    <link rel="stylesheet" href="/design/controls.css" />
    <style>
      main { max-width: 1100px; margin: 0 auto; padding: 40px 32px; }
      h1 { font-family: var(--font-display); font-size: var(--size-heading); font-weight: 400; }
      main > p { max-width: 76ch; margin: 12px 0 24px; color: var(--text-2); }
      table { width: 100%; border-collapse: collapse; }
      th, td { padding: 12px 16px; border-top: 1px solid var(--line); text-align: left; vertical-align: top; }
      tr:first-child > * { border-top: 0; }
      th { font-family: var(--font-mono); font-size: var(--size-detail); font-weight: 400; white-space: nowrap; }
      td { color: var(--text-2); font-size: var(--size-detail); }
      .actions { display: flex; gap: 8px; white-space: nowrap; }
      .actions .button { text-decoration: none; }
    </style>
  </head>
  <body>
    <main>
      <h1>Sample pages</h1>
      <p>
        The app ${escape(appVersion)} on a made-up computer: the real core on a scratch folder, with made-up pack
        releases from ${escape(packs.from)}. What a page changes stays in its state until Start over, and all of
        it is removed when the server stops. The app's window opens at 1240 by 820 and is 860 by 600 at its smallest.
      </p>
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">States</h2>
          <span class="panel-count">${String(STATES.length)}</span>
        </div>
        <div class="panel-body">
          <table>${rows}
          </table>
        </div>
      </section>
    </main>
  </body>
</html>
`;
}

/** Adds the sample's requests and its stand-in for the preload to the screens' development server. */
const samplePages: Plugin = {
  name: 'cosmiocraft-sample-pages',
  configureServer(server) {
    server.middlewares.use('/sample/request', (request, response) => {
      void answerRequest(request, response);
    });
    server.middlewares.use('/sample/events', sendEvents);
    server.middlewares.use('/sample/start-over', startOver);
    server.middlewares.use((request, response, next) => {
      const url = new URL(request.url ?? '/', 'http://localhost');
      const bare = url.pathname === '/' || url.pathname === '/index.html';
      // The app's page needs a state; without one, and at /sample/, the list of states.
      if (
        url.pathname === '/sample' ||
        (bare && findState(url.searchParams.get('state') ?? '') === null)
      ) {
        response.writeHead(302, { location: '/sample/' });
        response.end();
      } else if (url.pathname === '/sample/') {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end(listPage());
      } else {
        next();
      }
    });
  },
  // Before the screens' own script, as the preload runs before the page.
  transformIndexHtml: () => [
    {
      tag: 'script',
      attrs: {
        type: 'module',
        src: `/@fs/${join(appRoot, 'scripts', 'pages', 'window.ts').replaceAll('\\', '/')}`,
      },
      injectTo: 'head-prepend',
    },
  ],
};

const server = await createServer({
  configFile: rendererConfig,
  mode: 'development',
  plugins: [samplePages],
  server: { host: '127.0.0.1', port: PORT, fs: { allow: [appRoot] } },
});
await server.listen();
const address = server.resolvedUrls?.local[0];
if (address === undefined) throw new Error('The development server has no local address.');
console.warn(`Sample pages: ${address}sample/ (pack data from ${packs.from})`);
