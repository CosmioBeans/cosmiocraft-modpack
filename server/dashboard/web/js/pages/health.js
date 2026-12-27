// Health: how long the game's ticks take, overall and in each dimension, now and over the last day or week, with the
// load of that time (players, memory and processor, each as a share of its limit); on request, the
// entities and block entities that cost the most; memory and processor; crash reports, and warnings and errors by
// source. With the server mod's state.json fresh, the tick times come from it, with chunks, entities and players by
// dimension; otherwise from neoforge tps, and the page says why. The page fits the window: the dimensions, the
// tracking results and the warnings take the height left and scroll inside their frames.
import { get, post, getText } from '../api.js';
import {
  h, fill, redraw, sq, button, rowButton, action, pageHead, panel, errorText, reportToggle, showEmpty, loader, values, cell, idText,
  segments,
} from '../ui.js';
import { t, language } from '../i18n.js';
import { lineChart } from '../chart.js';
import {
  clock, clockSeconds, dayTime, when, bytes, ago, dayName, number, percent, ms, micros, tps, secondsLong, duration,
} from '../format.js';

const BUDGET = 50;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A history that begins later than its window's start by more than this says since when it is recorded. */
const SLACK = 2 * 60_000;
/** Lags by dimension listed under the chart; the rest are counted. */
const LAGGING = 5;
/** A join whose worst tick is this long or longer is marked: the players online saw the server stand still. */
const FREEZE = 1000;
/** A tick or a login from a second on reads in seconds: 3.4 sec, 310 ms. */
const held = (v) => (v >= 1000 ? secondsLong(v) : ms(v));

