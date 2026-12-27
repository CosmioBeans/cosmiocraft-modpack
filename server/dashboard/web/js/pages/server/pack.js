// The Server page's pack panel: the pack installed, the latest release with its notes and when GitHub was last asked
// for it, and the updater's job started from here: a comparison with the release, or the update itself.
import { post } from '../../api.js';
import {
  h, fill, redraw, sq, button, rowButton, linkButton, code, words,
  action, confirmInPlace, scrollArea, note, errorText, values, cell, unfold,
} from '../../ui.js';
import { t } from '../../i18n.js';
import { ago, number, bytes } from '../../format.js';

/**
 * The pack in its panel. page is what the Server page shares with its parts: data (the state as last loaded), load,
 * changed (a load, and the sidebar's state read again) and refreshState. Returns { draw }, called after every load,
 * and stop, which ends the wait for a running job when the page is left.
 */
export function packView(pack, page) {
  const S = t.server;
  let notesOpen = false;

  function drawPack() {
    const p = page.data.pack;
    const latest = p.latest?.version ? p.latest : null;
    // An update downloaded while the server ran waits for its next start.
    const waiting = p.pending && p.pending !== p.installed ? p.pending : null;
    const ahead = latest && newer(latest.version, p.installed) ? latest : null;
    const toUpdate = ahead && (!waiting || newer(ahead.version, waiting)) ? ahead : null;
    const u = page.data.update ?? { can: false };
    const job = u.job ?? null;
    // What the last job found or what stopped it, while it is about the release on offer.
    const last = u.last && toUpdate && u.last.version === toUpdate.version ? u.last : null;
    const lines = [];
    if (waiting) lines.push(h('p', { class: 'state-line' }, sq('warn'), S.pending(waiting)));
    if (toUpdate) {
      lines.push(h('p', { class: 'state-line' }, sq('warn'), S.available(toUpdate.version)));
      if (!u.can) lines.push(h('p', { class: 'quiet' }, words(S.updateHow('{0}'), code(p.command))));
    }
    if (latest && !waiting && !toUpdate) lines.push(h('p', { class: 'state-line' }, sq('good'), S.upToDate));
    if (p.checkError) lines.push(h('p', { class: 'error-text' }, S.checkFailed(errorText({ problem: p.checkError }))));
    // What stopped the last job, in the updater's own words, over the buttons that start the next one.
    if (!job && last && !last.ok) {
      lines.push(h('p', { class: 'error-text', role: 'alert' },
        (last.kind === 'check' ? S.compareStopped : S.updateStopped)(last.message ?? '')));
    }
    if (job) {
      const stage = S.updateStages[job.stage] ?? S.updateStages.start;
      lines.push(h('div', { role: 'status' },
        values([[S.updateJob[job.kind](job.version), typeof stage === 'function' ? stage(job.done ?? 0, job.total ?? 0) : stage]])));
      followJob();
    } else if (toUpdate && u.can) {
      const result = h('div', { class: 'form-result' });
      const start = (action) => post('server', { action }).then(() => '');
      const compare = action(button, S.showChanges, () => start('update-check'), { where: result, after: page.changed });
      // While the server runs the update only downloads; on a stopped server it replaces files, so it asks first.
      const update = page.data.running
        ? action(button, S.updateAtStart, () => start('update'), { kind: 'primary', where: result, after: page.changed })
        : button(S.updateNow, () => confirmInPlace(update, S.updateNowAsk(toUpdate.version), S.updateNow, async () => {
          try {
            await start('update');
            await page.changed();
          } catch (err) {
            note(result, errorText(err), true);
          }
        }, 'primary'), 'primary');
      lines.push(h('div', { class: 'actions' }, compare, update), result,
        h('p', { class: 'hint' }, page.data.running ? S.updateAtStartHint : S.updateNowHint));
    }
    const found = !job && last?.ok && last.kind === 'check' ? changesOf(last) : null;
    const text = latest?.notes?.length
      ? scrollArea(h('div', { class: 'notes read', tabindex: '0', hidden: !notesOpen }, notesOf(latest.notes))) : null;
    const toggle = text ? rowButton(S.notes, () => {
      notesOpen = !notesOpen;
      text.hidden = !notesOpen;
      if (notesOpen) unfold(text);
      toggle.setAttribute('aria-expanded', String(notesOpen));
    }, '', { 'aria-expanded': String(notesOpen) }) : null;
    // The dashboard asks GitHub by itself once an hour, and when this page is opened with an answer older than ten
    // minutes. The button asks now; what GitHub says, or why it could not be asked, is in the page read after it.
    const asked = h('div', { class: 'form-result' });
    const check = p.repository && !job
      ? action(rowButton, S.checkAgain, () => post('server', { action: 'release-check' }).then(() => ''), { where: asked, after: page.load })
      : null;
    // The release's own page on GitHub, with its files and its notes as GitHub shows them.
    const releasePage = latest?.url?.startsWith('https://github.com/')
      ? linkButton(S.releasePage, latest.url, 'compact', { target: '_blank', rel: 'noopener noreferrer' }) : null;
    redraw(pack.tools, check, releasePage, toggle);
    fill(pack.body,
      values([
        [S.packFacts.installed, p.installed ? `${p.name} ${p.installed}` : null],
        [S.packFacts.latest, latest ? [latest.version, latest.published ? h('span', { class: 'tag' }, ago(latest.published)) : null] : null],
        [S.packFacts.checked, p.checked ? ago(p.checked) : null],
        ['Minecraft', p.minecraft],
        ['NeoForge', p.neoforge],
      ]),
      lines,
      asked,
      found,
      text);
  }

  /**
   * A release's notes as the dashboard read them (ReleaseNotes.java): each section's heading, then its paragraphs
   * and lists, an item's own points under it.
   */
  function notesOf(sections) {
    const runs = (text) => text.map((run) => {
      if (typeof run === 'string') return run;
      return run.c !== undefined ? code(run.c) : h('strong', null, run.b);
    });
    return sections.map((section) => [
      section.title ? h('h3', { class: 'notes-head' }, section.title) : null,
      section.blocks.map((block) => (block.items
        ? h('ul', { class: 'notes-list' }, block.items.map((item) => h('li', null, runs(item.text),
          item.points.length ? h('ul', { class: 'notes-list' }, item.points.map((point) => h('li', null, runs(point)))) : null)))
        : h('p', null, runs(block.text)))),
    ]);
  }

  /** While a job of the updater runs, the page is read again every second and a half; once more when it has ended. */
  let following = null;
  function followJob() {
    if (following !== null) return;
    following = setTimeout(async () => {
      following = null;
      await page.load();
      if (!page.data?.update?.job) page.refreshState();
    }, 1500);
  }

  /**
   * What a comparison found, under a heading: the counts, then the files and settings the release changes on this
   * server, one row each. A release whose updater writes no list for the page gives its own lines instead.
   */
  function changesOf(last) {
    const head = h('h3', { class: 'panel-subhead flat' }, S.changes(last.version));
    const plan = last.plan;
    if (!plan) {
      return [head, scrollArea(h('p', { class: 'notes changes', tabindex: '0' }, (last.lines ?? []).join('\n')))];
    }
    const kinds = S.changeKinds;
    const mods = plan.mods ?? {};
    const packs = plan.packs ?? {};
    const added = [...(mods.add ?? []), ...(packs.add ?? [])];
    const removed = [...(mods.remove ?? []), ...(packs.remove ?? [])];
    const rows = [
      ...(plan.neoforge ? [[kinds.neoforge, `NeoForge ${plan.neoforge}`, null]] : []),
      ...added.map((f) => [f.replaces ? kinds.replace : kinds.add, f.file, f.size]),
      ...removed.map((f) => [kinds.remove, f, null]),
      ...(plan.folders ?? []).map((f) => [kinds.folder, f, null]),
      // A setting: its name, then the file it is in.
      ...(plan.settings ?? []).map((s) => [kinds.setting, [s.name, ' ', h('span', { class: 'faint' }, s.file)], null]),
    ];
    // The owner's own mods are no change: they close the list, so it says that they stay.
    const own = (mods.own ?? []).map((f) => [kinds.own, f, null]);
    if (plan.nothing || rows.length === 0) return [head, h('p', { class: 'quiet' }, S.changesNone)];
    rows.push(...own);
    const counts = S.changeFacts;
    const heads = S.changeColumns;
    const size = (mods.bytes ?? 0) + (packs.bytes ?? 0);
    return [head,
      values([
        [counts.added, number(added.length)],
        [counts.removed, number(removed.length)],
        [counts.unchanged, number((mods.keep ?? 0) + (packs.keep ?? 0))],
        [counts.download, size ? bytes(size) : null],
      ]),
      // In a narrow panel the style sheet lays a row out as two lines; the roles keep it a table for a screen reader.
      scrollArea(h('div', { class: 'notes changes rows', tabindex: '0' }, h('table', { class: 'table', role: 'table' },
        h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' },
          h('th', { scope: 'col', role: 'columnheader' }, heads.change),
          h('th', { scope: 'col', role: 'columnheader' }, heads.file),
          h('th', { scope: 'col', role: 'columnheader', class: 'num' }, heads.size))),
        h('tbody', { role: 'rowgroup' }, rows.map(([kind, file, bytesOf]) => h('tr', { role: 'row' },
          h('td', { role: 'cell' }, kind), h('td', { role: 'cell', class: 'mono' }, file),
          cell(bytesOf ? bytes(bytesOf) : null, { class: 'num', role: 'cell' })))))))];
  }

  return {
    draw: drawPack,
    stop: () => clearTimeout(following),
  };
}

/** Whether version a is later than b, number by number; any version is later than an unknown one. */
function newer(a, b) {
  if (!b) return true;
  const parts = (v) => v.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
}
