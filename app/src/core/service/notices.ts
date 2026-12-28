// The requests behind the server notices: the setting, the tray icon's menu and the notice itself. The screens word
// a notice in the player's language; the system shows it.
import type { Log } from '../log.ts';
import { RequestError } from '../request-error.ts';
import { createServerWatch } from '../server/watch.ts';
import type { SettingsStore } from '../settings.ts';
import type { Emit, Handlers } from '../../shared/ipc.ts';
import type { NoticeText, ServerStatus, TrayLabels } from '../../shared/types.ts';

/** The app outside its window: its icon in the system's tray and the system's notices. */
export interface AppTray {
  /** Whether the app stays open, with its icon, after its window closes. */
  keep(on: boolean): void;
  /** The icon's menu, in the player's language. */
  label(labels: TrayLabels): void;
  notify(notice: NoticeText): void;
}

export interface NoticeParts {
  settings: SettingsStore;
  check: (address: string | null) => Promise<ServerStatus>;
  /** Whether the game runs on this computer. */
  playing: () => Promise<boolean>;
  emit: Emit;
  log: Log;
  tray?: AppTray | undefined;
  /** Runs when the app quits. */
  onQuit?: ((step: () => void) => void) | undefined;
}

/** A text the system shows: one line, of a length a notice has room for. */
function line(value: unknown, most: number): string {
  if (
    typeof value !== 'string' ||
    value.trim() === '' ||
    value.length > most ||
    /[\r\n]/.test(value)
  ) {
    throw new RequestError('Not a text for a notice');
  }
  return value;
}

type NoticeRequests = 'settings:set-server-notices' | 'tray:set-labels' | 'notice:show';

export function noticeHandlers(parts: NoticeParts): Pick<Handlers, NoticeRequests> {
  const { settings, tray } = parts;
  const watch = createServerWatch({
    check: parts.check,
    address: () => settings.current.serverAddress,
    playing: parts.playing,
    tell: (notice) => {
      parts.emit('server:notice', notice);
    },
    log: parts.log,
  });
  const apply = (on: boolean) => {
    tray?.keep(on);
    watch.set(on);
  };
  apply(settings.current.serverNotices);
  parts.onQuit?.(() => {
    watch.set(false);
  });

  return {
    'settings:set-server-notices': async (on) => {
      if (typeof on !== 'boolean') throw new RequestError('Not a yes or no');
      const saved = await settings.update({ serverNotices: on });
      apply(on);
      return saved;
    },

    'tray:set-labels': (labels) => {
      const given = labels as Partial<TrayLabels> | null;
      tray?.label({ open: line(given?.open, 80), quit: line(given?.quit, 80) });
      return Promise.resolve(undefined);
    },

    'notice:show': (notice) => {
      const given = notice as Partial<NoticeText> | null;
      const text = { title: line(given?.title, 120), body: line(given?.body, 240) };
      // A notice asked for after the setting went off is not shown.
      if (settings.current.serverNotices) tray?.notify(text);
      return Promise.resolve(undefined);
    },
  };
}
