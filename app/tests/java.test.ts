import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { fakeHttp, tempFolder } from './helpers.ts';
import { writeZip } from '../src/core/archive/zip.ts';
import { userDirs } from '../src/core/game/folders.ts';
import { HttpError, type DownloadOptions } from '../src/core/http.ts';
import {
  downloadTemurin,
  findJava,
  javaPlaces,
  JavaDownloadError,
  parseJavaMajor,
  parseJavaVersionOutput,
  pickTemurinPackage,
  readJavaMajor,
  temurinArch,
  temurinListUrl,
  type JavaPlace,
  type RunJava,
} from '../src/core/install/java.ts';

const JAVA_21 =
  'openjdk version "21.0.5" 2024-10-15 LTS\nOpenJDK Runtime Environment Temurin-21.0.5+11';
const JAVA_17 = 'openjdk version "17.0.13" 2024-10-15\n';

/** A stand-in for running java: each program answers with fixed output, and every run is recorded. */
function fakeRun(answers: (exe: string) => string | null) {
  const runs: string[] = [];
  const run: RunJava = (exe, args) => {
    runs.push(exe);
    expect(args).toEqual(['-version']);
    const output = answers(exe);
    return output === null ? Promise.reject(new Error("doesn't run")) : Promise.resolve(output);
  };
  return { run, runs };
}

async function makeFile(path: string, text = ''): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
}

describe('Java versions', () => {
  it('reads version numbers old and new', () => {
    expect(parseJavaMajor('21.0.5')).toBe(21);
    expect(parseJavaMajor('1.8.0_392')).toBe(8);
    expect(parseJavaMajor('17-ea')).toBe(17);
    expect(parseJavaMajor('nope')).toBeNull();
  });

  it('reads what java -version prints', () => {
    expect(parseJavaVersionOutput(JAVA_21)).toBe(21);
    expect(parseJavaVersionOutput('java version "1.8.0_392"\nJava(TM) SE Runtime')).toBe(8);
    expect(
      parseJavaVersionOutput('Picked up JAVA_TOOL_OPTIONS: -Dx=1\nopenjdk version "21" 2023-09-19'),
    ).toBe(21);
    expect(parseJavaVersionOutput('Error: could not open jvm.cfg')).toBeNull();
  });

  it('reads the release file, or the launcher folder name', async () => {
    const dir = await tempFolder();
    await makeFile(
      join(dir, 'jdk', 'release'),
      'IMPLEMENTOR="Eclipse Adoptium"\nJAVA_VERSION="17.0.2"\n',
    );
    expect(await readJavaMajor(join(dir, 'jdk'))).toBe(17);
    expect(await readJavaMajor(join(dir, 'runtime', 'java-runtime-delta', 'linux', 'x'))).toBe(21);
    expect(await readJavaMajor(join(dir, 'runtime', 'java-runtime-gamma'))).toBe(17);
    expect(await readJavaMajor(join(dir, 'somewhere'))).toBeNull();
  });
});

