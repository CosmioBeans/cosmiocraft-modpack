// An install puts in the version it was asked for, or the newest; never an older cached copy in its place.
import { describe, expect, it, vi } from 'vitest';
import { HttpError } from '../src/core/http.ts';
import { PackDataError, type PackData } from '../src/core/pack/data.ts';
import type { LatestPack, PackReleaseRef, PackSource } from '../src/core/pack/source.ts';
import {
  checkRelease,
  createPackDataAccess,
  packToInstall,
} from '../src/core/service/pack-data.ts';
import { RequestError } from '../src/core/request-error.ts';

const data = (version: string) => ({ release: { version } }) as unknown as PackData;
const ref = (version: string) => ({ version }) as PackReleaseRef;
const quiet = { info: () => undefined, warn: () => undefined };

function source(parts: Partial<PackSource>): PackSource {
  return {
    findLatest: () => Promise.reject(new Error('not here')),
    findVersion: (version) => Promise.resolve(ref(version)),
    load: (release) => Promise.resolve(data(release.version)),
    loadNewestCached: () => Promise.resolve(data('0.9.0')),
    loadCached: () => Promise.resolve(null),
    loadLatest: () => Promise.reject(new Error('not here')),
    ...parts,
  };
}

const failed = (problem: LatestPack['problem']): LatestPack => ({
  data: null,
  release: null,
  problem,
  appMin: null,
  retryAt: null,
  cached: data('0.9.0'),
});

describe('the pack an install puts in', () => {
  it('is the version the screen announced', async () => {
    const load = vi.fn((release: PackReleaseRef) => Promise.resolve(data(release.version)));
    const found = await packToInstall(source({ load }), '1.2.1');
    expect(found.release.version).toBe('1.2.1');
  });

  it('fails with the reason when that version cannot be used', async () => {
    const tooNew = source({
      load: () =>
        Promise.reject(new PackDataError('needs-newer-app', 'needs app 9', { appMin: '9.0.0' })),
    });
    await expect(packToInstall(tooNew, '1.2.1')).rejects.toMatchObject({
      problem: 'needs-newer-app',
    });
    const limited = source({
      findVersion: () => Promise.reject(new HttpError('rate-limited', 'limited', { status: 429 })),
    });
    await expect(packToInstall(limited, '1.2.1')).rejects.toMatchObject({
      problem: 'rate-limited',
    });
    const damaged = source({ load: () => Promise.reject(new HttpError('damaged', 'damaged')) });
    await expect(packToInstall(damaged, '1.2.1')).rejects.toMatchObject({
      problem: 'bad-release',
    });
    await expect(packToInstall(source({}), '../1.2.1')).rejects.toBeInstanceOf(RequestError);
  });

  it("is that version's own cached copy when GitHub cannot be reached", async () => {
    const offline = source({
      findVersion: () => Promise.reject(new HttpError('offline', 'no')),
      loadCached: (version) => Promise.resolve(version === '1.2.0' ? data('1.2.0') : null),
    });
    expect((await packToInstall(offline, '1.2.0')).release.version).toBe('1.2.0');
    await expect(packToInstall(offline, '1.2.1')).rejects.toMatchObject({ problem: 'offline' });
    // A damaged release is never replaced by a cached copy.
    const damaged = source({
      load: () => Promise.reject(new HttpError('damaged', 'damaged')),
      loadCached: () => Promise.resolve(data('1.2.0')),
    });
    await expect(packToInstall(damaged, '1.2.0')).rejects.toMatchObject({
      problem: 'bad-release',
    });
  });

  it('is the newest otherwise, and never an older cached copy', async () => {
    const newest = source({
      loadLatest: () => Promise.resolve({ ...failed(null), data: data('1.3.0'), cached: null }),
    });
    expect((await packToInstall(newest, undefined)).release.version).toBe('1.3.0');
    for (const problem of ['offline', 'rate-limited', 'bad-release', 'needs-newer-app'] as const) {
      const away = source({ loadLatest: () => Promise.resolve(failed(problem)) });
      await expect(packToInstall(away, undefined)).rejects.toMatchObject({ problem });
    }
    const none = source({ loadLatest: () => Promise.resolve(failed('no-release')) });
    await expect(packToInstall(none, undefined)).rejects.toMatchObject({ problem: 'bad-release' });
  });
});

describe("the installed version's data", () => {
  it('comes from its own cached copy before any other when GitHub cannot be reached', async () => {
    const offline = source({
      findVersion: () => Promise.reject(new HttpError('offline', 'no')),
      loadCached: (version) => Promise.resolve(version === '1.2.0' ? data('1.2.0') : null),
    });
    const access = createPackDataAccess(offline, quiet);
    expect((await access.forVersion('1.2.0'))?.release.version).toBe('1.2.0');
    expect((await access.forVersion('1.1.0'))?.release.version).toBe('0.9.0');
  });
});

describe('whether a version is a published release', () => {
  it('is published when the cache has it, or GitHub has its checksums', async () => {
    const cached = source({
      loadCached: () => Promise.resolve(data('1.2.0')),
      findVersion: () => Promise.reject(new HttpError('offline', 'no')),
    });
    expect(await checkRelease(cached, '1.2.0')).toEqual({ state: 'published', version: '1.2.0' });
    expect(await checkRelease(source({}), '1.2.1')).toEqual({
      state: 'published',
      version: '1.2.1',
    });
  });

  it('is not published when GitHub has no such release', async () => {
    const missing = source({
      findVersion: () => Promise.reject(new HttpError('status', 'not found', { status: 404 })),
    });
    expect(await checkRelease(missing, '1.9.0')).toEqual({
      state: 'not-published',
      version: '1.9.0',
    });
  });

  it('says why when GitHub cannot tell', async () => {
    const offline = source({ findVersion: () => Promise.reject(new HttpError('offline', 'no')) });
    expect(await checkRelease(offline, '1.9.0')).toEqual({
      state: 'unknown',
      version: '1.9.0',
      problem: 'offline',
    });
    await expect(checkRelease(source({}), 'latest')).rejects.toBeInstanceOf(RequestError);
  });
});
