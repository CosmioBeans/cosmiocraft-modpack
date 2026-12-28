// The server notices on the screens' side: the core tells what happened, the screens word it in the player's
// language, and the system shows it. The menu of the app's tray icon gets its texts the same way.
import { useEffect } from 'react';
import { onServerNotice, setTrayLabels, showNotice } from '../api.ts';
import { useTexts } from '../texts/index.tsx';
import { noticeText } from '../texts/notice.ts';

/** Keeps the tray icon's menu in the player's language and words each notice as it comes. */
export function useServerNotices(): void {
  const t = useTexts();
  useEffect(() => {
    void setTrayLabels(t.tray);
  }, [t]);
  useEffect(
    () =>
      onServerNotice((notice) => {
        void showNotice(noticeText(t, notice));
      }),
    [t],
  );
}
