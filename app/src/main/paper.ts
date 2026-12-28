// The window's page on paper, for the key sheet of the Controls page: the system's print dialog, and a PDF. The page
// lays the sheet out for print itself (src/renderer/pages/controls/KeySheet.tsx); this only asks Electron for it.
import { app, BrowserWindow, type WebContents } from 'electron';
import { paperSize } from '../core/keys/paper.ts';
import type { PagePaper } from '../core/service/controls.ts';

/** The sheet's margin on every side, in inches as Electron takes it: 10 mm. */
const MARGIN = 10 / 25.4;

export function createPagePaper(): PagePaper {
  const page = (): WebContents => {
    const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    if (window === undefined) throw new Error('No window to print');
    return window.webContents;
  };
  const size = () => paperSize(app.getLocaleCountryCode());

  return {
    print: () =>
      new Promise((resolve, reject) => {
        page().print({ landscape: true, pageSize: size() }, (printed, reason) => {
          if (printed) resolve(true);
          // Closing the dialog is the player's choice, not a failure.
          else if (/cancel/i.test(reason)) resolve(false);
          else reject(new Error(`Printing failed: ${reason}`));
        });
      }),
    pdf: () =>
      page().printToPDF({
        landscape: true,
        pageSize: size(),
        margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
      }),
  };
}
