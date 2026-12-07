import type { ReactNode } from 'react';
import { openLink } from '../api.ts';

/** A link to a web page, opened in the player's own browser. The app itself never leaves its page. */
export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault();
        void openLink(href);
      }}
    >
      {children}
    </a>
  );
}
