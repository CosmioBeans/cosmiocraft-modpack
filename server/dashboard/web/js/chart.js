// A line chart of one measure over the last day: hairline grid, a 2 px line, a crosshair with a tooltip, and gaps
// where the server was not running. Text uses the text colors, never the line's.
import { h } from './ui.js';
import { clock } from './format.js';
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

/**
 * lineChart({ title, samples, value(sample) -> number or null, from, to, top, ticks, unit(v), step, limit, kind, tip(sample) })
 * Returns the figure; it redraws itself when its width changes.
 */
export function lineChart(o) {
  const tip = h('div', { class: 'tip', hidden: true, role: 'status' });
  const holder = h('div', { class: 'chart-plot' });
  const figure = h('figure', { class: 'chart', tabindex: '0', 'aria-label': `${o.title}. ${t.health.chartKeys}` },
    h('figcaption', null, h('span', { class: 'chart-title' }, o.title), o.note ? h('span', { class: 'chart-note' }, ` ${o.note}`) : null),
    holder, tip);
  const points = o.samples.map((x) => ({ t: x.time, v: o.value(x), x })).filter((p) => p.t >= o.from && p.t <= o.to);
  let width = 0;
  let geometry = null;
  let at = -1;

  function draw() {
    width = holder.clientWidth || 600;
    const plotW = width - LEFT - RIGHT;
    const plotH = HEIGHT - TOP - BOTTOM;
    const known = points.filter((p) => p.v !== null && p.v !== undefined);
    const top = o.top(known.map((p) => p.v));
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
    // A label every six hours, or every twelve where those would run together (a phone).
    const every = plotW / ((o.to - o.from) / (6 * hour)) < 72 ? 12 : 6;
    for (let t = firstHour; t <= o.to; t += hour) {
      const d = new Date(t);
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

    // The line, broken where there's no reading.
    let d = '';
    let prev = null;
    for (const p of points) {
      if (p.v === null || p.v === undefined) {
        prev = null;
        continue;
      }
      if (prev && p.t - prev.t > GAP) prev = null;
      if (!prev) d += `M${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`;
      else if (o.step) d += `H${x(p.t).toFixed(1)}V${y(p.v).toFixed(1)}`;
      else d += `L${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`;
      prev = p;
    }
    if (d) svg.append(s('path', { class: `series ${o.kind}`, d }));

    const cross = s('line', { class: 'cross', y1: TOP, y2: TOP + plotH, visibility: 'hidden' });
    const dot = s('circle', { class: `dot ${o.kind}`, r: 4.5, visibility: 'hidden' });
    svg.append(cross, dot);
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
    geometry.dot = dot;
    if (known.length === 0) {
      holder.append(h('p', { class: 'chart-empty' }, o.empty));
    }
  }

  function nearest(t) {
    let best = -1;
    let gap = Infinity;
    points.forEach((p, i) => {
      if (p.v === null || p.v === undefined) return;
      const g = Math.abs(p.t - t);
      if (g < gap) {
        gap = g;
        best = i;
      }
    });
    return gap <= GAP ? best : -1;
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
    geometry.dot.setAttribute('cx', px);
    geometry.dot.setAttribute('cy', geometry.y(p.v));
    geometry.dot.setAttribute('visibility', 'visible');
    tip.replaceChildren(h('span', { class: 'faint' }, clock(p.t)), ...o.tip(p.x).filter(Boolean));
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
    geometry?.dot.setAttribute('visibility', 'hidden');
  }

  figure.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const step = e.key === 'ArrowLeft' ? -1 : 1;
    let i = at < 0 ? (step < 0 ? points.length : -1) : at;
    do i += step;
    while (i >= 0 && i < points.length && (points[i].v === null || points[i].v === undefined));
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
