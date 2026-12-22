// The roster: every mentor in a row, by full name.
import { h } from '../tree.js';
import { words } from '../words.js';
import { levelMark, picture, problem } from './parts.js';

function status(row) {
  return h('td', { class: 'st' },
    row.phones === 0 ? h('span', { class: 'chip' }, row.status) : h('div', {}, row.status),
    row.under && h('div', { class: 'dim' }, row.under));
}

function level(mentor, where) {
  return mentor.levelName && h('span', { class: `lv ${where}` }, levelMark(mentor.level), mentor.levelName);
}

// Invite says which mentor it is for by pointing at the name's link: a name is only ever text.
// The level is there twice: in its own column, and under the name for a screen too narrow for
// that column. The styles show one of the two, never both. The name's cell is the row's header,
// so a screen reader moving down a column says whose row it is in.
function row(mentor, on) {
  const name = `name-${mentor.id}`;
  const invite = `invite-${mentor.id}`;
  return h('tr', {},
    h('th', { class: 'who', scope: 'row' },
      h('div', { class: 'person' },
        picture(mentor.picture, 'small'),
        h('div', {},
          h('a', { class: 'name', id: name, href: `#/mentors/${mentor.id}` }, mentor.fullName),
          level(mentor, 'under')))),
    h('td', { class: 'short' }, mentor.shortName),
    h('td', { class: 'level' }, level(mentor, 'beside')),
    h('td', { class: 'num' }, mentor.phone),
    status(mentor),
    h('td', { class: 'act' },
      h('button', { type: 'button', class: 'btn out', id: invite, 'aria-labelledby': `${invite} ${name}`, on: { click: () => on.invite(mentor.id) } }, words.roster.invite)));
}

// `notice` is said once above the list: what became of the page that was open before.
export function page({ rows, count, notice = '' }, on) {
  const columns = words.roster.columns;
  return h('div', { class: 'page' },
    h('div', { class: 'top' },
      h('h1', { id: 'roster-title' }, words.roster.title),
      h('a', { class: 'btn', href: '#/mentors/new' }, words.roster.add)),
    problem(notice),
    h('p', { class: 'sub' }, count),
    rows.length > 0 && h('table', { class: 'roster', 'aria-labelledby': 'roster-title' },
      h('thead', {}, h('tr', {},
        h('th', { scope: 'col' }, columns.name),
        h('th', { class: 'short', scope: 'col' }, columns.shortName),
        h('th', { class: 'level', scope: 'col' }, columns.level),
        h('th', { class: 'num', scope: 'col' }, columns.phone),
        h('th', { scope: 'col' }, columns.phones),
        // Nothing stands over the Invite buttons. A screen reader is told what the column is.
        h('th', { class: 'act', scope: 'col', 'aria-label': words.roster.invite }))),
      h('tbody', {}, rows.map((mentor) => row(mentor, on)))));
}
