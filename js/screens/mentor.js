// One mentor's page, and the page a new mentor is added on.
//
// The page is made of parts app.js can draw again by name, so a save that comes back never
// disturbs a field someone is typing in: `identity` (the picture, name and level on top),
// `field-<name>` and inside it `note-<name>`, `phones` and `invite`.
import { h } from '../tree.js';
import { words } from '../words.js';
import { levelField, levelMark, picture, problem, textField } from './parts.js';

const said = words.mentor;

const textFields = {
  full_name: { label: said.fullName, maxlength: 200, value: (facts) => facts.fullName },
  short_name: { label: said.shortName, maxlength: 100, value: (facts) => facts.shortName },
  phone: { label: said.phone, maxlength: 50, type: 'tel', value: (facts) => facts.phone },
};

// The place beside a field for "Saved" or why it wasn't. It's there, empty, from the start, and
// what it says later is written into that same element (dom.js keeps it): a screen reader reads
// out what changes in a place it is listening to. One that `arrives` with its field, already
// saying why the field was put back, is an alert instead, which is read out as it arrives.
// `retry` is Try Again, for what was typed and couldn't be sent.
export function note({ field: name, text = '', kind = '', retry = null, arrives = false }) {
  const heard = arrives && text ? { role: 'alert' } : { 'aria-live': 'polite' };
  return h('span', { class: kind ? `note ${kind}` : 'note', part: `note-${name}`, ...heard },
    text,
    // A space, so the two stand apart on one line and the button isn't set in when it wraps.
    retry && [' ', h('button', { type: 'button', class: 'link', on: { click: retry } }, words.refused.tryAgain)]);
}

export function identity(facts) {
  return h('div', { class: 'idrow', part: 'identity' },
    picture(facts.picture, 'large'),
    h('div', {},
      h('h1', {}, facts.fullName),
      facts.levelName && h('p', { class: 'lv big' }, levelMark(facts.level), facts.levelName)));
}

// One field of Details, with what it says beside it. Drawn again alone when the server's value
// has to be put back.
export function field({ name, facts, text = '', kind = '' }, on) {
  const beside = note({ field: name, text, kind, arrives: true });
  const part = `field-${name}`;
  const id = `mentor-${name}`;
  const onChange = (value) => on.change(name, value);

  if (name === 'level') return levelField({ id, value: facts.level, onChange, note: beside, part });

  if (name === 'photo') {
    return h('div', { class: 'field', part },
      h('span', { class: 'label' }, said.photo),
      h('span', { class: 'note' }, facts.hasPhoto ? said.photoTheirs(facts.called) : said.noPhoto(facts.called)),
      facts.hasPhoto && h('button', { type: 'button', class: 'link', on: { click: on.removePhoto } }, said.removePhoto),
      beside);
  }

  // A short name the mentor's phone sent is theirs: shown, with where it comes from, and no field.
  if (name === 'short_name' && facts.shortNameIsTheirs) {
    return h('div', { class: 'field', part },
      h('span', { class: 'label' }, said.shortName),
      h('span', { class: 'fixed' }, facts.shortName),
      h('span', { class: 'note' }, said.shortNameTheirs(facts.called)),
      beside);
  }

  const { label, maxlength, type, value } = textFields[name];
  return textField({ id, label, name, type, maxlength, value: value(facts), onChange, note: beside, part });
}

export function details(facts, on) {
  return h('section', { class: 'card', part: 'details' },
    h('h2', {}, said.details),
    ['full_name', 'short_name', 'level', 'phone', 'photo'].map((name) => field({ name, facts }, on)));
}

export function phones(facts, on) {
  return h('section', { class: 'card', part: 'phones' },
    h('h2', {}, said.phones),
    facts.devices.length === 0 && h('p', { class: 'note' }, said.noPhones),
    facts.devices.map((device) => h('div', { class: 'phone' },
      h('div', {},
        h('div', {}, device.joined),
        device.updated && h('div', { class: 'dim' }, device.updated)),
      h('button', { type: 'button', class: 'btn out', on: { click: () => on.removePhone(device.id) } }, said.remove))),
    note({ field: 'phones' }));
}

// Three states: a code just made, shown this once; a code that is out; and neither.
export function invite({ facts, code, copied }, on) {
  let inside;
  if (code) {
    inside = [
      h('div', { class: 'code' },
        h('div', { class: 'digits' }, code),
        h('button', { type: 'button', class: 'btn', on: { click: on.copy } }, copied ? said.copied : said.copy)),
      h('p', { class: 'note' }, said.shownOnce(facts.codeOut?.until ?? null, facts.called)),
    ];
  } else if (facts.codeOut) {
    inside = [
      h('p', {}, said.codeOut(facts.codeOut.until)),
      h('div', { class: 'buttons' },
        h('button', { type: 'button', class: 'btn', on: { click: on.makeCode } }, said.newCode),
        h('button', { type: 'button', class: 'btn out', on: { click: on.takeBack } }, said.takeBack)),
    ];
  } else {
    inside = h('button', { type: 'button', class: 'btn', on: { click: on.makeCode } }, said.invite);
  }
  return h('section', { class: 'card', part: 'invite' }, h('h2', {}, said.invite), inside, note({ field: 'invite' }));
}

export function page({ facts, code, copied }, on) {
  return h('div', { class: 'page narrow' },
    h('a', { class: 'back', href: '#/mentors' }, said.back),
    identity(facts),
    h('div', { class: 'cols' },
      details(facts, on),
      h('div', { class: 'stack' }, phones(facts, on), invite({ facts, code, copied }, on))),
    h('div', { class: 'end' },
      h('button', { type: 'button', class: 'link danger', on: { click: on.deleteMentor } }, said.deleteMentor),
      note({ field: 'mentor' })));
}

// What was typed is put back when the mentor couldn't be added.
export function newPage({ error = '', values = {} }, on) {
  const typed = (name) => (typeof values[name] === 'string' ? values[name] : '');
  return h('div', { class: 'page narrow' },
    h('a', { class: 'back', href: '#/mentors' }, said.back),
    h('h1', {}, said.newTitle),
    h('section', { class: 'card' },
      h('form', { on: { submit: on.add } },
        problem(error),
        textField({ id: 'new-full_name', label: said.fullName, name: 'full_name', maxlength: 200, value: typed('full_name'), focus: true }),
        textField({ id: 'new-short_name', label: said.shortName, name: 'short_name', maxlength: 100, value: typed('short_name') }),
        levelField({ id: 'new-level', value: typed('level') }),
        textField({ id: 'new-phone', label: said.phone, name: 'phone', type: 'tel', maxlength: 50, value: typed('phone') }),
        h('div', { class: 'buttons' },
          h('a', { class: 'btn out', href: '#/mentors' }, said.cancel),
          h('button', { type: 'submit', class: 'btn' }, said.add)))));
}
