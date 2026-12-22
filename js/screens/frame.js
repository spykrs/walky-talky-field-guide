// What stands around every page: the header, a question before something is deleted, and what a
// page says when it couldn't be read.
import { h } from '../tree.js';
import { words } from '../words.js';

// The place in the header that says the next page is being read: the page before it stays up
// until then, so this is all that shows a press was taken. It can be emptied alone.
export function busy(reading) {
  return h('span', { class: 'busy', part: 'busy' }, reading && words.nav.loading);
}

export function header({ email, current, busy: reading = false }, on) {
  const link = (name, href, text) => h('a', { href, class: current === name && 'cur', 'aria-current': current === name && 'page' }, text);
  return h('header', { class: 'hdr' },
    h('a', { class: 'brand', href: '#/mentors' }, words.brand),
    h('nav', { class: 'nav', 'aria-label': words.nav.label },
      link('mentors', '#/mentors', words.nav.mentors),
      link('admins', '#/admins', words.nav.admins)),
    busy(reading),
    h('span', { class: 'acct' },
      h('span', { class: 'email' }, email),
      h('button', { type: 'button', class: 'link', on: { click: on.signOut } }, words.nav.signOut)));
}

// Asked before anything is deleted or removed. Cancel comes first, so it's what Return answers.
export function question({ title, body, action }, on) {
  return h('dialog', { class: 'question', 'aria-labelledby': 'question-title', on: { cancel: on.cancel } },
    h('h2', { id: 'question-title' }, title),
    body && h('p', {}, body),
    h('div', { class: 'buttons' },
      h('button', { type: 'button', class: 'btn out', on: { click: on.cancel } }, words.questions.cancel),
      h('button', { type: 'button', class: 'btn danger', on: { click: on.confirm } }, action)));
}

// The page has no heading to take the cursor, so Try Again does: why is read out as it arrives.
export function failed({ text }, on) {
  return h('div', { class: 'page narrow' },
    h('p', { class: 'note bad', role: 'alert' }, text),
    h('button', { type: 'button', class: 'btn', focus: true, on: { click: on.retry } }, words.refused.tryAgain));
}

// While a page is being read: nothing yet, and a screen reader is told it's coming.
export function loading() {
  return h('div', { class: 'page', 'aria-busy': 'true' });
}