describe('where Java is looked for', () => {
  const folders = (places: JavaPlace[]) => places.map((p) => `${p.source} ${p.folder} ${p.depth}`);

  it('on Windows', () => {
    const dirs = userDirs('windows', 'C:\\Users\\Ana', {
      APPDATA: 'C:\\Users\\Ana\\AppData\\Roaming',
    });
    const places = javaPlaces(
      dirs,
      'C:\\Users\\Ana\\AppData\\Roaming\\.minecraft',
      'C:\\Data\\java',
      {
        JAVA_HOME: '"C:\\Program Files\\Java\\jdk-21"',
        Path: 'C:\\Windows\\system32;C:\\Tools\\jdk\\bin;relative\\bin;;',
        LOCALAPPDATA: 'C:\\Users\\Ana\\AppData\\Local',
        ProgramFiles: 'C:\\Program Files',
        'ProgramFiles(x86)': 'C:\\Program Files (x86)',
      },
    );
    const list = folders(places);
    expect(list.slice(0, 4)).toEqual([
      'launcher C:\\Users\\Ana\\AppData\\Roaming\\.minecraft\\runtime 6',
      'launcher C:\\Users\\Ana\\AppData\\Local\\Packages\\Microsoft.4297127D64EC6_8wekyb3d8bbwe\\LocalCache\\Local\\runtime 6',
      'launcher C:\\Program Files (x86)\\Minecraft Launcher\\runtime 6',
      'launcher C:\\Users\\Ana\\AppData\\Roaming\\sklauncher 5',
    ]);
    expect(list).toContain('java-home C:\\Program Files\\Java\\jdk-21 0');
    expect(list).toContain('path C:\\Tools\\jdk 0');
    expect(list.filter((l) => l.startsWith('path '))).toHaveLength(1);
    expect(list).toContain('system C:\\Program Files\\Eclipse Adoptium 2');
    expect(list).toContain('system C:\\Program Files (x86)\\Java 2');
    expect(list.at(-1)).toBe('app C:\\Data\\java 3');
  });

  it('on macOS, without the /usr/bin/java that only offers to install Java', () => {
    const dirs = userDirs('mac', '/Users/ana', {});
    const list = folders(
      javaPlaces(dirs, '/Users/ana/Library/Application Support/minecraft', '/data/java', {
        PATH: '/usr/bin:/opt/homebrew/opt/openjdk@21/bin:/usr/sbin',
      }),
    );
    expect(list[0]).toBe('launcher /Users/ana/Library/Application Support/minecraft/runtime 6');
    expect(list.filter((l) => l.startsWith('path '))).toEqual([
      'path /opt/homebrew/opt/openjdk@21 0',
    ]);
    expect(list).toContain('system /Library/Java/JavaVirtualMachines 3');
    expect(list).toContain('system /Users/ana/Library/Java/JavaVirtualMachines 3');
    expect(list.at(-1)).toBe('app /data/java 3');
  });

  it('on Linux, with the Flatpak launcher and the usual folders', () => {
    const dirs = userDirs('linux', '/home/ana', {});
    const list = folders(
      javaPlaces(dirs, '/games/mc', '/data/java', { PATH: '/usr/local/bin:/usr/bin' }),
    );
    expect(list.slice(0, 3)).toEqual([
      'launcher /games/mc/runtime 6',
      'launcher /home/ana/.minecraft/runtime 6',
      'launcher /home/ana/.var/app/com.mojang.Minecraft/.minecraft/runtime 6',
    ]);
    expect(list).toContain('path /usr 0');
    expect(list).toContain('system /usr/lib/jvm 1');
    expect(list).toContain('system /home/ana/.sdkman/candidates/java 1');
  });
});

describe('finding Java', () => {
  it("takes the launcher's Java 21 and skips other versions without running them", async () => {
    const root = await tempFolder();
    const runtime = join(root, 'runtime');
    const gamma = join(runtime, 'java-runtime-gamma', 'linux', 'java-runtime-gamma');
    const delta = join(runtime, 'java-runtime-delta', 'linux', 'java-runtime-delta');
    await makeFile(join(gamma, 'bin', 'java'));
    await makeFile(join(delta, 'bin', 'java'));
    const { run, runs } = fakeRun(() => JAVA_21);
    const java = await findJava({
      platform: 'linux',
      places: [{ folder: runtime, depth: 6, source: 'launcher' }],
      run,
    });
    expect(java).toEqual({
      home: delta,
      exe: join(delta, 'bin', 'java'),
      major: 21,
      source: 'launcher',
    });
    expect(runs).toEqual([join(delta, 'bin', 'java')]);
  });

  it('asks a Java that says nothing, skips one that does not run, and looks at each folder once', async () => {
    const root = await tempFolder();
    const broken = join(root, 'broken');
    const old = join(root, 'old');
    const good = join(root, 'tools', 'jdk');
    await makeFile(join(broken, 'bin', 'java.exe'));
    await makeFile(join(old, 'bin', 'java.exe'), '');
    await makeFile(join(old, 'release'), 'JAVA_VERSION="1.8.0_392"');
    await makeFile(join(good, 'bin', 'java.exe'));
    const { run, runs } = fakeRun((exe) => (exe.startsWith(broken) ? null : JAVA_21));
    const java = await findJava({
      platform: 'windows',
      places: [
        { folder: broken, depth: 0, source: 'java-home' },
        { folder: old, depth: 0, source: 'path' },
        { folder: broken, depth: 0, source: 'path' },
        { folder: join(root, 'tools'), depth: 2, source: 'system' },
      ],
      run,
    });
    expect(java?.home).toBe(good);
    expect(java?.source).toBe('system');
    expect(runs).toEqual([join(broken, 'bin', 'java.exe'), join(good, 'bin', 'java.exe')]);
  });

  it('finds nothing when no Java 21 runs', async () => {
    const root = await tempFolder();
    await makeFile(join(root, 'jdk', 'bin', 'java'));
    const { run } = fakeRun(() => JAVA_17);
    expect(
      await findJava({ platform: 'mac', places: [{ folder: root, depth: 3, source: 'app' }], run }),
    ).toBeNull();
  });
});

