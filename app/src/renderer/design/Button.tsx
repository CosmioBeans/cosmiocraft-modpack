import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx.ts';

type Tone = 'primary' | 'warning' | 'secondary' | 'danger';

type NativeProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'type' | 'style'>;

interface ButtonProps extends NativeProps {
  /** primary: the one main action on a page. warning: an action the player needs to take. */
  tone?: Tone;
  size?: 'large' | 'normal' | 'small';
  /** submit only for the button that sends a form. */
  type?: 'button' | 'submit';
}

/** The app's block buttons: flat, with a thicker bottom edge that a press pushes in (controls.css). */
export function Button({
  tone = 'secondary',
  size = 'normal',
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx('button', tone !== 'secondary' && tone, size !== 'normal' && size)}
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
  return <button type="button" className={cx('link', tone === 'danger' && 'danger')} {...rest} />;
}
