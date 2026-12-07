// Stand-ins for tests: temporary folders that are removed afterwards. Tests never touch real game folders.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach } from 'vitest';
import type { Http } from '../src/core/http.ts';

const made: string[] = [];

afterEach(async () => {
  await Promise.all(made.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

export async function tempFolder(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'cosmiocraft-test-'));
  made.push(dir);
  return dir;
}

/** A stand-in for the web: only the given requests work; anything else fails the test. */
export function fakeHttp(parts: Partial<Http>): Http {
  const missing = (name: string) => () =>
    Promise.reject(new Error(`The test didn't expect ${name}`));
  return {
    getText: parts.getText ?? missing('getText'),
    getBytes: parts.getBytes ?? missing('getBytes'),
    download: parts.download ?? missing('download'),
  };
}
