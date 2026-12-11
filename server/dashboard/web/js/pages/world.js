// Backups: the schedule, the world backups the dashboard makes, the updater's backups, and how to restore one.
import { get, post } from '../api.js';
import { h, fill, button, code, words, pageHead, panel, note, errorText } from '../ui.js';
import { t } from '../i18n.js';
import { when, bytes, dayName, clock, number } from '../format.js';

export async function show(main, ctx) {
  const B = t.backups;
  const head = pageHead(B.title);
  const world = panel(B.world, { size: 'medium', flush: true });
  const updates = panel(B.updates, { size: 'short', flush: true });
  const restore = panel(B.restore);
  const status = h('div', { class: 'page-status' });
  fill(main, h('div', { class: 'page' }, head.el, status, world, updates, restore));
  fill(world.body, h('p', { class: 'panel-empty' }, t.app.loading));

  let data = null;
  let poll = null;

  async function load() {
    try {
      data = await get('backups');
      draw();
      clearTimeout(poll);
      if (data.busy) poll = setTimeout(load, 3000);
    } catch (err) {
      fill(status, h('p', { class: 'message error-text', role: 'alert' }, errorText(err)));
    }
  }

  const made = (time) => `${dayName(time)}, ${clock(time)}`;

  function draw() {
    const worldBackups = data.backups.filter((b) => b.kind === 'world');
    const updateBackups = data.backups.filter((b) => b.kind === 'update');

    const now = button(data.busy ? B.backingUp : B.backUpNow, async () => {
      now.disabled = true;
      try {
        await post('backups');
        await load();
      } catch (err) {
        note(status, errorText(err), true);
        now.disabled = false;
      }
    }, 'primary', { disabled: data.busy || data.updating });
    fill(head.actions, now);
    fill(head.meta, data.every > 0
      ? [h('span', { class: 'fact' }, B.schedule(data.every, data.keep)),
        data.next ? h('span', { class: 'fact' }, B.next(when(data.next))) : null]
      : h('span', { class: 'fact' }, words(B.scheduleOff('{0}', '{1}'), code('BACKUP_EVERY_HOURS=0'), code('cosmiocraft/dashboard.conf'))));
    fill(status,
      data.updating ? h('p', { class: 'message done-text', role: 'status' }, t.control.updating) : null,
      data.busy ? h('p', { class: 'message done-text', role: 'status' }, B.busy) : null,
      data.error ? h('p', { class: 'message error-text', role: 'alert' }, B.failed(errorText({ problem: data.error }))) : null);

    world.count(worldBackups.length ? number(worldBackups.length) : '');
    fill(world.body, worldBackups.length === 0
      ? h('p', { class: 'panel-empty' }, B.worldEmpty)
      : h('table', { class: 'table' },
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, B.columns.made),
          h('th', { scope: 'col', class: 'num' }, B.columns.size),
          h('th', { scope: 'col', class: 'hide-small' }, B.columns.file),
          h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, B.download)))),
        h('tbody', null, worldBackups.map((b) => h('tr', null,
          h('td', null, made(b.time)),
          h('td', { class: 'num' }, bytes(b.bytes)),
          h('td', { class: 'hide-small mono faint' }, b.name),
          h('td', { class: 'end' }, h('a', { href: `/api/backup/${encodeURIComponent(b.name)}`, download: b.name }, B.download)))))));
    folderFoot(world, data.worldFolder);

    updates.count(updateBackups.length ? number(updateBackups.length) : '');
    fill(updates.body,
      h('p', { class: 'panel-note' }, B.updatesHint),
      updateBackups.length === 0
        ? h('p', { class: 'panel-empty' }, B.updatesEmpty)
        : h('table', { class: 'table' },
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, B.columns.update),
            h('th', { scope: 'col', class: 'num' }, B.columns.size),
            h('th', { scope: 'col', class: 'hide-small' }, B.columns.folder))),
          h('tbody', null, updateBackups.map((b) => h('tr', null,
            h('td', null, made(b.time)),
            h('td', { class: 'num' }, bytes(b.bytes)),
            h('td', { class: 'hide-small mono faint' }, b.name))))));
    folderFoot(updates, data.updateFolder);

    drawRestore(worldBackups[0]);
  }

  function folderFoot(frame, folder) {
    frame.querySelector(':scope > .panel-foot')?.remove();
    frame.append(h('p', { class: 'panel-foot' }, words(B.folder('{0}'), code(folder)), inServer(folder) ? ` (${B.inServerFolder})` : ''));
  }

  function drawRestore(newest) {
    const sep = data.windows ? '\\' : '/';
    const file = `${data.worldFolder}${sep}${newest ? newest.name : 'world-….tar.gz'}`;
    const aside = `${data.worldName}-old`;
    fill(restore.body,
      h('ol', { class: 'steps' },
        h('li', null, data.service ? words(B.stepStopService('{0}'), code(`systemctl stop ${data.service}`)) : B.stepStop),
        h('li', null, words(B.stepMove('{0}'), code(data.windows ? `ren ${data.worldName} ${aside}` : `mv ${data.worldName} ${aside}`))),
        h('li', null, words(B.stepExtract('{0}'), code(`tar -xzf ${file}`))),
        h('li', null, words(B.stepStart('{0}'), code(aside)))),
      h('p', { class: 'hint' },
        words(B.checksum('{0}'), code('.sha256')), ' ',
        data.windows
          ? words(B.checksumWindows('{0}'), code('certutil -hashfile <file> SHA256'))
          : words(B.checksumUnix('{0}'), code('sha256sum -c <file>.sha256'))));
  }

  const off = ctx.on('logbook', (e) => {
    if (e.kind === 'dashboard') load();
  });

  await load();
  return () => {
    off();
    clearTimeout(poll);
  };
}

/** Whether a folder the dashboard showed is inside the server folder: it is then given relative to it. */
const inServer = (folder) => !/^([A-Za-z]:|\/|\\)/.test(folder);