// ---------------------------------------------------------------- Temurin

/** A minimal .tar.gz of files, enough for the archive reader. */
function tarGz(files: { name: string; data: string; mode?: number }[]): Uint8Array {
  const blocks: Buffer[] = [];
  for (const file of files) {
    const data = Buffer.from(file.data);
    const h = Buffer.alloc(512);
    h.write(file.name, 0, 100, 'utf8');
    h.write(`${(file.mode ?? 0o644).toString(8).padStart(7, '0')}\0`, 100, 'latin1');
    h.write('0001750\0', 108, 'latin1');
    h.write('0001750\0', 116, 'latin1');
    h.write(`${data.length.toString(8).padStart(11, '0')}\0`, 124, 'latin1');
    h.write('14707734560\0', 136, 'latin1');
    h.write('0', 156, 'latin1');
    h.write('ustar\x0000', 257, 'latin1');
    h.write('        ', 148, 'latin1');
    let sum = 0;
    for (const b of h) sum += b;
    h.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'latin1');
    blocks.push(h, data, Buffer.alloc((512 - (data.length % 512)) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(blocks));
}

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

function listing(name: string, bytes: Uint8Array, link?: string): string {
  return JSON.stringify([
    {
      binary: {
        package: {
          name,
          link:
            link ?? `https://github.com/adoptium/temurin21-binaries/releases/download/x/${name}`,
          checksum: sha256(bytes),
          size: bytes.length,
        },
      },
    },
  ]);
}

/** Adoptium and GitHub stand-ins: each list address answers with its text, and the archive downloads. */
function temurinWeb(lists: Record<string, string>, archive: Uint8Array) {
  const asked: string[] = [];
  const http = fakeHttp({
    getText: (url) => {
      asked.push(url);
      return Promise.resolve(lists[url] ?? '[]');
    },
    download: async (url: string, file: string, options: DownloadOptions) => {
      asked.push(url);
      if (sha256(archive) !== options.hash.hex) throw new HttpError('damaged', 'wrong checksum');
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, archive);
    },
  });
  return { http, asked };
}

