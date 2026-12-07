// Checking files already on the computer against the checksums the pack lists.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';

export type HashAlgorithm = 'sha256' | 'sha512';

/** The file's checksum in lowercase hex, or null if it can't be read. Stops when `signal` is aborted. */
export async function hashFile(
  path: string,
  algorithm: HashAlgorithm,
  signal?: AbortSignal,
): Promise<string | null> {
  const hash = createHash(algorithm);
  try {
    const stream = createReadStream(path, signal === undefined ? {} : { signal });
    for await (const chunk of stream) hash.update(chunk as Buffer);
  } catch (error) {
    if (signal?.aborted === true) throw error;
    return null;
  }
  return hash.digest('hex');
}

/** The size of a file, or null if there is no file there. */
export async function fileSize(path: string): Promise<number | null> {
  const info = await stat(path).catch(() => null);
  return info?.isFile() === true ? info.size : null;
}

/** True if the file is there with this size and (when `algorithm` is given) this checksum. */
export async function fileMatches(
  path: string,
  expected: { size?: number; algorithm?: HashAlgorithm; hex?: string },
  signal?: AbortSignal,
): Promise<boolean> {
  const size = await fileSize(path);
  if (size === null || (expected.size !== undefined && size !== expected.size)) return false;
  if (expected.algorithm === undefined || expected.hex === undefined) return true;
  return (await hashFile(path, expected.algorithm, signal)) === expected.hex.toLowerCase();
}
