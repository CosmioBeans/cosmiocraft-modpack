// World: the world the server plays, as its level.dat says (seed, spawn, version, size on disk), and four views, each
// with the page's full width: the backups (one list, whatever world they hold, with their settings and everything that
// can be done with one), the game rules, pregeneration with Chunky, and making a new world. A restore or a new world
// under way shows beside the view. The view is in the page's address: #/world, #/world/rules, #/world/pregeneration
// and #/world/new.
import { get, post } from '../api.js';
import {
  h, fill, redraw, sq, button, rowButton, linkButton, action, confirmInPlace, pageHead, panel, note, errorText,
  showEmpty, loader, coalesce, values, cell, segments, unfold, NONE,
} from '../ui.js';
import { choice } from '../pickers.js';
import { t, problemText } from '../i18n.js';
import { when, ago, bytes, dayName, dayTime, clock, number, decimal, duration } from '../format.js';

const STEP_MARK = { done: 'good', doing: 'warn', failed: 'bad', skipped: 'hollow' };
const TASK_MARK = { running: 'good', paused: 'warn', stopped: 'warn', done: '', cancelled: 'hollow' };
const VIEWS = ['backups', 'rules', 'pregeneration', 'new'];
/** Dimensions listed by name under the size on disk; the others are added up. */
const DIMENSIONS = 3;
/** The intervals offered for the scheduled backups, in hours; 0 is off. */
const INTERVALS = [0, 1, 2, 3, 4, 6, 8, 12, 24, 48, 168];

