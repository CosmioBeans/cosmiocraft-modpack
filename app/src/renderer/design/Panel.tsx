import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { cx } from './cx.ts';

interface PanelProps {
  /** Usually a text; an element when part of it needs its own lang. */
  title: ReactNode;
  /** How many items the list holds, next to the title. */
  count?: ReactNode;
  /** Controls for the list at the right of the head: a search field, a filter, an action. */
  tools?: ReactNode;
  /** The body's height limit; grow takes the height the page leaves. Without one the body is as tall as it needs. */
  size?: 'short' | 'medium' | 'tall' | 'grow';
  /** Without padding, for rows and tables that run to the frame's edges. */
  flush?: boolean;
  children: ReactNode;
}

/**
 * A framed list, table or log: a head with its title, count and tools, then a body that scrolls inside the frame
 * when it is long. The styles are in panel.css, shared with the server dashboard.
 */
export function Panel({ title, count, tools, size, flush = false, children }: PanelProps) {
  const id = useId();
  const body = useRef<HTMLDivElement>(null);
  useOverflow(body);
  return (
    <section className={cx('panel', size)} aria-labelledby={id}>
      <div className="panel-head">
        <h2 id={id} className="panel-title">
          {title}
        </h2>
        {count !== undefined && <span className="panel-count">{count}</span>}
        {tools !== undefined && <div className="panel-tools">{tools}</div>}
      </div>
      <div ref={body} className={cx('panel-body', !flush && 'pad')}>
        {children}
      </div>
    </section>
  );
}

/**
 * Sets data-overflows on a scrolling area while its content is taller than the area. Only then does the area keep
 * the mouse wheel (panel.css); an area with room to spare passes the wheel on to the page.
 */
export function useOverflow(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const area = ref.current;
    if (area === null) return;
    const update = () => {
      area.toggleAttribute('data-overflows', area.scrollHeight > area.clientHeight + 1);
    };
    const sizes = new ResizeObserver(update);
    sizes.observe(area);
    const changes = new MutationObserver(update);
    changes.observe(area, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open', 'hidden'],
    });
    return () => {
      sizes.disconnect();
      changes.disconnect();
    };
  }, [ref]);
}
