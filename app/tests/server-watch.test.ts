import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempFolder } from './helpers.ts';
import { noticeHandlers, type AppTray } from '../src/core/service/notices.ts';
import { createServerWatch, step, type Watched } from '../src/core/server/watch.ts';
import { SettingsStore } from '../src/core/settings.ts';
import { en } from '../src/renderer/texts/en.ts';
import { es } from '../src/renderer/texts/es.ts';
import { noticeText } from '../src/renderer/texts/notice.ts';
import type { ServerNotice, ServerStatus } from '../src/shared/types.ts';

const ADDRESS = 'play.example.com';

function online(
  players: string[],
  changes: Partial<Extract<ServerStatus, { state: 'online' }>> = {},
) {
  return {
    state: 'online',
    address: ADDRESS,
    playersOnline: players.length,
    playersMax: 20,
    players,
    motd: '',
    icon: null,
    pack: null,
    restartAt: null,
    maintenance: false,
    day: null,
    milestones: null,
    ...changes,
  } satisfies ServerStatus;
}

const offline: ServerStatus = { state: 'offline', address: ADDRESS, problem: 'no-answer' };

/** The notices of a row of looks, one after another. */
function notices(looks: readonly ServerStatus[]): (ServerNotice | null)[] {
  let seen: Watched | null = null;
  return looks.map((status) => {
    const { now, notice } = step(seen, status);
    seen = now;
    return notice;
  });
}