export async function show(main, ctx) {
  const W = t.world;
  const head = pageHead(W.title);
  const status = h('div', { class: 'page-status' });
  const facts = h('div', { class: 'world-facts' }, h('p', { class: 'faint', role: 'status' }, t.app.loading));
  const backups = panel(W.views.backups, { size: 'grow', flush: true });
  const rules = panel(W.views.rules, { size: 'grow', flush: true });
  const pregen = panel(W.views.pregeneration, { size: 'grow', flush: true });
  const fresh = panel(W.views.new, { size: 'grow' });
  const job = panel('');
  const frames = { backups, rules, pregeneration: pregen, new: fresh };
  job.hidden = true;
  fill(main, h('div', { class: 'page fit world-page' }, head.el, facts, status, job,
    h('div', { class: 'columns world-columns' }, h('div', { class: 'column' }, Object.values(frames)))));

  let data = null;
  let poll = null;
  let view = VIEWS.includes(location.hash.split('/')[2]) ? location.hash.split('/')[2] : 'backups';
  /** The backup whose row is open (kind/name), and for what: 'restore' or 'delete'; opening until it is drawn. */
  let open = null;
  /** The finished job closed on the page, by when it started. */
  let closedJob = null;
  /** Whether a job was running at the last load. */
  let ran = false;

  const mono = (text) => h('span', { class: 'mono' }, text);
  const place = (p) => mono(`${p.x}, ${p.y}, ${p.z}`);
  const made = (time) => `${dayName(time)}, ${clock(time)}`;
  const dimName = (id) => t.dimensions[id] ?? id;
  const percent = (p) => new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 1 }).format(p / 100);
  const jobRuns = () => Boolean(data.job && data.job.state === 'running');

  const load = loader({
    source: async () => {
      try {
        return await get('world');
      } catch (err) {
        // The panel says what failed; the facts above it stop saying that they load.
        if (!data) fill(facts);
        throw err;
      }
    },
    draw: (d) => {
      data = d;
      draw();
      again();
    },
    panels: Object.values(frames),
    status,
  });
  const soon = coalesce(load, 700);

  /** Loads again while something is under way: a job, a backup, archives being read, a size, pregeneration. */
  function again() {
    clearTimeout(poll);
    const j = data.job;
    const fast = data.busy || (j && j.state === 'running');
    const slow = data.backups.reading > 0 || data.world.measuring || (j && j.state === 'waiting')
      || data.pregen.tasks.some((x) => x.state === 'running');
    if (fast || slow) poll = setTimeout(load, fast ? 2000 : 4000);
    // A job stops and starts the server: the sidebar follows it, and once more when it ends.
    if (jobRuns() || ran) ctx.refreshState();
    ran = jobRuns();
  }

  const views = segments(W.views.label, VIEWS.map((v) => [v, W.views[v]]), showView);
  fill(head.actions, views.el);

  function showView(v) {
    view = v;
    history.replaceState(null, '', v === 'backups' ? '#/world' : `#/world/${v}`);
    views.choose(v);
    showFrame();
  }

  /** The view's panel. The new world form stays away while a job runs or a new world is on trial. */
  function showFrame() {
    const taken = Boolean(data) && (jobRuns() || data.job?.state === 'waiting');
    for (const [key, frame] of Object.entries(frames)) frame.hidden = key !== view || (key === 'new' && taken);
  }
  showView(view);

  function draw() {
    drawStatus();
    drawFacts();
    drawBackups();
    drawRules();
    drawPregen();
    drawNew();
    drawJob();
    showFrame();
  }

  /** Why a restore or a new world can't start now; null when it can. */
  function blocked(needStart) {
    const j = data.job;
    if (data.updating) return t.control.updating;
    if (j && (j.state === 'running' || j.state === 'waiting')) return problemText({ code: 'world.busy' });
    if (data.busy) return problemText({ code: 'backup.busy' });
    if (data.running && data.online == null) return problemText({ code: 'world.noConsole' });
    if (data.online > 0) return problemText({ code: 'world.online', args: { count: data.online } });
    if ((needStart || data.running) && !data.canStart) return problemText({ code: 'control.noStart' });
    return null;
  }

  // ---- the world's facts ----------------------------------------------------------------------------------------

  function drawStatus() {
    const lines = [];
    if (data.updating) lines.push(h('p', { class: 'message done-text', role: 'status' }, t.control.updating));
    if (data.busy && !jobRuns()) lines.push(h('p', { class: 'message done-text', role: 'status' }, W.busy));
    if (data.error) lines.push(h('p', { class: 'message error-text', role: 'alert' }, W.failed(errorText({ problem: data.error }))));
    fill(status, lines);
  }

  function drawFacts() {
    const w = data.world;
    const group = (title, rows) => h('section', { 'aria-label': title }, h('h2', { class: 'facts-title' }, title), values(rows, 'pairs'));
    if (!w.seed) {
      fill(facts, group(W.groups.world, [[W.folder, mono(w.folder)]]),
        h('p', { class: 'quiet' }, w.problem === 'noWorld' ? W.noWorld(w.folder) : W.noLevel(w.folder)));
      return;
    }
    const dims = [...(w.dimensions ?? [])].sort((a, b) => b.bytes - a.bytes);
    const rest = dims.slice(DIMENSIONS);
    const size = (n) => mono(bytes(n));
    const difficulty = [W.difficulty[w.difficulty], w.difficultyLocked ? W.locked : null, w.hardcore ? W.hardcore : null];
    fill(facts,
      group(W.groups.world, [
        w.name && w.name !== w.folder ? [W.fields.name, w.name] : null,
        [W.folder, mono(w.folder)],
        [W.seed, mono(w.seed)],
        [W.spawn, place(w.spawn)],
      ]),
      group(W.groups.game, [
        [W.fields.version, w.version ? `Minecraft ${w.version}` : null],
        [W.fields.difficulty, difficulty.filter(Boolean).join(', ')],
        [W.fields.lastPlayed, w.lastPlayed ? ago(w.lastPlayed) : null],
      ]),
      group(W.groups.size, [
        [W.fields.total, w.bytes != null ? size(w.bytes) : W.measuring],
        ...dims.slice(0, DIMENSIONS).map((d) => [dimName(d.id), size(d.bytes)]),
        rest.length ? [W.otherDimensions(rest.length), size(rest.reduce((n, d) => n + d.bytes, 0))] : null,
      ]));
  }

  // ---- backups --------------------------------------------------------------------------------------------------

  const backupResult = h('div', { class: 'form-result' });
  const backupList = h('div');
  const settings = backupSettings();
  const backupFoot = h('div', { class: 'panel-foot' });

  function drawBackups() {
    const B = data.backups;
    const making = jobRuns() ? data.job.steps.some((s) => s.step === 'backup' && s.state === 'doing') : data.busy;
    const now = action(rowButton, making ? W.backingUp : W.backUpNow, async () => {
      await post('backups');
      await load();
    }, { kind: 'primary', where: backupResult });
    now.disabled = data.busy || data.updating || jobRuns();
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
    const F = data.folders;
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
        await load();
      } catch (err) {
        keep.checked = b.kept;
        keep.disabled = false;
        note(backupResult, errorText(err), true);
      }
    });
    const remove = rowButton(W.delete, toggle('delete'), '', {
      'aria-expanded': String(opened === 'delete'), disabled: data.busy || data.updating || jobRuns(),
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
        closedJob = null;
        restoring = null;
        await load();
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
        const reason = blocked(false);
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
          await load();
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
        await load();
      } catch (err) {
        note(result, errorText(err), true);
        save.disabled = false;
      }
    }

    /** Fewer kept than there are: asks first, since the next backup deletes the rest. */
    function submit(e) {
      e.preventDefault();
      if (!keep.reportValidity()) return;
      const unmarked = data.backups.list.filter((b) => b.kind === 'world' && !b.kept).length;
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
        const s = data.schedule;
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
        fill(next, data.running ? values([[W.fields.next, s.every > 0 && s.next ? when(s.next) : null]]) : null);
      },
    };
  }

  // ---- the job under way --------------------------------------------------------------------------------------

  const trialSeed = h('input', { class: 'input mono', id: 'trial-seed', autocomplete: 'off', spellcheck: 'false', maxlength: '64' });

  function drawJob() {
    const j = data.job;
    // The result of a job that went well is news for ten minutes; a failed one stays until it is closed.
    const old = Boolean(j) && j.state === 'done' && Date.now() - j.ended > 600_000;
    const shown = Boolean(j) && j.started !== closedJob && !old;
    job.hidden = !shown;
    if (!shown) return;
    job.querySelector('.panel-title').textContent = W.jobs[j.kind] ?? j.kind;
    redraw(job.tools, j.state === 'done' || j.state === 'failed'
      ? rowButton(W.close, () => {
        closedJob = j.started;
        drawJob();
      })
      : null);
    const result = h('div', { class: 'form-result' });
    if (j.state === 'done') {
      redraw(job.body, h('p', { class: 'job-done', role: 'status' }, W.jobDone[j.kind]), values([
        [W.seed, mono(data.world.seed)],
        [W.jobBackup, j.backup && mono(j.backup)],
        [W.jobAside, j.aside && mono(j.aside)],
      ]));
      return;
    }
    redraw(job.body,
      h('ol', { class: 'job-steps' }, j.steps.map((s) => h('li', null,
        sq(STEP_MARK[s.state], W.stepStates[s.state]),
        h('span', null, W.steps[s.step] ?? s.step),
        stepDetail(s)))),
      j.error ? h('p', { class: 'message error-text', role: 'alert' }, problemText(j.error)) : null,
      j.kind === 'newWorld' && j.state === 'waiting' ? trial(j, result) : null,
      result);
  }

  function stepDetail(s) {
    const d = s.detail ?? {};
    const small = (text) => h('span', { class: 'step-detail' }, text);
    if (s.state === 'skipped') return small(W.skipped[d.why] ?? '');
    if (d.file) return small(mono(d.file));
    if (s.step === 'swap' && d.aside) return small(W.setAside(d.aside));
    if (s.step === 'aside' && d.folder) return small(mono(d.folder));
    if ((s.step === 'properties' || s.step === 'identity') && d.seed) return small(mono(d.seed));
    if (s.step === 'spawn' && d.x != null) return small(place(d));
    return null;
  }

  /** A new world, up and running: keep it, or try another seed. */
  function trial(j, result) {
    const reason = data.online > 0 ? problemText({ code: 'world.online', args: { count: data.online } }) : null;
    const another = action(button, W.tryAnother, async () => {
      await post('world', { action: 'retry', seed: trialSeed.value.trim() });
      trialSeed.value = '';
      await load();
    }, { where: result });
    another.disabled = Boolean(reason);
    return h('div', { class: 'trial' },
      values([[W.folder, mono(j.levelName)], [W.seed, mono(j.seed)]]),
      h('div', { class: 'bar-fields' },
        action(button, W.keepWorld, async () => {
          await post('world', { action: 'keepNew' });
          await load();
        }, { kind: 'primary', where: result }),
        h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'trial-seed' }, W.anotherSeed), trialSeed),
        another),
      reason ? h('p', { class: 'quiet' }, reason) : null,
      h('p', { class: 'hint' }, W.trialNote));
  }

  // ---- a new world --------------------------------------------------------------------------------------------

  let newForm = null;

  function drawNew() {
    // Made once, so that a load keeps what is typed; another world in the folder has other values to start from.
    const { folder, seed, spawn } = data.world;
    const world = [folder, seed, spawn?.x, spawn?.y, spawn?.z].join();
    if (!newForm || newForm.world !== world) {
      newForm = makeNewForm();
      newForm.world = world;
      fill(fresh.body, newForm);
    }
    newForm.update();
  }

  function makeNewForm() {
    const w = data.world;
    const field = (id, label, input, hint) => h('div', { class: 'field' },
      h('label', { class: 'field-label', for: id }, label), input, hint ? h('p', { class: 'hint' }, hint) : null);
    const seed = h('input', { class: 'input mono', id: 'new-seed', value: w.seed ?? '', maxlength: '64', autocomplete: 'off', spellcheck: 'false' });
    const name = h('input', { class: 'input mono', id: 'new-name', value: w.folder, maxlength: '64', autocomplete: 'off', spellcheck: 'false' });
    const keepSpawn = w.spawn ? h('input', { type: 'checkbox', checked: true }) : null;
    const ruleInputs = data.common.map((r) => (r.kind === 'bool'
      ? h('input', { type: 'checkbox', checked: r.value === 'true' })
      : h('input', { class: 'input mono number', value: r.value, inputmode: 'numeric', maxlength: '7' })));
    const why = h('p', { class: 'quiet' });
    const result = h('div', { class: 'form-result' });
    const go = button(W.makeWorld, () => confirmInPlace(go, W.confirmNew, W.makeWorld, async () => {
      const chosen = {};
      data.common.forEach((r, i) => {
        chosen[r.name] = r.kind === 'bool' ? String(ruleInputs[i].checked) : ruleInputs[i].value.trim();
      });
      try {
        await post('world', {
          action: 'new', seed: seed.value.trim(), levelName: name.value.trim(), rules: chosen, keepSpawn: keepSpawn?.checked ?? false,
        });
        newForm = null;
        closedJob = null;
        await load();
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
        h('div', { class: 'rule-grid' }, data.common.map((r, i) => (r.kind === 'bool'
          ? h('label', { class: 'choice mono' }, ruleInputs[i], r.name) : null))),
        data.common.map((r, i) => (r.kind === 'bool'
          ? null : h('label', { class: 'rule-number' }, ruleInputs[i], mono(r.name))))),
      h('div', { class: 'new-go' },
        h('p', { class: 'quiet' }, W.newWorldNote(w.folder)),
        why,
        h('div', { class: 'actions' }, go),
        result));
    form.update = () => {
      const reason = blocked(true);
      fill(why, reason ?? '');
      why.hidden = !reason;
      go.disabled = Boolean(reason);
    };
    return form;
  }

  // ---- pregeneration ------------------------------------------------------------------------------------------

  const dimension = choice({ id: 'pregen-dimension', options: [], value: null });
  const radius = h('input', { class: 'input mono number', id: 'pregen-radius', type: 'number', min: '16', max: '100000', step: '16', value: '2000' });
  const pregenResult = h('div', { class: 'form-result' });
  const pregenNote = h('p', { class: 'panel-note' }, W.pregenStopped);
  const startPregen = action(button, W.startPregen, async () => {
    await post('world', { action: 'pregen', what: 'start', dimension: dimension.value, radius: Number(radius.value) });
    await load();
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
    const P = data.pregen;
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
    startPregen.disabled = !data.running;
    pregenNote.hidden = data.running;
    if (P.tasks.length === 0) {
      showEmpty(pregenList, W.pregenEmpty);
      return;
    }
    redraw(pregenList, h('table', { class: 'table stack' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, W.dimension),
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
      h('td', { 'data-label': W.columns.state }, h('span', { class: 'status' }, sq(TASK_MARK[x.state]), W.task[x.state])),
      num(W.columns.progress, percent(x.state === 'done' ? 100 : x.percent)),
      num(W.columns.chunks, x.chunks > 0 ? number(x.chunks) : null),
      num(W.columns.rate, running && x.rate ? decimal(x.rate, 1) : null),
      num(W.columns.left, running && x.eta ? duration(x.eta * 1000) : null),
      num(W.columns.took, x.state === 'done' && x.took ? duration(x.took * 1000) : null),
      h('td', { class: 'row-actions' }, taskActions(x)));
  }

  function taskActions(x) {
    if (!data.running || !['running', 'paused', 'stopped'].includes(x.state)) return null;
    const act = (what, label) => action(rowButton, label, async () => {
      await post('world', { action: 'pregen', what, dimension: x.dimension });
      await load();
    }, { where: pregenResult });
    const cancel = rowButton(W.cancelTask, () => confirmInPlace(cancel, W.confirmCancel(dimName(x.dimension)), W.cancelTask, async () => {
      try {
        await post('world', { action: 'pregen', what: 'cancel', dimension: x.dimension });
        await load();
      } catch (err) {
        note(pregenResult, errorText(err), true);
      }
    }));
    return h('div', { class: 'actions' }, x.state === 'running' ? act('pause', W.pause) : act('continue', W.resume), cancel);
  }

  // ---- game rules ---------------------------------------------------------------------------------------------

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
    const list = data.rules;
    if (!rulesTable.isConnected) {
      // In the panel's head: in sight however far the list is scrolled, and no row moves when it shows.
      fill(rules.tools, rulesResult, find);
      rules.body.before(rulesNote);
      fill(rules.body, rulesTable, rulesEmpty);
    }
    const changed = list.filter((r) => r.changed).length;
    rules.count(list.length ? values([[W.fields.rules, number(list.length)], [W.fields.changed, number(changed)]]) : '');
    rulesNote.hidden = data.running || list.length === 0;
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
    else rulesEmpty.textContent = data.world.seed ? W.rulesEmpty : W.noLevel(data.world.folder);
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
      control.disabled = !data.running;
      fill(def, r.default ?? NONE);
      reset.disabled = !data.running || !r.changed;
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
        soon();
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

  const off = ctx.on('logbook', (e) => {
    if (e.kind === 'dashboard') soon();
  });

  await load();
  return () => {
    off();
    soon.cancel();
    clearTimeout(poll);
  };
}
