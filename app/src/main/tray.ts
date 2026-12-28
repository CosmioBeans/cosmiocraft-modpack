// The app outside its window: its icon in the system's tray, with a menu, and the system's notices.
import { app, Menu, nativeImage, Notification, Tray } from 'electron';
import icon from '../../build/tray.png?inline';
import iconTwice from '../../build/tray@2x.png?inline';
import type { AppTray } from '../core/service/notices.ts';
import type { NoticeText, Platform, TrayLabels } from '../shared/types.ts';

export interface AppTrayParts {
  platform: Platform;
  /** Shows the app's window, opening one when there is none. */
  showWindow: () => void;
  quit: () => void;
}

export interface MainTray extends AppTray {
  /** Whether a closed window leaves the app running: its icon is in place, or the Mac's Dock keeps it. */
  readonly stays: boolean;
}

/** Notices still on screen: the system drops one whose object is gone, and its click with it. */
const SHOWN_MOST = 8;

export function createAppTray(parts: AppTrayParts): MainTray {
  let kept = false;
  // The screens send the menu's texts once they know the player's language; the icon waits for them.
  let labels: TrayLabels | null = null;
  let tray: Tray | null = null;
  const shown: Notification[] = [];

  function image(): Electron.NativeImage {
    const picture = nativeImage.createFromDataURL(icon);
    picture.addRepresentation({ scaleFactor: 2, dataURL: iconTwice });
    return picture;
  }

  function sync(): void {
    // A Mac keeps an app without a window in its Dock, where Quit is.
    if (!kept || labels === null || parts.platform === 'mac') {
      tray?.destroy();
      tray = null;
      return;
    }
    if (tray === null) {
      try {
        tray = new Tray(image());
      } catch {
        // A system without a place for icons: the window then closes the app as before.
        return;
      }
      tray.setToolTip(app.getName());
      tray.on('click', parts.showWindow);
    }
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: labels.open, click: parts.showWindow },
        { type: 'separator' },
        { label: labels.quit, click: parts.quit },
      ]),
    );
  }

  return {
    get stays() {
      return kept && (parts.platform === 'mac' || tray !== null);
    },
    keep(on) {
      kept = on;
      sync();
    },
    label(next) {
      labels = next;
      sync();
    },
    notify({ title, body }: NoticeText) {
      if (!Notification.isSupported()) return;
      const notice = new Notification({ title, body });
      notice.on('click', parts.showWindow);
      shown.push(notice);
      if (shown.length > SHOWN_MOST) shown.shift();
      notice.show();
    },
  };
}
