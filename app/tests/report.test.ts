import { createHash } from 'node:crypto';
import { mkdir, readFile, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { findPlayerNames, MARKERS } from '../src/core/help/redact.ts';
import {
  gatherReport,
  REPORT_LIMITS,
  reportFileName,
  type ReportAbout,
  type ReportFile,
} from '../src/core/help/report.ts';

const MB = 1024 * 1024;
const JWT =
  'eyJraWQiOiJhYzg0YSIsImFsZyI6IkhTMjU2In0.eyJ4dWlkIjoiMjUzNTQ3MTk5MjEyMzQ1NiJ9.c2lnbmF0dXJlLXNpZ25hdHVyZQ';
const UUID = '0f1e2d3c4b5a69788796a5b4c3d2e1f0';
const START = new Date(2026, 11, 5, 21, 28, 40);
const at = (minutes: number) => new Date(START.getTime() + minutes * 60 * 1000);

const ABOUT: ReportAbout = {
  appVersion: '0.2.0',
  platform: 'windows',
  system: 'Windows 11 10.0.26300',
  totalMemoryBytes: 16 * 1024 * MB,
  gameMemoryMB: 4096,
  java: '21.0.5',
};

async function put(path: string, text: string | Uint8Array, modified: Date): Promise<void> {
  await mkdir(join(path, '..'), { recursive: true });
  await writeFile(path, text);
  await utimes(path, modified, modified);
}

function text(file: ReportFile | undefined): string {
  return new TextDecoder().decode(file?.data);
}

function crashReport(description: string, error: string, gameDir: string): string {
  return [
    '---- Minecraft Crash Report ----',
    '',
    'Time: 2026-12-05 21:41:07',
    `Description: ${description}`,
    '',
    error,
    '',
    'A detailed walkthrough of the error, its code path and all known details is as follows:',
    '',
    '-- System Details --',
    'Details:',
    '\tJava Version: 21.0.5, Microsoft',
    `\tJVM Flags: 3 total; -Xss1M -Xmx4G -Djava.library.path=${gameDir}\\bin`,
    '',
  ].join('\n');
}

/** A game folder in a stand-in home, with a crash, older crashes, Java crash files, mods and the app's logs. */
async function playedGame() {
  const home = await tempFolder();
  const gameDir = join(home, 'AppData', 'Roaming', '.minecraft');
  const appLogFolder = join(home, 'AppData', 'Roaming', 'CosmioCraft', 'logs');

  const stamp = (i: number) => `[05Dec2026 21:28:${String(40 + i).padStart(2, '0')}.123]`;
  const head = [
    `${stamp(0)} [main/INFO] [cpw.mods.modlauncher.Launcher/MODLAUNCHER]: ModLauncher running: args [--username, Tester, --gameDir, ${gameDir}, --uuid, ${UUID}, --accessToken, ${JWT}, --userType, msa]`,
    `${stamp(1)} [Render thread/INFO] [net.minecraft.client.Minecraft/]: Setting user: Tester`,
  ];
  const filler = `${stamp(2)} [Render thread/WARN] [net.minecraft.client.resources.model.ModelBakery/]: Missing a texture, nothing serious\n`;
  const tail = [
    `${stamp(3)} [Render thread/ERROR] [net.minecraft.client.Minecraft/FATAL]: Unreported exception thrown!`,
    'java.lang.OutOfMemoryError: Java heap space',
    '\tat java.base/java.util.Arrays.copyOf(Arrays.java:3541) ~[?:?] {}',
  ];
  // Long enough that only its start and end go in.
  const latest = `${head.join('\n')}\n${filler.repeat(Math.ceil((4.5 * MB) / filler.length))}${tail.join('\n')}\n`;
  await put(join(gameDir, 'logs', 'latest.log'), latest, at(12));
  await put(
    join(gameDir, 'logs', 'debug.log'),
    `${filler.repeat(Math.ceil((3 * MB) / filler.length))}last debug line\n`,
    at(12),
  );

  const reports = join(gameDir, 'crash-reports');
  const oom = crashReport(
    'Unexpected error',
    'java.lang.OutOfMemoryError: Java heap space',
    gameDir,
  );
  await put(join(reports, 'crash-2026-12-05_21.40.00-client.txt'), oom, at(12));
  for (const day of [1, 2, 3]) {
    const old = crashReport('Ticking entity', 'java.lang.NullPointerException', gameDir);
    await put(join(reports, `crash-2026-12-0${day}_20.00.00-client.txt`), old, at(-day * 1440));
  }
  for (const pid of [1, 2, 3]) {
    const jvm = [
      '#  EXCEPTION_ACCESS_VIOLATION (0xc0000005) at pc=0x00007ffc1a2b3c4d, pid=1, tid=2',
      '# Problematic frame:',
      '# C  [atio6axx.dll+0x1b3c4d]',
      '',
      `Command Line: -Xmx4G cpw.mods.bootstraplauncher.BootstrapLauncher --username Tester --gameDir ${gameDir} --uuid ${UUID} --accessToken ${JWT}`,
      'USERNAME=Tester',
      'COMPUTERNAME=DESKTOP-4F2K9',
    ].join('\n');
    await put(join(gameDir, `hs_err_pid${pid}.log`), jvm, at(-pid * 1440));
  }

  const record = {
    pack: 'CosmioCraft',
    version: '1.2.0',
    launcher: 'official',
    installed: ['create-1.21.1-6.0.4.jar'],
  };
  await put(
    join(gameDir, 'cosmiocraft-installer.json'),
    JSON.stringify(record, null, 2),
    at(-3000),
  );
  await put(join(gameDir, 'mods', 'create-1.21.1-6.0.4.jar'), 'create', at(-3000));
  await put(join(gameDir, 'mods', 'sodium-neoforge-0.6.5+mc1.21.1.jar'), 'sodium', at(-3000));
  await mkdir(join(gameDir, 'mods', 'old'));

  await put(
    join(appLogFolder, 'cosmiocraft.log'),
    `2026-12-05T21:00:00.000Z INFO Game folder: ${gameDir}\n`,
    at(0),
  );
  const appLine = '2026-12-04T21:00:00.000Z INFO Checked for a new pack release\n';
  await put(
    join(appLogFolder, 'cosmiocraft.old.log'),
    appLine.repeat(Math.ceil((1.2 * MB) / appLine.length)),
    at(-1440),
  );

  return { home, gameDir, appLogFolder };
}

describe('the problem report', () => {
  it('has the logs, the newest crash files, the pack record, the mods and the app logs', async () => {
    const { home, gameDir, appLogFolder } = await playedGame();
    const files = await gatherReport({
      gameDir,
      appLogFolder,
      homeDir: home,
      userName: 'Tester',
      userUuid: UUID,
      now: at(30).getTime(),
      about: ABOUT,
    });
    expect(files.map((f) => f.name)).toEqual([
      'about.txt',
      'game/logs/latest.log',
      'game/logs/debug.log',
      'game/crash-reports/crash-2026-12-05_21.40.00-client.txt',
      'game/crash-reports/crash-2026-12-01_20.00.00-client.txt',
      'game/crash-reports/crash-2026-12-02_20.00.00-client.txt',
      'game/hs_err_pid1.log',
      'game/hs_err_pid2.log',
      'game/cosmiocraft-installer.json',
      'game/mods.txt',
      'app/cosmiocraft.log',
      'app/cosmiocraft.old.log',
    ]);

    const about = text(files[0]);
    expect(about).toContain('App: CosmioCraft 0.2.0 on windows (Windows 11 10.0.26300)');
    expect(about).toContain('Memory: 16 GB in this computer, 4 GB for the game');
    expect(about).toContain('Java: 21.0.5');
    expect(about).toContain('Pack: 1.2.0');
    expect(about).toContain(`Game folder: ${MARKERS.home}`);
    expect(about).toContain('Last game: crashed at 2026-12-05 21:40:40');
    expect(about).toContain('Cause: out-of-memory {"memoryMB":4096}');
    expect(about).toContain('File: crash-reports/crash-2026-12-05_21.40.00-client.txt');
    expect(about).toContain('  game/logs/latest.log (4.0 MB of 4.5 MB)');
    expect(about).toContain('  game/mods.txt (3 files)');

    const mods = text(files.find((f) => f.name === 'game/mods.txt'));
    const sha = createHash('sha512').update('create').digest('hex');
    expect(mods).toContain(`${sha}  6  create-1.21.1-6.0.4.jar`);
    expect(mods).toContain('(folder)  -  old/');
  });

  it('cuts long files to their limits, keeping what tells the story', async () => {
    const { home, gameDir, appLogFolder } = await playedGame();
    const files = await gatherReport({
      gameDir,
      appLogFolder,
      homeDir: home,
      now: at(30).getTime(),
      about: ABOUT,
    });
    const named = (name: string) => files.find((f) => f.name === name);

    const latest = text(named('game/logs/latest.log'));
    expect(latest.startsWith('[05Dec2026 21:28:40.123] [main/INFO]')).toBe(true);
    expect(latest).toMatch(/\n\[\.\.\. \d+ bytes left out \.\.\.\]\n/);
    expect(latest).toContain('Unreported exception thrown!');
    const latestLimit = REPORT_LIMITS.latestLogHead + REPORT_LIMITS.latestLogTail;
    expect(named('game/logs/latest.log')?.data.length).toBeLessThanOrEqual(latestLimit + 100);

    const debug = text(named('game/logs/debug.log'));
    expect(debug.startsWith('[... ')).toBe(true);
    expect(debug.endsWith('last debug line\n')).toBe(true);
    expect(named('game/logs/debug.log')?.data.length).toBeLessThanOrEqual(
      REPORT_LIMITS.debugLogTail + 100,
    );
    expect(named('app/cosmiocraft.old.log')?.data.length).toBeLessThanOrEqual(
      REPORT_LIMITS.appLogTail + 100,
    );
  });

  it('takes the sign-in, the player, and the home folder out of every file', async () => {
    const { home, gameDir, appLogFolder } = await playedGame();
    const files = await gatherReport({
      gameDir,
      appLogFolder,
      homeDir: home,
      userName: 'Tester',
      userUuid: UUID,
      now: at(30).getTime(),
      about: ABOUT,
    });
    const all = files.map(text).join('\n');
    expect(all).not.toContain(JWT);
    expect(all).not.toContain(UUID);
    expect(all).not.toMatch(/tester/i);
    expect(all).not.toContain('DESKTOP-4F2K9');
    expect(all).not.toContain(home);
    expect(all).not.toContain(home.replace(/\\/g, '/'));
    expect(text(files.find((f) => f.name === 'game/hs_err_pid1.log'))).toContain(
      `--accessToken ${MARKERS.hidden}`,
    );
  });

  it("finds the player's name in the sign-in line and hides it everywhere, without being told it", async () => {
    const { home, gameDir, appLogFolder } = await playedGame();
    // A chat line names the player, and the app's own log too.
    const latest = join(gameDir, 'logs', 'latest.log');
    await writeFile(
      latest,
      `${await readFile(latest, 'utf8')}[21:40:00] [Render thread/INFO] [minecraft/ChatComponent]: [CHAT] <Tester> hello\n`,
    );
    await writeFile(join(appLogFolder, 'cosmiocraft.log'), 'INFO Server list: Tester is online\n');
    const files = await gatherReport({
      gameDir,
      appLogFolder,
      homeDir: home,
      now: at(30).getTime(),
      about: ABOUT,
    });
    const all = files.map(text).join('\n');
    expect(all).not.toMatch(/tester/i);
    expect(all).toContain(`Setting user: ${MARKERS.player}`);
    expect(all).toContain(`<${MARKERS.player}> hello`);
    expect(text(files.find((f) => f.name === 'app/cosmiocraft.log'))).toContain(
      `${MARKERS.player} is online`,
    );
  });

  it('finds every name a log shows signing in', () => {
    expect(
      findPlayerNames(
        'Setting user: Alpha_1\nModLauncher running: args [--username, Beta22, --gameDir, x]\nSetting user: Alpha_1',
      ),
    ).toEqual(['Alpha_1', 'Beta22']);
    expect(findPlayerNames('Setting user: ab\nnothing here')).toEqual([]);
  });

  it('leaves out the debug log when the last game closed normally', async () => {
    const { home, gameDir, appLogFolder } = await playedGame();
    const normal =
      '[05Dec2026 21:28:40.123] [main/INFO] [cpw.mods.modlauncher.Launcher/MODLAUNCHER]: starting\n' +
      '[05Dec2026 21:58:40.123] [Render thread/INFO] [net.minecraft.client.Minecraft/]: Stopping!\n';
    await put(join(gameDir, 'logs', 'latest.log'), normal, at(30));
    const files = await gatherReport({
      gameDir,
      appLogFolder,
      homeDir: home,
      now: at(40).getTime(),
      about: ABOUT,
    });
    expect(files.map((f) => f.name)).not.toContain('game/logs/debug.log');
    expect(text(files[0])).toContain('Last game: closed normally at 2026-12-05 21:58:40');
  });

  it('still has the app logs without a game folder', async () => {
    const { home, appLogFolder } = await playedGame();
    const files = await gatherReport({
      gameDir: null,
      appLogFolder,
      homeDir: home,
      now: at(30).getTime(),
      about: { appVersion: '0.2.0', platform: 'linux', totalMemoryBytes: 8 * 1024 * MB },
    });
    expect(files.map((f) => f.name)).toEqual([
      'about.txt',
      'app/cosmiocraft.log',
      'app/cosmiocraft.old.log',
    ]);
    const about = text(files[0]);
    expect(about).toContain('App: CosmioCraft 0.2.0 on linux\n');
    expect(about).toContain('Memory: 8 GB in this computer\n');
    expect(about).toContain('Java: not known');
    expect(about).toContain('Pack: not installed');
    expect(about).toContain('Last game: no game folder');
  });

  it('is named after the local date', () => {
    expect(reportFileName(new Date(2026, 11, 6, 21, 45))).toBe('cosmiocraft-report-2026-12-06.zip');
    expect(reportFileName(new Date(2027, 0, 2, 0, 5).getTime())).toBe(
      'cosmiocraft-report-2027-01-02.zip',
    );
  });
});
