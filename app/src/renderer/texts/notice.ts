// A server notice in words: the core tells what happened, the system shows a title and a line.
import type { Texts } from './en.ts';
import type { NoticeText, ServerNotice } from '../../shared/types.ts';

export function noticeText(t: Texts, notice: ServerNotice): NoticeText {
  const { address, playersOnline } = notice;
  if (notice.kind === 'back') {
    return { title: t.notices.back.title, body: t.notices.back.body(address, playersOnline) };
  }
  return {
    title: t.notices.joined.title(notice.names, notice.others),
    body: t.notices.joined.body(address, playersOnline),
  };
}
