// The choices for a command while it is typed: what the game itself offers at the end of the text, as its chat does.
// The list stands above the command line. Tab takes the marked choice and the next Tab the one after it, Shift+Tab the
// one before; the arrow keys move the mark; Escape closes the list; a click takes a choice. Where nothing is left to
// choose, one line says what follows (<targets> [<reason>]) or why the text is no command.
import { h, fill } from '../../ui.js';

/** How long typing rests before the game is asked, in milliseconds. */
const REST_MS = 90;

/**
 * The text as the game reads it, and how many characters of the field stand before it: the spaces and the slash at
 * the start are the field's, and the game counts from the first character after them.
 */
export function typedCommand(value) {
  const lead = /^\s*\/?/.exec(value)[0].length;
  return { text: value.slice(lead), lead };
}

/** The field's text with a choice in the place of the part it stands for. */
export function withChoice(value, start, end, choice) {
  return value.slice(0, start) + choice + value.slice(end);
}

/** The place after n steps through count choices, around the ends. */
export function step(from, by, count) {
  return (((from + by) % count) + count) % count;
}

let lists = 0;

/**
 * The choices of one command line. ask(text) answers with the game's choices for a text; unknown() is called once
 * when the server has none to give; resized() when the list's height changes. Returns its element, typed() for a
 * changed text, key(event) for a key the list takes (true when it took it), and close().
 */
export function commandChoices(input, { texts, ask, unknown, resized }) {
  const id = `choices-${++lists}`;
  const list = h('div', { class: 'command-choices-list', role: 'listbox', id, 'aria-label': texts.choices });
  const note = h('div', { class: 'command-choices-note' });
  const el = h('div', { class: 'command-choices', hidden: true }, list, note);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', id);
  input.setAttribute('aria-expanded', 'false');

  /** The answer that is shown: the field's text it is for, the part a choice takes the place of, the choices. */
  let shown = null;
  let marked = 0;
  /** True while Tab goes through the choices: the next Tab takes the one after the marked. */
  let stepping = false;
  let asked = 0;
  let timer = null;
  let closed = false;

  function show(open) {
    const wasOpen = !el.hidden;
    el.hidden = !open;
    input.setAttribute('aria-expanded', String(open && Boolean(shown?.choices.length)));
    if (!open || !shown?.choices.length) input.removeAttribute('aria-activedescendant');
    // An open list changes its height with its choices.
    if (open || wasOpen) resized();
  }

  function mark(index) {
    marked = index;
    const options = list.children;
    for (let i = 0; i < options.length; i++) {
      const on = i === index;
      options[i].setAttribute('aria-selected', String(on));
      if (on) {
        options[i].scrollIntoView({ block: 'nearest' });
        input.setAttribute('aria-activedescendant', options[i].id);
      }
    }
  }

  function take(index) {
    const choice = shown.choices[index];
    input.value = withChoice(shown.value, shown.start, shown.end, choice[0]);
    const caret = shown.start + choice[0].length;
    input.setSelectionRange(caret, caret);
    mark(index);
  }

  function draw(answer, value, lead) {
    const choices = answer.choices ?? [];
    const hints = answer.hints ?? [];
    shown = { value, start: lead + answer.start, end: lead + answer.end, choices };
    stepping = false;
    fill(list, choices.map((choice, index) => h('div', {
      class: 'command-choice',
      role: 'option',
      id: `${id}-${index}`,
      'aria-selected': 'false',
      // The field keeps the keyboard: a press on a choice takes it without moving the focus.
      onmousedown: (e) => {
        e.preventDefault();
        take(index);
        stepping = true;
      },
    },
    h('span', { class: 'command-choice-text' }, choice[0]),
    choice[1] ? h('span', { class: 'command-choice-note' }, choice[1]) : null)));
    list.hidden = choices.length === 0;
    if (choices.length) {
      fill(note, answer.total > choices.length ? texts.choicesShown(choices.length, answer.total) : null);
      note.className = 'command-choices-note';
      note.hidden = answer.total <= choices.length;
      mark(0);
    } else if (answer.fault) {
      fill(note, answer.fault);
      note.className = 'command-choices-note bad';
      note.hidden = false;
    } else if (hints.length) {
      fill(note, hints.map((hint) => h('span', { class: 'command-hint' }, hint)));
      note.className = 'command-choices-note';
      note.hidden = false;
    } else {
      note.hidden = true;
    }
    show(choices.length > 0 || !note.hidden);
  }

  async function request() {
    const value = input.value;
    const { text, lead } = typedCommand(value);
    const mine = ++asked;
    let answer;
    try {
      answer = await ask(text);
    } catch {
      return;
    }
    // Typed on, sent or closed in the meantime: the answer is for another text.
    if (mine !== asked || closed || input.value !== value) return;
    if (answer.state === 'none') {
      close();
      unknown();
    } else if (answer.state === 'ok') {
      draw(answer, value, lead);
    }
  }

  function hide() {
    clearTimeout(timer);
    asked++;
    shown = null;
    stepping = false;
    show(false);
  }

  function close() {
    closed = true;
    hide();
  }

  return {
    el,
    /** The text changed by typing: the game is asked once the typing rests. */
    typed() {
      closed = false;
      clearTimeout(timer);
      if (typedCommand(input.value).text === '') {
        hide();
        return;
      }
      stepping = false;
      timer = setTimeout(request, REST_MS);
    },
    key(e) {
      if (!shown || el.hidden || e.altKey || e.ctrlKey || e.metaKey) return false;
      const count = shown.choices.length;
      if (e.key === 'Escape') {
        close();
        return true;
      }
      if (count === 0) return false;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        mark(step(marked, e.key === 'ArrowDown' ? 1 : -1, count));
        stepping = false;
        return true;
      }
      if (e.key === 'Tab') {
        take(stepping ? step(marked, e.shiftKey ? -1 : 1, count) : marked);
        stepping = true;
        return true;
      }
      return false;
    },
    /** No choices until the text is typed on: after a sent command, an earlier command, or Escape. */
    close,
  };
}
