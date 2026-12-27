// Server, in three views. The game server: the pack installed and its updates, a restart planned for a set time and the
// maintenance flag, and the server's line in players' server lists (its message and icon). Settings: PvP, difficulty
// and the other settings of server.properties (settings.js). The dashboard: its HTTPS certificate, where the history
// the pages show starts, its password, and the signed-in sessions. The page fits the window: the server list and the
// sessions take their column's height, and scroll inside their frames when the window is short.
//
// The view is in the page's address: #/server, #/server/settings and #/server/dashboard. This file is the page: its
// frame, its views and what it loads. Each panel's part is a module in ./server/, made here with the state they share.
import { get } from '../api.js';
import { h, fill, pageHead, panel, loader, coalesce, segments as viewStrip } from '../ui.js';
import { t } from '../i18n.js';
import { settingsPanel } from './settings.js';
import { packView } from './server/pack.js';
import { listingView } from './server/listing.js';
import { restartView } from './server/restart.js';
import { joinNoteView } from './server/note.js';
import { dashboardView } from './server/dashboard.js';

export async function show(main, ctx) {
  const S = t.server;
  const head = pageHead(S.title);
  const pack = panel(S.pack);
  const listing = panel(S.listing, { size: 'grow' });
  const restart = panel(S.plan);
  const joinNote = panel(S.note);
  const settings = settingsPanel(() => soon());
  const history = panel(S.history);
  const certificate = panel(S.certificate);
  const password = panel(S.password);
  const sessions = panel(S.sessions, { size: 'grow', flush: true });
  const status = h('div', { class: 'page-status' });
  const views = {
    server: h('div', { class: 'columns game-view' }, h('div', { class: 'column' }, pack, restart, joinNote), h('div', { class: 'column' }, listing)),
    settings: h('div', { class: 'columns one' }, h('div', { class: 'column' }, settings.el)),
    dashboard: h('div', { class: 'columns stack-early' },
      h('div', { class: 'column' }, certificate, history), h('div', { class: 'column' }, password, sessions)),
  };
  const strip = viewStrip(S.views.label, Object.keys(views).map((v) => [v, S.views[v]]), openView);
  fill(head.actions, strip.el);
  const page = h('div', { class: 'page fit server-page' }, head.el, status, Object.values(views));
  fill(main, page);

  /** Shows a view in place of the other, the page's address kept in step. */
  function openView(view) {
    for (const [name, columns] of Object.entries(views)) columns.hidden = name !== view;
    // The dashboard's columns go one under the other in a window of medium width, and the page then scrolls.
    page.classList.toggle('stacks-early', view === 'dashboard');
    strip.choose(view);
    window.history.replaceState(null, '', view === 'server' ? '#/server' : `#/server/${view}`);
  }
  const asked = location.hash.split('/')[2];
  openView(Object.hasOwn(views, asked ?? '') ? asked : 'server');

  let data = null;

  const load = loader({
    source: () => get('server'),
    draw: (d) => {
      data = d;
      packPart.draw();
      listingPart.draw();
      restartPart.draw();
      notePart.draw();
      settings.draw(data);
      own.draw();
    },
    panels: [pack, listing, restart, joinNote, settings.el, history, certificate, password, sessions],
    status,
  });
  const soon = coalesce(load, 700);

  async function changed() {
    await load();
    ctx.refreshState();
  }

  // ---- the panels' parts, each a module in ./server/ --------------------------------------------------------------

  /** What the parts share: the state as last loaded, and the page's own actions. */
  const shared = {
    get data() {
      return data;
    },
    load,
    changed,
    refreshState: () => ctx.refreshState(),
  };
  const packPart = packView(pack, shared);
  const listingPart = listingView(listing, shared);
  const restartPart = restartView(restart, shared);
  const notePart = joinNoteView(joinNote, shared);
  const own = dashboardView({ certificate, history, password, sessions }, shared);

  const off = ctx.on('logbook', (e) => {
    if (e.kind === 'dashboard') soon();
  });
  await load();
  return () => {
    off();
    soon.cancel();
    packPart.stop();
  };
}
