// The Server page's planned restart: a restart at a set time within a week, with the warnings players get, and the
// maintenance flag.
import { post } from '../../api.js';
import { h, fill, sq, button, action, note, errorText, values } from '../../ui.js';
import { dateField } from '../../pickers.js';
import { t } from '../../i18n.js';
import { when, duration } from '../../format.js';

const WEEK = 7 * 86_400_000;

/** The planned restart in its panel. Returns { draw }, called after every load. */
export function restartView(restart, page) {
  const S = t.server;
  /** The restart planned, or a form to plan one; the maintenance flag, when the server mod is there to read it. */
  const planAt = dateField({ id: 'plan-at', label: S.planAt, time: true, min: () => Date.now(), max: () => Date.now() + WEEK });

  function drawRestart() {
    const r = page.data.restart;
    const result = h('div', { class: 'form-result' });
    const parts = [];
    if (!r.canRestart) parts.push(h('p', null, t.control.noStartAgain));
    else if (r.begun) parts.push(h('p', { class: 'state-line' }, sq('warn'), S.planBegun));
    else if (r.restartAt) {
      parts.push(h('div', { class: 'bar-fields' },
        values([[S.planAt, when(r.restartAt)], [S.planLeft, duration(r.restartAt - Date.now())]]),
        action(button, S.unplan, () => post('server', { action: 'unplan' }).then(() => ''), { where: result, after: page.changed })));
    } else {
      const submit = button(S.planButton, async () => {
        const time = planAt.value ?? 0;
        if (time < Date.now() + 60_000) {
          note(result, S.planTime, true);
          planAt.focus();
          return;
        }
        submit.disabled = true;
        try {
          await post('server', {
            action: 'plan', at: time, soon: t.control.notices.restartSoon, cancelled: t.control.notices.restartCancelled,
          });
          note(result, '');
          planAt.value = null;
          await page.changed();
        } catch (err) {
          note(result, errorText(err), true);
        } finally {
          submit.disabled = false;
        }
      }, 'primary');
      parts.push(h('div', { class: 'bar-fields' },
        h('div', { class: 'field wide' }, h('label', { class: 'field-label', for: 'plan-at' }, S.planAt), planAt), submit));
    }
    parts.push(result);
    if (r.canRestart) parts.push(h('p', { class: 'hint' }, `${S.planWarnings(r.mod, r.warnSeconds)} ${S.planRule}`));
    if (r.mod) {
      const flag = h('input', { type: 'checkbox', checked: Boolean(r.maintenance) });
      flag.addEventListener('change', async () => {
        flag.disabled = true;
        try {
          await post('server', { action: 'maintenance', on: flag.checked });
          await page.changed();
        } catch (err) {
          flag.checked = !flag.checked;
          note(result, errorText(err), true);
        } finally {
          flag.disabled = false;
        }
      });
      parts.push(h('label', { class: 'choice plan-flag' }, flag, S.maintenance), h('p', { class: 'hint' }, S.maintenanceHint));
    }
    fill(restart.body, parts);
  }

  return { draw: drawRestart };
}
