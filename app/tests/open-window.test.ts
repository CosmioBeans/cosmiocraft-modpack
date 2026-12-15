// A window that stays open: it asks for the pack's status again, and Home offers a version that comes out after the
// last update.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ASK_EVERY_MS, keepAsking } from '../src/renderer/jobs/keep-asking.ts';
import { offersInstall } from '../src/renderer/pages/home/offer.ts';

describe('asking again while the window is open', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks now and then, at the front again and online again, until it is stopped', () => {
    const page = new EventTarget();
    const ask = vi.fn();
    const stop = keepAsking(ask, ASK_EVERY_MS, page);
    expect(ask).not.toHaveBeenCalled();

    vi.advanceTimersByTime(2 * ASK_EVERY_MS);
    expect(ask).toHaveBeenCalledTimes(2);
    page.dispatchEvent(new Event('focus'));
    expect(ask).toHaveBeenCalledTimes(3);
    page.dispatchEvent(new Event('online'));
    expect(ask).toHaveBeenCalledTimes(4);

    stop();
    vi.advanceTimersByTime(2 * ASK_EVERY_MS);
    page.dispatchEvent(new Event('focus'));
    page.dispatchEvent(new Event('online'));
    expect(ask).toHaveBeenCalledTimes(4);
  });
});

describe("Home's install button", () => {
  it('shows for a version to install, and not during an install', () => {
    expect(offersInstall({ name: 'idle' }, '1.4.3')).toBe(true);
    expect(offersInstall({ name: 'idle' }, null)).toBe(false);
    for (const name of ['preparing', 'preview', 'running', 'failed'] as const) {
      expect(offersInstall({ name }, '1.4.3')).toBe(false);
    }
  });

  it('shows again after a finished install, for another version only', () => {
    const done = { name: 'done', summary: { version: '1.4.3' } } as const;
    expect(offersInstall(done, null)).toBe(false);
    expect(offersInstall(done, '1.4.3')).toBe(false);
    expect(offersInstall(done, '1.4.4')).toBe(true);
  });
});
