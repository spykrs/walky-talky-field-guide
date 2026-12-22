// The pieces more than one screen is made of.
import { h } from '../tree.js';
import { words } from '../words.js';

// A level's mark, drawn once in index.html and used here by its name. The level's name always
// stands beside it, so the mark itself says nothing to a screen reader. A level the site doesn't
// know has no mark.
export function levelMark(level) {
  if (typeof level !== 'string' || !Object.hasOwn(words.levels, level)) return null;
  return h('svg', { class: 'mark', 'aria-hidden': 'true' }, h('use', { href: `#level-${level}` }));
}

// A mentor's photo in a circle, or their initials. The name is always beside it.
export function picture(picture, size) {
  if (picture.src) return h('span', { class: `pic ${size}` }, h('img', { src: picture.src, alt: '' }));
  return h('span', { class: `pic initials ${size}`, 'aria-hidden': 'true' }, picture.initials);
}

// A field with its label above it. `note` is the place beside it for "Saved" or a refusal, and
// `focus` puts the cursor in it as its page opens.
export function textField({ id, label, name, value, type = 'text', maxlength, autocomplete = 'off', inputmode, onChange, note, part, focus }) {
  return h('div', { class: 'field', part },
    h('label', { for: id }, label),
    h('input', { id, name, type, value, maxlength, autocomplete, inputmode, focus, on: onChange && { change: onChange } }),
    note);
}

// The Level menu, in the apps' order: None, the four levels, then Founding Mentor apart from
// them. A saved level the site doesn't know yet is one more choice, picked, so it's seen and
// saving another field can't lose it.
export function levelField({ id, value, onChange, note, part }) {
  const picked = typeof value === 'string' ? value : '';
  const choice = (level, name) => h('option', { value: level, selected: level === picked }, name);
  const known = (level) => choice(level, words.levels[level]);
  const unknown = picked !== '' && !Object.hasOwn(words.levels, picked);
  return h('div', { class: 'field', part },
    h('label', { for: id }, words.mentor.level),
    h('select', { id, name: 'level', on: onChange && { change: onChange } },
      choice('', words.noLevel), h('hr'),
      known('trainee'), known('mentor'), known('senior'), known('partner'), h('hr'),
      known('founding'),
      unknown && h('hr'), unknown && choice(picked, picked)),
    note);
}

// A refusal that comes with the screen it is on.
export function problem(text) {
  return text ? h('p', { class: 'note bad', role: 'alert' }, text) : null;
}
