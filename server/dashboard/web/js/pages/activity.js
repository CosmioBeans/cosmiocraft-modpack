// The Players page's activity view: who was online when over the last seven days, a row for each player and a bar
// for each session, and the records. The records are of two kinds, one shown at a time: the players with the most of
// each of the game's statistics and the parties with the most quests, and the server's firsts (from the server mod's
// file, when it has written it). Everything comes with the page's own request (PlayersPage.java).
import { get } from '../api.js';
import { h, fill, redraw, panel, showEmpty, loader, coalesce, values, cell, segments } from '../ui.js';
import { t, language } from '../i18n.js';
import { date, when, played, distance, number, clock, dayTime, duration, weekday } from '../format.js';

/** The activity view, drawn into `columns`; returns the function that ends it. */
export function showActivity({ columns, head, status, ctx }) {
  const P = t.players;
  const sessions = panel(P.sessions, { size: 'grow', flush: true });
  let recordsView = 'most';
  const recordViews = segments(P.recordsShown, [['most', P.recordsMost], ['first', P.recordsFirst]], (key) => {
    recordsView = key;
    drawRecords();
  });
  const records = panel(P.records, { size: 'grow', tools: recordViews.el, flush: true });
  redraw(columns, h('div', { class: 'column' }, sessions), h('div', { class: 'column' }, records));

  let data = null;
  const load = loader({
    // The page's language, for the quest book's titles.
    source: () => get(`players?lang=${encodeURIComponent(language)}`),
    draw: (d) => {
      data = d;
      const seen = d.sessions ?? [];
      fill(head.meta, values([
        [P.activityPlayers, number(seen.length)],
        [P.activityTime, seen.length ? duration(seen.reduce((sum, p) => sum + p.total, 0)) : null],
      ]));
      drawSessions();
      drawRecords();
    },
    panels: [sessions, records],
    status,
  });
  const soon = coalesce(load, 700);

  // ---- who was online when ------------------------------------------------------------------------------------

  function drawSessions() {
    const rows = data.sessions ?? [];
    const from = data.sessionsFrom;
    const span = data.sessionsTo - from;
    sessions.count(rows.length ? number(rows.length) : '');
    if (rows.length === 0 || !(span > 0)) {
      showEmpty(sessions.body, P.sessionsNone);
      return;
    }
    const share = (time) => `${Math.min(100, Math.max(0, ((time - from) / span) * 100)).toFixed(2)}%`;
    // The midnights in the week, and the middle of each day that is whole enough to name.
    const midnights = [];
    const first = new Date(from);
    first.setHours(24, 0, 0, 0);
    for (let m = first.getTime(); m < data.sessionsTo; m = new Date(m).setDate(new Date(m).getDate() + 1)) midnights.push(m);
    const lines = () => midnights.map((m) => h('span', { class: 'track-line', style: `left: ${share(m)}` }));
    const names = [from, ...midnights].map((start, i, all) => [start, all[i + 1] ?? data.sessionsTo])
      .filter(([start, end]) => end - start > span / 20)
      .map(([start, end]) => h('span', { style: `left: ${share((start + end) / 2)}` }, weekday((start + end) / 2)));
    redraw(sessions.body, h('table', { class: 'table sessions' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, P.columns.name),
        h('th', { scope: 'col', class: 'track-cell' },
          h('span', { class: 'visually-hidden' }, P.columns.sessions),
          h('div', { class: 'track-days', 'aria-hidden': 'true' }, names)),
        h('th', { scope: 'col', class: 'num' }, P.columns.timeOnline))),
      h('tbody', null, rows.map((p) => h('tr', { 'data-key': p.name },
        h('td', { class: 'name' }, p.name),
        h('td', { class: 'track-cell' }, h('div', { class: 'track', role: 'img', 'aria-label': P.sessionCount(p.sessions.length) },
          lines(),
          p.sessions.map((s) => h('span', {
            class: 'session',
            style: `left: ${share(s.from)}; width: ${((Math.max(0, s.to - s.from) / span) * 100).toFixed(2)}%`,
            title: s.open
              ? P.sessionOpen(dayTime(s.from), duration(s.to - s.from))
              : P.sessionSpan(dayTime(s.from), clock(s.to), duration(s.to - s.from)),
          })))),
        h('td', { class: 'num' }, duration(p.total)))))));
  }

  // ---- the board of records ----------------------------------------------------------------------------------------

  /** Under each record's name, the players with the most of it: the game's statistics, and the quests of a party. */
  function drawBoard() {
    const rows = data.board ?? [];
    records.count('');
    if (rows.length === 0) {
      showEmpty(records.body, P.boardNone);
      return;
    }
    const amount = {
      playSeconds: played,
      metres: distance,
      mobKills: number,
      deaths: number,
      quests: (n) => (data.quests?.total ? P.boardQuests(n, data.quests.total) : number(n)),
    };
    redraw(records.body, h('table', { class: 'table stack records' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, P.columns.place),
        h('th', { scope: 'col' }, P.columns.name),
        h('th', { scope: 'col', class: 'num' }, P.columns.amount))),
      h('tbody', null, rows.map((r) => [
        h('tr', { class: 'group' }, h('th', { scope: 'colgroup', colspan: '3' }, P.boardTypes[r.record] ?? r.record)),
        r.top.map((e, i) => h('tr', { 'data-key': `${r.record}/${e.name}` },
          h('td', { class: 'mono faint' }, number(i + 1)),
          h('td', { class: 'name' }, e.name),
          h('td', { class: 'num' }, (amount[r.record] ?? number)(e.value)))),
      ]))));
  }

  /** The records of the view chosen. A server whose mod keeps no firsts has the one view, and no chooser. */
  function drawRecords() {
    const view = data.records ? recordsView : 'most';
    recordViews.el.hidden = !data.records;
    recordViews.choose(view);
    if (view === 'most') drawBoard();
    else drawFirsts();
  }

  /** The first player in each dimension, the first to earn each advancement, the first party through each chapter. */
  function drawFirsts() {
    const r = data.records;
    const titles = new Map((data.quests?.chapters ?? []).filter((c) => c.id).map((c) => [c.id.toUpperCase(), c.title]));
    // Under a heading each, the newest first.
    const groups = [
      [P.recordTypes.chapters, r.chapters.map((c) => [titles.get(c.id) ?? c.title ?? c.id, c.party, c.time])],
      [P.recordTypes.advancements, r.advancements.map((a) => [a.title ?? a.id, a.name, a.time])],
      [P.recordTypes.dimensions, r.dimensions.map((d) => [t.dimensions[d.id] ?? d.id, d.name, d.time])],
    ].filter(([, rows]) => rows.length);
    const total = groups.reduce((sum, [, rows]) => sum + rows.length, 0);
    records.count(total ? number(total) : '');
    if (!total) {
      showEmpty(records.body, P.recordsEmpty);
      return;
    }
    redraw(records.body, h('table', { class: 'table stack records' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, P.columns.record),
        h('th', { scope: 'col' }, P.columns.firstBy),
        h('th', { scope: 'col' }, P.columns.date))),
      h('tbody', null, groups.map(([title, rows]) => [
        h('tr', { class: 'group' }, h('th', { scope: 'colgroup', colspan: '3' }, title)),
        rows.sort((a, b) => b[2] - a[2]).map(([what, who, time]) => h('tr', null,
          h('td', { class: 'name' }, what),
          cell(who, { 'data-label': P.columns.firstBy }),
          cell(time > 0 ? date(time) : null, { class: 'when', 'data-label': P.columns.date, title: time > 0 ? when(time) : null }))),
      ]))));
  }

  // ---- live ---------------------------------------------------------------------------------------------------

  const off = ctx.on('logbook', (e) => {
    if (['joined', 'left', 'started', 'stopped', 'crash'].includes(e.kind)) soon();
  });
  // An open session grows, and the week moves on, without an event.
  const every = setInterval(() => {
    if (!document.hidden) soon();
  }, 60_000);

  load();
  return () => {
    off();
    clearInterval(every);
    soon.cancel();
  };
}
