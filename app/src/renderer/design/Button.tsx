import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';
import { cx } from './cx.ts';

type Tone = 'primary' | 'warning' | 'secondary' | 'danger';

type NativeProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'type' | 'style'>;

interface ButtonProps extends NativeProps {
  /** primary: the one main action on a page. warning: an action the player needs to take. */
  tone?: Tone;
  size?: 'large' | 'normal';
  /** submit only for the button that sends a form. */
  type?: 'button' | 'submit';
}

/** The app's block buttons: flat, with a thicker bottom edge that a press pushes in. */
export function Button({
  tone = 'secondary',
  size = 'normal',
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(styles.button, styles[tone], size === 'large' && styles.large)}
      {...rest}
    />
  );
}

interface TextButtonProps extends NativeProps {
  /** danger: the start of something that can't be undone, such as Uninstall. */
  tone?: 'link' | 'danger';
}

/** A small action that reads as a link, next to the thing it acts on: "Change", "Check again". */
export function TextButton({ tone = 'link', ...rest }: TextButtonProps) {
  return (
    <button
      type="button"
      className={cx(styles.text, tone === 'danger' && styles.textDanger)}
      {...rest}
    />
  );
}
