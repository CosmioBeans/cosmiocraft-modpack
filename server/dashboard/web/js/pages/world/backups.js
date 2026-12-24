// The World page's backups: one list, whatever world each backup holds, with the schedule above it and, under a row,
// the form that restores or deletes that backup.
import { post } from '../../api.js';
import {
  h, fill, redraw, button, rowButton, linkButton,
  action, note, errorText, showEmpty, values, cell, unfold,
} from '../../ui.js';
import { choice } from '../../pickers.js';
import { t } from '../../i18n.js';
import { when, bytes, dayTime, number } from '../../format.js';
import { mono, place, made } from './parts.js';

/** The intervals offered for the scheduled backups, in hours; 0 is off. */
const INTERVALS = [0, 1, 2, 3, 4, 6, 8, 12, 24, 48, 168];

/**
 * The backups view in its panel. page is what the World page shares with its views: data (the state as last loaded),
 * load, soon, jobRuns, blocked and showJob. Returns { draw }, which the page calls after every load.
 */
export function backupsView(backups, page) {
  const W = t.world;
  /** The backup whose row is open (kind/name), and for what: 'restore' or 'delete'; opening until it is drawn. */
  let open = null;
  const backupResult = h('div', { class: 'form-result' });
  const backupList = h('div');
  const settings = backupSettings();
  const backupFoot = h('div', { class: 'panel-foot' });

  function drawBackups() {
    const B = page.data.backups;
    const making = page.jobRuns() ? page.data.job.steps.some((s) => s.step === 'backup' && s.state === 'doing') : page.data.busy;
    const now = action(rowButton, making ? W.backingUp : W.backUpNow, async () => {
      await post('backups');
      await page.load();
    }, { kind: 'primary', where: backupResult });
    now.disabled = page.data.busy || page.data.updating || page.jobRuns();
    redraw(backups.tools, now);
    backups.count(B.list.length ? number(B.list.length) : '');
    if (!settings.el.isConnected) {
      settings.el.append(backupResult);
      backups.body.before(settings.el);
      fill(backups.body, backupList);
    }
    settings.update();
    if (open && !B.list.some((b) => `${b.kind}/${b.name}` === open.key)) open = null;
    const scroll = backups.body.scrollTop;
    if (B.list.length === 0) showEmpty(backupList, W.backupsEmpty);
    else {
      redraw(backupList, h('table', { class: 'table stack backups' },
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, W.columns.made),
          h('th', { scope: 'col' }, W.columns.world),
          h('th', { scope: 'col', class: 'by' }, W.columns.by),
          h('th', { scope: 'col', class: 'num' }, W.columns.size),
          h('th', { scope: 'col' }, W.columns.kept),
          h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, W.columns.actions)))),
        h('tbody', null, B.list.flatMap(backupRow))));
    }
    backups.body.scrollTop = scroll;
    const F = page.data.folders;
    const inside = F.world.startsWith(F.update);
    fill(backupFoot, values([
      [W.fields.backupFolder, mono(inside ? F.update : F.world)],
      inside ? null : [W.fields.updateFolder, mono(F.update)],
    ], 'pairs'));
    if (!backupFoot.isConnected) backups.append(backupFoot);
  }

  /** The world in a backup: the current one, or another by its name and seed and why it counts as another. */
  function holds(b) {
    if (b.holds === 'this') return W.current;
    if (b.label) {
      return [b.label.name || b.label.folder, ' ',
        h('span', { class: 'other' }, mono(b.label.seed), h('span', { class: 'tag' }, W.reasons[b.holds] ?? ''))];
    }
    if (b.reading) return h('span', { class: 'faint' }, W.reading);
    if (b.problem === 'noArchive') return h('span', { class: 'faint' }, W.noArchive);
    return h('span', { class: 'faint' }, b.problem === 'noWorld' ? W.noWorldInside : W.unreadable(b.problem));
  }

  function backupRow(b) {
    const key = `${b.kind}/${b.name}`;
    const opened = open?.key === key ? open.what : null;
    const toggle = (what) => () => {
      open = opened === what ? null : { key, what, opening: true };
      drawBackups();
    };
    const restore = rowButton(W.restore, toggle('restore'), '', { 'aria-expanded': String(opened === 'restore'), disabled: !b.label });
    const download = b.problem === 'noArchive'
      ? rowButton(W.download, null, '', { disabled: true })
      : linkButton(W.download, `/api/backup/${encodeURIComponent(b.name)}`, 'compact', { download: '' });
    // The Kept cell is the control, as a chosen row is in the app: checked, no later backup removes this one.
    const keep = h('input', { type: 'checkbox', checked: b.kept });
    keep.addEventListener('change', async () => {
      keep.disabled = true;
      try {
        await post('world', { action: 'keep', name: b.name, keep: keep.checked });
        note(backupResult, '');
        await page.load();
      } catch (err) {
        keep.checked = b.kept;
        keep.disabled = false;
        note(backupResult, errorText(err), true);
      }
    });
    const remove = rowButton(W.delete, toggle('delete'), '', {
      'aria-expanded': String(opened === 'delete'), disabled: page.data.busy || page.data.updating || page.jobRuns(),
    });
    // Read aloud, each control says which backup it is for.
    for (const x of [restore, download, remove]) x.setAttribute('aria-label', `${x.textContent}: ${made(b.time)}`);
    keep.setAttribute('aria-label', `${W.columns.kept}: ${made(b.time)}`);
    const another = b.holds !== 'this' && Boolean(b.label);
    const row = h('tr', { class: [opened ? 'open' : '', another ? 'another' : ''].join(' ').trim() || null, 'data-key': key },
      // The row has the short date; the forms under it and the labels read aloud have the day's name.
      h('td', { class: 'name date', title: made(b.time) }, dayTime(b.time)),
      cell(holds(b), { class: b.holds === 'this' ? 'holds this' : 'holds', 'data-label': W.columns.world }),
      cell(b.kind === 'world' ? W.by.dashboard : W.by.updater, { class: 'by', 'data-label': W.columns.by }),
      cell(bytes(b.bytes), { class: 'num', 'data-label': W.columns.size }),
      h('td', { class: 'kept', 'data-label': W.columns.kept }, h('label', { class: 'choice' }, keep)),
      h('td', { class: 'row-actions' }, h('div', { class: 'actions' }, restore, download, remove)));
    if (!opened) return [row];
    const form = opened === 'restore' ? restoreForm(b) : deleteForm(b);
    const under = h('tr', { class: 'detail-row', 'data-key': `${key}/open` }, h('td', { colspan: '6' }, form));
    if (open.opening) {
      open.opening = false;
      unfold(form, () => under.scrollIntoView({ block: 'nearest' }));
    }
    return [row, under];
  }

  function closeRow() {
    open = null;
    drawBackups();
  }

  let restoring = null;

  /** A restore: what is in the backup, what happens, whether its settings come along. Kept between loads. */
  function restoreForm(b) {
    if (restoring?.name === b.name) {
      restoring.update();
      return restoring.el;
    }
    const L = b.label;
    const result = h('div', { class: 'form-result' });
    const withSettings = L.settings ? h('input', { type: 'checkbox' }) : null;
    const warning = h('p', { class: 'warn-text', hidden: true }, W.settingsWarning);
    withSettings?.addEventListener('change', () => {
      warning.hidden = !withSettings.checked;
    });
    const why = h('p', { class: 'quiet' });
    const go = button(W.restoreButton, async () => {
      go.disabled = true;
      try {
        await post('world', { action: 'restore', kind: b.kind, name: b.name, confirm: b.name, settings: withSettings?.checked ?? false });
        open = null;
        page.showJob();
        restoring = null;
        await page.load();
      } catch (err) {
        note(result, errorText(err), true);
        go.disabled = false;
      }
    }, 'danger');
    const el = h('div', { class: 'row-form' },
      values([
        [W.columns.world, L.name || L.folder],
        [W.seed, mono(L.seed)],
        [W.spawn, place(L.spawn)],
        [W.fields.version, L.version ? `Minecraft ${L.version}` : null],
        [W.fields.lastPlayed, L.lastPlayed ? when(L.lastPlayed) : null],
        [W.fields.file, mono(b.kind === 'world' ? b.name : `${b.name}/${b.file.split(/[\\/]/).pop()}`)],
      ]),
      b.holds !== 'this' ? h('p', { class: 'warn-text' }, W.restoreOther(L.name || L.folder, L.seed)) : null,
      h('p', { class: 'quiet' }, W.restoreSteps),
      withSettings ? h('label', { class: 'choice' }, withSettings, W.withSettings) : null,
      warning,
      why,
      h('div', { class: 'actions' }, go, button(t.common.cancel, closeRow)),
      result);
    restoring = {
      name: b.name,
      el,
      update: () => {
        const reason = page.blocked(false);
        fill(why, reason ?? '');
        why.hidden = !reason;
        go.disabled = Boolean(reason);
      },
    };
    restoring.update();
    return el;
  }

  function deleteForm(b) {
    const result = h('div', { class: 'form-result' });
    return h('div', { class: 'row-form' },
      h('p', null, W.confirmDelete(made(b.time), bytes(b.bytes))),
      b.rollback ? h('p', { class: 'warn-text' }, W.deleteRollback) : null,
      h('div', { class: 'actions' },
        action(button, W.deleteButton, async () => {
          await post('world', { action: 'delete', kind: b.kind, name: b.name });
          open = null;
          await page.load();
        }, { kind: 'danger', where: result }),
        button(t.common.cancel, closeRow)),
      result);
  }

  /** How often the dashboard backs up, and how many backups it keeps. Made once, so a load keeps what is typed. */
  function backupSettings() {
    const every = choice({ id: 'backup-every', options: [], value: null, onchange: changed });
    const keep = h('input', { class: 'input mono number', id: 'backup-keep', type: 'number', min: '1', max: '1000', step: '1', required: true, oninput: changed });
    const next = h('div');
    const result = h('div', { class: 'form-result' });
    const save = h('button', { type: 'submit', class: 'button small' }, t.common.save);
    const question = h('div');
    let saved = null;

    const differs = () => Boolean(saved) && (every.value !== saved.every || Number(keep.value) !== saved.keep);

    function changed() {
      save.disabled = !differs();
      fill(question);
      note(result, '');
    }

    async function send() {
      fill(question);
      save.disabled = true;
      try {
        await post('world', { action: 'schedule', every: every.value, keep: Number(keep.value) });
        saved = { every: every.value, keep: Number(keep.value) };
        note(result, W.settingsSaved);
        await page.load();
      } catch (err) {
        note(result, errorText(err), true);
        save.disabled = false;
      }
    }

    /** Fewer kept than there are: asks first, since the next backup deletes the rest. */
    function submit(e) {
      e.preventDefault();
      if (!keep.reportValidity()) return;
      const unmarked = page.data.backups.list.filter((b) => b.kind === 'world' && !b.kept).length;
      const gone = Math.min(unmarked, unmarked + 1 - Number(keep.value));
      if (Number(keep.value) >= saved.keep || gone <= 0) {
        send();
        return;
      }
      fill(question, h('div', { class: 'confirm' },
        h('span', null, W.confirmFewer(gone)),
        button(t.common.save, send, 'danger'),
        button(t.common.cancel, () => {
          keep.value = String(saved.keep);
          changed();
          keep.focus();
        })));
      question.querySelector('button:last-of-type').focus();
    }

    const el = h('form', { class: 'panel-bar', onsubmit: submit },
      h('div', { class: 'bar-fields' },
        h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'backup-every' }, W.fields.interval), every),
        h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'backup-keep' }, W.fields.keep), keep),
        save,
        next),
      question,
      result);

    return {
      el,
      update: () => {
        const s = page.data.schedule;
        const typing = differs();
        saved = { every: s.every, keep: s.keep };
        every.options = [...new Set([...INTERVALS, s.every])].sort((a, b) => a - b)
          .map((n) => ({ value: n, label: n === 0 ? t.common.off : W.hours(n) }));
        if (!typing) {
          every.value = s.every;
          keep.value = String(s.keep);
        }
        save.disabled = !differs();
        // Scheduled backups are made only while the server runs.
        fill(next, page.data.running ? values([[W.fields.next, s.every > 0 && s.next ? when(s.next) : null]]) : null);
      },
    };
  }

  return { draw: drawBackups };
}
