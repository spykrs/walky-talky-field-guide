// Signing in: the password, then the authenticator's code (set up the first time), and what a
// sign-in that isn't an admin is told.
import { h } from '../tree.js';
import { words } from '../words.js';
import { problem, textField } from './parts.js';

function step(title, ...children) {
  return h('div', { class: 'signin' }, h('section', { class: 'card' }, h('h1', {}, title), children));
}

function leave(on) {
  return h('button', { type: 'button', class: 'link', on: { click: on.signOut } }, words.signIn.signOut);
}

// The email is put back after a refusal. The password never is, and the cursor waits in it.
export function password({ error = '', email = '' }, on) {
  return step(words.signIn.title,
    h('form', { on: { submit: on.signIn } },
      problem(error),
      textField({ id: 'signin-email', label: words.signIn.email, name: 'email', type: 'email', value: email, autocomplete: 'username', maxlength: 320, focus: email === '' }),
      textField({ id: 'signin-password', label: words.signIn.password, name: 'password', type: 'password', autocomplete: 'current-password', focus: email !== '' }),
      h('button', { type: 'submit', class: 'btn' }, words.signIn.signIn)));
}

function codeForm(error, on) {
  return h('form', { on: { submit: on.giveCode } },
    problem(error),
    textField({ id: 'signin-code', label: words.signIn.code, name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 12, focus: true }),
    h('button', { type: 'submit', class: 'btn' }, words.signIn.next));
}

export function code({ error = '' }, on) {
  return step(words.signIn.codeTitle,
    h('p', { class: 'note' }, words.signIn.codeBody),
    codeForm(error, on),
    leave(on));
}

export function setUp({ qr, secret, error = '' }, on) {
  return step(words.signIn.setUpTitle,
    h('p', { class: 'note' }, words.signIn.setUpBody),
    h('img', { class: 'qr', src: qr, alt: words.signIn.qrAlt }),
    h('p', { class: 'note' }, words.signIn.cantScan),
    h('p', { class: 'key' }, secret),
    codeForm(error, on),
    leave(on));
}

export function notAdmin({ email = '', error = '' }, on) {
  return step(words.signIn.notAdminTitle,
    email && h('p', { class: 'who' }, email),
    h('p', { class: 'note' }, words.signIn.notAdminBody),
    problem(error),
    h('div', { class: 'buttons' },
      h('button', { type: 'button', class: 'btn', on: { click: on.retry } }, words.signIn.tryAgain),
      leave(on)));
}
