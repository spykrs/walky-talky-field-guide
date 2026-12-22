// A screen is a tree of plain values: { tag, props, children }, a child being a tree or text.
// The screens build trees and never touch the page, so every screen is tested without a browser;
// dom.js alone turns a tree into elements, and there a child that is text is always written as
// text. Nothing a person typed or the server sent is ever read as markup.

// The props a tree can carry, and no others. `part` names a place app.js can draw again by
// itself; `focus` marks where the cursor goes as a page opens; `on` holds handlers (a field's is
// handed its value, a form's its fields by name).
export const propNames = [
  'class', 'id', 'href', 'src', 'alt', 'for', 'type', 'name', 'value', 'disabled', 'maxlength',
  'autocomplete', 'inputmode', 'selected', 'role', 'scope', 'part', 'focus', 'on',
];

const aria = /^aria-[a-z]+$/;

function isTree(value) {
  return typeof value === 'object' && value !== null && typeof value.tag === 'string' && Array.isArray(value.children);
}

function flat(children, into = []) {
  for (const child of children) {
    if (child === null || child === undefined || child === false || child === '') continue;
    if (Array.isArray(child)) flat(child, into);
    else if (typeof child === 'string') into.push(child);
    else if (typeof child === 'number') into.push(String(child));
    else if (isTree(child)) into.push(child);
    else throw new TypeError('a tree holds trees and text');
  }
  return into;
}

// h('a', { href: '#/mentors' }, 'Mentors'). A child that is null, false or empty is left out,
// and so is a prop that is null, false or undefined, so a screen can write `shown && h(…)`.
export function h(tag, props, ...children) {
  const kept = {};
  for (const [name, value] of Object.entries(props ?? {})) {
    if (!propNames.includes(name) && !aria.test(name)) throw new TypeError(`a tree has no prop "${name}"`);
    if (value === null || value === undefined || value === false) continue;
    if (name === 'on') {
      if (typeof value !== 'object' || Object.values(value).some((handler) => handler !== undefined && typeof handler !== 'function')) {
        throw new TypeError('"on" holds functions');
      }
      kept.on = Object.fromEntries(Object.entries(value).filter(([, handler]) => handler !== undefined));
    } else {
      kept[name] = typeof value === 'number' ? String(value) : value;
    }
  }
  return { tag, props: kept, children: flat(children) };
}