describe('what a look at the server is worth telling', () => {
  it('names who joined since the look before, and says nothing at the first look or when a player leaves', () => {
    expect(
      notices([
        online(['Alder']),
        online(['Alder', 'Birch']),
        online(['Birch']),
        online(['Birch']),
      ]),
    ).toEqual([
      null,
      { kind: 'joined', address: ADDRESS, playersOnline: 2, names: ['Birch'], others: 0 },
      null,
      null,
    ]);
  });

  it('names three players and counts the rest', () => {
    const [, notice] = notices([online([]), online(['Alder', 'Birch', 'Cedar', 'Dogwood', 'Elm'])]);
    expect(notice).toEqual({
      kind: 'joined',
      address: ADDRESS,
      playersOnline: 5,
      names: ['Alder', 'Birch', 'Cedar'],
      others: 2,
    });
  });

  it('counts the players where the server shares only some names, or lines that are no names', () => {
    const some = (count: number) => online(['Alder', 'Birch'], { playersOnline: count });
    expect(notices([some(14), some(16), some(15)])).toEqual([
      null,
      { kind: 'joined', address: ADDRESS, playersOnline: 16, names: [], others: 2 },
      null,
    ]);
    const lines = (count: number) =>
      online(['Welcome to the server!', 'Season 3'], { playersOnline: count });
    expect(notices([lines(2), online(['Alder', 'Birch', '.Cedar'])])).toEqual([
      null,
      { kind: 'joined', address: ADDRESS, playersOnline: 3, names: [], others: 1 },
    ]);
  });

  it('tells that the server is back after two looks without an answer, not after one', () => {
    const two = online(['Alder', 'Birch']);
    expect(notices([two, offline, two])).toEqual([null, null, null]);
    expect(notices([two, offline, offline, two])).toEqual([
      null,
      null,
      null,
      { kind: 'back', address: ADDRESS, playersOnline: 2 },
    ]);
    // A server that was down when the app started.
    expect(notices([offline, offline, online([])]).at(-1)).toEqual({
      kind: 'back',
      address: ADDRESS,
      playersOnline: 0,
    });
    // Maintenance keeps players out like a server that is down.
    const closed = online([], { maintenance: true });
    expect(notices([two, closed, closed, two]).at(-1)?.kind).toBe('back');
  });

  it('starts anew at another address, and forgets without one', () => {
    const elsewhere = online(['Alder', 'Birch'], { address: 'other.example.com' });
    expect(notices([online(['Alder']), elsewhere, { state: 'no-address' }, elsewhere])).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});

const quiet = { info: vi.fn(), warn: vi.fn() };

describe('the watch of the server', () => {
  it('tells a notice, except while the game runs on this computer', async () => {
    const looks = [online([]), online(['Alder']), online(['Alder', 'Birch']), online(['Alder'])];
    let playing = false;
    const told: ServerNotice[] = [];
    const watch = createServerWatch({
      check: () => Promise.resolve(looks.shift() ?? offline),
      address: () => ADDRESS,
      playing: () => Promise.resolve(playing),
      tell: (notice) => told.push(notice),
      log: quiet,
    });
    await watch.look();
    await watch.look();
    expect(told.map((n) => n.kind)).toEqual(['joined']);
    playing = true;
    await watch.look();
    expect(told).toHaveLength(1);
  });

  it('looks while it is on, and forgets what it saw when it goes off', async () => {
    vi.useFakeTimers();
    try {
      const told: ServerNotice[] = [];
      let players = ['Alder'];
      const check = vi.fn(() => Promise.resolve<ServerStatus>(online(players)));
      const watch = createServerWatch({
        check,
        address: () => ADDRESS,
        playing: () => Promise.resolve(false),
        tell: (notice) => told.push(notice),
        log: quiet,
        everyMs: 1000,
      });
      watch.set(true);
      await vi.advanceTimersByTimeAsync(0);
      expect(check).toHaveBeenCalledTimes(1);
      players = ['Alder', 'Birch'];
      await vi.advanceTimersByTimeAsync(1000);
      expect(told).toHaveLength(1);
      watch.set(false);
      await vi.advanceTimersByTimeAsync(5000);
      expect(check).toHaveBeenCalledTimes(2);
      // On again, the first look tells nothing.
      players = ['Alder', 'Birch', 'Cedar'];
      watch.set(true);
      await vi.advanceTimersByTimeAsync(0);
      expect(told).toHaveLength(1);
      watch.set(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('the requests of the server notices', () => {
  async function setup(on: boolean) {
    const settings = await SettingsStore.open(join(await tempFolder(), 'settings.json'));
    await settings.update({ serverAddress: ADDRESS, serverNotices: on });
    const tray = { keep: vi.fn(), label: vi.fn(), notify: vi.fn() } satisfies AppTray;
    const quit: (() => void)[] = [];
    const handlers = noticeHandlers({
      settings,
      check: () => Promise.resolve(online([])),
      playing: () => Promise.resolve(false),
      emit: vi.fn(),
      log: quiet,
      tray,
      onQuit: (step) => quit.push(step),
    });
    return { settings, tray, handlers, quit };
  }

  it('the setting is off at first, and on it keeps the app open and is saved', async () => {
    const fresh = await SettingsStore.open(join(await tempFolder(), 'settings.json'));
    expect(fresh.current.serverNotices).toBe(false);

    const { settings, tray, handlers, quit } = await setup(false);
    expect(tray.keep).toHaveBeenLastCalledWith(false);
    const saved = await handlers['settings:set-server-notices'](true);
    expect(saved.serverNotices).toBe(true);
    expect(settings.current.serverNotices).toBe(true);
    expect(tray.keep).toHaveBeenLastCalledWith(true);
    await expect(handlers['settings:set-server-notices']('yes' as never)).rejects.toThrow();
    for (const step of quit) step();
  });

  it('the tray menu takes its texts from the screens', async () => {
    const { tray, handlers } = await setup(false);
    await handlers['tray:set-labels']({ open: 'Abrir CosmioCraft', quit: 'Salir' });
    expect(tray.label).toHaveBeenCalledWith({ open: 'Abrir CosmioCraft', quit: 'Salir' });
    expect(() => handlers['tray:set-labels']({ open: '', quit: 'Salir' })).toThrow();
    expect(() => handlers['tray:set-labels'](null as never)).toThrow();
  });

  it('a notice is shown only with the setting on, and only as one line of text', async () => {
    const text = {
      title: 'Alder Joined the Server',
      body: '2 players are online at play.example.com.',
    };
    const off = await setup(false);
    await off.handlers['notice:show'](text);
    expect(off.tray.notify).not.toHaveBeenCalled();

    const { tray, handlers, quit } = await setup(true);
    await handlers['notice:show'](text);
    expect(tray.notify).toHaveBeenCalledWith(text);
    expect(() => handlers['notice:show']({ title: 'A\nB', body: 'C' })).toThrow();
    expect(() => handlers['notice:show']({ title: 'A', body: 'x'.repeat(400) })).toThrow();
    for (const step of quit) step();
  });
});

describe("a notice's words", () => {
  const joined = (names: string[], others: number, playersOnline: number): ServerNotice => ({
    kind: 'joined',
    address: ADDRESS,
    playersOnline,
    names,
    others,
  });

  it('in English', () => {
    expect(noticeText(en, { kind: 'back', address: ADDRESS, playersOnline: 0 })).toEqual({
      title: 'The Server Is Online',
      body: 'play.example.com answers again. Nobody is online yet.',
    });
    expect(noticeText(en, { kind: 'back', address: ADDRESS, playersOnline: 2 }).body).toBe(
      'play.example.com answers again. 2 players are online.',
    );
    expect(noticeText(en, joined(['Alder'], 0, 1))).toEqual({
      title: 'Alder Joined the Server',
      body: '1 player is online at play.example.com.',
    });
    expect(noticeText(en, joined(['Alder', 'Birch'], 0, 4)).title).toBe(
      'Alder and Birch Joined the Server',
    );
    expect(noticeText(en, joined(['Alder', 'Birch', 'Cedar'], 0, 4)).title).toBe(
      'Alder, Birch and Cedar Joined the Server',
    );
    expect(noticeText(en, joined(['Alder', 'Birch', 'Cedar'], 2, 6)).title).toBe(
      'Alder, Birch, Cedar and 2 More Joined the Server',
    );
    expect(noticeText(en, joined([], 1, 13)).title).toBe('A Player Joined the Server');
    expect(noticeText(en, joined([], 3, 15)).title).toBe('3 Players Joined the Server');
  });

  it('in Spanish', () => {
    expect(noticeText(es, { kind: 'back', address: ADDRESS, playersOnline: 1 })).toEqual({
      title: 'El servidor está en línea',
      body: 'play.example.com responde de nuevo. Hay 1 jugador en línea.',
    });
    expect(noticeText(es, joined(['Alder'], 0, 3))).toEqual({
      title: 'Alder entró al servidor',
      body: 'Hay 3 jugadores en línea en play.example.com.',
    });
    expect(noticeText(es, joined(['Alder', 'Birch'], 0, 4)).title).toBe(
      'Alder y Birch entraron al servidor',
    );
    expect(noticeText(es, joined(['Alder', 'Birch', 'Cedar'], 2, 6)).title).toBe(
      'Alder, Birch, Cedar y 2 más entraron al servidor',
    );
    expect(noticeText(es, joined([], 1, 13)).title).toBe('Entró un jugador al servidor');
    expect(noticeText(es, joined([], 3, 15)).title).toBe('Entraron 3 jugadores al servidor');
  });
});
