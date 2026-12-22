// Who may change the field guide: the admins, and adding one by their sign-in's email.
import { h } from '../tree.js';
import { words } from '../words.js';
import { problem, textField } from './parts.js';

const said = words.admins;

function row(admin, on) {
  return h('li', { class: 'admin' },
    h('div', {},
      h('span', { class: 'email' }, admin.email),
      admin.isMe && h('span', { class: 'chip' }, said.you),
      admin.added && h('div', { class: 'dim' }, admin.added)),
    h('button', { type: 'button', class: 'btn out', on: { click: () => on.remove(admin.id) } }, said.remove));
}

// The two parts are drawn again apart, so removing an admin never draws over an email being
// typed for the next one. `error` is why an admin wasn't removed, `addError` why one wasn't added.
export function list({ admins, error = '' }, on) {
  return h('section', { class: 'card', part: 'admins-list' },
    h('ul', { class: 'admins' }, admins.map((admin) => row(admin, on))),
    problem(error));
}

export function adding({ addError = '', email = '' }, on) {
  return h('section', { class: 'card', part: 'admins-add' },
    h('h2', {}, said.addTitle),
    h('p', { class: 'note' }, said.addBody),
    h('form', { on: { submit: on.add } },
      textField({ id: 'admin-email', label: said.email, name: 'email', type: 'email', value: email, maxlength: 320 }),
      problem(addError),
      h('button', { type: 'submit', class: 'btn' }, said.add)));
}

export function page({ admins, error = '', addError = '', email = '' }, on) {
  return h('div', { class: 'page narrow' },
    h('h1', {}, said.title),
    list({ admins, error }, on),
    adding({ addError, email }, on));
}
