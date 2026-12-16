// The Server page's Settings view: the settings of server.properties that can be changed here (GameSettings.java has
// the list), in groups. Each change is sent on its own; with CosmioCraft server tools 0.3.2 or later the running game
// uses it at once, otherwise from its next start.
import { post } from '../api.js';
import { h, fill, rowButton, linkButton, panel, note, errorText } from '../ui.js';
import { choice } from '../pickers.js';
import { t } from '../i18n.js';
import { number } from '../format.js';

/** The view's panel and the function that draws it. changed() runs after a change, to load the page's data again. */
export function settingsPanel(changed) {
  const S = t.server.settings;
  const el = panel(S.title, { size: 'grow', flush: true });
  el.classList.add('settings-panel');
  const result = h('div', { class: 'form-result' });
  const foot = h('p', { class: 'panel-foot' });
  const body = h('tbody');
  const rows = new Map();

  function draw(data) {
    if (!rows.size) {
      for (const s of data.settings) rows.set(s.key, settingRow(s));
      const groups = [...new Set(data.settings.map((s) => s.group))];
      fill(body, groups.map((g) => [
        h('tr', { class: 'group' }, h('th', { scope: 'colgroup', colspan: '4' }, S.groups[g])),
        data.settings.filter((s) => s.group === g).map((s) => rows.get(s.key).el),
      ]));
      fill(el.tools, result, linkButton(t.world.views.rules, '#/world/rules', 'compact'));
      fill(el.body, h('table', { class: 'table rules settings' },
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, S.columns.setting),
          h('th', { scope: 'col' }, t.world.columns.value),
          h('th', { scope: 'col' }, t.world.columns.default),
          h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, t.world.columns.actions)))),
        body));
      el.append(foot);
    }
    for (const s of data.settings) rows.get(s.key).update(s);
    foot.textContent = !data.running ? S.stopped : data.restart.mod ? S.atOnce : S.nextStart;
  }

  /** A value as the page words it: a choice's name, on or off, or a number with its unit. */
  function shown(s, value) {
    if (s.kind === 'bool') return value === 'true' ? S.on : S.off;
    if (s.kind === 'choice') return S.options[value] ?? value;
    return /^\d+$/.test(value) ? number(Number(value)) : value;
  }

  function settingRow(first) {
    let s = first;
    let sending = false;
    const label = S.labels[s.key];
    const id = `setting-${s.key}`;
    const unit = S.units[s.key];
    let control;
    if (s.kind === 'bool') {
      control = h('input', { type: 'checkbox', id, onchange: () => send(String(control.checked)) });
    } else if (s.kind === 'choice') {
      control = choice({
        id, label, value: s.value, options: s.options.map((o) => ({ value: o, label: S.options[o] })), onchange: send,
      });
    } else {
      control = h('input', {
        class: 'input mono number', id, autocomplete: 'off', inputmode: 'numeric', maxlength: '6',
        'aria-describedby': unit ? `${id}-unit` : null, onchange: () => send(control.value.trim()),
      });
    }
    const state = h('span');
    const tag = h('span', { class: 'tag warn-text' }, S.waiting);
    const def = h('td');
    const reset = rowButton(t.world.reset, () => send(s.default), '', { 'aria-label': t.world.resetRule(label) });

    function put() {
      if (s.kind === 'bool') {
        control.checked = s.value === 'true';
        state.textContent = shown(s, s.value);
      } else control.value = s.value;
      state.className = s.changed ? 'strong-value' : '';
      tag.hidden = !s.waiting;
      def.textContent = shown(s, s.default);
      reset.disabled = !s.changed;
    }

    async function send(value) {
      if (sending || value === s.value) {
        put();
        return;
      }
      sending = true;
      try {
        const done = await post('setting', { key: s.key, value });
        s = { ...s, value, changed: s.default !== value, waiting: !done.applied };
        note(result, done.applied ? S.set(label, shown(s, value)) : S.setLater(label, shown(s, value)));
        changed();
      } catch (err) {
        note(result, errorText(err), true);
      }
      sending = false;
      put();
    }

    const value = s.kind === 'bool' ? h('label', { class: 'choice' }, control, state)
      : h('div', { class: 'setting-value' }, control, unit ? h('span', { class: 'quiet', id: `${id}-unit` }, unit) : null);
    const row = h('tr', { 'data-key': s.key },
      h('td', null, h('label', { class: 'setting-name', for: id }, label), h('span', { class: 'setting-key mono' }, s.key)),
      h('td', { class: 'rule-value' }, value, tag),
      def,
      h('td', { class: 'row-actions' }, reset));
    return {
      el: row,
      update: (next) => {
        if (sending) return;
        const typing = s.kind === 'number' && document.activeElement === control && control.value.trim() !== s.value;
        s = next;
        if (!typing) put();
      },
    };
  }

  return { el, draw };
}
