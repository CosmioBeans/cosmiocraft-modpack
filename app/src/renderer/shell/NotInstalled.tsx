import { PageLink } from '../design/Button.tsx';
import { Status } from '../design/Status.tsx';
import { useTexts } from '../texts/index.tsx';
import { useNavigation } from './navigation.ts';

/**
 * For a page that needs the installed pack: the page's own note about what it shows afterwards, and a button to
 * Home, which installs the pack. `className` is the page's own stack, so that the note stands where its other
 * states do.
 */
export function NotInstalled({ note, className }: { note: string; className: string | undefined }) {
  const t = useTexts();
  const { open } = useNavigation();
  return (
    <div className={className}>
      <Status tone="idle">{note}</Status>
      <div>
        <PageLink
          onClick={() => {
            open('home');
          }}
        >
          {t.nav.home}
        </PageLink>
      </div>
    </div>
  );
}
