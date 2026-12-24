// The World page's game rules: every rule with its value and its default, the game's own first and the mods' after,
// set in place while the server runs.
import { post } from '../../api.js';
import { h, fill, rowButton, note, errorText, values, NONE } from '../../ui.js';
import { t } from '../../i18n.js';
import { number } from '../../format.js';

/** The game rules view in its panel. Returns { draw }, which the page calls after every load. */
export function rulesView(rules, page) {
  const W = t.world;
  const find = h('input', {
    class: 'input small', type: 'search', placeholder: t.console.find, 'aria-label': W.findRule, oninput: () => filterRules(),
  });
  const rulesNote = h('p', { class: 'panel-bar quiet' }, W.rulesStopped);
  const rulesResult = h('div', { class: 'form-result' });
  const rulesBody = h('tbody');
  const rulesEmpty = h('p', { class: 'panel-empty' });
  const rulesTable = h('table', { class: 'table rules' },
    h('thead', null, h('tr', null,
      h('th', { scope: 'col' }, W.columns.rule),
      h('th', { scope: 'col' }, W.columns.value),
      h('th', { scope: 'col' }, W.columns.default),
      h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, W.columns.actions)))),
    rulesBody);
  /** Each rule's row, by its name: a load changes the values in place, so a value being typed stays. */
  const ruleRows = new Map();

  function drawRules() {
    const list = page.data.rules;
    if (!rulesTable.isConnected) {
      // In the panel's head: in sight however far the list is scrolled, and no row moves when it shows.
      fill(rules.tools, rulesResult, find);
      rules.body.before(rulesNote);
      fill(rules.body, rulesTable, rulesEmpty);
    }
    const changed = list.filter((r) => r.changed).length;
    rules.count(list.length ? values([[W.fields.rules, number(list.length)], [W.fields.changed, number(changed)]]) : '');
    rulesNote.hidden = page.data.running || list.length === 0;
    if ([...ruleRows.keys()].join() !== list.map((r) => r.name).join()) {
      ruleRows.clear();
      for (const r of list) ruleRows.set(r.name, ruleRow(r));
      const rowsOf = (some) => some.map((r) => ruleRows.get(r.name).el);
      const own = rowsOf(list.filter((r) => !r.mod));
      const mods = rowsOf(list.filter((r) => r.mod));
      const group = (title) => h('tr', { class: 'group' }, h('th', { scope: 'colgroup', colspan: '4' }, title));
      fill(rulesBody, mods.length ? [group('Minecraft'), own, group(W.modRules), mods] : own);
    }
    for (const r of list) ruleRows.get(r.name).update(r);
    filterRules();
  }

  function filterRules() {
    const q = find.value.trim().toLowerCase();
    let shown = 0;
    for (const [name, row] of ruleRows) {
      const hit = name.toLowerCase().includes(q);
      row.el.hidden = !hit;
      if (hit) shown++;
    }
    for (const g of rulesBody.querySelectorAll('.group')) g.hidden = q !== '';
    rulesTable.hidden = shown === 0;
    rulesEmpty.hidden = shown > 0;
    if (ruleRows.size) rulesEmpty.textContent = W.noRule(find.value.trim());
    else rulesEmpty.textContent = page.data.world.seed ? W.rulesEmpty : W.noLevel(page.data.world.folder);
  }

  function ruleRow(first) {
    let r = first;
    let sending = false;
    const name = first.name;
    const isBool = first.kind === 'bool';
    const control = isBool
      ? h('input', { type: 'checkbox', 'aria-label': name })
      : h('input', {
        class: 'input mono number', 'aria-label': name, autocomplete: 'off', spellcheck: 'false', maxlength: '64',
        inputmode: first.kind === 'number' ? 'numeric' : null,
      });
    const text = h('span');
    const def = h('td', { class: 'mono' });
    const reset = rowButton(W.reset, () => send(r.default), '', { 'aria-label': W.resetRule(name) });
    const shown = () => (isBool ? String(control.checked) : control.value.trim());

    function put() {
      if (isBool) control.checked = r.value === 'true';
      else control.value = r.value;
      text.textContent = r.value;
      text.className = r.changed ? 'mono strong-value' : 'mono';
      control.disabled = !page.data.running;
      fill(def, r.default ?? NONE);
      reset.disabled = !page.data.running || !r.changed;
    }

    async function send(value) {
      if (sending || value === r.value) {
        put();
        return;
      }
      sending = true;
      try {
        await post('world', { action: 'rule', name, value });
        r = { ...r, value, changed: r.default !== null && r.default !== value };
        note(rulesResult, W.ruleSet(name, value));
        page.soon();
      } catch (err) {
        note(rulesResult, errorText(err), true);
      }
      sending = false;
      put();
    }

    control.addEventListener('change', () => send(shown()));
    const el = h('tr', { 'data-key': name },
      // A mod's rules carry its name and a dot: a narrow column breaks the name there first.
      h('td', { class: 'mono rule-name' }, name.split('.').flatMap((part, i) => (i === 0 ? [part] : ['.', h('wbr'), part]))),
      h('td', { class: 'rule-value' }, isBool ? h('label', { class: 'choice' }, control, text) : control),
      def,
      h('td', { class: 'row-actions' }, reset));
    return {
      el,
      update: (next) => {
        if (sending) return;
        const typing = !isBool && document.activeElement === control && shown() !== r.value;
        r = next;
        if (!typing) put();
      },
    };
  }

  return { draw: drawRules };
}
