import { useId, type CSSProperties, type ReactNode } from 'react';
import styles from './Slider.module.css';
import { cx } from './cx.ts';

export interface SliderMark {
  value: number;
  label: string;
  good?: boolean;
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** The value as shown at the right, with its unit: "6 GB". */
  shown: string;
  /** Values named under the track: the ends, and one to aim for, which has the green square. */
  marks?: readonly SliderMark[];
  /** Under the slider: what the chosen value means. */
  note?: ReactNode;
  disabled?: boolean;
  onChange: (value: number) => void;
}

/** A number picked by sliding, with the value written out large beside its label. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  shown,
  marks = [],
  note,
  disabled = false,
  onChange,
}: SliderProps) {
  const id = useId();
  return (
    <div className={styles.slider}>
      <div className={styles.top}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        <output htmlFor={id} className={styles.value}>
          {shown}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className={styles.range}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={shown}
        onChange={(event) => {
          onChange(Number(event.target.value));
        }}
      />
      {marks.length > 0 && (
        <div className={styles.marks} aria-hidden="true">
          {marks.map((mark) => {
            const share = (mark.value - min) / (max - min);
            return (
              <span
                key={mark.value}
                className={cx(
                  styles.mark,
                  mark.good === true && styles.good,
                  share <= 0 && styles.first,
                  share >= 1 && styles.last,
                )}
                style={{ '--share': share } as CSSProperties}
              >
                {mark.label}
              </span>
            );
          })}
        </div>
      )}
      {note}
    </div>
  );
}
