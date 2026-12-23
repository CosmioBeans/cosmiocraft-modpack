// The browser's side of `npm run pages`: window.cosmio as the preload gives it, with each request sent to the
// made-up computer the page's address names (scripts/pages.ts) in place of the app's main process.
import type { Channel, CosmioApi, EventName, Requests } from '../../src/shared/ipc.ts';

const asked = new URLSearchParams(location.search);
const place = { state: asked.get('state') ?? '', lang: asked.get('lang') ?? '' };

const listeners = new Map<EventName, Set<(payload: never) => void>>();
const events = new EventSource(`/sample/events?${new URLSearchParams(place).toString()}`);
events.onmessage = (message) => {
  const { event, payload } = JSON.parse(message.data as string) as {
    event: EventName;
    payload: never;
  };
  for (const listener of listeners.get(event) ?? []) listener(payload);
};

const api: CosmioApi = {
  invoke: async <C extends Channel>(channel: C, ...args: Requests[C]['args']) => {
    const answer = await fetch('/sample/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...place, channel, args }),
    });
    // A request that answers with nothing has no result in its JSON.
    const body = (await answer.json()) as { result: Requests[C]['result']; error?: string };
    if (!answer.ok) throw new Error(body.error ?? `The request ${channel} failed`);
    return body.result;
  },
  on: (event, listener) => {
    const heard = listeners.get(event) ?? new Set();
    listeners.set(event, heard);
    heard.add(listener);
    return () => {
      heard.delete(listener);
    };
  },
};

Object.defineProperty(window, 'cosmio', { value: api });