describe('downloading Temurin', () => {
  it('names the processor and the list as Adoptium does', () => {
    expect(temurinArch('x64')).toBe('x64');
    expect(temurinArch('arm64')).toBe('aarch64');
    expect(temurinArch('ia32')).toBeNull();
    expect(temurinListUrl('mac', 'aarch64')).toBe(
      'https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture=aarch64&image_type=jre&os=mac&vendor=eclipse',
    );
  });

  it('picks only a checked archive of the right kind from a site the app uses', () => {
    const item = (name: string, link: string, checksum = 'a'.repeat(64)) => ({
      binary: { package: { name, link, checksum, size: 10 } },
    });
    const gh = 'https://github.com/adoptium/x/';
    expect(pickTemurinPackage({}, 'windows')).toBeNull();
    expect(
      pickTemurinPackage(
        [
          item('jre.msi', `${gh}jre.msi`),
          item('jre.zip', 'https://example.com/jre.zip'),
          item('jre.zip', `${gh}jre.zip`, 'xyz'),
          item('jre.zip', `${gh}jre.zip`, 'B'.repeat(64)),
        ],
        'windows',
      ),
    ).toEqual({ name: 'jre.zip', link: `${gh}jre.zip`, sha256: 'b'.repeat(64), size: 10 });
    expect(pickTemurinPackage([item('jre.zip', `${gh}jre.zip`)], 'linux')).toBeNull();
  });

  it("puts a Windows zip in the app's Java folder, replacing an older copy", async () => {
    const javaRoot = await tempFolder();
    await makeFile(join(javaRoot, '21', 'bin', 'java.exe'), 'old');
    const zip = writeZip([
      { name: 'jdk-21.0.5+11-jre/bin/java.exe', data: 'new java' },
      { name: 'jdk-21.0.5+11-jre/release', data: 'JAVA_VERSION="21.0.5"' },
    ]);
    const name = 'OpenJDK21U-jre_x64_windows_hotspot_21.0.5_11.zip';
    const { http, asked } = temurinWeb(
      { [temurinListUrl('windows', 'x64')]: listing(name, zip) },
      zip,
    );
    const { run } = fakeRun(() => JAVA_21);
    const progress: number[] = [];
    const java = await downloadTemurin({
      http,
      platform: 'windows',
      arch: 'x64',
      javaRoot,
      run,
      onProgress: (received) => progress.push(received),
    });
    expect(java).toEqual({
      home: join(javaRoot, '21'),
      exe: join(javaRoot, '21', 'bin', 'java.exe'),
      major: 21,
      source: 'app',
    });
    expect(await readFile(java.exe, 'utf8')).toBe('new java');
    expect(await readdir(javaRoot)).toEqual(['21']);
    expect(asked).toHaveLength(2);
  });

  it('keeps macOS Java in its bundle, and takes the x64 build when there is no ARM one', async () => {
    const javaRoot = await tempFolder();
    const archive = tarGz([
      { name: 'jdk-21.0.5+11-jre/Contents/Home/bin/java', data: 'java', mode: 0o755 },
      { name: 'jdk-21.0.5+11-jre/Contents/Info.plist', data: '<plist/>' },
    ]);
    const name = 'OpenJDK21U-jre_x64_mac_hotspot_21.0.5_11.tar.gz';
    const { http, asked } = temurinWeb(
      { [temurinListUrl('mac', 'x64')]: listing(name, archive) },
      archive,
    );
    const { run } = fakeRun(() => JAVA_21);
    const java = await downloadTemurin({ http, platform: 'mac', arch: 'arm64', javaRoot, run });
    expect(java.home).toBe(join(javaRoot, '21', 'Contents', 'Home'));
    expect(java.exe).toBe(join(javaRoot, '21', 'Contents', 'Home', 'bin', 'java'));
    expect(asked.slice(0, 2)).toEqual([
      temurinListUrl('mac', 'aarch64'),
      temurinListUrl('mac', 'x64'),
    ]);
  });

  it('refuses a download that is not a Java 21 that runs, and leaves nothing behind', async () => {
    const javaRoot = await tempFolder();
    const archive = tarGz([{ name: 'jdk/bin/java', data: 'java', mode: 0o755 }]);
    const name = 'jre_x64_linux.tar.gz';
    const { http } = temurinWeb(
      { [temurinListUrl('linux', 'x64')]: listing(name, archive) },
      archive,
    );
    const { run } = fakeRun(() => JAVA_17);
    const error = await downloadTemurin({
      http,
      platform: 'linux',
      arch: 'x64',
      javaRoot,
      run,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(JavaDownloadError);
    expect((error as JavaDownloadError).problem).toBe('not-java');
    expect(await readdir(javaRoot)).toEqual([]);
  });

  it('says when there is nothing for this computer', async () => {
    const javaRoot = await tempFolder();
    const { run } = fakeRun(() => JAVA_21);
    const none = temurinWeb({}, new Uint8Array());
    await expect(
      downloadTemurin({ http: none.http, platform: 'linux', arch: 'arm64', javaRoot, run }),
    ).rejects.toMatchObject({ problem: 'not-listed' });
    expect(none.asked).toEqual([temurinListUrl('linux', 'aarch64')]);
    await expect(
      downloadTemurin({ http: none.http, platform: 'linux', arch: 'ia32', javaRoot, run }),
    ).rejects.toMatchObject({ problem: 'unsupported' });
    const notJson = fakeHttp({ getText: () => Promise.resolve('<html>') });
    await expect(
      downloadTemurin({ http: notJson, platform: 'linux', arch: 'x64', javaRoot, run }),
    ).rejects.toMatchObject({ problem: 'bad-answer' });
  });
});
