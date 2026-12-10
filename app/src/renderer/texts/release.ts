// Why the newest pack release can't be used, in a sentence: Home and the guide say it the same way.
import type { Texts } from './en.ts';
import type { ReleaseTrouble } from '../../shared/types.ts';

export function releaseTroubleText(trouble: ReleaseTrouble, t: Texts): string {
  const { version } = trouble;
  switch (trouble.problem) {
    case 'offline':
      return t.home.offline;
    case 'rate-limited':
      return trouble.retryAt === null
        ? t.home.rateLimited
        : t.home.rateLimitedUntil(
            new Intl.DateTimeFormat(t.locale, { timeStyle: 'short' }).format(trouble.retryAt),
          );
    case 'no-release':
      return t.home.noRelease;
    case 'needs-newer-app':
      if (version === null) return t.problems['needs-newer-app'];
      return trouble.appMin === null
        ? t.home.needsNewerAppAny(version)
        : t.home.needsNewerApp(version, trouble.appMin);
    case 'bad-release':
      return version === null ? t.home.badReleaseAny : t.home.badRelease(version);
    case 'disk':
      return t.home.cacheDisk;
  }
}
