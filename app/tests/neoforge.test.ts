import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { fakeHttp, tempFolder } from './helpers.ts';
import type { DownloadOptions } from '../src/core/http.ts';
import {
  createNeoForgeRunner,
  getNeoForgeInstaller,
  isNeoForgeInstalled,
  neoForgeArguments,
  neoForgeClientJar,
  neoForgeVersionId,
  neoForgeVersionJson,
  type RunningProgram,
  type StartProgram,
} from '../src/core/install/neoforge.ts';

const VERSION = '21.1.267';
const quietLog = { info: () => undefined, warn: () => undefined };

async function makeFile(path: string, text = ''): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
}

describe('NeoForge in the Minecraft folder', () => {
  it('has the launcher version id and files the earlier app used', () => {
    expect(neoForgeVersionId(VERSION)).toBe('neoforge-21.1.267');
    expect(neoForgeVersionJson('mc', VERSION)).toBe(
      join('mc', 'versions', 'neoforge-21.1.267', 'neoforge-21.1.267.json'),
    );
    expect(neoForgeClientJar('mc', VERSION)).toBe(
      join(
        'mc',
        'libraries',
        'net',
        'neoforged',
        'neoforge',
        VERSION,
        'neoforge-21.1.267-client.jar',
      ),
    );
  });

  it('counts as installed only with both its version file and its client jar', async () => {
    const mc = await tempFolder();
    expect(await isNeoForgeInstalled(mc, VERSION)).toBe(false);
    await makeFile(neoForgeVersionJson(mc, VERSION), '{}');
    expect(await isNeoForgeInstalled(mc, VERSION)).toBe(false);
    await makeFile(neoForgeClientJar(mc, VERSION), 'jar');
    expect(await isNeoForgeInstalled(mc, VERSION)).toBe(true);
  });
});

describe("NeoForge's installer jar", () => {
  const jar = Buffer.from('pretend NeoForge installer');
  const info = {
    version: VERSION,
    installerUrl: `https://maven.neoforged.net/releases/net/neoforged/neoforge/${VERSION}/x.jar`,
    installerSha256: createHash('sha256').update(jar).digest('hex'),
  };

  function maven() {
    const asked: string[] = [];
    const http = fakeHttp({
      download: async (url: string, file: string, options: DownloadOptions) => {
        asked.push(url);
        expect(options.hash).toEqual({ algorithm: 'sha256', hex: info.installerSha256 });
        await makeFile(file);
        await writeFile(file, jar);
      },
    });
    return { http, asked };
  }

  it('is downloaded into the cache once, and again when the copy there is damaged', async () => {
    const cache = await tempFolder();
    const { http, asked } = maven();
    const file = await getNeoForgeInstaller(http, info, cache);
    expect(file).toBe(join(cache, 'neoforge', `neoforge-${VERSION}-installer.jar`));
    expect(await readFile(file)).toEqual(jar);
    await getNeoForgeInstaller(http, info, cache);
    expect(asked).toHaveLength(1);
    await writeFile(file, 'damaged');
    await getNeoForgeInstaller(http, info, cache);
    expect(asked).toHaveLength(2);
  });
});

/** A stand-in for the installer's Java: the test writes its output and decides when and how it ends. */
function fakeProgram(behave: (program: FakeRun) => void) {
  const runs: { file: string; args: readonly string[]; cwd: string }[] = [];
  const start: StartProgram = (file, args, cwd) => {
    runs.push({ file, args, cwd });
    const stdout = new PassThrough();
    const stderr = new PassThrough();
    let end: (code: number | null) => void = () => undefined;
    const exit = new Promise<number | null>((resolve) => {
      end = (code) => {
        stdout.end();
        stderr.end();
        resolve(code);
      };
    });
    const program: FakeRun = {
      stdout,
      stderr,
      exit,
      killed: false,
      kill() {
        program.killed = true;
        end(null);
      },
      end,
    };
    behave(program);
    return program;
  };
  return { start, runs };
}

interface FakeRun extends RunningProgram {
  stdout: PassThrough;
  stderr: PassThrough;
  killed: boolean;
  end: (code: number | null) => void;
}

async function setUp() {
  const root = await tempFolder();
  const folders = {
    logsDir: join(root, 'logs'),
    tempDir: join(root, 'temp'),
    mc: join(root, '.minecraft'),
    installer: join(root, 'cache', 'neoforge', 'installer.jar'),
  };
  await mkdir(join(folders.tempDir, 'neoforge_installer_before'), { recursive: true });
  return folders;
}

