import { mkdir, open, realpath, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { userDirs, type UserDirs } from '../src/core/game/folders.ts';
import {
  checkGame,
  checkLaunchers,
  createSystemProbe,
  ensureClosed,
  GameOpenError,
  type CommandResult,
  type ProcReader,
  type SystemProbe,
} from '../src/core/game/running.ts';

const OWN_PID = 999;

/** A stand-in computer: nothing runs and nothing is held unless the test says so. */
function fakeProbe(parts: Partial<SystemProbe> = {}): SystemProbe {
  return {
    run: (file) => Promise.reject(new Error(`The test didn't expect ${file} to run`)),
    proc: fakeProc(null),
    heldElsewhere: () => Promise.resolve(false),
    wait: () => Promise.resolve(),
    ownPid: OWN_PID,
    systemRoot: 'C:\\Windows',
    ...parts,
  };
}

interface FakeProcess {
  comm: string;
  exe?: string;
  files?: string[];
}

/** A stand-in for Linux's /proc, or one that can't be read when `processes` is null. */
function fakeProc(processes: Record<number, FakeProcess> | null): ProcReader {
  const missing = (path: string) => Promise.reject(new Error(`ENOENT ${path}`));
  const parse = (path: string) => /^\/proc\/(\d+)\/(comm|exe|fd)(?:\/(\d+))?$/.exec(path);
  return {
    readdir: (path) => {
      if (processes === null) return missing(path);
      if (path === '/proc') return Promise.resolve([...Object.keys(processes), 'self', 'sys']);
      const m = parse(path);
      const files = m?.[2] === 'fd' ? processes[Number(m[1])]?.files : undefined;
      return files === undefined ? missing(path) : Promise.resolve(files.map((_, i) => String(i)));
    },
    readFile: (path) => {
      const m = parse(path);
      const p = m?.[2] === 'comm' ? processes?.[Number(m[1])] : undefined;
      return p === undefined ? missing(path) : Promise.resolve(`${p.comm}\n`);
    },
    readlink: (path) => {
      const m = parse(path);
      const p = m === null ? undefined : processes?.[Number(m[1])];
      const link = m?.[2] === 'exe' ? p?.exe : p?.files?.[Number(m?.[3])];
      return link === undefined ? missing(path) : Promise.resolve(link);
    },
  };
}

/** A runner that answers each program with fixed output, and records what was run. */
function fakeRun(answers: Record<string, CommandResult | 'fails'>) {
  const calls: { file: string; args: readonly string[] }[] = [];
  const run = (file: string, args: readonly string[]) => {
    calls.push({ file, args });
    const answer = answers[file];
    if (answer === undefined) return Promise.reject(new Error(`The test didn't expect ${file}`));
    return answer === 'fails'
      ? Promise.reject(new Error(`${file} failed`))
      : Promise.resolve(answer);
  };
  return { run, calls };
}

/** A game folder with a log and two mod jars. */
async function gameFolder(): Promise<{ dir: string; log: string; jar: string }> {
  const dir = await tempFolder();
  await mkdir(join(dir, 'logs'));
  await mkdir(join(dir, 'mods'));
  const log = join(dir, 'logs', 'latest.log');
  const jar = join(dir, 'mods', 'a.jar');
  await writeFile(log, 'x');
  await writeFile(jar, 'x');
  await writeFile(join(dir, 'mods', 'b.JAR'), 'x');
  await writeFile(join(dir, 'mods', 'notes.txt'), 'x');
  return { dir, log, jar };
}

describe('the game on Windows', () => {
  it('is running while something holds its files, though Windows names no program', async () => {
    const { dir, jar } = await gameFolder();
    const asked: string[] = [];
    const probe = fakeProbe({
      heldElsewhere: (file) => {
        asked.push(file);
        return Promise.resolve(file === jar);
      },
    });
    expect(await checkGame('windows', dir, probe)).toEqual({ state: 'running', holders: [] });
    expect(asked[0]).toBe(join(dir, 'logs', 'latest.log'));
    expect(asked.filter((f) => f === jar)).toHaveLength(3);
  });

  it('is closed when a file is held only for a moment, as a virus scanner does', async () => {
    const { dir, log } = await gameFolder();
    let tries = 0;
    let waits = 0;
    const probe = fakeProbe({
      heldElsewhere: (file) => Promise.resolve(file === log && ++tries === 1),
      wait: () => {
        waits++;
        return Promise.resolve();
      },
    });
    expect((await checkGame('windows', dir, probe)).state).toBe('closed');
    expect(waits).toBe(1);
  });

  it('is closed in a folder without its files', async () => {
    const dir = await tempFolder();
    const probe = fakeProbe({ heldElsewhere: () => Promise.reject(new Error('not asked')) });
    expect((await checkGame('windows', dir, probe)).state).toBe('closed');
  });

  it.runIf(process.platform === 'win32')(
    'is seen by opening its files with no sharing',
    async () => {
      const { dir, jar } = await gameFolder();
      const real = createSystemProbe(undefined);
      const probe = fakeProbe({ heldElsewhere: real.heldElsewhere, wait: real.wait });
      expect((await checkGame('windows', dir, probe)).state).toBe('closed');
      // NeoForge opens each jar the way Java's zip file system does, shared even for delete.
      const handle = await open(jar, 'r');
      try {
        expect(await real.heldElsewhere(jar)).toBe(true);
        expect((await checkGame('windows', dir, probe)).state).toBe('running');
      } finally {
        await handle.close();
      }
      expect((await checkGame('windows', dir, probe)).state).toBe('closed');
      expect(await real.heldElsewhere(join(dir, 'gone.jar'))).toBe(false);
    },
  );
});

describe('the game on macOS', () => {
  it('is running when lsof names a process with its files open', async () => {
    const { dir } = await gameFolder();
    const { run, calls } = fakeRun({
      '/usr/sbin/lsof': {
        code: 0,
        stdout: `p${OWN_PID}\ncelectron\nf20\np4242\ncjava\nf12\nf13\n`,
      },
    });
    expect(await checkGame('mac', dir, fakeProbe({ run }))).toEqual({
      state: 'running',
      holders: ['java'],
    });
    expect(calls[0]?.args.slice(0, 4)).toEqual(['-w', '-F', 'pc', '--']);
    expect(calls[0]?.args).toHaveLength(4 + 3);
  });

  it('is closed when lsof finds nobody, and unknown when lsof does not run', async () => {
    const { dir } = await gameFolder();
    const nobody = fakeRun({ '/usr/sbin/lsof': { code: 1, stdout: '' } });
    expect((await checkGame('mac', dir, fakeProbe({ run: nobody.run }))).state).toBe('closed');
    const broken = fakeRun({ '/usr/sbin/lsof': 'fails' });
    expect((await checkGame('mac', dir, fakeProbe({ run: broken.run }))).state).toBe('unknown');
  });
});

describe('the game on Linux', () => {
  it('is running when a process in /proc has its files open', async () => {
    const { dir, jar } = await gameFolder();
    const proc = fakeProc({
      [OWN_PID]: { comm: 'cosmiocraft', files: [await realpath(jar)] },
      100: { comm: 'bash', files: ['/dev/pts/0'] },
      4242: {
        comm: 'java',
        exe: '/usr/lib/jvm/bin/java',
        files: ['socket:[1]', await realpath(jar)],
      },
    });
    expect(await checkGame('linux', dir, fakeProbe({ proc }))).toEqual({
      state: 'running',
      holders: ['java'],
    });
  });

  it('is closed when nothing has its files open, and unknown without /proc', async () => {
    const { dir } = await gameFolder();
    const proc = fakeProc({ 100: { comm: 'bash', files: ['/dev/null'] } });
    expect((await checkGame('linux', dir, fakeProbe({ proc }))).state).toBe('closed');
    expect((await checkGame('linux', dir, fakeProbe({ proc: fakeProc(null) }))).state).toBe(
      'unknown',
    );
  });
});

describe('launchers', () => {
  const TASKLIST = 'C:\\Windows\\System32\\tasklist.exe';

  it('are found by name in tasklist on Windows, and Bedrock is not one', async () => {
    const dirs: UserDirs = {
      platform: 'windows',
      home: 'C:\\Users\\Sam',
      appData: await tempFolder(),
    };
    const stdout = [
      '"System Idle Process","0","Services","0","8 K"',
      '"Minecraft.Windows.exe","300","Console","1","1.234.567 K"',
      '"MinecraftLauncher.exe","400","Console","1","123,456 K"',
      '"SKlauncher.exe","500","Console","1","1 K"',
    ].join('\r\n');
    const { run, calls } = fakeRun({ [TASKLIST]: { code: 0, stdout } });
    expect(await checkLaunchers(dirs, fakeProbe({ run }))).toEqual({
      open: ['official', 'sklauncher'],
      complete: true,
    });
    expect(calls).toEqual([{ file: TASKLIST, args: ['/FO', 'CSV', '/NH'] }]);

    const store = fakeRun({
      [TASKLIST]: { code: 0, stdout: '"Minecraft.exe","600","Console","1","1 K"' },
    });
    expect((await checkLaunchers(dirs, fakeProbe({ run: store.run }))).open).toEqual(['official']);
    const bedrock = fakeRun({
      [TASKLIST]: { code: 0, stdout: '"Minecraft.Windows.exe","1","C","1","1 K"' },
    });
    expect((await checkLaunchers(dirs, fakeProbe({ run: bedrock.run }))).open).toEqual([]);
  });

  it('include SKlauncher in the Windows system tray, by its program jar being open', async () => {
    const appData = await tempFolder();
    await mkdir(join(appData, 'sklauncher'));
    const jar = join(appData, 'sklauncher', 'SKlauncher.jar');
    await writeFile(jar, 'x');
    const dirs: UserDirs = { platform: 'windows', home: 'C:\\Users\\Sam', appData };
    const { run } = fakeRun({
      [TASKLIST]: { code: 0, stdout: '"javaw.exe","700","Console","1","1 K"' },
    });
    const probe = fakeProbe({ run, heldElsewhere: (file) => Promise.resolve(file === jar) });
    expect(await checkLaunchers(dirs, probe)).toEqual({ open: ['sklauncher'], complete: true });
    // A jar in any other folder is seen by SKlauncher's log, and a downloaded program by how its name begins.
    await mkdir(join(appData, '.minecraft', 'sklauncher'), { recursive: true });
    const log = join(appData, '.minecraft', 'sklauncher', 'sklauncher_logs.txt');
    await writeFile(log, 'x');
    const jarElsewhere = fakeProbe({ run, heldElsewhere: (file) => Promise.resolve(file === log) });
    expect((await checkLaunchers(dirs, jarElsewhere)).open).toEqual(['sklauncher']);
    const renamed = fakeRun({
      [TASKLIST]: { code: 0, stdout: '"SKlauncher-3.2.18.exe","700","Console","1","1 K"' },
    });
    expect((await checkLaunchers(dirs, fakeProbe({ run: renamed.run }))).open).toEqual([
      'sklauncher',
    ]);
    expect((await checkLaunchers(dirs, fakeProbe({ run }))).open).toEqual([]);
    // Without tasklist's list the answer is incomplete.
    const broken = fakeRun({ [TASKLIST]: 'fails' });
    expect(await checkLaunchers(dirs, fakeProbe({ run: broken.run }))).toEqual({
      open: [],
      complete: false,
    });
  });

  it('are found by their app on macOS, and SKlauncher by its jar', async () => {
    const dirs = userDirs('mac', '/Users/sam', {});
    const ps = [
      '    1 /sbin/launchd',
      '  400 /Applications/Minecraft.app/Contents/MacOS/launcher',
      ' 4242 /Users/sam/Library/Application Support/minecraft/runtime/java-runtime-delta/bin/java',
    ].join('\n');
    const { run, calls } = fakeRun({
      '/bin/ps': { code: 0, stdout: ps },
      '/usr/sbin/lsof': {
        code: 0,
        stdout: 'p4242\nf3\nn/Users/sam/Downloads/SKlauncher-3.2.10.jar\n',
      },
    });
    expect(await checkLaunchers(dirs, fakeProbe({ run }))).toEqual({
      open: ['official', 'sklauncher'],
      complete: true,
    });
    expect(calls.map((c) => [c.file, ...c.args])).toEqual([
      ['/bin/ps', '-A', '-o', 'pid=', '-o', 'comm='],
      ['/usr/sbin/lsof', '-w', '-F', 'pn', '-c', 'java'],
    ]);

    const app = fakeRun({
      '/bin/ps': {
        code: 0,
        stdout: '  500 /Applications/SKlauncher.app/Contents/MacOS/SKlauncher',
      },
    });
    expect(await checkLaunchers(dirs, fakeProbe({ run: app.run }))).toEqual({
      open: ['sklauncher'],
      complete: true,
    });
  });

  it('are found in /proc on Linux, and SKlauncher by its jar', async () => {
    const dirs = userDirs('linux', '/home/sam', {});
    const proc = fakeProc({
      300: { comm: 'minecraft-launc', exe: '/opt/minecraft-launcher/minecraft-launcher' },
      4242: { comm: 'java', files: ['/home/sam/Downloads/SKlauncher.jar', 'pipe:[3]'] },
    });
    expect(await checkLaunchers(dirs, fakeProbe({ proc }))).toEqual({
      open: ['official', 'sklauncher'],
      complete: true,
    });
    // Another user's launcher shows only its name.
    const other = fakeProc({ 301: { comm: 'minecraft-launc' } });
    expect((await checkLaunchers(dirs, fakeProbe({ proc: other }))).open).toEqual(['official']);
    const game = fakeProc({
      4242: { comm: 'java', files: ['/home/sam/.minecraft/libraries/x.jar'] },
    });
    expect((await checkLaunchers(dirs, fakeProbe({ proc: game }))).open).toEqual([]);
    expect(await checkLaunchers(dirs, fakeProbe({ proc: fakeProc(null) }))).toEqual({
      open: [],
      complete: false,
    });
  });
});

describe('ensureClosed', () => {
  const linux = userDirs('linux', '/home/sam', {});

  async function problem(promise: Promise<void>): Promise<string | null> {
    try {
      await promise;
      return null;
    } catch (error) {
      if (error instanceof GameOpenError) return error.problem;
      throw error;
    }
  }

  it('stop when the game or a launcher is open', async () => {
    const { dir, jar } = await gameFolder();
    const playing = fakeProc({ 4242: { comm: 'java', files: [await realpath(jar)] } });
    expect(
      await problem(
        ensureClosed(linux, { gameDir: dir, launchers: false }, fakeProbe({ proc: playing })),
      ),
    ).toBe('game-running');

    const launcher = fakeProc({ 300: { comm: 'minecraft-launc' } });
    const error = await ensureClosed(
      linux,
      { gameDir: dir, launchers: true },
      fakeProbe({ proc: launcher }),
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GameOpenError);
    expect((error as GameOpenError).problem).toBe('launcher-open');
    expect((error as GameOpenError).launchers).toEqual(['official']);

    // Only the game counts when no launcher file changes.
    expect(
      await problem(
        ensureClosed(linux, { gameDir: dir, launchers: false }, fakeProbe({ proc: launcher })),
      ),
    ).toBeNull();
  });

  it("stop when the app can't tell, unless the player said everything is closed", async () => {
    const { dir } = await gameFolder();
    const blind = fakeProbe({ proc: fakeProc(null) });
    expect(await problem(ensureClosed(linux, { gameDir: dir, launchers: true }, blind))).toBe(
      'cant-tell',
    );
    expect(await problem(ensureClosed(linux, { gameDir: null, launchers: true }, blind))).toBe(
      'cant-tell',
    );
    expect(
      await problem(
        ensureClosed(linux, { gameDir: dir, launchers: true, acceptUnknown: true }, blind),
      ),
    ).toBeNull();
  });

  it('skip a game folder that does not exist yet', async () => {
    const dir = join(await tempFolder(), 'new');
    expect(
      await problem(ensureClosed(linux, { gameDir: dir, launchers: false }, fakeProbe())),
    ).toBeNull();
  });
});
