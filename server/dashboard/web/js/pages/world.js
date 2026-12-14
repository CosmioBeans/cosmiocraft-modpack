// World: the world the server plays, as its level.dat says (name, seed, spawn, version, size), and everything that
// depends on which world it is: its backups apart from those of other worlds, restoring one, making a new world,
// pregeneration with Chunky, and the game rules. The page fits the window: the backups of this world take the height
// left and scroll inside their frame. A backup picked in a list opens beside it, with its world and the restore.
import { get, post } from '../api.js';
import {
  h, fill, sq, button, link, code, words, action, confirmInPlace, pageHead, panel, note, errorText, showEmpty, loader,
  coalesce,
} from '../ui.js';
import { t, problemText } from '../i18n.js';
import { when, ago, bytes, dayName, clock, number, decimal, duration } from '../format.js';

const STEP_MARK = { done: 'good', doing: 'warn', failed: 'bad', skipped: 'hollow' };
const TASK_MARK = { running: 'good', paused: 'warn', stopped: 'warn', done: '', cancelled: 'hollow' };

export async function show(main, ctx) {
  const W = t.world;
  const head = pageHead(W.title);
  const status = h('div', { class: 'page-status' });
  const facts = h('section', { class: 'world-facts', 'aria-label': W.facts }, h('p', { class: 'faint', role: 'status' }, t.app.loading));
  const mine = panel(W.thisWorld, { size: 'grow', flush: true });
  const others = panel(W.otherWorlds, { size: 'short', flush: true });
  const job = panel('', { size: 'medium' });
  const detail = panel('', { size: 'grow', flush: true });
  const fresh = panel(W.newWorld, { size: 'grow' });
  const pregen = panel(W.pregen, { flush: true });
  const rules = panel(W.rules, { size: 'grow', flush: true });
  job.hidden = true;
  detail.hidden = true;
  fresh.hidden = true;
  fill(main, h('div', { class: 'page fit world-page' }, head.el, status, facts,
    h('div', { class: 'columns' },
      h('div', { class: 'column' }, mine, others),
      h('div', { class: 'column' }, job, detail, fresh, pregen, rules))));

  let data = null;
  let poll = null;
  /** What the right column shows besides the job: a backup ('backup'), the new world form ('new'), or the rest. */
  let side = null;
  /** The backup picked (kind/name), and its detail, kept between loads so typed text stays. */
  let selected = null;
  let detailBox = null;
  /** The job the owner closed, by when it started. */
  let closedJob = null;
  let newForm = null;
  const trialSeed = h('input', { class: 'input small mono', autocomplete: 'off', spellcheck: 'false', maxlength: '64', 'aria-label': W.anotherSeed, placeholder: W.anotherSeed });
  const dimension = h('select', { class: 'input select', id: 'pregen-dimension' });
  const radius = h('input', { class: 'input small mono', id: 'pregen-radius', type: 'number', min: '16', max: '100000', step: '16', value: '2000' });

  const load = loader({
    source: () => get('world'),
    draw: (d) => {
      data = d;
      draw();
      again();
    },
    panels: [mine, others, pregen, rules],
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
  }

  const made = (time) => `${dayName(time)}, ${clock(time)}`;
  const dimName = (id) => t.dimensions[id] ?? id;
  const percent = (p) => new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 1 }).format(p / 100);

  function draw() {
    drawHead();
    drawFacts();
    drawBackups();
    drawJob();
    drawSide();
    drawPregen();
    drawRules();
  }

  /** The right column: the backup picked, the new world form, or pregeneration and the game rules. */
  function drawSide() {
    const b = selected ? [...data.backups.this, ...data.backups.other].find((x) => `${x.kind}/${x.name}` === selected) : null;
    if (side === 'backup' && !(b && b.label)) side = null;
    detail.hidden = side !== 'backup';
    fresh.hidden = side !== 'new';
    pregen.hidden = side !== null;
    rules.hidden = side !== null;
    if (side === 'backup') drawDetail(b, data.backups.other.includes(b));
    if (side === 'new') drawNew();
  }

  /** In a narrow window the columns stack, so what opens in the right one is brought into view. */
  function reveal(frame) {
    if (window.matchMedia('(max-width: 980px)').matches) frame.scrollIntoView({ block: 'start' });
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

  // ---- the head and the world's facts -------------------------------------------------------------------------

  function drawHead() {
    const j = data.job;
    const now = action(button, data.busy ? W.backingUp : W.backUpNow, async () => {
      await post('backups');
      await load();
    }, { kind: 'primary', where: status });
    now.disabled = data.busy || data.updating || Boolean(j && j.state === 'running');
    const toggle = button(W.newWorld, () => {
      side = side === 'new' ? null : 'new';
      newForm = null;
      drawSide();
      drawHead();
      if (side === 'new') reveal(fresh);
    }, '', { 'aria-expanded': String(side === 'new') });
    fill(head.actions, toggle, now);
    const s = data.schedule;
    fill(head.meta, s.every > 0
      ? [h('span', { class: 'fact' }, W.schedule(s.every, s.keep)),
        s.next ? h('span', { class: 'fact' }, W.next(when(s.next))) : null]
      : h('span', { class: 'fact' }, words(W.scheduleOff('{0}', '{1}'), code('BACKUP_EVERY_HOURS=0'), code('cosmiocraft/dashboard.conf'))));
    const lines = [];
    if (data.updating) lines.push(h('p', { class: 'message done-text', role: 'status' }, t.control.updating));
    if (data.busy && !(j && j.state === 'running')) lines.push(h('p', { class: 'message done-text', role: 'status' }, W.busy));
    if (data.error) lines.push(h('p', { class: 'message error-text', role: 'alert' }, W.failed(errorText({ problem: data.error }))));
    fill(status, lines);
  }

  function drawFacts() {
    const w = data.world;
    if (!w.seed) {
      fill(facts, h('h2', { class: 'world-name' }, w.folder),
        h('p', { class: 'quiet' }, w.problem === 'noWorld' ? W.noWorld(w.folder) : W.noLevel(w.folder)));
      return;
    }
    const fact = (label, value) => h('span', { class: 'fact' }, h('span', { class: 'faint' }, label), h('span', { class: 'mono' }, value));
    const difficulty = W.difficulty[w.difficulty] + (w.difficultyLocked ? `, ${W.locked}` : '');
    const more = [W.minecraft(w.version), difficulty, w.hardcore ? W.hardcore : null,
      w.lastPlayed ? W.lastPlayed(ago(w.lastPlayed)) : null,
      w.bytes != null ? W.onDisk(bytes(w.bytes)) : W.measuring].filter(Boolean);
    const dims = (w.dimensions ?? []).map((d) => h('span', { class: 'fact' }, dimName(d.id), h('span', { class: 'mono' }, bytes(d.bytes))));
    const j = data.job;
    const check = data.running && !(j && (j.state === 'running' || j.state === 'waiting'))
      ? action(link, W.checkSpawn, async () => {
        await post('world', { action: 'check', unwanted: data.unwanted });
        closedJob = null;
        await load();
      }, { where: facts })
      : null;
    fill(facts,
      h('h2', { class: 'world-name' }, w.name || w.folder),
      h('p', { class: 'world-key' }, fact(W.seed, w.seed), fact(W.spawn, `${w.spawn.x}, ${w.spawn.y}, ${w.spawn.z}`), fact(W.folder, w.folder)),
      h('p', { class: 'world-more' }, more.map((m) => h('span', { class: 'fact' }, m))),
      dims.length ? h('p', { class: 'world-dims' }, dims) : null,
      check ? h('p', null, check) : null);
  }

  // ---- backups by world ---------------------------------------------------------------------------------------

  function drawBackups() {
    const b = data.backups;
    mine.count(b.this.length ? number(b.this.length) : '');
    if (b.this.length === 0) showEmpty(mine.body, data.world.seed ? W.thisEmpty : W.noCurrent);
    else fill(mine.body, table(b.this, false));
    foot(mine, words(W.keepHint('{0}'), code('KEEP_WORLD_BACKUPS')));

    others.count(b.other.length ? number(b.other.length) : '');
    const reading = b.reading > 0 ? h('p', { class: 'panel-note', role: 'status' }, W.readingNote) : null;
    if (b.other.length === 0) fill(others.body, reading, h('p', { class: 'panel-empty' }, W.otherEmpty));
    else fill(others.body, reading, table(b.other, true));
  }

  function foot(frame, content) {
    frame.querySelector(':scope > .panel-foot')?.remove();
    frame.append(h('p', { class: 'panel-foot' }, content));
  }

  function table(list, other) {
    return h('table', { class: 'table backups' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, W.columns.made),
        // This world's backups all have its seed, which the page head shows: only other worlds name theirs.
        other ? h('th', { scope: 'col' }, W.columns.world) : null,
        h('th', { scope: 'col', class: 'hide-small' }, W.columns.by),
        h('th', { scope: 'col', class: 'num' }, W.columns.size))),
      h('tbody', null, list.map((b) => row(b, other))));
  }

  function row(b, other) {
    const key = `${b.kind}/${b.name}`;
    const L = b.label;
    const picked = side === 'backup' && selected === key;
    const date = L
      ? h('button', {
        type: 'button',
        class: 'row-toggle',
        'aria-pressed': String(picked),
        onclick: () => {
          if (picked) {
            side = null;
          } else {
            side = 'backup';
            if (selected !== key) detailBox = null;
            selected = key;
          }
          drawBackups();
          drawSide();
          drawHead();
          if (side === 'backup') reveal(detail);
        },
      }, made(b.time))
      : made(b.time);
    let what = null;
    if (!other) {
      // no world column
    } else if (L) {
      what = [W.fromOther(L.name || L.folder, L.seed), ' ', h('span', { class: 'tag' }, W.reasons[b.reason] ?? '')];
    } else if (b.reading) {
      what = h('span', { class: 'faint' }, W.reading);
    } else if (b.problem === 'noArchive') {
      what = h('span', { class: 'faint' }, W.noArchive);
    } else {
      what = h('span', { class: 'faint' }, b.problem === 'noWorld' ? W.noWorldInside : W.unreadable(b.problem));
    }
    return h('tr', { class: picked ? 'open' : null },
      h('td', null, date, b.kept ? [' ', h('span', { class: 'tag' }, W.kept)] : null),
      other ? h('td', null, what) : null,
      h('td', { class: 'hide-small faint' }, b.kind === 'world' ? W.by.dashboard : W.by.updater),
      h('td', { class: 'num' }, bytes(b.bytes)));
  }

  // ---- the backup picked: its world, keep, download, restore --------------------------------------------------

  function drawDetail(b, other) {
    detail.querySelector('.panel-title').textContent = made(b.time);
    fill(detail.tools, link(W.close, () => {
      side = null;
      drawBackups();
      drawSide();
    }));
    if (!detailBox || detailBox.key !== selected) {
      detailBox = backupDetail(b, other);
      detailBox.key = selected;
      fill(detail.body, detailBox);
    }
    detailBox.update(b);
  }

  /** A backup's world (from its label), keep and download, the restore (confirmed by its name), and the same by hand. */
  function backupDetail(first, other) {
    let b = first;
    const L = first.label;
    const id = `restore-${first.kind}-${first.name}`.replace(/[^A-Za-z0-9_-]/g, '-');
    const row = (label, value) => h('div', null, h('dt', null, label), h('dd', null, value));
    const mono = (text) => h('span', { class: 'mono' }, text);
    const tools = h('div', { class: 'actions' });
    const result = h('div', { class: 'form-result' });
    const settings = L.settings ? h('input', { type: 'checkbox' }) : null;
    const warning = h('p', { class: 'warn-text', hidden: true }, W.settingsWarning);
    settings?.addEventListener('change', () => {
      warning.hidden = !settings.checked;
    });
    const typed = h('input', { class: 'input small mono', id, autocomplete: 'off', spellcheck: 'false' });
    const why = h('p', { class: 'quiet' });
    const go = button(W.restoreButton, async () => {
      go.disabled = true;
      try {
        await post('world', { action: 'restore', kind: b.kind, name: b.name, confirm: typed.value.trim(), settings: settings?.checked ?? false });
        side = null;
        detailBox = null;
        closedJob = null;
        await load();
      } catch (err) {
        note(result, errorText(err), true);
        go.disabled = false;
      }
    }, 'danger');
    typed.addEventListener('input', () => box.update(b));
    const box = h('div', { class: 'backup-detail' },
      h('dl', { class: 'facts' },
        row(W.fields.world, L.name || L.folder),
        row(W.seed, mono(L.seed)),
        row(W.spawn, mono(`${L.spawn.x}, ${L.spawn.y}, ${L.spawn.z}`)),
        row(W.fields.version, L.version ? W.minecraft(L.version) : ''),
        L.lastPlayed ? row(W.fields.lastPlayed, when(L.lastPlayed)) : null,
        row(W.fields.folder, mono(L.folder)),
        row(W.fields.file, mono(first.kind === 'world' ? first.name : `${first.name}/${first.file.split(/[\\/]/).pop()}`))),
      h('div', { class: 'restore' },
        tools,
        other ? h('p', { class: 'warn-text' }, W.restoreOther(L.name || L.folder, L.seed)) : null,
        h('h3', { class: 'field-label' }, W.jobs.restore),
        h('p', { class: 'quiet' }, W.restoreSteps),
        settings ? h('label', { class: 'choice' }, settings, W.withSettings) : null,
        warning,
        h('div', { class: 'field' },
          h('label', { for: id }, W.confirmLabel(first.name)),
          h('div', { class: 'actions' }, typed, go)),
        why,
        result,
        byHand(first)));
    box.update = (latest) => {
      b = latest;
      const reason = blocked(false);
      fill(why, reason ?? '');
      why.hidden = !reason;
      go.disabled = Boolean(reason) || typed.value.trim() !== b.name;
      fill(tools,
        b.kind === 'world'
          ? action(link, b.kept ? W.unkeep : W.keep, async () => {
            await post('world', { action: 'keep', name: b.name, keep: !b.kept });
            await load();
          }, { where: result })
          : null,
        b.kind === 'world' ? h('a', { href: `/api/backup/${encodeURIComponent(b.name)}`, download: b.name }, W.download) : null,
        b.kept ? h('span', { class: 'faint' }, W.keptLong) : null);
    };
    return box;
  }

  /** The same restore by hand, for when the dashboard can't: the commands for this backup and this server. */
  function byHand(b) {
    const s = data.shell;
    const L = b.label;
    const world = data.world.folder;
    const aside = `${world}-before-restore`;
    const quote = (p) => (/[\s'"]/.test(p) ? `"${p}"` : p);
    const file = quote(b.file);
    const asRoot = Boolean(s.service) && !s.windows;
    const as = (command) => (asRoot ? `runuser -u ${s.account} -- ${command}` : command);
    const zip = b.file.toLowerCase().endsWith('.zip');
    const extract = zip && !s.windows ? `unzip ${file} '${L.folder}/*'` : `tar -x${zip ? '' : 'z'}f ${file} ${quote(L.folder)}`;
    const move = (from, to) => (s.windows ? `ren ${quote(from)} ${quote(to)}` : as(`mv ${quote(from)} ${quote(to)}`));
    return h('details', { class: 'by-hand' },
      h('summary', null, W.byHand),
      h('p', { class: 'quiet' }, asRoot ? words(W.byHandRoot('{0}', '{1}'), code(s.server), code(s.account)) : words(W.byHandUser('{0}'), code(s.server))),
      h('ol', { class: 'steps' },
        h('li', null, s.service && !s.windows ? words(W.handStop('{0}'), code(`systemctl stop ${s.service}`)) : W.handStopPlain),
        h('li', null, words(W.handAside('{0}'), code(move(world, aside)))),
        h('li', null, words(W.handExtract('{0}'), code(as(extract)))),
        L.folder !== world ? h('li', null, words(W.handRename('{0}'), code(move(L.folder, world)))) : null,
        h('li', null, s.service && !s.windows ? words(W.handStart('{0}'), code(`systemctl start ${s.service}`)) : W.handStartPlain),
        h('li', null, words(W.handDelete('{0}'), code(aside)))),
      b.kind === 'world'
        ? h('p', { class: 'hint' }, words(W.checksum('{0}'), code('.sha256')), ' ',
          s.windows
            ? words(W.checksumWindows('{0}'), code('certutil -hashfile <file> SHA256'))
            : words(W.checksumUnix('{0}'), code('sha256sum -c <file>.sha256')))
        : null);
  }

  // ---- the job under way --------------------------------------------------------------------------------------

  function drawJob() {
    const j = data.job;
    if (!j || j.started === closedJob) {
      job.hidden = true;
      return;
    }
    job.hidden = false;
    job.querySelector('.panel-title').textContent = W.jobs[j.kind] ?? j.kind;
    fill(job.tools, j.state === 'done' || j.state === 'failed'
      ? link(W.close, () => {
        closedJob = j.started;
        drawJob();
      })
      : null);
    const result = h('div', { class: 'form-result' });
    fill(job.body,
      h('ol', { class: 'job-steps' }, j.steps.map((s) => h('li', null,
        sq(STEP_MARK[s.state], W.stepStates[s.state]),
        h('span', null, W.steps[s.step] ?? s.step),
        stepDetail(s)))),
      j.error ? h('p', { class: 'message error-text', role: 'alert' }, problemText(j.error)) : null,
      j.state === 'done' ? h('p', { class: 'message done-text', role: 'status' }, W.jobDone[j.kind]) : null,
      j.check ? spawnCheck(j.check) : null,
      j.kind === 'newWorld' && j.state === 'waiting' ? trial(j, result) : null,
      result);
  }

  function stepDetail(s) {
    const d = s.detail ?? {};
    if (s.state === 'skipped') return h('span', { class: 'faint' }, W.skipped[d.why] ?? '');
    if (d.file) return h('span', { class: 'mono faint' }, d.file);
    if (s.step === 'swap' && d.aside) return h('span', { class: 'faint' }, W.setAside(d.aside));
    if (s.step === 'aside' && d.folder) return h('span', { class: 'mono faint' }, d.folder);
    if (s.step === 'properties' && d.seed) return h('span', { class: 'mono faint' }, d.seed);
    if (s.step === 'spawn' && d.x != null) return h('span', { class: 'mono faint' }, `${d.x}, ${d.y}, ${d.z}`);
    return null;
  }

  function spawnCheck(c) {
    return h('div', { class: 'spawn-check' },
      h('p', { class: c.clean ? 'done-text' : 'warn-text' }, c.clean ? W.clean : W.notClean),
      h('ul', { class: 'check-points' }, c.points.map((p) => h('li', null,
        h('span', null, W.points[p.point] ?? p.point),
        h('span', { class: 'mono faint' }, `${p.x}, ${p.y}, ${p.z}`),
        p.found.length ? h('span', { class: 'mono warn-text' }, p.found.join(' ')) : h('span', { class: 'faint' }, W.noneFound)))),
      c.unknown.length ? h('p', { class: 'hint' }, W.unknownTags(c.unknown.join(' '))) : null,
      h('p', { class: 'hint' }, W.checked(c.unwanted.join(' '))));
  }

  /** A new world, up and checked: keep it, or try another seed. */
  function trial(j, result) {
    const reason = data.online > 0 ? problemText({ code: 'world.online', args: { count: data.online } }) : null;
    const another = action(button, W.tryAnother, async () => {
      await post('world', { action: 'retry', seed: trialSeed.value.trim() });
      trialSeed.value = '';
      await load();
    }, { where: result });
    another.disabled = Boolean(reason);
    return h('div', { class: 'trial' },
      h('p', null, words(W.trialWorld('{0}', '{1}'), code(j.levelName), code(j.seed))),
      h('div', { class: 'actions' },
        action(button, W.keepWorld, async () => {
          await post('world', { action: 'keepNew' });
          await load();
        }, { kind: 'primary', where: result }),
        trialSeed,
        another),
      reason ? h('p', { class: 'quiet' }, reason) : null,
      h('p', { class: 'hint' }, W.trialNote));
  }

  // ---- a new world --------------------------------------------------------------------------------------------

  function drawNew() {
    fill(fresh.tools, link(W.close, closeNew));
    if (!newForm) {
      newForm = makeNewForm();
      fill(fresh.body, newForm);
    }
    newForm.update();
  }

  function closeNew() {
    side = null;
    newForm = null;
    drawSide();
    drawHead();
  }

  function makeNewForm() {
    const w = data.world;
    const field = (id, label, input, hint) => h('div', { class: 'field' },
      h('label', { class: 'field-label', for: id }, label), input, hint ? h('p', { class: 'hint' }, hint) : null);
    const seed = h('input', { class: 'input mono', id: 'new-seed', value: w.seed ?? '', maxlength: '64', autocomplete: 'off', spellcheck: 'false' });
    const name = h('input', { class: 'input', id: 'new-name', value: w.folder, maxlength: '64', autocomplete: 'off', spellcheck: 'false' });
    const keepSpawn = w.spawn ? h('input', { type: 'checkbox', checked: true }) : null;
    const ruleInputs = data.common.map((r) => (r.kind === 'bool'
      ? h('input', { type: 'checkbox', checked: r.value === 'true', id: `rule-${r.name}` })
      : h('input', { class: 'input small mono', id: `rule-${r.name}`, value: r.value, inputmode: 'numeric', maxlength: '7' })));
    const unwanted = h('input', { class: 'input mono', id: 'new-unwanted', value: data.unwanted.join(' '), autocomplete: 'off', spellcheck: 'false' });
    const why = h('p', { class: 'quiet' });
    const result = h('div', { class: 'form-result' });
    const go = button(W.makeWorld, () => confirmInPlace(go, W.confirmNew, W.makeWorld, async () => {
      const chosen = {};
      data.common.forEach((r, i) => {
        chosen[r.name] = r.kind === 'bool' ? String(ruleInputs[i].checked) : ruleInputs[i].value.trim();
      });
      try {
        await post('world', {
          action: 'new',
          seed: seed.value.trim(),
          levelName: name.value.trim(),
          rules: chosen,
          keepSpawn: keepSpawn?.checked ?? false,
          unwanted: unwanted.value.split(/[\s,]+/).filter(Boolean),
        });
        side = null;
        newForm = null;
        closedJob = null;
        await load();
      } catch (err) {
        note(result, errorText(err), true);
      }
    }), 'danger');
    const form = h('div', { class: 'new-world' },
      h('p', { class: 'quiet' }, W.newWorldNote(w.folder)),
      field('new-seed', W.seedLabel, seed, W.seedHint),
      field('new-name', W.levelName, name),
      keepSpawn ? h('label', { class: 'choice' }, keepSpawn, W.keepSpawn(`${w.spawn.x}, ${w.spawn.y}, ${w.spawn.z}`)) : null,
      h('div', { class: 'field' },
        h('span', { class: 'field-label' }, W.rulesLabel),
        h('div', { class: 'rule-grid' }, data.common.map((r, i) => (r.kind === 'bool'
          ? h('label', { class: 'choice mono' }, ruleInputs[i], r.name)
          : h('label', { class: 'rule-number' }, ruleInputs[i], h('span', { class: 'mono' }, r.name)))))),
      field('new-unwanted', W.unwanted, unwanted, W.unwantedHint),
      why,
      h('div', { class: 'actions' }, go, link(t.common.cancel, closeNew)),
      result);
    form.update = () => {
      const reason = blocked(true);
      fill(why, reason ?? '');
      why.hidden = !reason;
      go.disabled = Boolean(reason);
    };
    return form;
  }

  // ---- pregeneration ------------------------------------------------------------------------------------------

  function drawPregen() {
    const P = data.pregen;
    pregen.count('');
    if (!P.installed) {
      showEmpty(pregen.body, W.noChunky);
      return;
    }
    const chosen = dimension.value;
    fill(dimension, P.dimensions.map((d) => h('option', { value: d }, dimName(d))));
    if (chosen && P.dimensions.includes(chosen)) dimension.value = chosen;
    const result = h('div', { class: 'form-result' });
    const start = action(button, W.startPregen, async () => {
      await post('world', { action: 'pregen', what: 'start', dimension: dimension.value, radius: Number(radius.value) });
      await load();
    }, { where: result });
    start.disabled = !data.running;
    fill(pregen.body,
      data.running ? null : h('p', { class: 'panel-note' }, W.pregenStopped),
      P.tasks.length === 0
        ? h('p', { class: 'panel-empty' }, W.pregenEmpty)
        : h('ul', { class: 'panel-rows' }, P.tasks.map((x) => taskLine(x, result))),
      h('div', { class: 'pregen-form' },
        h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'pregen-dimension' }, W.dimension), dimension),
        h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'pregen-radius' }, W.radius), radius),
        start),
      result,
      h('p', { class: 'panel-foot' }, W.pregenCenter));
  }

  function taskLine(x, result) {
    const parts = [h('span', { class: 'pregen-state' }, sq(TASK_MARK[x.state]), W.task[x.state])];
    if (x.state !== 'done') parts.push(h('span', { class: 'mono' }, percent(x.percent)));
    if (x.chunks > 0) parts.push(h('span', null, W.chunks(x.chunks)));
    if (x.state === 'running' && x.eta) parts.push(h('span', null, W.left(duration(x.eta * 1000))));
    if (x.state === 'running' && x.rate) parts.push(h('span', { class: 'faint' }, W.rate(decimal(x.rate, 1))));
    if (x.state === 'done' && x.took) parts.push(h('span', null, W.took(duration(x.took * 1000))));
    const act = (what, label) => action(link, label, async () => {
      await post('world', { action: 'pregen', what, dimension: x.dimension });
      await load();
    }, { where: result });
    const tools = [];
    if (data.running && x.state === 'running') tools.push(act('pause', W.pause));
    if (data.running && (x.state === 'paused' || x.state === 'stopped')) tools.push(act('continue', W.resume));
    if (data.running && (x.state === 'running' || x.state === 'paused' || x.state === 'stopped')) {
      const cancel = link(W.cancelTask, () => confirmInPlace(cancel, W.confirmCancel(dimName(x.dimension)), W.cancelTask, async () => {
        try {
          await post('world', { action: 'pregen', what: 'cancel', dimension: x.dimension });
          await load();
        } catch (err) {
          note(result, errorText(err), true);
        }
      }));
      tools.push(cancel);
    }
    return h('li', { class: 'pregen-line' },
      h('span', { class: 'pregen-dim' }, dimName(x.dimension)),
      h('span', { class: 'pregen-facts' }, parts),
      tools.length ? h('span', { class: 'actions' }, tools) : null);
  }

  // ---- game rules ---------------------------------------------------------------------------------------------

  function drawRules() {
    const list = data.rules;
    rules.count(list.length ? number(list.length) : '');
    if (list.length === 0) {
      showEmpty(rules.body, data.world.seed ? W.rulesEmpty : W.noCurrent);
      return;
    }
    fill(rules.body, h('table', { class: 'table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, W.columns.rule),
        h('th', { scope: 'col' }, W.columns.value))),
      h('tbody', null, list.map((r) => h('tr', null,
        // A mod's rules carry its name and a dot: a narrow column breaks the name there first.
        h('td', { class: 'mono' }, r.name.split('.').flatMap((part, i) => (i === 0 ? [part] : ['.', h('wbr'), part]))),
        h('td', { class: 'rule-value' }, h('span', { class: r.changed ? 'mono strong-value' : 'mono' }, r.value),
          r.changed ? [' ', h('span', { class: 'tag' }, W.defaultIs(r.default))] : null))))));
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
