import type { ReactNode } from 'react';
import styles from './Confirm.module.css';
import { Button } from './Button.tsx';
import { cx } from './cx.ts';

interface ConfirmProps {
  /** What will happen, in a sentence, including what is kept. */
  question: ReactNode;
  confirm: string;
  cancel: string;
  /** danger for things that can't be undone. */
  tone?: 'primary' | 'danger';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** A question asked in place, under the thing it is about, instead of a dialog box. */
export function Confirm({
  question,
  confirm,
  cancel,
  tone = 'primary',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmProps) {
  return (
    <div className={cx(styles.confirm, 'unfold')}>
      <p className={styles.question}>{question}</p>
      <div className={styles.buttons}>
        <Button tone={tone} onClick={onConfirm} disabled={busy}>
          {confirm}
        </Button>
        <Button onClick={onCancel} disabled={busy}>
          {cancel}
        </Button>
      </div>
    </div>
  );
}
