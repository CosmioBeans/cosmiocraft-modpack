// The console: the server log as it is written, with highlighting and filters, and a command line that sends
// commands through RCON. The log scrolls inside its frame; the page itself does not scroll. While a command is typed,
// the game's own choices for it show above the command line, as they do in the game's chat (choices.js).
import { get, post } from '../api.js';
import {
  h, fill, sq, button, linkButton, code, words, pageHead, panel, scrollArea, errorText, showEmpty, showLoading, loader,
  segments,
} from '../ui.js';
import { t } from '../i18n.js';
import { choice } from '../pickers.js';
import { clockSeconds, dayName } from '../format.js';
import { highlight } from '../highlight.js';
import { commandChoices } from './console/choices.js';

const KEEP = 4000;
const HISTORY = 'dashboard.commands';

/** The last commands sent from this browser, oldest first; a stored value that isn't a list of texts counts as none. */
function storedCommands() {
  try {
    const kept = JSON.parse(localStorage.getItem(HISTORY) ?? '[]');
    return Array.isArray(kept) ? kept.filter((c) => typeof c === 'string').slice(-100) : [];
  } catch {
    return [];
  }
}

/** Removes the stored commands: at sign-out, so the next person at this browser doesn't get them. */
export function forgetCommands() {
  localStorage.removeItem(HISTORY);
}
const CHAT = /^(<\S+> |\[[^\]]+\] )/;
const LEVEL = { WARN: 'warn', ERROR: 'bad', FATAL: 'bad' };

