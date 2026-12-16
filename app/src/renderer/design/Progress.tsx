import styles from './Progress.module.css';

interface ProgressProps {
  /** What is happening now, in a few words. */
  label: string;
  /** 0 to 1, or null while the amount isn't known yet. */
  value: number | null;
  /** The amount in words, such as "12 of 103 files". */
  amount?: string;
}

/** A flat bar that fills from the left. Without a value a block goes along it while the words say what is going on. */
export function Progress({ label, value, amount }: ProgressProps) {
  const percent = value === null ? null : Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className={styles.progress}>
      <div className={styles.words}>
        <span>{label}</span>
        {amount !== undefined && <span className={styles.amount}>{amount}</span>}
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
      >
        {percent === null ? (
          <div className={styles.working} />
        ) : (
          <div className={styles.fill} style={{ transform: `scaleX(${String(percent / 100)})` }} />
        )}
      </div>
    </div>
  );
}
