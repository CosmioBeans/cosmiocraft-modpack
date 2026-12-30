// When the app can't tell whether Minecraft is running, a change waits for the player's word; the server list waits
// for the game to close.
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { defaultMinecraftDir, userDirs } from '../src/core/game/folders.ts';
import { PROFILES_FILE } from '../src/core/game/profiles.ts';
import type { SystemProbe } from '../src/core/game/running.ts';
import { SERVERS_FILE } from '../src/core/game/server-list.ts';
import { CLOSED_CONFIRMATION_MS, createGameAccess } from '../src/core/service/game.ts';
import type { PackDataAccess } from '../src/core/service/pack-data.ts';
import { SettingsStore } from '../src/core/settings.ts';

const quiet = { info: () => undefined, warn: () => undefined };
const noData: PackDataAccess = { forVersion: () => Promise.resolve(null) };

interface MacState {
  /** What lsof answers: 'fails' (the app can't tell), 'running', or 'closed'. */
  lsof: 'fails' | 'running' | 'closed';
  /** SKlauncher is open. */
  launcher: boolean;
}

/** A Mac that answers as told. */
function macProbe(state: MacState): SystemProbe {
  return {
    run: (file) => {
      if (file === '/bin/ps') {
        const stdout = state.launcher
          ? '500 /Applications/SKlauncher.app/Contents/MacOS/SKlauncher'
          : '';
        return Promise.resolve({ code: 0, stdout });
      }
      if (state.lsof === 'fails') return Promise.reject(new Error(`${file} is not here`));
      const stdout = state.lsof === 'running' ? 'p4242\ncjava\n' : '';
      return Promise.resolve({ code: state.lsof === 'running' ? 0 : 1, stdout });
    },
    proc: {
      readdir: () => Promise.reject(new Error('none')),
      readlink: () => Promise.reject(new Error('none')),
      readFile: () => Promise.reject(new Error('none')),
    },
    heldElsewhere: () => Promise.resolve(false),
    wait: () => Promise.resolve(),
    ownPid: 1,
    systemRoot: '/',
  };
}

async function setup(lsof: 'fails' | 'running' | 'closed') {
  const home = await tempFolder();
  const gameDir = join(home, 'game');
  await mkdir(join(gameDir, 'logs'), { recursive: true });
  await writeFile(join(gameDir, 'logs', 'latest.log'), 'log');
  const settings = await SettingsStore.open(join(home, 'settings.json'));
  await settings.update({ gameDir, serverAddress: 'play.example.com' });
  const state: MacState = { lsof, launcher: false };
  let clock = 0;
  const game = createGameAccess(
    settings,
    noData,
    userDirs('mac', home, {}),
    macProbe(state),
    quiet,
    () => clock,
  );
  return {
    game,
    gameDir,
    settings,
    minecraft: defaultMinecraftDir(userDirs('mac', home, {})),
    state,
    tick: (ms: number) => {
      clock += ms;
    },
  };
}

const exists = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  );

describe('a change to the game folder', () => {
  it("waits for the player's word when the app can't tell whether the game runs", async () => {
    const { game, gameDir, tick } = await setup('fails');
    await expect(game.ensureClosed(gameDir)).rejects.toMatchObject({ problem: 'cant-tell' });
    game.confirmClosed();
    expect(game.closedConfirmed()).toBe(true);
    await expect(game.ensureClosed(gameDir)).resolves.toBeUndefined();
    // The word counts for a while, not for ever.
    tick(CLOSED_CONFIRMATION_MS + 1);
    expect(game.closedConfirmed()).toBe(false);
    await expect(game.ensureClosed(gameDir)).rejects.toMatchObject({ problem: 'cant-tell' });
  });

  it('never goes ahead while the game runs, whatever the player said', async () => {
    const { game, gameDir } = await setup('running');
    game.confirmClosed();
    await expect(game.ensureClosed(gameDir)).rejects.toMatchObject({ problem: 'game-running' });
  });
});

describe('the server list', () => {
  it('changes only once the game is closed', async () => {
    const { game, gameDir, state } = await setup('running');
    await game.putServer();
    expect(await exists(join(gameDir, SERVERS_FILE))).toBe(false);
    state.lsof = 'fails';
    await game.putWaitingServer();
    expect(await exists(join(gameDir, SERVERS_FILE))).toBe(false);
    state.lsof = 'closed';
    await game.putWaitingServer();
    expect(await exists(join(gameDir, SERVERS_FILE))).toBe(true);
  });
});

describe("the version in the name of the launcher's installation", () => {
  it('is corrected once the launcher is closed and no job runs', async () => {
    const { game, gameDir, settings, minecraft, state } = await setup('closed');
    await settings.update({ launcher: 'sklauncher' });
    await writeFile(
      join(gameDir, 'cosmiocraft-installer.json'),
      JSON.stringify({ pack: 'CosmioCraft', version: '1.9.0', installed: [] }),
    );
    await mkdir(minecraft, { recursive: true });
    const file = join(minecraft, PROFILES_FILE);
    await writeFile(
      file,
      JSON.stringify({ profiles: { cosmiocraft: { name: 'CosmioCraft 1.8.0' } } }),
    );
    const name = async () =>
      (JSON.parse(await readFile(file, 'utf8')) as { profiles: { cosmiocraft: { name: string } } })
        .profiles.cosmiocraft.name;

    // An install names the installation itself, and records its version only afterwards.
    await game.putInstallationName(() => true);
    expect(await name()).toBe('CosmioCraft 1.8.0');
    state.launcher = true;
    await game.putInstallationName(() => false);
    expect(await name()).toBe('CosmioCraft 1.8.0');
    state.launcher = false;
    await game.putInstallationName(() => false);
    expect(await name()).toBe('CosmioCraft 1.9.0');
  });
});