export async function show(main, ctx) {
  const C = t.console;
  let filter = 'all';
  let search = '';
  let lines = [];
  let last = 0;
  /** The dashboard's run the lines are from: a restarted dashboard numbers its lines anew. */
  let dashboardRun = 0;
  let info = null;
  let players = [];
  const history = storedCommands();
  let back = -1;
  /** The choices of the command line that is drawn, or null while there is none. */
  let choices = null;
  /** False once the server has answered that its mod offers no choices: the page then stops asking. */
  let choicesKnown = true;

  const head = pageHead(C.title);
  const filters = segments(C.filters, [['all', C.all], ['problems', C.problems], ['chat', C.chat]], (key) => {
    filter = key;
    filters.choose(key);
    render();
  });
  filters.choose(filter);
  const find = h('input', {
    class: 'input small',
    type: 'search',
    placeholder: C.find,
    'aria-label': C.findLabel,
    oninput: () => {
      search = find.value.trim().toLowerCase();
      render();
    },
  });
  fill(head.actions, filters.el, find);

  const log = scrollArea(h('div', { class: 'log', tabindex: '0', role: 'log', 'aria-label': C.log, 'aria-live': 'off' }));
  const promptBox = h('div', { class: 'prompt-box' });
  // The game's log files: the one written now and the earlier days', to open in the browser or to keep.
  let logFile = 'latest.log';
  const logHref = (open) => `/api/log/${encodeURIComponent(logFile)}${open ? '?open=1' : ''}`;
  const openLog = linkButton(C.logOpen, logHref(true), 'compact', { target: '_blank', rel: 'noopener' });
  const keepLog = linkButton(C.logDownload, logHref(false), 'compact', { download: '' });
  const logChoice = choice({
    id: 'log-file',
    label: C.logFile,
    options: [{ value: logFile, label: C.logNow }],
    value: logFile,
    onchange: (name) => logChosen(name),
  });
  function logChosen(name) {
    logFile = name;
    openLog.href = logHref(true);
    keepLog.href = logHref(false);
  }
  /** A log file's name in the chooser: its day, with its number among that day's files when there are several. */
  function logFilesRead(files) {
    const perDay = new Map();
    for (const f of files) if (f.day) perDay.set(f.day, (perDay.get(f.day) ?? 0) + 1);
    // The log written now is a file of today: an earlier one of today is a part of the day, not the whole of it.
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (perDay.has(today)) perDay.set(today, perDay.get(today) + 1);
    if (files.length) logChoice.options = files.map((f) => {
      if (!f.day) return { value: f.name, label: C.logNow };
      const [y, m, d] = f.day.split('-').map(Number);
      const day = dayName(new Date(y, m - 1, d).getTime());
      return { value: f.name, label: perDay.get(f.day) > 1 ? C.logPart(day, f.part) : day };
    });
    // A file that is gone, such as an archive the owner deleted, leaves the chooser on the first one.
    if (files.length) logChosen(logChoice.value);
    // A server that has never run has no log: nothing to open or keep.
    logChoice.hidden = files.length === 0;
    openLog.hidden = files.length === 0;
    keepLog.hidden = files.length === 0;
  }
  const readLogFiles = () => get('logs').then((r) => logFilesRead(r.logs), () => {});
  const frame = panel(C.log, { size: 'grow', flush: true, tools: [logChoice, openLog, keepLog] });
  fill(frame.body, log);
  frame.append(promptBox);
  const status = h('div', { class: 'page-status' });
  fill(main, h('div', { class: 'page fit console-page' }, head.el, status, frame));

  function shows(line) {
    if (line.own && filter !== 'all') return false;
    if (filter === 'problems' && !LEVEL[line.level]) return false;
    if (filter === 'chat' && !(line.source === 'MinecraftServer' && CHAT.test(line.text))) return false;
    if (search && !line.text.toLowerCase().includes(search) && !line.source.toLowerCase().includes(search)) return false;
    return true;
  }

  function lineEl(line) {
    if (line.own) {
      return h('div', { class: `log-line ${line.own}` },
        h('time', null, clockSeconds(line.time)),
        sq('none'),
        h('span', { class: 'src' }, line.source),
        h('span', { class: 'msg' }, line.own === 'answer' ? highlight(line.text, players) : line.text));
    }
    return h('div', { class: `log-line ${LEVEL[line.level] ?? ''}`.trim() },
      h('time', null, clockSeconds(line.time)),
      sq(LEVEL[line.level] ?? 'none', LEVEL[line.level] ? line.level : null),
      h('span', { class: 'src', title: line.source }, line.source),
      h('span', { class: 'msg' }, highlight(line.text, players)));
  }

  function atBottom() {
    return log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  }

  function counted() {
    frame.count(C.lines(lines.filter((l) => !l.own).length));
  }

  function render() {
    const shown = lines.filter(shows);
    counted();
    if (shown.length === 0) {
      let empty;
      if (lines.length === 0) empty = C.empty;
      else if (search) empty = C.noMatch(lines.length, find.value.trim());
      else if (filter === 'problems') empty = C.noProblems;
      else empty = C.noChat;
      showEmpty(log, empty);
      return;
    }
    fill(log, shown.map(lineEl));
    log.scrollTop = log.scrollHeight;
  }

  function addLine(line) {
    if (line.seq <= last) return;
    last = line.seq;
    lines.push(line);
    if (lines.length > KEEP) lines = lines.slice(-KEEP);
    counted();
    if (!shows(line)) return;
    const stick = atBottom();
    log.querySelector(':scope > .panel-empty')?.remove();
    log.append(lineEl(line));
    while (log.childElementCount > KEEP) log.firstElementChild.remove();
    if (stick) log.scrollTop = log.scrollHeight;
  }

  /** A command sent from this page, or its answer, kept among the log's lines: own is its look. */
  function addOwn(own, source, text) {
    const before = lines.length ? lines[lines.length - 1].seq : 0;
    // Between the last line and the next: the log's lines are numbered 1, 2, 3.
    const line = { own, source, text, time: Date.now(), seq: before + (Math.floor(before) + 1 - before) / 2 };
    lines.push(line);
    if (shows(line)) {
      log.querySelector(':scope > .panel-empty')?.remove();
      log.append(lineEl(line));
    }
    log.scrollTop = log.scrollHeight;
  }

  // ---- the command line ---------------------------------------------------------------------------------------

  function drawPrompt() {
    choices?.close();
    choices = null;
    if (!info.rcon) {
      fill(promptBox, h('p', { class: 'prompt-note' }, words(C.rconOff('{0}'), code(info.setupCommand))));
      return;
    }
    if (!info.running) {
      fill(promptBox, h('p', { class: 'prompt-note' }, C.stopped));
      return;
    }
    const input = h('input', {
      class: 'prompt-input',
      autocomplete: 'off',
      spellcheck: 'false',
      maxlength: '1400',
      placeholder: C.placeholder,
      'aria-label': C.command,
      oninput: () => choices?.typed(),
      onkeydown: (e) => {
        // An open list of choices takes Tab, the arrows and Escape first, as in the game's chat.
        if (choices?.key(e)) {
          e.preventDefault();
          return;
        }
        if (e.key === 'ArrowUp' && history.length) {
          back = Math.min(back + 1, history.length - 1);
          input.value = history[history.length - 1 - back];
          // An earlier command comes back without choices: the arrows go on through the commands.
          choices?.close();
          e.preventDefault();
        } else if (e.key === 'ArrowDown') {
          back = Math.max(back - 1, -1);
          input.value = back < 0 ? '' : history[history.length - 1 - back];
          choices?.close();
          e.preventDefault();
        }
      },
    });
    if (choicesKnown) {
      choices = commandChoices(input, {
        texts: C,
        ask: (typed) => post('choices', { typed }),
        unknown: () => {
          choicesKnown = false;
          choices = null;
        },
        // The list takes room from the log: its newest lines stay in sight.
        resized: () => {
          log.scrollTop = log.scrollHeight;
        },
      });
    }
    const warning = h('div', { class: 'prompt-warning' });
    const form = h('form', {
      class: 'prompt',
      onsubmit: (e) => {
        e.preventDefault();
        const command = input.value.trim().replace(/^\//, '');
        if (!command) return;
        if (/^stop$/i.test(command)) {
          const cancel = button(t.common.cancel, () => {
            fill(warning);
            input.focus();
          });
          fill(warning, h('div', { class: 'confirm' },
            h('span', null, C.confirmStop),
            button(C.stopNow, () => {
              fill(warning);
              run(command, input);
            }, 'danger'),
            cancel));
          // The question takes room from the log: its newest lines stay in sight.
          log.scrollTop = log.scrollHeight;
          cancel.focus();
          return;
        }
        fill(warning);
        run(command, input);
      },
    }, h('span', { class: 'prompt-mark', 'aria-hidden': 'true' }, '/'), input, h('button', { type: 'submit', class: 'button small' }, C.send));
    fill(promptBox, warning, choices?.el, form);
    input.focus({ preventScroll: true });
  }

  async function run(command, input) {
    if (history[history.length - 1] !== command) history.push(command);
    while (history.length > 100) history.shift();
    localStorage.setItem(HISTORY, JSON.stringify(history));
    back = -1;
    input.value = '';
    choices?.close();
    addOwn('sent', C.you, `/${command}`);
    try {
      const r = await post('console', { command });
      const answer = r.answer.trim();
      addOwn('answer', 'RCON', answer || C.noAnswer);
    } catch (err) {
      addOwn('answer bad', 'RCON', errorText(err));
    }
    input.focus({ preventScroll: true });
  }

  // ---- loading and following ----------------------------------------------------------------------------------

  const load = loader({
    source: () => get(`console?after=${last}&run=${dashboardRun}`),
    draw: (data) => {
      info = data;
      players = data.players ?? [];
      // Lines of another run are numbered anew: the answer holds the newest lines of the dashboard's run instead.
      if (data.run !== dashboardRun) lines = [];
      dashboardRun = data.run;
      // By number: lines from the live feed that came in while the request ran are neither lost nor shown twice.
      const bySeq = new Map(lines.map((l) => [l.seq, l]));
      for (const line of data.lines) bySeq.set(line.seq, line);
      lines = [...bySeq.values()].sort((a, b) => a.seq - b.seq).slice(-KEEP);
      last = lines.length ? Math.floor(lines[lines.length - 1].seq) : 0;
      render();
      drawPrompt();
      readLogFiles();
    },
    panels: [{ body: log }],
    status,
  });

  const offLine = ctx.on('line', (line) => {
    if (info) addLine(line);
  });
  // The dashboard restarted: its lines start again from 1, and the page reads them anew.
  const offHello = ctx.on('hello', (newRun) => {
    if (!info || newRun === dashboardRun) return;
    dashboardRun = newRun;
    lines = [];
    last = 0;
    counted();
    showLoading(log);
    load();
  });
  let wasRunning = null;
  const offState = ctx.on('state', (s) => {
    const running = s.server.state === 'running';
    if (info && running !== wasRunning) {
      info.running = running;
      drawPrompt();
    }
    wasRunning = running;
  });

  await load();
  wasRunning = info?.running ?? null;
  return () => {
    choices?.close();
    offLine();
    offHello();
    offState();
  };
}
