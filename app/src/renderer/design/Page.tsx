import type { ReactNode } from 'react';
import styles from './Page.module.css';
import { Panel } from './Panel.tsx';
import { cx } from './cx.ts';

interface PageProps {
  title: string;
  /** How wide the page's text may run: narrow for settings-like pages, wide for lists. */
  width?: 'narrow' | 'wide';
  /** Next to the title, on the same line when there is room: a status the whole page is about. */
  aside?: ReactNode;
  /**
   * The page fills the window and does not scroll: its panel with size "grow" takes the height left and scrolls
   * inside. On a short or narrow window the page scrolls as usual.
   */
  fit?: boolean;
  children: ReactNode;
}

/** A page: its title in the display face, then its sections. */
export function Page({ title, width = 'narrow', aside, fit = false, children }: PageProps) {
  return (
    <div className={cx(styles.page, styles[width], fit && styles.fit)}>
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

/** A part of a page that lists settings or tools: a framed list of rows under its heading. */
export function Section({ title, children }: SectionProps) {
  return (
    <div className={styles.section}>
      <Panel title={title} flush>
        <div className="panel-rows">{children}</div>
      </Panel>
    </div>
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

/** One setting or tool in a section's list. */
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