describe('running the installer', () => {
  it('runs java with the earlier arguments, keeps its output in a log and tidies up after it', async () => {
    const f = await setUp();
    const { start, runs } = fakeProgram((program) => {
      void (async () => {
        await mkdir(join(f.tempDir, 'neoforge_installer123'));
        program.stdout.write('Extracting main jar\n');
        program.stderr.write(
          'Using --accessToken eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijk\n',
        );
        await makeFile(neoForgeVersionJson(f.mc, VERSION), '{}');
        await makeFile(neoForgeClientJar(f.mc, VERSION), 'jar');
        program.stdout.write('The client installed successfully\n');
        program.end(0);
      })();
    });
    const runner = createNeoForgeRunner({
      logsDir: f.logsDir,
      tempDir: f.tempDir,
      log: quietLog,
      now: () => new Date(2026, 11, 5, 12, 0, 0),
      start,
    });
    const run = await runner({
      java: '/java/bin/java',
      installer: f.installer,
      minecraftDir: f.mc,
      version: VERSION,
    });

    expect(run.ok).toBe(true);
    expect(run.exitCode).toBe(0);
    expect(run.logFile).toBe(join(f.logsDir, 'neoforge-install-2026-12-05_12-00-00.log'));
    const text = await readFile(run.logFile ?? '', 'utf8');
    expect(text).toContain('The client installed successfully');
    expect(text).not.toContain('eyJhbGci');
    expect(run.lastLines).toHaveLength(3);
    expect(runs).toEqual([
      {
        file: '/java/bin/java',
        args: neoForgeArguments(f.installer, f.mc),
        cwd: dirname(f.installer),
      },
    ]);
    expect(neoForgeArguments('i.jar', 'mc').slice(-4)).toEqual([
      '-jar',
      'i.jar',
      '--install-client',
      'mc',
    ]);
    expect(await readdir(f.tempDir)).toEqual(['neoforge_installer_before']);
  });

  it('fails when the installer fails or NeoForge is not there afterwards, with its last lines', async () => {
    const f = await setUp();
    const failing = fakeProgram((program) => {
      for (let i = 1; i <= 20; i++) program.stdout.write(`line ${i}\n`);
      program.end(1);
    });
    const runner = createNeoForgeRunner({
      logsDir: f.logsDir,
      tempDir: f.tempDir,
      log: quietLog,
      start: failing.start,
    });
    const job = { java: 'java', installer: f.installer, minecraftDir: f.mc, version: VERSION };
    const run = await runner(job);
    expect(run).toMatchObject({ ok: false, exitCode: 1, timedOut: false });
    expect(run.lastLines).toHaveLength(15);
    expect(run.lastLines.at(-1)).toBe('line 20');

    const quiet = fakeProgram((program) => {
      program.end(0);
    });
    const nothing = createNeoForgeRunner({
      logsDir: f.logsDir,
      tempDir: f.tempDir,
      log: quietLog,
      start: quiet.start,
    });
    expect((await nothing(job)).ok).toBe(false);
  });

  it('stops an installer that takes too long', async () => {
    const f = await setUp();
    const stuck = fakeProgram(() => undefined);
    const runner = createNeoForgeRunner({
      logsDir: f.logsDir,
      tempDir: f.tempDir,
      log: quietLog,
      start: stuck.start,
      timeoutMs: 20,
    });
    const run = await runner({
      java: 'java',
      installer: f.installer,
      minecraftDir: f.mc,
      version: VERSION,
    });
    expect(run).toMatchObject({ ok: false, timedOut: true, exitCode: null });
  });

  it("says so when java doesn't start", async () => {
    const f = await setUp();
    const start: StartProgram = () => ({
      stdout: new PassThrough().end(),
      stderr: new PassThrough().end(),
      exit: Promise.reject(new Error('spawn java ENOENT')),
      kill: () => undefined,
    });
    const runner = createNeoForgeRunner({
      logsDir: f.logsDir,
      tempDir: f.tempDir,
      log: quietLog,
      start,
    });
    const run = await runner({
      java: 'java',
      installer: f.installer,
      minecraftDir: f.mc,
      version: VERSION,
    });
    expect(run.ok).toBe(false);
    expect(run.lastLines.join('\n')).toContain('ENOENT');
  });
});
