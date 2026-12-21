import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { milliseconds } from './time.ts';

interface Place {
  x: number;
  y: number;
}

/** The chosen item's mark carries this attribute. */
const CHOSEN = '[data-chosen]';

/** Where the list's chosen mark is, measured from the list itself: a scroll in between changes nothing. */
function placeOf(list: HTMLElement): { mark: HTMLElement; at: Place } | null {
  const mark = list.querySelector<HTMLElement>(CHOSEN);
  if (mark === null) return null;
  const inside = mark.getBoundingClientRect();
  const around = list.getBoundingClientRect();
  return { mark, at: { x: inside.x - around.x, y: inside.y - around.y } };
}

/**
 * Moves the green square of a list from the last choice to the new one. Each item has a place for it; the chosen
 * item's carries data-chosen. Only a click moves it: from the keyboard, and with reduced motion, it changes at once.
 * `chosen` is what is chosen now.
 */
export function useMovingMark(list: RefObject<HTMLElement | null>, chosen: string | null) {
  const from = useRef<Place | null>(null);

  useEffect(() => {
    const element = list.current;
    if (element === null) return;
    // Before the click is handled, the square is still at the last choice.
    const remember = (event: MouseEvent) => {
      from.current = event.detail > 0 ? (placeOf(element)?.at ?? null) : null;
    };
    element.addEventListener('click', remember, true);
    return () => {
      element.removeEventListener('click', remember, true);
    };
  }, [list]);

  useLayoutEffect(() => {
    const start = from.current;
    from.current = null;
    if (start === null || list.current === null) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const now = placeOf(list.current);
    if (now === null) return;
    const style = getComputedStyle(now.mark);
    now.mark.animate(
      [
        {
          transform: `translate(${String(start.x - now.at.x)}px, ${String(start.y - now.at.y)}px)`,
        },
        { transform: 'none' },
      ],
      {
        duration: milliseconds(style.getPropertyValue('--open')),
        easing: style.getPropertyValue('--ease-in-out').trim(),
      },
    );
  }, [list, chosen]);
}
