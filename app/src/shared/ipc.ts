// The fixed list of requests the screens can send to the core, with what each takes and answers. The preload
// passes on only these, and the main process checks every argument again: the screens are never trusted.
import type { AppInfo, Language, PackStatus, ServerStatus, Settings } from './types.ts';

export interface Requests {
  'app:info': { args: []; result: AppInfo };
  'settings:get': { args: []; result: Settings };
  'settings:set-language': { args: [language: Language]; result: Settings };
  /** null forgets the address. */
  'settings:set-server-address': { args: [address: string | null]; result: Settings };
  'pack:status': { args: []; result: PackStatus };
  'server:status': { args: []; result: ServerStatus };
  /** Opens a page from isAllowedLink in the player's browser. */
  'link:open': { args: [url: string]; result: undefined };
}

export type Channel = keyof Requests;

/** A Record, so that a request missing here doesn't compile. */
const CHANNEL_SET: Record<Channel, true> = {
  'app:info': true,
  'settings:get': true,
  'settings:set-language': true,
  'settings:set-server-address': true,
  'pack:status': true,
  'server:status': true,
  'link:open': true,
};

export const CHANNELS = Object.keys(CHANNEL_SET) as readonly Channel[];

export function isChannel(value: unknown): value is Channel {
  return typeof value === 'string' && Object.hasOwn(CHANNEL_SET, value);
}

/** What the preload puts on window.cosmio. */
export interface CosmioApi {
  invoke<C extends Channel>(
    channel: C,
    ...args: Requests[C]['args']
  ): Promise<Requests[C]['result']>;
}

/** The core's side: one function for each request. */
export type Handlers = {
  [C in Channel]: (...args: Requests[C]['args']) => Promise<Requests[C]['result']>;
};
