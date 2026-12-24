import { spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fakeHttp, releaseListAnswer, tempFolder } from './helpers.ts';
import {
  findNewestAppRelease,
  hasAppRelease,
  parseChecksums,
  updateFileName,
} from '../src/core/app-update/release.ts';
import {
  createAppUpdater,
  MAC_SWAP_SCRIPT,
  type AppInstall,
  type AppUpdaterOptions,
  type UpdateProcesses,
} from '../src/core/app-update/updater.ts';
import { HttpError, type Http } from '../src/core/http.ts';
import { isReleaseListPage, RELEASE_LIST_URL } from '../src/core/pack/releases.ts';
import { appUpdateHandlers } from '../src/core/service/app-update.ts';
import { createTasks } from '../src/core/tasks.ts';
import type { AppUpdateState } from '../src/shared/update.ts';

const DOWNLOAD = 'https://github.com/CosmioBeans/cosmiocraft-modpack/releases/download';

function release(version: string, extra: Record<string, unknown> = {}, files = ['all']) {
  const names =
    files[0] === 'all'
      ? [
          'CosmioCraft-Setup.exe',
          'CosmioCraft-mac-arm64.zip',
          'CosmioCraft-mac-x64.zip',
          'CosmioCraft-mac-arm64.dmg',
          'CosmioCraft-linux-x86_64.AppImage',
          'SHA256SUMS',
        ]
      : files;
  return {
    tag_name: `app-v${version}`,
    html_url: `https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v${version}`,
    draft: false,
    prerelease: version.startsWith('0.'),
    assets: names.map((name) => ({
      name,
      browser_download_url: `${DOWNLOAD}/app-v${version}/${name}`,
      size: 11,
    })),
    ...extra,
  };
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

describe('app releases', () => {
  it('finds the newest app version, never a pack version or a draft', () => {
    const list = [
      { tag_name: 'v9.0.0', draft: false, prerelease: false, assets: [] },
      release('0.3.0', { draft: true }),
      release('0.2.1'),
      release('0.2.0'),
    ];
    expect(findNewestAppRelease(list, '0.2.0')?.version).toBe('0.2.1');
    expect(findNewestAppRelease(list, '0.2.1')).toBeNull();
    expect(findNewestAppRelease('not a list', '0.2.0')).toBeNull();
    // The list is read on until it holds an app release this copy takes, newer or not.
    expect(hasAppRelease(list, '0.2.1')).toBe(true);
    expect(hasAppRelease([list[0], release('0.3.0', { draft: true })], '0.2.0')).toBe(false);
    expect(hasAppRelease([release('1.1.0-beta.1', { prerelease: true })], '1.0.0')).toBe(false);
    expect(hasAppRelease([release('1.1.0-beta.1', { prerelease: true })], '1.0.0-beta.2')).toBe(
      true,
    );
  });

  it('takes pre-releases before 1.0, and after it only on a pre-release copy', () => {
    const list = [release('1.0.0'), release('1.1.0-beta.1', { prerelease: true })];
    expect(findNewestAppRelease([release('0.2.1')], '0.2.0')?.version).toBe('0.2.1');
    expect(findNewestAppRelease(list, '1.0.0')).toBeNull();
    expect(findNewestAppRelease(list, '0.9.0')?.version).toBe('1.0.0');
    expect(findNewestAppRelease(list, '1.0.0-beta.2')?.version).toBe('1.1.0-beta.1');
  });

  it('names the file each computer updates from', () => {
    expect(updateFileName('windows', 'x64')).toBe('CosmioCraft-Setup.exe');
    expect(updateFileName('windows', 'arm64')).toBe('CosmioCraft-Setup.exe');
    expect(updateFileName('mac', 'arm64')).toBe('CosmioCraft-mac-arm64.zip');
    expect(updateFileName('mac', 'x64')).toBe('CosmioCraft-mac-x64.zip');
    expect(updateFileName('linux', 'x64')).toBe('CosmioCraft-linux-x86_64.AppImage');
    expect(updateFileName('linux', 'arm64')).toBeNull();
  });

  it('reads SHA256SUMS in both of its styles', () => {
    const a = 'A'.repeat(64);
    const b = 'b'.repeat(64);
    const sums = parseChecksums(
      `${a}  CosmioCraft-Setup.exe\r\n${b} *CosmioCraft-mac-x64.zip\nnot a line\n`,
    );
    expect(sums.get('CosmioCraft-Setup.exe')).toBe('a'.repeat(64));
    expect(sums.get('CosmioCraft-mac-x64.zip')).toBe(b);
    expect(sums.size).toBe(2);
  });

  it('builds every file the updater looks for', async () => {
    const config = await readFile(join(import.meta.dirname, '..', 'electron-builder.yml'), 'utf8');
    expect(config).toContain('artifactName: CosmioCraft-Setup.exe');
    expect(config).toContain('artifactName: CosmioCraft-mac-${arch}.${ext}');
    expect(config).toContain('artifactName: CosmioCraft-linux-x86_64.AppImage');
  });
});

interface Setup {
  install: AppInstall | null;
  platform?: AppUpdaterOptions['platform'];
  arch?: string;
  list?: unknown[];
  sums?: string;
  content?: string;
  /** The keys the updater pins, and the text of the release's SHA256SUMS.sig, if it has one. */
  releaseKeys?: AppUpdaterOptions['releaseKeys'];
  signature?: string;
}

async function updater(setup: Setup) {
  const folder = join(await tempFolder(), 'updates');
  const content = setup.content ?? 'new version';
  const list = setup.list ?? [release('0.2.1'), release('0.2.0')];
  const name =
    setup.platform === 'mac'
      ? 'CosmioCraft-mac-arm64.zip'
      : setup.platform === 'linux'
        ? 'CosmioCraft-linux-x86_64.AppImage'
        : 'CosmioCraft-Setup.exe';
  const sums = setup.sums ?? `${sha256(content)}  ${name}\n`;
  const getText = vi.fn<Http['getText']>((url) => {
    if (isReleaseListPage(url)) return Promise.resolve(releaseListAnswer(list, url));
    if (url.endsWith('/SHA256SUMS')) return Promise.resolve(sums);
    if (url.endsWith('/SHA256SUMS.sig') && setup.signature !== undefined) {
      return Promise.resolve(setup.signature);
    }
    return Promise.reject(new Error(`unexpected ${url}`));
  });
  const download = vi.fn<Http['download']>(async (_url, file, options) => {
    // Like the real download: the file arrives only when its checksum matches.
    if (sha256(content) !== options.hash.hex) throw new HttpError('damaged', 'damaged');
    await mkdir(join(file, '..'), { recursive: true });
    await writeFile(file, content);
    options.onProgress?.(content.length, content.length);
  });
  // Stands in for ditto unpacking the Mac zip.
  const run = vi.fn(async (command: string, args: string[]) => {
    if (command === 'ditto') {
      await mkdir(join(args[3] ?? '', 'CosmioCraft.app'), { recursive: true });
    }
  });
  const startDetached = vi.fn();
  const processes: UpdateProcesses = { run, startDetached };
  const states: AppUpdateState[] = [];
  const log = { info: vi.fn(), warn: vi.fn() };
  const app = createAppUpdater({
    http: fakeHttp({ getText, download }),
    log,
    current: '0.2.0',
    platform: setup.platform ?? 'windows',
    arch: setup.arch ?? 'arm64',
    install: setup.install,
    folder,
    pid: 4242,
    onChange: (state) => states.push(state),
    processes,
    releaseKeys: setup.releaseKeys,
  });
  return { app, folder, getText, download, run, startDetached, states, log };
}

describe('the app updating itself', () => {
  it('with keys, takes only a version that one of them signed', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const releaseKeys = {
      keys: [publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64')],
      unsigned: {},
    };
    const sums = `${sha256('new version')}  CosmioCraft-Setup.exe\n`;
    const signature = `${sign(null, Buffer.from(sums), privateKey).toString('base64')}\n`;
    const files = ['CosmioCraft-Setup.exe', 'SHA256SUMS', 'SHA256SUMS.sig'];
    const list = [release('0.2.1', {}, files), release('0.2.0')];
    const unsigned = { state: 'failed', problem: 'unsigned', retryAt: null };

    // No signature in the release: nothing is downloaded, and the release's page isn't offered either.
    const none = await updater({ install: { kind: 'windows' }, releaseKeys });
    expect(await none.app.check()).toEqual(unsigned);
    expect(none.download).not.toHaveBeenCalled();
    // A signature by another key, and one of a SHA256SUMS that changed since.
    const other = sign(null, Buffer.from(sums), generateKeyPairSync('ed25519').privateKey);
    const forged = await updater({
      install: { kind: 'windows' },
      releaseKeys,
      list,
      signature: other.toString('base64'),
    });
    expect(await forged.app.check()).toEqual(unsigned);
    const changed = await updater({
      install: { kind: 'windows' },
      releaseKeys,
      list,
      content: 'another file',
      signature,
    });
    expect(await changed.app.check()).toEqual(unsigned);
    expect(changed.download).not.toHaveBeenCalled();
    // A Mac copy that can't replace itself is sent to the page only of a signed release.
    const manual = await updater({
      install: { kind: 'mac', bundle: '/Volumes/CosmioCraft/CosmioCraft.app' },
      platform: 'mac',
      releaseKeys,
    });
    expect(await manual.app.check()).toEqual(unsigned);

    const signed = await updater({ install: { kind: 'windows' }, releaseKeys, list, signature });
    expect(await signed.app.check()).toEqual({ state: 'ready', version: '0.2.1' });
    expect(signed.download).toHaveBeenCalledTimes(1);
  });

  it('stays off in a development build', async () => {
    const { app, getText } = await updater({ install: null });
    expect(await app.check()).toEqual({ state: 'off' });
    expect(app.install(true)).toBeNull();
    expect(getText).not.toHaveBeenCalled();
  });

  it('on Windows, downloads the setup, checks it, and runs it silently to restart', async () => {
    const { app, folder, download, startDetached, states } = await updater({
      install: { kind: 'windows' },
    });
    expect(await app.check()).toEqual({ state: 'ready', version: '0.2.1' });
    expect(download).toHaveBeenCalledTimes(1);
    expect(download.mock.calls[0]?.[0]).toBe(`${DOWNLOAD}/app-v0.2.1/CosmioCraft-Setup.exe`);
    expect(states.map((s) => s.state)).toEqual(['checking', 'downloading', 'downloading', 'ready']);

    // A ready version waits for the restart; it isn't looked for again.
    await app.check();
    expect(download).toHaveBeenCalledTimes(1);

    const setup = join(folder, '0.2.1', 'CosmioCraft-Setup.exe');
    expect(app.install(true)).toEqual({ relaunch: null });
    expect(startDetached).toHaveBeenCalledWith(setup, ['/S', '--updated', '--force-run']);
    // Closing the app right after doesn't start it twice.
    expect(app.install(false)).toBeNull();
  });

  it('puts the update in without starting the app when the player closes it', async () => {
    const { app, startDetached } = await updater({ install: { kind: 'windows' } });
    await app.check();
    app.install(false);
    expect(startDetached.mock.calls[0]?.[1]).toEqual(['/S', '--updated']);
  });

  it('keeps a download that is already here and checked', async () => {
    const again = await updater({ install: { kind: 'windows' } });
    const kept = join(again.folder, '0.2.1', 'CosmioCraft-Setup.exe');
    await mkdir(join(kept, '..'), { recursive: true });
    await writeFile(kept, 'new version');
    await mkdir(join(again.folder, '0.1.9'), { recursive: true });
    expect((await again.app.check()).state).toBe('ready');
    expect(again.download).not.toHaveBeenCalled();
    // Older downloads go.
    expect(await readdir(again.folder)).toEqual(['0.2.1']);
  });

  it('refuses a download whose checksum is wrong, and looks again later', async () => {
    const { app, log } = await updater({
      install: { kind: 'windows' },
      sums: `${'0'.repeat(64)}  CosmioCraft-Setup.exe\n`,
    });
    expect(await app.check()).toEqual({ state: 'failed', problem: 'damaged', retryAt: null });
    expect(app.install(true)).toBeNull();
    expect(log.warn).toHaveBeenCalled();
  });

  it('is idle when this is the newest version, and clears old downloads', async () => {
    const { app, folder, download } = await updater({
      install: { kind: 'windows' },
      list: [release('0.2.0')],
    });
    await mkdir(join(folder, '0.2.0'), { recursive: true });
    expect(await app.check()).toEqual({ state: 'current' });
    expect(download).not.toHaveBeenCalled();
    expect(await readdir(folder)).toEqual([]);
  });

  it("points to the release page when there's no build for this computer", async () => {
    const { app, download } = await updater({
      install: { kind: 'appimage', file: join(await tempFolder(), 'CosmioCraft.AppImage') },
      platform: 'linux',
      list: [release('0.2.1', {}, ['CosmioCraft-Setup.exe', 'SHA256SUMS'])],
    });
    expect(await app.check()).toEqual({
      state: 'manual',
      version: '0.2.1',
      page: 'https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.2.1',
    });
    expect(download).not.toHaveBeenCalled();
  });

  it('on a Mac, unpacks the new app and swaps it in once the app has closed', async () => {
    const bundle = join(await tempFolder(), 'CosmioCraft.app');
    await mkdir(bundle);
    const { app, folder, run, startDetached } = await updater({
      install: { kind: 'mac', bundle },
      platform: 'mac',
    });
    expect((await app.check()).state).toBe('ready');
    const zip = join(folder, '0.2.1', 'CosmioCraft-mac-arm64.zip');
    const unpacked = join(folder, '0.2.1', 'app');
    expect(run).toHaveBeenCalledWith('ditto', ['-x', '-k', zip, unpacked]);
    app.install(true);
    expect(startDetached).toHaveBeenCalledWith('/bin/sh', [
      '-c',
      MAC_SWAP_SCRIPT,
      'cosmiocraft-update',
      '4242',
      bundle,
      join(unpacked, 'CosmioCraft.app'),
      '1',
    ]);
  });

  it("on a Mac, can't replace an app that runs from a hidden copy", async () => {
    const { app } = await updater({
      install: {
        kind: 'mac',
        bundle: '/private/var/folders/x/AppTranslocation/1/d/CosmioCraft.app',
      },
      platform: 'mac',
    });
    expect((await app.check()).state).toBe('manual');
  });

  it('on Linux, replaces the AppImage at once and starts the new one to restart', async () => {
    const file = join(await tempFolder(), 'CosmioCraft.AppImage');
    await writeFile(file, 'old version');
    const { app, folder } = await updater({
      install: { kind: 'appimage', file },
      platform: 'linux',
      arch: 'x64',
    });
    expect((await app.check()).state).toBe('ready');
    expect(await readFile(file, 'utf8')).toBe('new version');
    expect(await readdir(join(file, '..'))).toEqual(['CosmioCraft.AppImage']);
    expect(await readdir(folder)).toEqual([]);
    expect(app.install(true)).toEqual({ relaunch: file });
  });

  it('says why a look failed, and looks again when asked', async () => {
    const { app, getText, states } = await updater({ install: { kind: 'windows' } });
    getText.mockImplementationOnce(() => Promise.reject(new HttpError('offline', 'no answer')));
    expect(await app.check()).toEqual({ state: 'failed', problem: 'offline', retryAt: null });
    getText.mockImplementationOnce(() =>
      Promise.reject(new HttpError('rate-limited', 'limited', { status: 403, retryAt: 1_800_000 })),
    );
    expect(await app.check()).toEqual({
      state: 'failed',
      problem: 'rate-limited',
      retryAt: 1_800_000,
    });
    expect(await app.check()).toEqual({ state: 'ready', version: '0.2.1' });
    expect(states.map((s) => s.state)).toEqual([
      'checking',
      'failed',
      'checking',
      'failed',
      'checking',
      'downloading',
      'downloading',
      'ready',
    ]);
  });

  it('looks when the player asks, through the service', async () => {
    const { app } = await updater({ install: { kind: 'windows' }, list: [release('0.2.0')] });
    const handlers = appUpdateHandlers({ updater: app, restart: vi.fn() }, createTasks(vi.fn()), {
      info: vi.fn(),
      warn: vi.fn(),
    });
    expect(await handlers['app-update:check']()).toEqual({ state: 'current' });
  });

  it('finds its update behind a first page of pack and mod releases', async () => {
    const others = Array.from({ length: 60 }, (_, i) => ({
      tag_name: i % 2 === 0 ? `v1.0.${i}` : `cosmiocraft-0.3.${i}`,
      draft: false,
      prerelease: i % 2 === 1,
      assets: [],
    }));
    const { app, getText } = await updater({
      install: { kind: 'windows' },
      list: [...others, release('0.2.1'), release('0.2.0')],
    });
    expect(await app.check()).toEqual({ state: 'ready', version: '0.2.1' });
    expect(getText.mock.calls.filter(([url]) => isReleaseListPage(url))).toHaveLength(2);
  });

  it('never runs two looks at once', async () => {
    const { app, getText } = await updater({ install: { kind: 'windows' } });
    await Promise.all([app.check(), app.check()]);
    expect(getText.mock.calls.filter(([url]) => url === RELEASE_LIST_URL)).toHaveLength(1);
  });
});

// The script itself, run by the system's sh. ditto, xattr and open exist only on a Mac, so stand-ins on the PATH
// take their place and note each call. Windows has no /bin/sh; the Mac and Linux checks run these.
describe.skipIf(process.platform === 'win32')('the Mac swap script', () => {
  async function swap(ditto: string, start: '0' | '1') {
    const root = await tempFolder();
    const bin = join(root, 'bin');
    const calls = join(root, 'calls.txt');
    await mkdir(bin);
    for (const [name, body] of Object.entries({ ditto, xattr: 'exit 0', open: 'exit 0' })) {
      const script = `#!/bin/sh\necho "${name} $*" >> "$CALLS"\n${body}\n`;
      await writeFile(join(bin, name), script, { mode: 0o755 });
    }
    const app = join(root, 'Applications', 'CosmioCraft.app');
    await mkdir(join(app, 'Contents'), { recursive: true });
    await writeFile(join(app, 'Contents', 'old'), 'old');
    const staged = join(root, 'updates', '0.2.1', 'app', 'CosmioCraft.app');
    await mkdir(join(staged, 'Contents'), { recursive: true });
    await writeFile(join(staged, 'Contents', 'new'), 'new');
    // A process that has already ended, so the script doesn't wait for it.
    const ended = spawnSync('/bin/sh', ['-c', 'exit 0']).pid;
    const run = spawnSync(
      '/bin/sh',
      ['-c', MAC_SWAP_SCRIPT, 'cosmiocraft-update', String(ended), app, staged, start],
      {
        env: { ...process.env, CALLS: calls, PATH: `${bin}:${process.env.PATH ?? ''}` },
        encoding: 'utf8',
        timeout: 20_000,
      },
    );
    const called = (await readFile(calls, 'utf8').catch(() => '')).split('\n');
    return { app, staged, run, called };
  }

  it('swaps the new app in, removes both copies it moved, and opens it', async () => {
    const { app, staged, run, called } = await swap('cp -R "$1" "$2"', '1');
    expect(run.status).toBe(0);
    expect(await readdir(join(app, 'Contents'))).toEqual(['new']);
    expect(await readdir(join(app, '..'))).toEqual(['CosmioCraft.app']);
    expect(await readdir(join(staged, '..'))).toEqual([]);
    expect(called).toContain(`xattr -dr com.apple.quarantine ${app}`);
    expect(called).toContain(`open ${app}`);
  });

  it('puts the old app back when the copy fails half-way, and keeps the new one for later', async () => {
    const { app, staged, called } = await swap(
      'mkdir -p "$2/Contents" && touch "$2/Contents/half"; exit 1',
      '0',
    );
    expect(await readdir(join(app, 'Contents'))).toEqual(['old']);
    expect(await readdir(join(app, '..'))).toEqual(['CosmioCraft.app']);
    expect(await readdir(join(staged, 'Contents'))).toEqual(['new']);
    expect(called.some((line) => line.startsWith('open '))).toBe(false);
  });
});

describe('the restart button', () => {
  it('restarts into the ready version, but not while an install runs', async () => {
    const { app } = await updater({ install: { kind: 'windows' } });
    await app.check();
    const restart = vi.fn();
    const tasks = createTasks(vi.fn());
    const log = { info: vi.fn(), warn: vi.fn() };
    const handlers = appUpdateHandlers({ updater: app, restart }, tasks, log);
    expect(await handlers['app-update:get']()).toEqual({ state: 'ready', version: '0.2.1' });

    let finish: () => void = () => undefined;
    const job = tasks.run('install', () => new Promise<void>((resolve) => (finish = resolve)));
    expect(await handlers['app-update:restart']()).toEqual({ ok: false, problem: 'busy' });
    finish();
    await job;

    expect(await handlers['app-update:restart']()).toEqual({ ok: true, value: null });
    expect(restart).toHaveBeenCalledWith(null);
  });

  it('answers off without an updater', async () => {
    const handlers = appUpdateHandlers(undefined, createTasks(vi.fn()), {
      info: vi.fn(),
      warn: vi.fn(),
    });
    expect(await handlers['app-update:get']()).toEqual({ state: 'off' });
    expect((await handlers['app-update:restart']()).ok).toBe(false);
  });
});
