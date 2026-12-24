// Whether a release on GitHub is the pack's own. A release's SHA256SUMS lists the checksums of its files, and every
// download is checked against it; SHA256SUMS.sig beside it is an Ed25519 signature of that file, in base64, by a key
// that is on the releaser's computer and never on GitHub. So a release that someone published with the GitHub
// account alone is not installed: its checksums match, and its signature doesn't.
//
// The keys are the ones this app was built with (release-keys.ts); any one of them may have signed. With no key
// there, the pack is not signed yet and nothing is checked. Pack releases from before signing stay installable:
// the list names each by the checksum of the SHA256SUMS it was published with. The server updater does the same
// (ReleaseKeys.java in server/dashboard).
import { createHash, createPublicKey, verify } from 'node:crypto';
import { RELEASE_KEYS, type ReleaseKeys } from './release-keys.ts';

export type { ReleaseKeys };

/** The signature's file in a release, beside SHA256SUMS. */
export const SIGNATURE_FILE = 'SHA256SUMS.sig';
/** A signature is 88 characters and a line end; anything much longer is not one. */
export const SIGNATURE_MAX_BYTES = 1024;

/** What comes before the 32 bytes of an Ed25519 public key in the form Node reads (SubjectPublicKeyInfo). */
const KEY_HEAD = Buffer.from('302a300506032b6570032100', 'hex');

/** Why a release isn't taken as the pack's own. */
export type SignatureProblem =
  /** The release has no SHA256SUMS.sig. */
  | 'missing'
  /** Its signature is by none of the app's keys, or SHA256SUMS changed after it was signed. */
  | 'wrong';

export class ReleaseSignatureError extends Error {
  override name = 'ReleaseSignatureError';
  readonly problem: SignatureProblem;

  constructor(problem: SignatureProblem, message: string) {
    super(message);
    this.problem = problem;
  }
}

/** Whether the pack isn't signed yet: releases are checked against their SHA256SUMS alone. */
export function signingOff(keys: ReleaseKeys = RELEASE_KEYS): boolean {
  return keys.keys.length === 0;
}

/** Whether this is a pack release from before signing, with the SHA256SUMS it was published with. */
export function isListedUnsigned(
  version: string,
  sums: string,
  keys: ReleaseKeys = RELEASE_KEYS,
): boolean {
  const listed = Object.hasOwn(keys.unsigned, version) ? keys.unsigned[version] : undefined;
  return listed !== undefined && listed === createHash('sha256').update(sums, 'utf8').digest('hex');
}

/** Whether one of the keys signed this SHA256SUMS. signature: the text of SHA256SUMS.sig. */
export function isSigned(
  sums: string,
  signature: string,
  keys: ReleaseKeys = RELEASE_KEYS,
): boolean {
  const text = signature.trim();
  if (!/^[A-Za-z0-9+/]{86}==$/.test(text)) return false;
  const bytes = Buffer.from(text, 'base64');
  const data = Buffer.from(sums, 'utf8');
  return keys.keys.some((key) => {
    try {
      const raw = Buffer.from(key, 'base64');
      if (raw.length !== 32) return false;
      const publicKey = createPublicKey({
        key: Buffer.concat([KEY_HEAD, raw]),
        format: 'der',
        type: 'spki',
      });
      return verify(null, data, publicKey, bytes);
    } catch {
      return false;
    }
  });
}

/**
 * Throws a ReleaseSignatureError unless a release's SHA256SUMS can be trusted. readSignature gets SHA256SUMS.sig, and
 * returns null when the release has none; it is asked only when a signature is needed. packVersion: for a pack
 * release, its version, so that one from before signing passes by its listed checksum; an app release has none, since
 * the app only ever updates to a newer one.
 */
export async function checkReleaseSums(
  sums: string,
  readSignature: () => Promise<string | null>,
  options: { packVersion?: string; keys?: ReleaseKeys | undefined } = {},
): Promise<void> {
  const keys = options.keys ?? RELEASE_KEYS;
  if (signingOff(keys)) return;
  if (options.packVersion !== undefined && isListedUnsigned(options.packVersion, sums, keys))
    return;
  const signature = await readSignature();
  if (signature === null) {
    throw new ReleaseSignatureError('missing', `The release has no ${SIGNATURE_FILE}`);
  }
  if (!isSigned(sums, signature, keys)) {
    throw new ReleaseSignatureError('wrong', `${SIGNATURE_FILE} is by none of the app's keys`);
  }
}
