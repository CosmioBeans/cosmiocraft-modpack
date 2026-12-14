// Health: how long the game's ticks take, overall and in each dimension, now and over the last day; on request, the
// entities and block entities that cost the most; memory and processor in a line; crash reports, warnings and errors
// by source, and the pack version. With the server mod's state.json fresh, the tick times come from it, with chunks,
// entities and players by dimension; otherwise from neoforge tps, and the page says why. The page fits the window: the dimensions, the tracking results and the warnings
// take the height left and scroll inside their frames.
import { get, post, getText } from '../api.js';
import {
  h, fill, sq, button, code, words, action, pageHead, panel, scrollArea, errorText, reportToggle, showEmpty, loader,
} from '../ui.js';
import { t } from '../i18n.js';
import { lineChart } from '../chart.js';
import { clock, clockSeconds, when, bytes, ago, dayName, number, percent, ms, micros, tps, seconds, duration } from '../format.js';

const BUDGET = 50;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A history that begins later than its window's start by more than this says since when it is recorded. */
const SLACK = 2 * 60_000;
/** Lags by dimension listed under the chart; the rest are counted. */
const LAGGING = 5;

export async function show(main, ctx) {
  const H = t.health;
  const head = pageHead(H.title);
  const machine = h('p', { class: 'page-meta' });
  head.el.append(machine);
  const dims = panel(H.dimensions, { size: 'grow', flush: true });
  const day = panel(H.day, { flush: true });
  const pack = panel(H.pack);
  const tracking = panel(H.tracking, { size: 'grow', flush: true });
  const crashes = panel(H.crashes, { size: 'short', flush: true });
  const problems = panel(H.problems, { size: 'grow', flush: true });
  const status = h('div', { class: 'page-status' });
  fill(main, h('div', { class: 'page fit health-page' }, head.el, status,
    h('div', { class: 'columns' },
      h('div', { class: 'column' }, dims, day, pack),
      h('div', { class: 'column' }, tracking, crashes, problems))));

  let data = null;
  /** The chart's series: a dimension's key, or null for the overall tick time. */
  let series = null;
  let fresh = true;
  let figure = null;
  let poll = null;
  const openReports = new Set();

  const load = loader({
    source: () => {
      const q = new URLSearchParams();
      if (fresh) q.set('fresh', '1');
      if (series) q.set('series', series);
      fresh = false;
      return get(`health?${q}`);
    },
    draw: (d) => {
      data = d;
      draw();
    },
    panels: [dims, day, pack, tracking, crashes, problems],
    status,
  });

  function draw() {
    drawHead();
    drawDimensions();
    drawDay();
    drawTracking();
    drawCrashes();
    drawProblems();
    drawPack();
  }

  /** A dimension's name in the page's language, or the server's name for it. */
  function dimensionName(key) {
    const row = data.dimensions.find((r) => r.key === key);
    return t.dimensions[row?.id ?? key] ?? row?.name ?? key;
  }

  // ---- the tick time now, and the machine ---------------------------------------------------------------------

  function drawHead() {
    const refresh = button(t.common.refresh, async () => {
      refresh.disabled = true;
      fresh = true;
      await load();
      refresh.disabled = false;
    });
    fill(head.actions, data.running ? refresh : null);
    const o = data.overall;
    if (!data.running) fill(head.meta, h('span', { class: 'fact' }, sq('bad'), H.stopped));
    else if (!o) fill(head.meta, h('span', { class: 'fact' }, sq('warn'), H.noTicks));
    else {
      const within = o.mspt <= BUDGET;
      fill(head.meta,
        h('span', { class: 'fact strong' }, sq(within ? 'good' : 'warn'), H.keepingUp(tps(o.tps), ms(o.mspt))),
        h('span', { class: 'fact' }, within ? H.withinBudget : H.overBudget));
    }

    const m = data.machine;
    const memory = [];
    if (data.running && m.serverMemory) memory.push(H.memoryServer(bytes(m.serverMemory), m.serverMaxHeap ? bytes(m.serverMaxHeap) : ''));
    if (m.memoryTotal) memory.push(H.memoryMachine(bytes(m.memoryFree), bytes(m.memoryTotal)));
    const cpu = [H.cores(m.cores)];
    if (data.running && m.serverCpu >= 0) cpu.push(H.cpuServer(percent(m.serverCpu)));
    if (m.cpu >= 0) cpu.push(H.cpuMachine(percent(m.cpu)));
    fill(machine,
      memory.length ? h('span', { class: 'fact' }, H.memoryLine(t.common.list(memory))) : null,
      h('span', { class: 'fact' }, H.processorLine(t.common.list(cpu))));
  }

  // ---- by dimension ---------------------------------------------------------------------------------------------

  /** Where the tick times come from, and, when it isn't the server mod, why not. */
  function sourceNote() {
    const m = data.mod ?? { status: 'absent' };
    const F = H.modFiles;
    const lines = [];
    if (data.source === 'mod') lines.push(H.fromMod(ago(data.at)));
    else {
      if (m.status === 'paused') lines.push(F.paused(ago(m.time)));
      else if (m.status === 'stale') lines.push(F.stale(ago(m.time ?? m.heartbeat)));
      else if (m.status === 'stopped') lines.push(F.stopped(when(m.stopped)));
      else if (F[m.status] && typeof F[m.status] === 'string') lines.push(F[m.status]);
      if (data.source === 'rcon') lines.push(H.fromRcon);
    }
    return h('p', { class: 'panel-note' }, lines.join(' '));
  }

  function drawDimensions() {
    const rows = data.dimensions;
    dims.count(rows.length ? number(rows.length) : '');
    if (rows.length === 0 && !data.overall && data.worstOverall === undefined) {
      fill(dims.body, sourceNote(), h('p', { class: 'panel-empty' }, H.dimensionsEmpty));
      return;
    }
    const worstLabel = data.hourFrom > Date.now() - HOUR + SLACK ? H.columns.worstSince(clock(data.hourFrom)) : H.columns.worst;
    // From the server mod: chunks, entities and players in each dimension too.
    const more = data.source === 'mod';
    const count = (v) => h('td', { class: 'num hide-small' }, v === undefined || v === null ? '' : number(v));
    const row = (key, name, id, now, worst, r = null) => {
      const chosen = key === series;
      return h('tr', { class: chosen ? 'open' : null },
        h('td', null,
          h('button', { type: 'button', class: 'row-toggle', 'aria-pressed': chosen ? 'true' : 'false', onclick: () => choose(key) }, name),
          r?.lagging ? [' ', sq('warn', H.laggingMark)] : null,
          id && id !== name ? [' ', h('span', { class: 'mono faint hide-small' }, id)] : null),
        h('td', { class: `num${now > BUDGET ? ' over' : ''}` }, now >= 0 ? ms(now) : ''),
        h('td', { class: `num${worst > BUDGET ? ' over' : ''}` }, worst >= 0 ? ms(worst) : ''),
        more ? [count(r?.chunks), count(r ? (r.entities ?? 0) + (r.blockEntities ?? 0) : undefined), count(r?.players)] : null);
    };
    fill(dims.body, sourceNote(), h('table', { class: 'table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, H.columns.dimension),
        h('th', { scope: 'col', class: 'num' }, H.columns.now),
        h('th', { scope: 'col', class: 'num' }, worstLabel),
        more ? [
          h('th', { scope: 'col', class: 'num hide-small' }, H.columns.chunks),
          h('th', { scope: 'col', class: 'num hide-small' }, H.columns.entities),
          h('th', { scope: 'col', class: 'num hide-small' }, H.columns.players),
        ] : null)),
      h('tbody', null,
        row(null, H.overall, null, data.overall?.mspt ?? -1, data.worstOverall ?? -1),
        rows.map((r) => row(r.key, t.dimensions[r.id] ?? r.name, r.id, r.mspt ?? -1, r.worst ?? -1, r)))));
  }

  async function choose(key) {
    if (key === series) return;
    series = key;
    drawDimensions();
    await load();
  }

  // ---- the last 24 hours ----------------------------------------------------------------------------------------

  function drawDay() {
    figure?.stop();
    const to = Date.now();
    const from = to - DAY;
    figure = lineChart({
      title: series ? H.tickChartOf(dimensionName(series)) : H.tickChart,
      note: data.chartFrom > from + SLACK ? H.since(when(data.chartFrom)) : null,
      samples: data.history,
      value: (x) => (x.mspt >= 0 ? x.mspt : null),
      from,
      to,
      kind: 'green',
      top: (vs) => Math.max(60, Math.ceil((Math.max(0, ...vs) * 1.1) / 10) * 10),
      ticks: (top) => [0, 25, 50, ...(top >= 100 ? [Math.floor(top / 50) * 50] : [])].filter((v, i, a) => v <= top && a.indexOf(v) === i),
      unit: (v) => ms(v),
      limit: { value: BUDGET, label: H.budget },
      empty: H.chartEmpty,
      tip: (x) => [
        x.mspt >= 0 ? h('strong', null, H.perTick(ms(x.mspt))) : null,
        h('span', null, t.common.players(x.players)),
      ],
    });
    const lag = data.lag;
    // The server mod's lag by dimension, newest first: when it began, how long, its worst tick.
    const lagging = [...(data.lagging ?? [])].reverse();
    if (lag.length) {
      const worst = Math.max(...lag.map((e) => e.detail?.ms ?? 0));
      day.count(H.lagSummary(t.common.times(lag.length), seconds(worst), when(lag[lag.length - 1].time)));
    } else if (lagging.length) {
      const worst = Math.max(...lagging.map((e) => e.detail?.worstMs ?? 0));
      day.count(H.laggingSummary(t.common.times(lagging.length), ms(worst), when(lagging[0].time)));
    } else day.count(H.noLag);
    const shown = lagging.slice(0, LAGGING);
    fill(day.body, figure, lagging.length ? [
      h('h3', { class: 'panel-subhead' }, H.lagging),
      h('ul', { class: 'panel-rows lagging' }, shown.map((e) => {
        const d = e.detail ?? {};
        return h('li', null,
          h('span', { class: 'mono faint' }, clock(e.time)),
          h('span', null, t.dimensions[d.dimension] ?? d.dimension),
          h('span', { class: 'quiet' }, d.ended
            ? H.laggingRow(duration((d.seconds ?? 0) * 1000), ms(d.worstMs ?? 0))
            : H.laggingNow(ms(d.worstMs ?? 0))));
      }), lagging.length > shown.length ? h('li', { class: 'quiet' }, H.laggingMore(lagging.length - shown.length)) : null),
    ] : null);
  }

  // ---- tracking -------------------------------------------------------------------------------------------------

  function drawTracking() {
    const tr = data.tracking;
    const running = tr.state === 'running';
    const run = action(button, H.track(tr.seconds), async () => {
      await post('tracking');
      await load();
    }, { where: tracking.body });
    run.disabled = !data.running || running;
    fill(tracking.tools, run);
    clearTimeout(poll);
    if (running) {
      tracking.count('');
      showEmpty(tracking.body, H.trackingRunning(clockSeconds(tr.until)));
      poll = setTimeout(load, Math.max(1500, tr.until + 2500 - Date.now()));
      return;
    }
    if (tr.state === 'idle') {
      tracking.count('');
      if (!data.running) showEmpty(tracking.body, H.trackingStopped);
      else fill(tracking.body, h('p', { class: 'panel-empty' }, H.trackingAbout(tr.seconds)), h('p', { class: 'panel-note' }, H.trackingOps));
      return;
    }
    tracking.count(H.trackingFrom(when(tr.until)));
    if (tr.state === 'failed') {
      fill(tracking.body, h('p', { class: 'panel-empty failed' }, h('span', { class: 'error-text' }, H.trackingFailed(errorText({ problem: tr.problem })))));
      return;
    }
    if (tr.entities.length === 0 && tr.blockEntities.length === 0) {
      showEmpty(tracking.body, H.trackingNone);
      return;
    }
    const table = (title, list) => [
      h('h3', { class: 'panel-subhead' }, title),
      list.length === 0 ? h('p', { class: 'panel-empty' }, H.trackingNone) : h('table', { class: 'table' },
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, H.columns.type),
          h('th', { scope: 'col' }, H.columns.where),
          h('th', { scope: 'col', class: 'num' }, H.columns.time))),
        h('tbody', null, list.map((e) => h('tr', null,
          h('td', { class: 'mono' }, e.type),
          h('td', null, t.dimensions[e.dimension] ?? e.dimension, ' ', h('span', { class: 'mono faint' }, `${e.x} ${e.y} ${e.z}`)),
          h('td', { class: 'num' }, micros(e.micros)))))),
    ];
    fill(tracking.body, table(H.entities, tr.entities), table(H.blockEntities, tr.blockEntities));
  }

  // ---- crash reports ----------------------------------------------------------------------------------------------

  function drawCrashes() {
    const list = data.crashes;
    crashes.count(list.length ? number(list.length) : '');
    if (list.length === 0) {
      showEmpty(crashes.body, H.crashesNone);
      return;
    }
    fill(crashes.body, h('ul', { class: 'panel-rows crashes' }, list.map((c) => {
      const into = h('div');
      const toggle = reportToggle(c.file, into, getText, () => openReports.add(c.file));
      if (openReports.has(c.file)) toggle.click();
      return h('li', null,
        h('p', { class: 'crash-title' }, sq('bad'),
          h('span', null, `${dayName(c.time)}, ${clock(c.time)}`, c.description ? h('span', { class: 'quiet' }, `: ${c.description}`) : null)),
        c.exception ? h('p', { class: 'mono quiet' }, c.exception) : null,
        c.mods ? h('p', { class: 'quiet' }, H.crashMods(c.mods)) : null,
        c.failures ? h('p', { class: 'quiet' }, c.failures.join(' ')) : null,
        h('p', null, toggle),
        into);
    })));
  }

  // ---- warnings and errors ----------------------------------------------------------------------------------------

  function drawProblems() {
    const list = data.problems;
    problems.count(H.problemsSince);
    if (list.length === 0) {
      showEmpty(problems.body, H.problemsNone);
      return;
    }
    fill(problems.body, h('table', { class: 'table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, H.columns.source),
        h('th', { scope: 'col', class: 'num' }, H.columns.warnings),
        h('th', { scope: 'col', class: 'num' }, H.columns.errors),
        h('th', { scope: 'col', class: 'hide-small' }, H.columns.latest))),
      h('tbody', null, list.map((p) => h('tr', null,
        h('td', { class: 'name' }, p.source),
        h('td', { class: 'num' }, p.warnings ? number(p.warnings) : ''),
        h('td', { class: 'num' }, p.errors ? number(p.errors) : ''),
        h('td', { class: 'hide-small quiet clip', title: p.last }, h('span', { class: 'faint' }, `${ago(p.time)} `), p.last))))));
  }

  // ---- the pack ---------------------------------------------------------------------------------------------------

  function drawPack() {
    const p = data.pack;
    const facts = [p.installed ? H.installed(p.name, p.installed) : H.unknownVersion(p.name)];
    if (p.minecraft) facts.push(H.minecraft(p.minecraft));
    if (p.neoforge) facts.push(H.neoforge(p.neoforge));
    const out = [h('p', { class: 'pack-facts' }, facts.map((f) => h('span', null, f)))];
    const latest = p.latest;
    // An update downloaded while the server ran waits for its next start.
    const waiting = p.pending && p.pending !== p.installed ? p.pending : null;
    if (waiting) out.push(h('p', { class: 'pack-update' }, sq('warn'), H.pending(waiting)));
    if (latest && latest.version && latest.version !== p.installed && newer(latest.version, p.installed)) {
      if (!waiting || (latest.version !== waiting && newer(latest.version, waiting))) {
        out.push(h('p', { class: 'pack-update' }, sq('warn'), H.available(latest.version, latest.published ? ago(latest.published) : '')),
          h('p', { class: 'quiet' }, words(H.updateHow('{0}'), code(p.command))));
      }
      if (latest.notes) out.push(h('details', null, h('summary', null, H.notes), scrollArea(h('p', { class: 'notes' }, latest.notes))));
    } else if (latest && latest.version && !waiting) {
      out.push(h('p', { class: 'quiet' }, sq('good'), ' ', H.upToDate));
    }
    if (p.checkError) out.push(h('p', { class: 'faint' }, H.checkFailed(errorText({ problem: p.checkError }))));
    fill(pack.body, out);
  }

  const every = setInterval(() => {
    if (!document.hidden) load();
  }, 30_000);
  await load();
  return () => {
    clearInterval(every);
    clearTimeout(poll);
    figure?.stop();
  };
}

function newer(a, b) {
  if (!b) return true;
  const pa = a.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  }
  return false;
}
