/** What Home's install is doing, as far as its button depends on it. */
type Phase =
  | { name: 'idle' | 'preparing' | 'preview' | 'running' | 'failed' }
  | { name: 'done'; summary: { version: string } };

/**
 * Whether Home shows the button that installs `version`. A finished install stays on the page with its result, and
 * another version can come out, or be gone back to, after it: that one has its button below the result.
 */
export function offersInstall(phase: Phase, version: string | null): boolean {
  if (version === null) return false;
  return phase.name === 'idle' || (phase.name === 'done' && phase.summary.version !== version);
}
