// The keys that releases are signed with, and the releases from before signing: a copy of
// pack/release-keys.json, which tools/sign-release.py writes; a test compares the two (release-signature.ts
// reads it).

/** keys: Ed25519 public keys, base64. unsigned: pack version to the SHA-256 of its SHA256SUMS, in hex. */
export interface ReleaseKeys {
  readonly keys: readonly string[];
  readonly unsigned: Readonly<Record<string, string>>;
}

// prettier-ignore
export const RELEASE_KEYS: ReleaseKeys = {
  keys: [
  ],
  unsigned: {
  },
};
