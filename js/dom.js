// The one file that touches the page. It turns a screen's tree into elements and text, and into
// nothing else: text is always written as text, an address is let through only when it stays on
// this page, and a picture only when it is one. Whatever a name, a number or the server holds,
// none of it can become markup or code here.
//
// It is handed the window, so the tests can hand it a stand-in.

const svgSpace = 'http://www.w3.org/2000/svg';

// What a screen is made of. A tree that names anything else is a mistake in the site.
const tags = new Set([
  'a', 'button', 'dialog', 'div', 'form', 'h1', 'h2', 'header', 'hr', 'img', 'input', 'label', 'li',
  'nav', 'option', 'p', 'section', 'select', 'span', 'svg', 'table', 'tbody', 'td', 'th', 'thead',
  'tr', 'ul', 'use',
]);
const drawn = new Set(['svg', 'use']);

// The attributes a tree's props become. Three props never do: `on` (handlers), `part` (a place
// to draw again) and `focus` (where the cursor goes).
const attributes = new Set([
  'class', 'id', 'href', 'src', 'alt', 'for', 'type', 'name', 'value', 'maxlength', 'autocomplete',
  'inputmode', 'role', 'scope',
]);
const flags = new Set(['disabled', 'selected']);
const aria = /^aria-[a-z]+$/;

