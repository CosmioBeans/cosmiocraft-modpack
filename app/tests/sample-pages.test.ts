// The made-up computer of `npm run pages` (scripts/pages/): each named state is built on the real core and answers
// every page's first request, so the sample can't fall behind the app without a test saying so. The states are
// tried with the small sample release, which is the same on every computer; the repository's own pack is read
// where dist/ holds a release zip.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  CURRENT,
  OLDER,
  createComputer,
  loadSamplePacks,
  type Computer,
  type SamplePacks,
} from '../scripts/pages/computer.ts';
import { STATES, findState } from '../scripts/pages/states.ts';
import { CHANNELS, type Channel } from '../src/shared/ipc.ts';

const DIST = join(import.meta.dirname, '..', '..', 'dist');
const hasReleaseZip =
  existsSync(DIST) && readdirSync(DIST).some((name) => /^CosmioCraft-.*\.zip$/.test(name));

let packs: SamplePacks;

beforeAll(async () => {
  packs = await loadSamplePacks('99.0.0', true);
});

async function made(name: string): Promise<Computer> {
  const state = findState(name);
  if (state === null) throw new Error(`No state ${name}`);
  const computer = await createComputer(await tempFolder(), packs, {
    appVersion: '99.0.0',
    language: null,
  });
  await state.make(computer);
  return computer;
}

/** What each page asks for when it opens: requests that take nothing and change nothing. */
const FIRST_REQUESTS = [
  'app:info',
  'settings:get',
  'pack:status',
  'server:status',
  'task:current',
  'app-update:get',
  'shots:list',
  'extras:get',
  'graphics:get',
  'memory:get',
  'keys:get',
  'performance:get',
  'sessions:list',
  'live:read',
  'help:get',
  'voice:get',
  'uninstall:info',
  'setup:launchers',
] as const satisfies readonly Channel[];

describe('the sample pages', () => {
  it('have the two pack versions, with a file for every address they pin', () => {
    expect([...packs.versions.keys()].sort()).toEqual([OLDER, CURRENT]);
    for (const [version, data] of packs.versions) {
      expect(data.release.version).toBe(version);
      const pinned = data.mods.mods.filter((mod) => mod.url !== '');
      expect(pinned.length).toBeGreaterThan(0);
      for (const mod of pinned) expect(packs.files.has(mod.url), mod.slug).toBe(true);
    }
  });

  it.runIf(hasReleaseZip)(
    "install the repository's own pack from dist/",
    async () => {
      const own = await loadSamplePacks('99.0.0');
      expect(own.from).toMatch(/^dist\//);
      const computer = await createComputer(await tempFolder(), own, {
        appVersion: '99.0.0',
        language: null,
      });
      await computer.install(OLDER);
      await computer.install(CURRENT);
      expect(await computer.handlers['files:check']()).toMatchObject({
        ok: true,
        value: { missing: [], changed: [], extra: [], neoForge: null },
      });
      expect(await computer.handlers['guide:get']('en')).toMatchObject({ state: 'ready' });
      // Two installs of every file of the real pack take about five seconds, which is the usual limit of a test.
    },
    30_000,
  );

  it.each(STATES.map((state) => state.name))('%s answers every page', async (name) => {
    const { handlers } = await made(name);
    expect(FIRST_REQUESTS.every((channel) => CHANNELS.includes(channel))).toBe(true);
    for (const channel of FIRST_REQUESTS) {
      // An answer that can't be sent as JSON would never reach the browser.
      const answer: unknown = await handlers[channel]();
      expect(() => JSON.stringify(answer), channel).not.toThrow();
    }
  });

  it('start with nothing installed, and install as the screens do', async () => {
    const computer = await made('first-start');
    const { handlers } = computer;
    expect((await handlers['pack:status']()).state).toBe('not-installed');
    expect(await handlers['setup:launchers']()).toMatchObject({ official: true });
    computer.world.fileDelayMs = 0;

    const preview = await handlers['install:prepare']({
      kind: 'install',
      launcher: 'official',
      gameDir: null,
      extras: [],
    });
    expect(preview).toMatchObject({ ok: true, value: { version: CURRENT, problems: [] } });
    const done = await handlers['install:run']({ extras: [] });
    // Every file has the checksum its release pins, and NeoForge is where the launcher looks for it.
    expect(done).toMatchObject({
      ok: true,
      value: { check: { missing: [], changed: [], disabled: [], extra: [], neoForge: null } },
    });
    expect(await handlers['pack:status']()).toMatchObject({
      state: 'ready',
      installed: { version: CURRENT },
    });
  });

  it('show each state as it is named', async () => {
    const upToDate = await made('up-to-date');
    expect(await upToDate.handlers['pack:status']()).toMatchObject({
      state: 'ready',
      installed: { version: CURRENT },
      latest: { version: CURRENT },
    });
    expect(await upToDate.handlers['files:check']()).toMatchObject({
      ok: true,
      value: { missing: [], changed: [], extra: [], neoForge: null },
    });
    expect(await upToDate.handlers['server:status']()).toMatchObject({ state: 'online' });
    expect((await upToDate.handlers['help:get']()).lastGame).toMatchObject({ state: 'normal' });
    const sessions = await upToDate.handlers['sessions:list']();
    expect(sessions).toMatchObject({
      state: 'ready',
      versions: [
        { version: CURRENT, starts: { count: 9 } },
        { version: OLDER, starts: { count: 6 } },
      ],
    });
    expect(await upToDate.handlers['shots:list']()).toMatchObject({ state: 'ready' });

    const update = await made('update-available');
    expect(await update.handlers['pack:status']()).toMatchObject({
      state: 'update',
      installed: { version: OLDER },
      latest: { version: CURRENT },
    });
    expect(await update.handlers['pack:changes'](CURRENT)).toMatchObject({
      from: OLDER,
      to: CURRENT,
    });

    const offline = await made('offline');
    expect(await offline.handlers['pack:status']()).toMatchObject({
      state: 'ready',
      latestProblem: 'offline',
    });
    expect(await offline.handlers['server:status']()).toMatchObject({ state: 'offline' });

    const crashed = await made('crashed');
    const help = await crashed.handlers['help:get']();
    expect(help.lastGame).toMatchObject({ state: 'crashed', cause: { code: 'out-of-memory' } });
    expect(help.stoppedAt).toMatchObject({ phase: 'in-world', where: 'CosmioCraft' });

    const empty = await made('empty');
    expect(await empty.handlers['server:status']()).toEqual({ state: 'no-address' });
    expect(await empty.handlers['sessions:list']()).toMatchObject({ sessions: [], versions: [] });

    const long = await made('long-lists');
    const shots = await long.handlers['shots:list']();
    expect(shots.state === 'ready' ? shots.shots.length : 0).toBe(150);
    expect(await long.handlers['server:status']()).toMatchObject({ playersOnline: 60 });
  });
});
