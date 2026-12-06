// The window shows only the app's own page. It can't open other windows, go to other pages, or use the camera,
// microphone, location or anything else a website could ask for. Nothing in the app reaches a site that isn't
// on the list in src/core/http.ts: every request, and every step of a redirect, is checked here.
import { app, type Session } from 'electron';
import { isAllowedUrl } from '../core/http.ts';

/** devServer: the page's address while developing, which the page itself needs to reach. */
export function lockDown(session: Session, devServer: string | null): void {
  session.setPermissionRequestHandler((_contents, _permission, callback) => {
    callback(false);
  });
  session.setPermissionCheckHandler(() => false);

  const devOrigin = devServer === null ? null : new URL(devServer).host;
  session.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (details, callback) => {
    const fromDevServer =
      devOrigin !== null && URL.canParse(details.url)
        ? new URL(details.url).host === devOrigin
        : false;
    callback({ cancel: !(isAllowedUrl(details.url) || fromDevServer) });
  });

  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', (event) => {
      event.preventDefault();
    });
    contents.on('will-attach-webview', (event) => {
      event.preventDefault();
    });
  });
}
