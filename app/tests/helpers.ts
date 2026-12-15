// Stand-ins for tests: temporary folders that are removed afterwards. Tests never touch real game folders.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, vi } from 'vitest';
import type { Http } from '../src/core/http.ts';
import type { PerfSystem } from '../src/core/perf/sampler.ts';
import type { ServiceParts } from '../src/core/service.ts';

const made: string[] = [];

afterEach(async () => {
  await Promise.all(made.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

export async function tempFolder(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'cosmiocraft-test-'));
  made.push(dir);
  return dir;
}

/** The parts the screenshots and performance pages use, standing in for a computer that has nothing to show. */
export function quietParts(
  home: string,
): Pick<ServiceParts, 'openFile' | 'pictures' | 'perf' | 'checksFolder'> {
  return {
    openFile: vi.fn(() => Promise.resolve()),
    pictures: { thumbnail: () => Promise.resolve(null), copy: () => Promise.resolve(false) },
    perf: quietPerf(),
    checksFolder: join(home, 'checks'),
  };
}

/** A computer whose running programs can't be read. */
export function quietPerf(overrides: Partial<PerfSystem> = {}): PerfSystem {
  const nothing = () => Promise.reject(new Error('Not in this test'));
  return {
    platform: 'linux',
    run: nothing,
    readFile: nothing,
    readdir: nothing,
    converse: () => ({ ask: () => Promise.resolve(null), close: () => undefined }),
    writeScript: nothing,
    memory: () => ({ total: 16 * 1024 ** 3, available: 8 * 1024 ** 3 }),
    onBattery: () => null,
    clock: () => Date.now(),
    systemRoot: 'C:\\Windows',
    ...overrides,
  };
}

/** A stand-in for the web: only the given requests work; anything else fails the test. */
export function fakeHttp(parts: Partial<Http>): Http {
  const missing = (name: string) => () =>
    Promise.reject(new Error(`The test didn't expect ${name}`));
  const getText = parts.getText ?? missing('getText');
  return {
    getText,
    getBytes: parts.getBytes ?? missing('getBytes'),
    // A stand-in that has never seen an ETag: every answer is new, from getText.
    getTextIfChanged:
      parts.getTextIfChanged ??
      (async (url, options) => ({
        changed: true,
        text: await getText(url, options),
        etag: null,
      })),
    download: parts.download ?? missing('download'),
    postForm: parts.postForm ?? missing('postForm'),
  };
}
