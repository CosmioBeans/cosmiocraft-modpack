import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import styles from './Choice.module.css';
import { useMovingMark } from './useMovingMark.ts';

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  /** A line under the label, for choices that need one. */
  detail?: ReactNode;
  disabled?: boolean;
  /** The option's own language, when it differs from the page's: a language's name in its own words. */
  lang?: string;
}

interface ChoiceProps<T extends string> {
  label: string;
  options: readonly ChoiceOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /**
   * row: a short strip of words (Low, Medium, High). list: one option per line with its detail. grid: many short
   * options in columns, such as languages.
   */
  layout?: 'row' | 'list' | 'grid';
}

/** One of a few options. Arrow keys move between them, as in any radio group. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  layout = 'row',
}: ChoiceProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const group = useRef<HTMLDivElement>(null);
  useMovingMark(group, value);
  const enabled = options.filter((o) => o.disabled !== true);
  const focusable = value ?? enabled[0]?.value ?? null;

  const move = (event: KeyboardEvent, from: T) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0 || enabled.length === 0) return;
    event.preventDefault();
    const at = enabled.findIndex((o) => o.value === from);
    const next = enabled[(at + step + enabled.length) % enabled.length];
    if (next === undefined) return;
    onChange(next.value);
    refs.current[options.indexOf(next)]?.focus();
  };

  return (
    <div ref={group} role="radiogroup" aria-label={label} className={styles[layout]}>
      {options.map((option, index) => (
        <button
          key={option.value}
          ref={(element) => {
            refs.current[index] = element;
          }}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={option.value === focusable ? 0 : -1}
          disabled={option.disabled}
          lang={option.lang}
          className={styles.option}
          onClick={() => {
            onChange(option.value);
          }}
          onKeyDown={(event) => {
            move(event, option.value);
          }}
        >
          {/* A strip has one square that moves to the chosen option; a list's options have a ring each, which fills. */}
          <span
            className={styles.mark}
            data-chosen={layout === 'row' && option.value === value ? '' : undefined}
            aria-hidden="true"
          />
          <span className={styles.text}>
            <span className={styles.label} data-text={option.label}>
              {option.label}
            </span>
            {option.detail !== undefined && <span className={styles.detail}>{option.detail}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