// An address on this page; a photo, as the server keeps it; and a drawing written out letter by
// letter, as the authenticator's picture is.
const staysHere = /^#[A-Za-z0-9/_-]*$/;
const photo = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const picture = /^data:image\/svg\+xml;charset=utf-8,[A-Za-z0-9%._~!*'()-]+$/;

// Whether a prop may be set on an element as an attribute.
export function allowed(tag, name, value) {
  if (!tags.has(tag)) return false;
  if (flags.has(name)) return value === true;
  if (typeof value !== 'string') return false;
  if (name === 'href') return (tag === 'a' || tag === 'use') && staysHere.test(value);
  if (name === 'src') return tag === 'img' && (photo.test(value) || picture.test(value));
  return attributes.has(name) || aria.test(name);
}

// A place a screen reader listens to, for "Saved" or why not, and what of it changes when it
// says something else.
const isHeard = (props) => typeof props['aria-live'] === 'string' || props.role === 'alert';
const heardBy = ['class', 'role', 'aria-live'];

const canTakeCursor = (tag, props) => (tag === 'button' || tag === 'input' || tag === 'select' || tag === 'a') && props.disabled !== true;

export function makePage(view) {
  const page = view.document;
  // The three places index.html has: the header, the page, and a question over both.
  const places = { frame: page.getElementById('frame'), main: page.getElementById('main'), question: page.getElementById('question') };
  // Every named part that is on the page: its element, and the place it stands in.
  const parts = new Map();
  const listeners = [];
  // The page's heading, the question that is up, and where the cursor was when it opened.
  let heading = null;
  let asked = null;
  let opener = null;

  const tell = () => {
    for (const listener of listeners) listener();
  };
  view.addEventListener('hashchange', tell);

  // Makes a tree's elements. `found` collects what the drawing has to know afterwards, and
  // `fields` the named fields of the form being built.
  function build(tree, place, found, fields = null) {
    if (typeof tree === 'string') return page.createTextNode(tree);
    const { tag, props = {}, children = [] } = tree;
    if (!tags.has(tag)) throw new TypeError(`the page makes no <${tag}>`);

    const made = drawn.has(tag) ? page.createElementNS(svgSpace, tag) : page.createElement(tag);
    for (const [name, value] of Object.entries(props)) {
      if (allowed(tag, name, value)) made.setAttribute(name, value === true ? '' : value);
    }

    const on = props.on ?? {};
    if (typeof on.click === 'function') made.addEventListener('click', () => on.click());
    // A field tells of a change once it's left, and is handed what it holds then.
    if (typeof on.change === 'function') made.addEventListener('change', () => on.change(made.value));

    let inside = fields;
    if (tag === 'form') {
      inside = [];
      const mine = inside;
      // A form is never sent anywhere by the browser: its fields go to the app, by name.
      made.addEventListener('submit', (event) => {
        event.preventDefault();
        if (typeof on.submit !== 'function') return;
        on.submit(Object.fromEntries(mine.filter(([, field]) => made.contains(field)).map(([name, field]) => [name, field.value])));
      });
    }
    if (tag === 'dialog') {
      // Escape asks the app to close the question, so the app always knows whether one is up.
      made.addEventListener('cancel', (event) => {
        event.preventDefault();
        if (typeof on.cancel === 'function') on.cancel();
      });
    }
    if (tag === 'a' && allowed(tag, 'href', props.href)) {
      // A link to the page that is already open opens it afresh. The browser says nothing then.
      made.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
        if (props.href === view.location.hash) tell();
      });
    }
    if (fields && (tag === 'input' || tag === 'select') && typeof props.name === 'string') fields.push([props.name, made]);

    if (typeof props.part === 'string') parts.set(props.part, { made, place, tag, heard: isHeard(props) });
    if (props.focus === true) found.wanted ??= made;
    if (tag === 'h1') found.heading ??= made;
    if (canTakeCursor(tag, props)) found.first ??= made;

    made.append(...children.map((child) => build(child, place, found, inside)));
    return made;
  }

  function forget(place) {
    for (const [name, part] of parts) if (part.place === place) parts.delete(name);
  }

  function closeQuestion() {
    if (!asked) return;
    const was = asked;
    asked = null;
    was.close();
    places.question.replaceChildren();
    forget('question');
    // The cursor goes back where it was, or to the page's heading when that has gone.
    const back = opener && page.contains(opener) ? opener : heading;
    opener = null;
    if (back) back.focus();
  }

  function openQuestion(tree) {
    if (tree.tag !== 'dialog') throw new TypeError('a question is a dialog');
    if (asked) asked.close();
    else opener = page.activeElement;
    forget('question');
    const made = build(tree, 'question', {});
    places.question.replaceChildren(made);
    asked = made;
    // Over everything, and nothing behind it can be reached until it's answered.
    made.showModal();
  }

  return {
    // Draws a place whole, or one named part of what is there. A part that is no longer on the
    // page is left alone: its page was closed while it was on its way.
    draw(part, tree) {
      if (part === 'question') {
        if (tree === null) closeQuestion();
        else openQuestion(tree);
        return;
      }

      if (Object.hasOwn(places, part)) {
        forget(part);
        if (part === 'main') heading = null;
        if (tree === null) {
          places[part].replaceChildren();
          return;
        }
        const found = {};
        places[part].replaceChildren(build(tree, part, found));
        if (part !== 'main') return;
        // A page that opens takes the cursor: the field it names, or else its heading, so a
        // screen reader says where it is.
        heading = found.heading ?? null;
        if (found.wanted) {
          found.wanted.focus();
        } else if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus();
        }
        return;
      }

      const old = parts.get(part);
      if (!old || !page.contains(old.made)) return;
      // The cursor stays where it is, unless it was in what is drawn over: then it goes into
      // the new part.
      const held = old.made.contains(page.activeElement);
      const found = {};

      // A place that is listened to stays, and only what it says is written again. A screen
      // reader reads out what changes in an element it knows; one that arrives already saying
      // "Saved" would go unheard.
      if (old.heard && typeof tree === 'object' && tree.tag === old.tag && isHeard(tree.props)) {
        const inside = tree.children.map((child) => build(child, old.place, found));
        for (const name of heardBy) {
          if (allowed(tree.tag, name, tree.props[name])) old.made.setAttribute(name, tree.props[name]);
          else old.made.removeAttribute(name);
        }
        old.made.replaceChildren(...inside);
        if (!held) return;
        // The cursor was on Try Again, which may have gone: it stays with the place, not nowhere.
        if (!found.first) old.made.setAttribute('tabindex', '-1');
        (found.first ?? old.made).focus();
        return;
      }

      const made = build(tree, old.place, found);
      // The page's heading was in what is drawn over: the one on the page now is the new one.
      const hadHeading = heading !== null && old.made.contains(heading);
      old.made.replaceWith(made);
      if (hadHeading) heading = found.heading ?? null;
      if (!held) return;
      // With nothing in the new part that can take the cursor (the last phone was removed), its
      // heading does, or the part itself: the cursor is never left nowhere, and a screen reader
      // reads what stands there now.
      const to = found.first ?? found.heading ?? made;
      if (to !== found.first) to.setAttribute('tabindex', '-1');
      to.focus();
    },

    async copy(text) {
      try {
        await view.navigator.clipboard.writeText(text);
        return true;
      } catch {
        return false;
      }
    },

    hash: () => view.location.hash,

    // The app moving the address itself. The listeners aren't told: the app knows.
    setHash(to, { replace = false } = {}) {
      if (typeof to !== 'string' || !staysHere.test(to)) return;
      if (replace) view.history.replaceState(null, '', to);
      else view.history.pushState(null, '', to);
    },

    // A link followed, Back, or an address typed.
    onHash(listener) {
      listeners.push(listener);
    },
  };
}
