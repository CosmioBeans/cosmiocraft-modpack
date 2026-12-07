// Health: tick rate and time per tick, the last 24 hours of players and tick times, the machine, crash reports,
// warnings and errors by source, and the pack version.
import { get, getText } from '../api.js';
import { h, fill, sq, button, code, words, pageHead, panel, scrollArea, errorText, reportToggle } from '../ui.js';
import { t } from '../i18n.js';
import { lineChart } from '../chart.js';
import { clock, when, bytes, ago, dayName, number, percent, ms, tps, seconds } from '../format.js';

const BUDGET = 50;

export async function show(main, ctx) {
  const H = t.health;
  const head = pageHead(H.title);
  const dims = panel(H.dimensions, { flush: true });
  const day = panel(H.day, { flush: true });
  const machine = panel(H.machine, { flush: true });
  const crashes = panel(H.crashes, { size: 'medium', flush: true });
  const problems = panel(H.problems, { size: 'medium', flush: true });
  const pack = panel(H.pack);
  const status = h('div', { class: 'page-status' });
  fill(main, h('div', { class: 'page' }, head.el, status, dims, day, h('div', { class: 'split even' }, machine, pack), crashes, problems));
  fill(day.body, h('p', { class: 'panel-empty' }, t.app.loading));

  let data = null;
  let figures = [];
  const openReports = new Set();

  async function load(fresh = false) {
    try {
      data = await get(`health${fresh ? '?fresh=1' : ''}`);
      fill(status);
      draw();
    } catch (err) {
      fill(status, h('p', { class: 'message error-text', role: 'alert' }, errorText(err)));
    }
  }

  function draw() {
    drawHead();
    drawDimensions();
    drawDay();
    drawMachine();
    drawCrashes();
    drawProblems();
    drawPack();
  }

  // ---- tick rate ----------------------------------------------------------------------------------------------

  function drawHead() {
    const overall = data.ticks.find((x) => x.where.toLowerCase() === 'overall');
    const refresh = button(t.common.refresh, async () => {
      refresh.disabled = true;
      await load(true);
    });
    fill(head.actions, data.running ? refresh : null);
    if (!data.running) fill(head.meta, h('span', { class: 'fact' }, sq('bad'), H.stopped));
    else if (!overall) fill(head.meta, h('span', { class: 'fact' }, sq('warn'), H.noTicks));
    else {
      const within = overall.mspt <= BUDGET;
      fill(head.meta,
        h('span', { class: 'fact strong' }, sq(within ? 'good' : 'warn'), H.keepingUp(tps(overall.tps), ms(overall.mspt))),
        h('span', { class: 'fact' }, within ? H.withinBudget : H.overBudget));
    }
  }

  function drawDimensions() {
    const worlds = data.ticks.filter((x) => x.where.toLowerCase() !== 'overall');
    dims.hidden = !data.running || worlds.length === 0;
    if (dims.hidden) return;
    fill(dims.body, h('table', { class: 'table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, H.columns.dimension),
        h('th', { scope: 'col', class: 'num' }, H.columns.mspt),
        h('th', { scope: 'col', class: 'num' }, H.columns.tps))),
      h('tbody', null, worlds.map((w) => h('tr', null,
        h('td', null, t.dimensions[w.where] ?? w.where, ' ', h('span', { class: 'mono faint hide-small' }, w.where)),
        h('td', { class: `num${w.mspt > BUDGET ? ' over' : ''}` }, ms(w.mspt)),
        h('td', { class: 'num' }, tps(w.tps)))))));
  }

  // ---- the last 24 hours --------------------------------------------------------------------------------------

  function drawDay() {
    for (const f of figures) f.stop();
    const to = Date.now();
    const from = to - 24 * 3_600_000;
    const samples = data.history;
    const tip = (x) => [
      h('strong', null, t.common.players(x.players)),
      x.mspt >= 0 ? h('span', null, H.perTick(ms(x.mspt))) : null,
    ];
    const playersChart = lineChart({
      title: H.playersChart,
      samples,
      value: (x) => x.players,
      from,
      to,
      step: true,
      kind: 'plain',
      top: (vs) => Math.max(4, ...vs),
      ticks: (top) => [0, Math.round(top / 2), top],
      unit: (v) => number(v),
      empty: H.chartEmpty,
      tip,
    });
    const tickChart = lineChart({
      title: H.tickChart,
      samples,
      value: (x) => (x.mspt >= 0 ? x.mspt : null),
      from,
      to,
      kind: 'green',
      top: (vs) => Math.max(60, Math.ceil((Math.max(0, ...vs) * 1.1) / 10) * 10),
      ticks: (top) => [0, 25, 50, ...(top >= 100 ? [Math.floor(top / 50) * 50] : [])].filter((v, i, a) => v <= top && a.indexOf(v) === i),
      unit: (v) => ms(v),
      limit: { value: BUDGET, label: H.budget },
      empty: H.chartEmpty,
      tip,
    });
    figures = [playersChart, tickChart];

    const lag = data.lag;
    if (lag.length === 0) day.count(H.noLag);
    else {
      const worst = Math.max(...lag.map((e) => e.detail?.ms ?? 0));
      day.count(H.lagSummary(t.common.times(lag.length), seconds(worst), when(lag[lag.length - 1].time)));
    }
    fill(day.body, playersChart, tickChart, hourTable(samples, from));
  }

  /** The charts as a table: each hour's peak players and slowest tick. */
  function hourTable(samples, from) {
    const hours = [];
    for (let i = 23; i >= 0; i--) {
      const start = from + i * 3_600_000;
      const inHour = samples.filter((x) => x.time >= start && x.time < start + 3_600_000);
      if (inHour.length === 0) continue;
      const known = inHour.filter((x) => x.mspt >= 0);
      hours.push(h('tr', null,
        h('td', null, `${dayName(start)}, ${clock(start)}`),
        h('td', { class: 'num' }, number(Math.max(...inHour.map((x) => x.players)))),
        h('td', { class: 'num' }, known.length ? ms(Math.max(...known.map((x) => x.mspt))) : ''),
      ));
    }
    if (hours.length === 0) return null;
    return h('details', { class: 'hours' },
      h('summary', null, H.hourly),
      scrollArea(h('div', { class: 'hours-body' },
        h('table', { class: 'table' },
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, H.columns.hour),
            h('th', { scope: 'col', class: 'num' }, H.columns.peakPlayers),
            h('th', { scope: 'col', class: 'num' }, H.columns.slowest))),
          h('tbody', null, hours)))));
  }

  // ---- the machine --------------------------------------------------------------------------------------------

  function drawMachine() {
    const m = data.machine;
    const last = data.history[data.history.length - 1];
    const rows = [];
    const memory = [];
    if (m.serverMemory) memory.push(H.memoryServer(bytes(m.serverMemory), m.serverMaxHeap ? bytes(m.serverMaxHeap) : ''));
    if (m.memoryTotal) memory.push(H.memoryMachine(bytes(m.memoryFree), bytes(m.memoryTotal)));
    if (memory.length) rows.push([H.memory, memory]);
    const cpu = [H.cores(m.cores)];
    if (data.running && last && last.cpu >= 0 && Date.now() - last.time < 5 * 60_000) cpu.push(H.cpuServer(percent(last.cpu)));
    if (m.cpu >= 0) cpu.push(H.cpuMachine(percent(m.cpu)));
    rows.push([H.processor, [cpu.join(', ')]]);
    if (m.diskTotal) rows.push([H.disk, [H.diskFree(bytes(m.diskFree), bytes(m.diskTotal))]]);
    if (data.running && m.serverStarted) rows.push([H.process, [H.processStarted(when(m.serverStarted))]]);
    rows.push([H.system, [m.system]]);
    fill(machine.body, h('dl', { class: 'facts' }, rows.map(([k, v]) =>
      h('div', null, h('dt', null, k), h('dd', null, v.map((line) => h('span', { class: 'line' }, line)))))));
  }

  // ---- crash reports ------------------------------------------------------------------------------------------

  function drawCrashes() {
    const list = data.crashes;
    crashes.count(list.length ? number(list.length) : '');
    if (list.length === 0) {
      fill(crashes.body, h('p', { class: 'panel-empty' }, H.crashesNone));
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

  // ---- warnings and errors ------------------------------------------------------------------------------------

  function drawProblems() {
    const list = data.problems;
    problems.count(H.problemsSince);
    fill(problems.body, list.length === 0
      ? h('p', { class: 'panel-empty' }, H.problemsNone)
      : h('table', { class: 'table' },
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

  // ---- the pack -----------------------------------------------------------------------------------------------

  function drawPack() {
    const p = data.pack;
    const facts = [p.installed ? H.installed(p.name, p.installed) : H.unknownVersion(p.name)];
    if (p.minecraft) facts.push(H.minecraft(p.minecraft));
    if (p.neoforge) facts.push(H.neoforge(p.neoforge));
    const out = [h('p', { class: 'pack-facts' }, facts.map((f) => h('span', null, f)))];
    const latest = p.latest;
    if (latest && latest.version && latest.version !== p.installed && newer(latest.version, p.installed)) {
      out.push(h('p', { class: 'pack-update' }, sq('warn'), H.available(latest.version, latest.published ? ago(latest.published) : '')),
        h('p', { class: 'quiet' }, words(H.updateHow('{0}'), code(p.command))));
      if (latest.notes) out.push(h('details', null, h('summary', null, H.notes), scrollArea(h('p', { class: 'notes' }, latest.notes))));
    } else if (latest && latest.version) {
      out.push(h('p', { class: 'quiet' }, sq('good'), ' ', H.upToDate));
    }
    if (p.checkError) out.push(h('p', { class: 'faint' }, H.checkFailed(errorText({ problem: p.checkError }))));
    fill(pack.body, out);
  }

  const every = setInterval(() => {
    if (!document.hidden) load();
  }, 30_000);
  await load(true);
  return () => {
    clearInterval(every);
    for (const f of figures) f.stop();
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
