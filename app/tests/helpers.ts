// Stand-ins for tests: temporary folders that are removed afterwards. Tests never touch real game folders.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach } from 'vitest';

const made: string[] = [];

afterEach(async () => {
  await Promise.all(made.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

export async function tempFolder(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'cosmiocraft-test-'));
  made.push(dir);
  return dir;
}
