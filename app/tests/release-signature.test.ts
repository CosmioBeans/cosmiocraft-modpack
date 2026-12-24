import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { RELEASE_KEYS } from '../src/core/release-keys.ts';
import {
  checkReleaseSums,
  isListedUnsigned,
  isSigned,
  signingOff,
} from '../src/core/release-signature.ts';

/** A key pair made for the test, with the public key as the key list holds one. */
function pair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return {
    key: publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64'),
    sign: (text: string) => sign(null, Buffer.from(text), privateKey).toString('base64'),
  };
}

const SUMS = `${'a'.repeat(64)}  CosmioCraft-9.9.9.zip\n`;

describe('release signatures', () => {
  it("the app's key list is the pack's", async () => {
    const file = await readFile(join(import.meta.dirname, '../../pack/release-keys.json'), 'utf8');
    expect(RELEASE_KEYS).toEqual(JSON.parse(file));
  });

  it('reads a signature that tools/ReleaseKey.java made', () => {
    // A key made for this test alone; its private half was deleted.
    const keys = { keys: ['6vIIX0WKHs9UEQ8Rm2yPkPvnvk1ITY2F6c6NwnnSNXA='], unsigned: {} };
    const signature =
      'UPw61HK9e9/JkvgYCqqBgYLVmrHk4b8h58BcJ4Qxy2cQRV3sWs9nthzXWFQUfVYBsaJsl75fTH+/0WJi6HCiBA==';
    expect(isSigned(SUMS, `${signature}\n`, keys)).toBe(true);
    expect(isSigned(SUMS.replace('9.9.9', '9.9.8'), signature, keys)).toBe(false);
  });

  it('takes a signature by any one of the keys, and no other', () => {
    const first = pair();
    const spare = pair();
    const stranger = pair();
    const keys = { keys: [first.key, spare.key], unsigned: {} };
    expect(isSigned(SUMS, first.sign(SUMS), keys)).toBe(true);
    expect(isSigned(SUMS, spare.sign(SUMS), keys)).toBe(true);
    expect(isSigned(SUMS, stranger.sign(SUMS), keys)).toBe(false);
    expect(isSigned(`${SUMS}\n`, first.sign(SUMS), keys)).toBe(false);
    for (const odd of [
      '',
      'not a signature',
      first.sign(SUMS).slice(0, 40),
      `${first.sign(SUMS)}x`,
    ]) {
      expect(isSigned(SUMS, odd, keys)).toBe(false);
    }
    // A key that isn't one is skipped, not an error.
    expect(isSigned(SUMS, first.sign(SUMS), { keys: ['c2hvcnQ=', first.key], unsigned: {} })).toBe(
      true,
    );
  });

  it('checks nothing while there is no key', async () => {
    const none = { keys: [], unsigned: {} };
    expect(signingOff(none)).toBe(true);
    const read = vi.fn(() => Promise.resolve(null));
    await checkReleaseSums(SUMS, read, { keys: none });
    expect(read).not.toHaveBeenCalled();
  });

  it('with a key, needs a signature or a listed release from before signing', async () => {
    const key = pair();
    const digest = createHash('sha256').update(SUMS).digest('hex');
    const keys = { keys: [key.key], unsigned: { '1.6.4': digest } };
    expect(signingOff(keys)).toBe(false);
    expect(isListedUnsigned('1.6.4', SUMS, keys)).toBe(true);
    expect(isListedUnsigned('1.6.4', `${SUMS} `, keys)).toBe(false);
    expect(isListedUnsigned('1.6.5', SUMS, keys)).toBe(false);
    expect(isListedUnsigned('constructor', SUMS, keys)).toBe(false);

    const read = vi.fn(() => Promise.resolve<string | null>(null));
    await checkReleaseSums(SUMS, read, { packVersion: '1.6.4', keys });
    expect(read).not.toHaveBeenCalled();
    // The list is for pack releases: an app release with the same SHA256SUMS still needs its signature.
    await expect(checkReleaseSums(SUMS, read, { keys })).rejects.toMatchObject({
      problem: 'missing',
    });
    await expect(
      checkReleaseSums(SUMS, read, { packVersion: '1.6.5', keys }),
    ).rejects.toMatchObject({
      problem: 'missing',
    });
    const wrong = () => Promise.resolve(pair().sign(SUMS));
    await expect(
      checkReleaseSums(SUMS, wrong, { packVersion: '1.6.5', keys }),
    ).rejects.toMatchObject({ problem: 'wrong' });
    await checkReleaseSums(SUMS, () => Promise.resolve(key.sign(SUMS)), {
      packVersion: '1.6.5',
      keys,
    });
  });
});
