// A line chart over the last day or week, of one measure or of several on one scale: hairline grid, 2 px lines, a
// crosshair with a tooltip, and gaps where the server was not running. Text uses the text colors, never a line's;
// several lines are named by a key of squares under the title.
import { h } from './ui.js';
import { clock, weekday } from './format.js';
import { t } from './i18n.js';

const SVG = 'http://www.w3.org/2000/svg';
const HEIGHT = 150;
const LEFT = 44;
const RIGHT = 8;
const TOP = 10;
const BOTTOM = 24;
const GAP = 3 * 60_000;

function s(tag, attrs = {}) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

const has = (v) => v !== null && v !== undefined;

/**
 * lineChart({ title, samples, value(sample) -> number or null, from, to, top, ticks, unit(v), limit, kind, tip(sample) })
 * Several lines on the one scale: lines: [{ value, kind, label }] in place of value and kind. gap: the longest time
 * between two samples that a line still joins (three minutes when not given). time(t): the tooltip's time. A span
 * of more than two days is labeled by its days. Returns the figure; it redraws itself when its width changes.
 */
export function lineChart(o) {
  const lines = o.lines ?? [{ value: o.value, kind: o.kind }];
  const gap = o.gap ?? GAP;
  const tip = h('div', { class: 'tip', hidden: true, role: 'status' });
  const holder = h('div', { class: 'chart-plot' });
  const key = o.lines
    ? h('div', { class: 'chart-key' }, lines.map((l) => h('span', null,
      h('span', { class: `chart-mark ${l.kind}`, 'aria-hidden': 'true' }), l.label)))
    : null;
  const figure = h('figure', { class: 'chart', tabindex: '0', 'aria-label': `${o.title}. ${t.health.chartKeys}` },
    h('figcaption', null, h('span', { class: 'chart-title' }, o.title), o.note ? h('span', { class: 'chart-note' }, ` ${o.note}`) : null,
      key),
    holder, tip);
  const points = o.samples.map((x) => ({ t: x.time, vs: lines.map((l) => l.value(x)), x }))
    .filter((p) => p.t >= o.from && p.t <= o.to);
  const read = (p) => p.vs.some(has);
  let width = 0;
  let geometry = null;
  let at = -1;

  function draw() {
    width = holder.clientWidth || 600;
    const plotW = width - LEFT - RIGHT;
    const plotH = HEIGHT - TOP - BOTTOM;
    const known = points.flatMap((p) => p.vs.filter(has));
    const top = o.top(known);
    const x = (t) => LEFT + ((t - o.from) / (o.to - o.from)) * plotW;
    const y = (v) => TOP + plotH - (Math.min(v, top) / top) * plotH;
    geometry = { x, y, plotW, plotH };

    const svg = s('svg', { viewBox: `0 0 ${width} ${HEIGHT}`, height: HEIGHT, role: 'img', 'aria-hidden': 'true' });
    const grid = s('g', { class: 'grid' });
    const axis = s('g', { class: 'axis' });
    // With a high top the low ticks run together: one closer than a line of text to the label below it goes without.
    let below = Infinity;
    for (const v of o.ticks(top)) {
      grid.append(s('line', { x1: LEFT, x2: width - RIGHT, y1: y(v), y2: y(v) }));
      if (below - y(v) < 14) continue;
      below = y(v);
      const label = s('text', { x: LEFT - 8, y: y(v) + 4, 'text-anchor': 'end' });
      label.textContent = o.unit(v);
      axis.append(label);
    }
    const hour = 3_600_000;
    const firstHour = Math.ceil(o.from / hour) * hour;
    const days = o.to - o.from > 48 * hour;
    // A label every six hours, or every twelve where those would run together (a phone).
    const every = plotW / ((o.to - o.from) / (6 * hour)) < 72 ? 12 : 6;
    for (let t = firstHour; t <= o.to; t += hour) {
      const d = new Date(t);
      if (days) {
        // Days: a line at each midnight, and the day's name at its noon.
        if (d.getHours() === 0) grid.append(s('line', { x1: x(t), x2: x(t), y1: TOP, y2: TOP + plotH }));
        if (d.getHours() !== 12) continue;
        const label = s('text', { x: x(t), y: HEIGHT - 4, 'text-anchor': 'middle' });
        label.textContent = weekday(t);
        axis.append(label);
        continue;
      }
      if (d.getHours() % every !== 0) continue;
      const label = s('text', { x: x(t), y: HEIGHT - 4, 'text-anchor': 'middle' });
      label.textContent = clock(t);
      axis.append(label);
    }
    svg.append(grid, axis);

    if (o.limit && o.limit.value <= top) {
      svg.append(s('line', { class: 'limit', x1: LEFT, x2: width - RIGHT, y1: y(o.limit.value), y2: y(o.limit.value) }));
      const label = s('text', { class: 'limit-label', x: LEFT + 6, y: y(o.limit.value) - 6, 'text-anchor': 'start' });
      label.textContent = o.limit.label;
      svg.append(label);
    }

    // Each line, broken where there's no reading.
    lines.forEach((line, n) => {
      let d = '';
      let prev = null;
      for (const p of points) {
        const v = p.vs[n];
        if (!has(v)) {
          prev = null;
          continue;
        }
        if (prev && p.t - prev.t > gap) prev = null;
        if (!prev) d += `M${x(p.t).toFixed(1)},${y(v).toFixed(1)}`;
        else d += `L${x(p.t).toFixed(1)},${y(v).toFixed(1)}`;
        prev = p;
      }
      if (d) svg.append(s('path', { class: `series ${line.kind}`, d }));
    });

    const cross = s('line', { class: 'cross', y1: TOP, y2: TOP + plotH, visibility: 'hidden' });
    const dots = lines.map((line) => s('circle', { class: `dot ${line.kind}`, r: 4.5, visibility: 'hidden' }));
    svg.append(cross, ...dots);
    const hit = s('rect', { x: LEFT, y: 0, width: plotW, height: HEIGHT, fill: 'transparent' });
    hit.addEventListener('pointermove', (e) => {
      const box = svg.getBoundingClientRect();
      const px = ((e.clientX - box.left) / box.width) * width;
      const t = o.from + ((px - LEFT) / plotW) * (o.to - o.from);
      show(nearest(t));
    });
    hit.addEventListener('pointerleave', hide);
    svg.append(hit);
    holder.replaceChildren(svg);
    geometry.cross = cross;
    geometry.dots = dots;
    if (known.length === 0) {
      holder.append(h('p', { class: 'chart-empty' }, o.empty));
    }
  }

  function nearest(t) {
    let best = -1;
    let away = Infinity;
    points.forEach((p, i) => {
      if (!read(p)) return;
      const g = Math.abs(p.t - t);
      if (g < away) {
        away = g;
        best = i;
      }
    });
    return away <= gap ? best : -1;
  }

  function show(i) {
    if (i < 0) {
      hide();
      return;
    }
    at = i;
    const p = points[i];
    const px = geometry.x(p.t);
    geometry.cross.setAttribute('x1', px);
    geometry.cross.setAttribute('x2', px);
    geometry.cross.setAttribute('visibility', 'visible');
    geometry.dots.forEach((dot, n) => {
      const v = p.vs[n];
      dot.setAttribute('visibility', has(v) ? 'visible' : 'hidden');
      if (!has(v)) return;
      dot.setAttribute('cx', px);
      dot.setAttribute('cy', geometry.y(v));
    });
    tip.replaceChildren(h('span', { class: 'faint' }, (o.time ?? clock)(p.t)), ...o.tip(p.x).filter(Boolean));
    tip.hidden = false;
    const scale = holder.clientWidth / width;
    const left = px * scale;
    const tipWidth = tip.offsetWidth;
    tip.style.left = `${left + 14 + tipWidth > holder.clientWidth ? left - 14 - tipWidth : left + 14}px`;
  }

  function hide() {
    at = -1;
    tip.hidden = true;
    geometry?.cross.setAttribute('visibility', 'hidden');
    geometry?.dots.forEach((dot) => dot.setAttribute('visibility', 'hidden'));
  }

  figure.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const step = e.key === 'ArrowLeft' ? -1 : 1;
    let i = at < 0 ? (step < 0 ? points.length : -1) : at;
    do i += step;
    while (i >= 0 && i < points.length && !read(points[i]));
    if (i >= 0 && i < points.length) show(i);
  });
  figure.addEventListener('blur', hide);

  const watch = new ResizeObserver(() => {
    if (holder.clientWidth && holder.clientWidth !== width) {
      hide();
      draw();
    }
  });
  watch.observe(holder);
  requestAnimationFrame(draw);
  figure.stop = () => watch.disconnect();
  return figure;
}
