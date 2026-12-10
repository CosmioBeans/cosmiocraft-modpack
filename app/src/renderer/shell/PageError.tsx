import { Component, type ErrorInfo, type ReactNode } from 'react';
import styles from './Shell.module.css';
import { Button } from '../design/Button.tsx';
import { Status } from '../design/Status.tsx';
import type { Texts } from '../texts/en.ts';

interface PageErrorProps {
  t: Texts;
  /** Opens Home; null on Home itself, which can only be shown again. */
  onHome: (() => void) | null;
  children: ReactNode;
}

/**
 * A page that fails while it is shown: a plain note in its place and the way back, instead of an empty window.
 * The sidebar and the jobs above the pages carry on.
 */
export class PageError extends Component<PageErrorProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('A page failed', error, info.componentStack);
  }

  override render(): ReactNode {
    const { t, onHome, children } = this.props;
    if (!this.state.failed) return children;
    return (
      <div role="alert" className={styles.broken}>
        <h1 className={styles.brokenTitle}>{t.broken.title}</h1>
        <Status tone="danger">{t.broken.about}</Status>
        <div>
          <Button
            onClick={() => {
              if (onHome === null) this.setState({ failed: false });
              else onHome();
            }}
          >
            {onHome === null ? t.broken.again : t.broken.home}
          </Button>
        </div>
      </div>
    );
  }
}