export async function show(main, ctx) {
  const H = t.health;
  const head = pageHead(H.title);
  const dims = panel(H.dimensions, { size: 'grow', flush: true });
  // The history's length: a day of every minute, or a week of ten minutes each.
  let range = 'day';
  const ranges = segments(H.range, [['day', H.rangeDay], ['week', H.rangeWeek]], async (key) => {
    if (key === range) return;
    range = key;
    ranges.choose(key);
    await load();
  });
  ranges.choose(range);
  const day = panel(H.day, { flush: true, tools: ranges.el });
  day.classList.add('day');
  const tracking = panel(H.tracking, { size: 'grow', flush: true });
  const joins = panel(H.joins, { flush: true });
  joins.classList.add('joins');
  const crashes = panel(H.crashes, { size: 'short', flush: true });
  const problems = panel(H.problems, { size: 'grow', flush: true });
  const status = h('div', { class: 'page-status' });
  fill(main, h('div', { class: 'page fit health-page' }, head.el, status,
    h('div', { class: 'columns' },
      h('div', { class: 'column' }, dims, day),
      h('div', { class: 'column' }, tracking, joins, crashes, problems))));

  let data = null;
  /** The chart's series: a dimension's key, or null for the overall tick time. */
  let series = null;
  let fresh = true;
  let figure = null;
  let loadFigure = null;
  let poll = null;
  const openReports = new Set();

  const load = loader({
    source: () => {
      const q = new URLSearchParams();
      if (fresh) q.set('fresh', '1');
      if (series) q.set('series', series);
      if (range === 'week') q.set('range', 'week');
      fresh = false;
      return get(`health?${q}`);
    },
    draw: (d) => {
      data = d;
      draw();
    },
    panels: [dims, day, tracking, joins, crashes, problems],
    status,
  });

  function draw() {
    drawHead();
    drawDimensions();
    drawDay();
    drawTracking();
    drawJoins();
    drawCrashes();
    drawProblems();
  }

  /** A dimension's name in the page's language, or the server's name for it. */
  function dimensionName(key) {
    const row = data.dimensions.find((r) => r.key === key);
    return t.dimensions[row?.id ?? key] ?? row?.name ?? key;
  }

  // ---- the tick time now, and the machine ---------------------------------------------------------------------

  function drawHead() {
    const refresh = button(t.common.checkAgain, async () => {
      refresh.disabled = true;
      fresh = true;
      await load();
      refresh.disabled = false;
    });
    fill(head.actions, data.running ? refresh : null);
    const o = data.overall;
    const m = data.machine;
    const up = data.running;
    const over = Boolean(o) && o.mspt > BUDGET;
    fill(head.meta,
      values([
        [t.logbook.facts.state, h('span', { class: 'status' }, sq(up ? 'good' : 'bad'), up ? t.state.running : t.state[ctx.state?.server.state] ?? t.state.stopped)],
        [H.facts.tps, up && o ? tps(o.tps) : null],
        [H.facts.tick, up && o ? h('span', { class: over ? 'warn-text' : null }, H.ofBudget(ms(o.mspt), ms(BUDGET))) : null],
        [H.facts.serverMemory, up && m.serverMemory ? (m.serverMaxHeap ? H.ofHeap(bytes(m.serverMemory), bytes(m.serverMaxHeap)) : bytes(m.serverMemory)) : null],
        [H.facts.serverCpu, up && m.serverCpu >= 0 ? percent(m.serverCpu) : null],
        [H.facts.machineMemory, m.memoryTotal ? H.ofTotal(bytes(m.memoryFree), bytes(m.memoryTotal)) : null],
        [H.facts.machineCpu, m.cpu >= 0 ? H.ofCores(percent(m.cpu), m.cores) : null],
        [H.facts.disk, m.diskTotal ? disk(m) : null],
      ]),
      up && !o ? h('p', { class: 'warn-text' }, H.noTicks) : null);
  }

  // ---- by dimension ---------------------------------------------------------------------------------------------

  /** Where the tick times come from, and, when it isn't the server mod, why not. */
  /** The disk's free room and, where the last weeks say a pace, how many days it lasts. */
  function disk(m) {
    const room = H.ofTotal(bytes(m.diskFree), bytes(m.diskTotal));
    return m.diskDaysLeft == null ? room : H.diskLeft(room, m.diskDaysLeft);
  }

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
    const count = (v) => cell(v === undefined || v === null ? null : number(v), { class: 'num hide-small' });
    const all = (of) => (more ? rows.reduce((n, r) => n + (of(r) ?? 0), 0) : null);
    const entities = (r) => (r.entities ?? 0) + (r.blockEntities ?? 0);
    const row = (key, name, id, now, worst, [chunks, things, players], lagging = false) => {
      const chosen = key === series;
      return h('tr', { class: chosen ? 'open' : null, 'data-key': key ?? 'all' },
        h('td', null,
          h('button', { type: 'button', class: 'row-toggle', 'aria-pressed': chosen ? 'true' : 'false', onclick: () => choose(key) }, name),
          lagging ? [' ', sq('warn', H.laggingMark)] : null,
          // A dimension with a name of its own in the page's language needs no id.
          id && id !== name && !t.dimensions[id] ? [' ', h('span', { class: 'mono faint id hide-small' }, idText(id))] : null),
        cell(now >= 0 ? ms(now) : null, { class: `num${now > BUDGET ? ' over' : ''}` }),
        cell(worst >= 0 ? ms(worst) : null, { class: `num${worst > BUDGET ? ' over' : ''}` }),
        more ? [count(chunks), count(things), count(players)] : null);
    };
    redraw(dims.body, sourceNote(), h('table', { class: 'table' },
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
        row(null, H.overall, null, data.overall?.mspt ?? -1, data.worstOverall ?? -1, [all((r) => r.chunks), all(entities), all((r) => r.players)]),
        rows.map((r) => row(r.key, t.dimensions[r.id] ?? r.name, r.id, r.mspt ?? -1, r.worst ?? -1, [r.chunks, entities(r), r.players], r.lagging)))));
  }

  async function choose(key) {
    if (key === series) return;
    series = key;
    drawDimensions();
    await load();
  }

  // ---- the last 24 hours, or the last week -------------------------------------------------------------------------

  function drawDay() {
    figure?.stop();
    loadFigure?.stop();
    const week = data.range === 'week';
    day.rename(week ? H.week : H.day);
    const to = Date.now();
    const from = to - (week ? 7 * DAY : DAY);
    // A line goes on over two missed samples, and breaks where the server was not running.
    const gap = 3 * (data.step ?? 60_000);
    const time = week ? dayTime : clock;
    const note = (recordedFrom) => [week ? H.weekNote : null, recordedFrom > from + SLACK ? H.since(when(recordedFrom)) : null]
      .filter(Boolean).join(', ') || null;
    figure = lineChart({
      title: series ? H.tickChartOf(dimensionName(series)) : H.tickChart,
      note: note(data.chartFrom),
      samples: data.history,
      value: (x) => (x.mspt >= 0 ? x.mspt : null),
      from,
      to,
      gap,
      time,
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
    const longest = (list, of) => Math.max(...list.map((e) => e.detail?.[of] ?? 0));
    day.count(values([
      [H.fellBehind, t.common.times(lag.length || lagging.length)],
      lag.length ? [H.longest, secondsLong(longest(lag, 'ms'))] : null,
      !lag.length && lagging.length ? [H.worstTick, ms(longest(lagging, 'worstMs'))] : null,
      lag.length || lagging.length ? [H.lastTime, when(lag.length ? lag[lag.length - 1].time : lagging[0].time)] : null,
    ]));
    // The load of the same time: each line as a share of its own limit, so that the three have one scale.
    const machine = data.machine ?? {};
    const limit = data.playerLimit ?? 0;
    const tipRow = (kind, text) => h('span', { class: 'tip-row' }, h('span', { class: `chart-mark ${kind}`, 'aria-hidden': 'true' }), text);
    loadFigure = lineChart({
      title: H.loadChart,
      note: note(data.loadFrom ?? data.chartFrom),
      samples: data.history,
      lines: [
        {
          kind: 'green',
          label: limit ? H.loadKey.players(limit) : H.loadKey.playersOnly,
          value: (x) => (limit ? Math.min(1, x.players / limit) : null),
        },
        {
          kind: 'blue',
          label: machine.memoryTotal ? H.loadKey.memory(bytes(machine.memoryTotal)) : H.loadKey.memoryOnly,
          value: (x) => (x.memory && machine.memoryTotal ? Math.min(1, x.memory / machine.memoryTotal) : null),
        },
        {
          kind: 'violet',
          label: machine.cores ? H.loadKey.cpu(machine.cores) : H.loadKey.cpuOnly,
          value: (x) => (x.cpu >= 0 ? Math.min(1, x.cpu) : null),
        },
      ],
      from,
      to,
      gap,
      time,
      // A quiet server's lines lie near the floor of a scale to 100 %: the scale ends at the first of 20 %, 50 % and
      // 100 % that holds the highest value with some room.
      top: (vs) => [0.2, 0.5].find((end) => Math.max(0, ...vs) <= end * 0.9) ?? 1,
      ticks: (top) => [0, top / 2, top],
      unit: (v) => percent(v),
      empty: H.chartEmpty,
      tip: (x) => [
        tipRow('green', t.common.players(x.players)),
        x.memory ? tipRow('blue', H.loadTip.memory(bytes(x.memory))) : null,
        x.cpu >= 0 ? tipRow('violet', H.loadTip.cpu(percent(x.cpu))) : null,
      ],
    });
    const shown = lagging.slice(0, LAGGING);
    fill(day.body, figure, loadFigure, lagging.length ? [
      h('h3', { class: 'panel-subhead' }, H.lagging),
      h('ul', { class: 'panel-rows lagging' }, shown.map((e) => {
        const d = e.detail ?? {};
        return h('li', null,
          h('span', { class: 'mono faint' }, clock(e.time)),
          h('p', null, t.dimensions[d.dimension] ?? d.dimension, ' ', h('span', { class: 'quiet' }, d.ended
            ? H.laggingRow(duration((d.seconds ?? 0) * 1000), ms(d.worstMs ?? 0))
            : H.laggingNow(ms(d.worstMs ?? 0)))));
      }), lagging.length > shown.length ? h('li', { class: 'quiet' }, H.laggingMore(lagging.length - shown.length)) : null),
    ] : null);
  }

  // ---- tracking -------------------------------------------------------------------------------------------------

  function drawTracking() {
    const tr = data.tracking;
    const running = tr.state === 'running';
    const run = action(rowButton, H.track(tr.seconds), async () => {
      await post('tracking');
      await load();
    }, { where: tracking.body });
    run.disabled = !data.running || running;
    redraw(tracking.tools, run);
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
          h('td', { class: 'mono id' }, idText(e.type)),
          h('td', null, t.dimensions[e.dimension] ?? e.dimension, ' ', h('span', { class: 'mono faint coords' }, `${e.x} ${e.y} ${e.z}`)),
          h('td', { class: 'num' }, micros(e.micros)))))),
    ];
    fill(tracking.body, table(H.entities, tr.entities), table(H.blockEntities, tr.blockEntities));
  }

  // ---- joins ------------------------------------------------------------------------------------------------------

  /** The joins the server mod timed in the last day, newest first: the worst tick around each, and its login step. */
  function drawJoins() {
    const list = [...(data.joins ?? [])].reverse();
    joins.classList.toggle('timed', list.length > 0);
    if (list.length === 0) {
      joins.count('');
      showEmpty(joins.body, H.joinsNone);
      return;
    }
    joins.count(values([
      [H.day, number(list.length)],
      [H.worstTick, held(Math.max(...list.map((j) => j.worstTickMs)))],
    ]));
    redraw(joins.body, h('table', { class: 'table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, H.joinColumns.time),
        h('th', { scope: 'col', class: 'player' }, H.joinColumns.player),
        h('th', { scope: 'col', class: 'num' }, H.joinColumns.worst),
        h('th', { scope: 'col', class: 'num login' }, H.joinColumns.login))),
      h('tbody', null, list.map((j) => h('tr', null,
        h('td', { class: 'mono faint date' }, clock(j.time)),
        h('td', { class: 'player', title: j.name }, j.name),
        cell(held(j.worstTickMs), { class: `num${j.worstTickMs >= FREEZE ? ' over' : ''}` }),
        cell(j.loginMs === undefined ? null : held(j.loginMs), { class: 'num login' }))))));
  }

  // ---- crash reports ----------------------------------------------------------------------------------------------

  function drawCrashes() {
    const list = data.crashes;
    crashes.count(list.length ? number(list.length) : '');
    if (list.length === 0) {
      showEmpty(crashes.body, H.crashesNone);
      return;
    }
    // A cause's words in the page's language, or in English: the rules name languages as the app does (pt-BR).
    const words = (texts) => texts[Object.keys(texts).find((k) => k.toLowerCase() === language.toLowerCase())] ?? texts.en;
    fill(crashes.body, h('ul', { class: 'panel-rows crashes' }, list.map((c) => {
      const into = h('div');
      const toggle = reportToggle(c.file, into, getText, (open) => (open ? openReports.add(c.file) : openReports.delete(c.file)));
      if (openReports.has(c.file)) toggle.click();
      return h('li', null,
        h('p', { class: 'crash-title' }, sq('bad'),
          h('span', null, `${dayName(c.time)}, ${clock(c.time)}`, c.description ? h('span', { class: 'quiet' }, `: ${c.description}`) : null)),
        c.exception ? h('p', { class: 'mono quiet' }, c.exception) : null,
        // What the crash is and what solves it, where one of the pack's crash rules knows it.
        c.cause ? h('div', { class: 'crash-cause' },
          h('p', { class: 'crash-cause-title' }, H.crashCause(words(c.cause.title))),
          h('p', null, words(c.cause.advice)),
          c.cause.jars ? h('p', { class: 'mono quiet' }, c.cause.jars.join(', ')) : null) : null,
        c.mods ? h('p', { class: 'quiet' }, H.crashMods(c.mods)) : null,
        c.failures ? h('p', { class: 'quiet' }, c.failures.join(' ')) : null,
        h('p', null, toggle),
        into);
    })));
  }

  // ---- warnings and errors ----------------------------------------------------------------------------------------

  function drawProblems() {
    const list = data.problems;
    // The dashboard holds the log's newest lines: the counts begin at the oldest of them.
    problems.count(data.problemsFrom ? H.problemsFrom(when(data.problemsFrom)) : '');
    if (list.length === 0) {
      showEmpty(problems.body, H.problemsNone);
      return;
    }
    const more = data.problemSources > list.length
      ? h('p', { class: 'panel-note' }, H.problemsMore(list.length, data.problemSources))
      : null;
    redraw(problems.body, more, h('table', { class: 'table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, H.columns.source),
        h('th', { scope: 'col', class: 'num' }, H.columns.warnings),
        h('th', { scope: 'col', class: 'num' }, H.columns.errors))),
      h('tbody', null, list.map((p) => h('tr', null,
        h('td', { class: 'source' },
          h('span', { class: 'name' }, p.source),
          h('span', { class: 'last', title: p.last }, h('span', { class: 'faint' }, `${ago(p.time)}  `), p.last)),
        cell(p.warnings ? number(p.warnings) : null, { class: 'num' }),
        cell(p.errors ? number(p.errors) : null, { class: 'num' }))))));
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
