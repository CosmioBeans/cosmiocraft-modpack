// World: the world the server plays, as its level.dat says (seed, spawn, version, size on disk), and four views, each
// with the page's full width: the backups (one list, whatever world they hold, with their settings and everything that
// can be done with one), the game rules, pregeneration with Chunky, and making a new world. A restore or a new world
// under way shows beside the view. The view is in the page's address: #/world, #/world/rules, #/world/pregeneration
// and #/world/new. This file is the page: its frame, what it loads and when, and the world's facts. Each view and the
// job's panel is a module in ./world/, made here with the state they share.
import { get } from '../api.js';
import { h, fill, pageHead, panel, errorText, loader, coalesce, values, segments } from '../ui.js';
import { t, problemText } from '../i18n.js';
import { ago, bytes } from '../format.js';
import { mono, place, dimName } from './world/parts.js';
import { backupsView } from './world/backups.js';
import { rulesView } from './world/rules.js';
import { pregenView } from './world/pregeneration.js';
import { newWorldView } from './world/new.js';
import { jobView } from './world/job.js';

const VIEWS = ['backups', 'rules', 'pregeneration', 'new'];
/** Dimensions listed by name under the size on disk; the others are added up. */
const DIMENSIONS = 3;

export async function show(main, ctx) {
  const W = t.world;
  const head = pageHead(W.title);
  const status = h('div', { class: 'page-status' });
  const facts = h('div', { class: 'world-facts' }, h('p', { class: 'faint', role: 'status' }, t.app.loading));
  const backups = panel(W.views.backups, { size: 'grow', flush: true });
  const rules = panel(W.views.rules, { size: 'grow', flush: true });
  const pregen = panel(W.views.pregeneration, { size: 'grow', flush: true });
  const fresh = panel(W.views.new, { size: 'grow' });
  const job = panel('');
  const frames = { backups, rules, pregeneration: pregen, new: fresh };
  job.hidden = true;
  fill(main, h('div', { class: 'page fit world-page' }, head.el, facts, status, job,
    h('div', { class: 'columns world-columns' }, h('div', { class: 'column' }, Object.values(frames)))));

  let data = null;
  let poll = null;
  let view = VIEWS.includes(location.hash.split('/')[2]) ? location.hash.split('/')[2] : 'backups';
  /** Whether a job was running at the last load. */
  let ran = false;

  const jobRuns = () => Boolean(data.job && data.job.state === 'running');

  const load = loader({
    source: async () => {
      try {
        return await get('world');
      } catch (err) {
        // The panel says what failed; the facts above it stop saying that they load.
        if (!data) fill(facts);
        throw err;
      }
    },
    draw: (d) => {
      data = d;
      draw();
      again();
    },
    panels: Object.values(frames),
    status,
  });
  const soon = coalesce(load, 700);

  /** Loads again while something is under way: a job, a backup, archives being read, a size, pregeneration. */
  function again() {
    clearTimeout(poll);
    const j = data.job;
    const fast = data.busy || (j && j.state === 'running');
    const slow = data.backups.reading > 0 || data.world.measuring || (j && j.state === 'waiting')
      || data.pregen.tasks.some((x) => x.state === 'running');
    if (fast || slow) poll = setTimeout(load, fast ? 2000 : 4000);
    // A job stops and starts the server: the sidebar follows it, and once more when it ends.
    if (jobRuns() || ran) ctx.refreshState();
    ran = jobRuns();
  }

  const views = segments(W.views.label, VIEWS.map((v) => [v, W.views[v]]), showView);
  fill(head.actions, views.el);

  function showView(v) {
    view = v;
    history.replaceState(null, '', v === 'backups' ? '#/world' : `#/world/${v}`);
    views.choose(v);
    showFrame();
  }

  /** The view's panel. The new world form stays away while a job runs or a new world is on trial. */
  function showFrame() {
    const taken = Boolean(data) && (jobRuns() || data.job?.state === 'waiting');
    for (const [key, frame] of Object.entries(frames)) frame.hidden = key !== view || (key === 'new' && taken);
  }
  showView(view);

  function draw() {
    drawStatus();
    drawFacts();
    for (const part of parts) part.draw();
    jobPanel.draw();
    showFrame();
  }

  /** Why a restore or a new world can't start now; null when it can. */
  function blocked(needStart) {
    const j = data.job;
    if (data.updating) return t.control.updating;
    if (j && (j.state === 'running' || j.state === 'waiting')) return problemText({ code: 'world.busy' });
    if (data.busy) return problemText({ code: 'backup.busy' });
    if (data.running && data.online == null) return problemText({ code: 'world.noConsole' });
    if (data.online > 0) return problemText({ code: 'world.online', args: { count: data.online } });
    if ((needStart || data.running) && !data.canStart) return problemText({ code: 'control.noStart' });
    return null;
  }

  // ---- the world's facts ----------------------------------------------------------------------------------------

  function drawStatus() {
    const lines = [];
    if (data.updating) lines.push(h('p', { class: 'message done-text', role: 'status' }, t.control.updating));
    if (data.busy && !jobRuns()) lines.push(h('p', { class: 'message done-text', role: 'status' }, W.busy));
    if (data.error) lines.push(h('p', { class: 'message error-text', role: 'alert' }, W.failed(errorText({ problem: data.error }))));
    fill(status, lines);
  }

  function drawFacts() {
    const w = data.world;
    const group = (title, rows) => h('section', { 'aria-label': title }, h('h2', { class: 'facts-title' }, title), values(rows, 'pairs'));
    if (!w.seed) {
      fill(facts, group(W.groups.world, [[W.folder, mono(w.folder)]]),
        h('p', { class: 'quiet' }, w.problem === 'noWorld' ? W.noWorld(w.folder) : W.noLevel(w.folder)));
      return;
    }
    const dims = [...(w.dimensions ?? [])].sort((a, b) => b.bytes - a.bytes);
    const rest = dims.slice(DIMENSIONS);
    const size = (n) => mono(bytes(n));
    const difficulty = [W.difficulty[w.difficulty], w.difficultyLocked ? W.locked : null, w.hardcore ? W.hardcore : null];
    fill(facts,
      group(W.groups.world, [
        w.name && w.name !== w.folder ? [W.fields.name, w.name] : null,
        [W.folder, mono(w.folder)],
        [W.seed, mono(w.seed)],
        [W.spawn, place(w.spawn)],
      ]),
      group(W.groups.game, [
        [W.fields.version, w.version ? `Minecraft ${w.version}` : null],
        [W.fields.difficulty, difficulty.filter(Boolean).join(', ')],
        [W.fields.lastPlayed, w.lastPlayed ? ago(w.lastPlayed) : null],
      ]),
      group(W.groups.size, [
        [W.fields.total, w.bytes != null ? size(w.bytes) : W.measuring],
        ...dims.slice(0, DIMENSIONS).map((d) => [dimName(d.id), size(d.bytes)]),
        rest.length ? [W.otherDimensions(rest.length), size(rest.reduce((n, d) => n + d.bytes, 0))] : null,
      ]));
  }

  // ---- the views and the job, each a module in ./world/ -----------------------------------------------------------

  /** What the views share: the state as last loaded, and the page's own actions. */
  const page = {
    get data() {
      return data;
    },
    load,
    soon,
    jobRuns,
    blocked,
    /** Shows the job's panel again, for a job that starts now. */
    showJob: () => jobPanel.reopen(),
  };
  const parts = [backupsView(backups, page), rulesView(rules, page), pregenView(pregen, page), newWorldView(fresh, page)];
  const jobPanel = jobView(job, page);

  const off = ctx.on('logbook', (e) => {
    if (e.kind === 'dashboard') soon();
  });

  await load();
  return () => {
    off();
    soon.cancel();
    clearTimeout(poll);
  };
}