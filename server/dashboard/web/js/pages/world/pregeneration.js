// The World page's pregeneration: Chunky's tasks by dimension, and the form that starts one.
import { post } from '../../api.js';
import {
  h, fill, redraw, sq, button, rowButton,
  action, confirmInPlace, note, errorText, showEmpty, cell,
} from '../../ui.js';
import { choice } from '../../pickers.js';
import { t } from '../../i18n.js';
import { number, decimal, duration } from '../../format.js';
import { dimName } from './parts.js';

const TASK_MARK = { running: 'good', paused: 'warn', stopped: 'warn', done: '', cancelled: 'hollow' };

/** The pregeneration view in its panel. Returns { draw }, which the page calls after every load. */
export function pregenView(pregen, page) {
  const W = t.world;
  const percent = (p) => new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 1 }).format(p / 100);

  const dimension = choice({ id: 'pregen-dimension', options: [], value: null });
  const radius = h('input', { class: 'input mono number', id: 'pregen-radius', type: 'number', min: '16', max: '100000', step: '16', value: '2000' });
  const pregenResult = h('div', { class: 'form-result' });
  const pregenNote = h('p', { class: 'panel-note' }, W.pregenStopped);
  const startPregen = action(button, W.startPregen, async () => {
    await post('world', { action: 'pregen', what: 'start', dimension: dimension.value, radius: Number(radius.value) });
    await page.load();
  }, { where: pregenResult });
  const pregenForm = h('div', { class: 'panel-bar' },
    h('div', { class: 'bar-fields' },
      h('div', { class: 'field wide' }, h('label', { class: 'field-label', for: 'pregen-dimension' }, W.dimension), dimension),
      h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'pregen-radius' }, W.radius), radius),
      startPregen),
    h('p', { class: 'hint' }, W.pregenCenter),
    pregenResult);
  const pregenList = h('div');

  function drawPregen() {
    const P = page.data.pregen;
    if (!P.installed) {
      pregenForm.remove();
      showEmpty(pregen.body, W.noChunky);
      return;
    }
    if (!pregenForm.isConnected) {
      pregen.body.before(pregenForm);
      fill(pregen.body, pregenNote, pregenList);
    }
    dimension.options = P.dimensions.map((d) => ({ value: d, label: dimName(d) }));
    startPregen.disabled = !page.data.running;
    pregenNote.hidden = page.data.running;
    if (P.tasks.length === 0) {
      showEmpty(pregenList, W.pregenEmpty);
      return;
    }
    redraw(pregenList, h('table', { class: 'table stack' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, W.dimension),
        h('th', { scope: 'col', class: 'num' }, W.columns.radius),
        h('th', { scope: 'col' }, W.columns.state),
        h('th', { scope: 'col', class: 'num' }, W.columns.progress),
        h('th', { scope: 'col', class: 'num' }, W.columns.chunks),
        h('th', { scope: 'col', class: 'num' }, W.columns.rate),
        h('th', { scope: 'col', class: 'num' }, W.columns.left),
        h('th', { scope: 'col', class: 'num' }, W.columns.took),
        h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, W.columns.actions)))),
      h('tbody', null, P.tasks.map(taskRow))));
  }

  function taskRow(x) {
    const running = x.state === 'running';
    const num = (label, value) => cell(value, { class: 'num', 'data-label': label });
    return h('tr', { 'data-key': x.dimension },
      h('td', { class: 'name' }, dimName(x.dimension)),
      num(W.columns.radius, x.radius ? number(x.radius) : null),
      h('td', { 'data-label': W.columns.state }, h('span', { class: 'status' }, sq(TASK_MARK[x.state]), W.task[x.state])),
      num(W.columns.progress, percent(x.state === 'done' ? 100 : x.percent)),
      num(W.columns.chunks, x.chunks > 0 ? number(x.chunks) : null),
      num(W.columns.rate, running && x.rate ? decimal(x.rate, 1) : null),
      num(W.columns.left, running && x.eta ? duration(x.eta * 1000) : null),
      num(W.columns.took, x.state === 'done' && x.took ? duration(x.took * 1000) : null),
      h('td', { class: 'row-actions' }, taskActions(x)));
  }

  function taskActions(x) {
    if (!page.data.running || !['running', 'paused', 'stopped'].includes(x.state)) return null;
    const act = (what, label) => action(rowButton, label, async () => {
      await post('world', { action: 'pregen', what, dimension: x.dimension });
      await page.load();
    }, { where: pregenResult });
    const cancel = rowButton(W.cancelTask, () => confirmInPlace(cancel, W.confirmCancel(dimName(x.dimension)), W.cancelTask, async () => {
      try {
        await post('world', { action: 'pregen', what: 'cancel', dimension: x.dimension });
        await page.load();
      } catch (err) {
        note(pregenResult, errorText(err), true);
      }
    }));
    return h('div', { class: 'actions' }, x.state === 'running' ? act('pause', W.pause) : act('continue', W.resume), cancel);
  }

  return { draw: drawPregen };
}
