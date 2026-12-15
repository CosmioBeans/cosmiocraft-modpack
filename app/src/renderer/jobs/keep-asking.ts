// The window can stay open for days, so it asks for the pack's status again while it is open: now and then, when it
// comes back to the front, and when the computer is online again. How often GitHub itself is asked is the core's
// decision (core/service.ts); in between, the core answers from its last look.

/** Between two questions while the window stays open. */
export const ASK_EVERY_MS = 5 * 60 * 1000;
/** The same while GitHub can't be reached. */
export const ASK_OFFLINE_MS = 60 * 1000;

/** Asks until the returned function is called. `page` is the window. */
export function keepAsking(ask: () => void, everyMs: number, page: EventTarget): () => void {
  const again = () => {
    ask();
  };
  const timer = setInterval(again, everyMs);
  page.addEventListener('focus', again);
  page.addEventListener('online', again);
  return () => {
    clearInterval(timer);
    page.removeEventListener('focus', again);
    page.removeEventListener('online', again);
  };
}
