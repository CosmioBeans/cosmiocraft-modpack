import type { ReactNode } from 'react';
import styles from './Page.module.css';
import { cx } from './cx.ts';

interface PageProps {
  title: string;
  /** How wide the page's text may run: narrow for settings-like pages, wide for lists. */
  width?: 'narrow' | 'wide';
  /** Next to the title, on the same line when there is room: a status the whole page is about. */
  aside?: ReactNode;
  children: ReactNode;
}

/** A page: its title in the display face, then its sections. */
export function Page({ title, width = 'narrow', aside, children }: PageProps) {
  return (
    <div className={cx(styles.page, styles[width])}>
      <h1 className={styles.title}>{title}</h1>
      {aside !== undefined && <div className={styles.aside}>{aside}</div>}
      {children}
    </div>
  );
}

interface SectionProps {
  title: string;
  children: ReactNode;
}

/** A part of a page under its own heading. The space above it is what separates it, not a box. */
export function Section({ title, children }: SectionProps) {
  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>{title}</h2>
      {children}
    </section>
  );
}

interface RowProps {
  label: ReactNode;
  /** What it is set to now, or a sentence about it. */
  detail?: ReactNode;
  /** Paths and versions read better in the monospaced face. */
  mono?: boolean;
  /** The row's action, at its right edge when there is room. */
  action?: ReactNode;
  /** More under the row: a question, a result, a slider. */
  children?: ReactNode;
}

/** One setting or tool in a list, with a line under it. */
export function Row({ label, detail, mono = false, action, children }: RowProps) {
  return (
    <div className={styles.row}>
      <div className={styles.rowTop}>
        <div className={styles.rowText}>
          <span className={styles.rowLabel}>{label}</span>
          {detail !== undefined && (
            <span className={cx(styles.rowDetail, mono && styles.mono)}>{detail}</span>
          )}
        </div>
        {action !== undefined && <div className={styles.rowAction}>{action}</div>}
      </div>
      {children}
    </div>
  );
}
