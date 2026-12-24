// The World page's new world form: a seed, the folder's name, the spawn and the common game rules to start with.
import { post } from '../../api.js';
import { h, fill, button, confirmInPlace, note, errorText } from '../../ui.js';
import { t } from '../../i18n.js';
import { mono } from './parts.js';

/** The new world view in its panel. Returns { draw }, which the page calls after every load. */
export function newWorldView(fresh, page) {
  const W = t.world;
  let newForm = null;

  function drawNew() {
    // Made once, so that a load keeps what is typed; another world in the folder has other values to start from.
    const { folder, seed, spawn } = page.data.world;
    const world = [folder, seed, spawn?.x, spawn?.y, spawn?.z].join();
    if (!newForm || newForm.world !== world) {
      newForm = makeNewForm();
      newForm.world = world;
      fill(fresh.body, newForm);
    }
    newForm.update();
  }

  function makeNewForm() {
    const w = page.data.world;
    const field = (id, label, input, hint) => h('div', { class: 'field' },
      h('label', { class: 'field-label', for: id }, label), input, hint ? h('p', { class: 'hint' }, hint) : null);
    const seed = h('input', { class: 'input mono', id: 'new-seed', value: w.seed ?? '', maxlength: '64', autocomplete: 'off', spellcheck: 'false' });
    const name = h('input', { class: 'input mono', id: 'new-name', value: w.folder, maxlength: '64', autocomplete: 'off', spellcheck: 'false' });
    const keepSpawn = w.spawn ? h('input', { type: 'checkbox', checked: true }) : null;
    const ruleInputs = page.data.common.map((r) => (r.kind === 'bool'
      ? h('input', { type: 'checkbox', checked: r.value === 'true' })
      : h('input', { class: 'input mono number', value: r.value, inputmode: 'numeric', maxlength: '7' })));
    const why = h('p', { class: 'quiet' });
    const result = h('div', { class: 'form-result' });
    const go = button(W.makeWorld, () => confirmInPlace(go, W.confirmNew, W.makeWorld, async () => {
      const chosen = {};
      page.data.common.forEach((r, i) => {
        chosen[r.name] = r.kind === 'bool' ? String(ruleInputs[i].checked) : ruleInputs[i].value.trim();
      });
      try {
        await post('world', {
          action: 'new', seed: seed.value.trim(), levelName: name.value.trim(), rules: chosen, keepSpawn: keepSpawn?.checked ?? false,
        });
        newForm = null;
        page.showJob();
        await page.load();
      } catch (err) {
        note(result, errorText(err), true);
      }
    }), 'danger');
    const form = h('div', { class: 'new-world' },
      h('div', { class: 'new-fields' },
        field('new-seed', W.seed, seed, W.seedHint),
        field('new-name', W.levelName, name),
        keepSpawn ? h('label', { class: 'choice' }, keepSpawn, W.keepSpawn(`${w.spawn.x}, ${w.spawn.y}, ${w.spawn.z}`)) : null),
      h('fieldset', { class: 'field' },
        h('legend', { class: 'field-label' }, W.views.rules),
        h('div', { class: 'rule-grid' }, page.data.common.map((r, i) => (r.kind === 'bool'
          ? h('label', { class: 'choice mono' }, ruleInputs[i], r.name) : null))),
        page.data.common.map((r, i) => (r.kind === 'bool'
          ? null : h('label', { class: 'rule-number' }, ruleInputs[i], mono(r.name))))),
      h('div', { class: 'new-go' },
        h('p', { class: 'quiet' }, W.newWorldNote(w.folder)),
        why,
        h('div', { class: 'actions' }, go),
        result));
    form.update = () => {
      const reason = page.blocked(true);
      fill(why, reason ?? '');
      why.hidden = !reason;
      go.disabled = Boolean(reason);
    };
    return form;
  }

  return { draw: drawNew };
}
