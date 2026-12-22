// What happens when: signing in, which page an address opens, saving a field as it's left, the
// question before anything is deleted, and what is said when something couldn't be done.
//
// A page is drawn once, when it opens. After that only its parts are drawn again, and a field
// only when its own save was refused: what someone is typing is never drawn over. Whatever the
// server last said is what the page shows, so nothing reads as saved that isn't.
import { adminRows, count, isID, mentorFacts, rows } from './roster.js';
import { words } from './words.js';
import * as frame from './screens/frame.js';
import * as signin from './screens/signin.js';
import * as roster from './screens/mentors.js';
import * as mentor from './screens/mentor.js';
import * as admins from './screens/admins.js';

// Two of the server's sentences mean more than their words: the page they were said on is over.
const mentorGone = 'That mentor is gone.';
const notAnAdmin = 'Only an admin can do this.';

const nothing = { mentors: [], devices: [], invites: [] };

// '#/mentors', '#/mentors/new', '#/mentors/<id>', '#/mentors/<id>/invite' and '#/admins'.
// Anything else is no page.
function parse(hash) {
  const [mark, section, id, more, ...rest] = String(hash).split('/');
  if (mark !== '#' || rest.length > 0) return null;
  if (section === 'admins') return id === undefined ? { name: 'admins' } : null;
  if (section !== 'mentors') return null;
  if (id === undefined) return { name: 'mentors' };
  if (id === 'new') return more === undefined ? { name: 'new' } : null;
  if (!isID(id)) return null;
  if (more === undefined) return { name: 'mentor', id: id.toLowerCase() };
  return more === 'invite' ? { name: 'invite', id: id.toLowerCase() } : null;
}

// One at a time: a second press while the first is on its way does nothing.
function once(action) {
  let going = false;
  return async (...given) => {
    if (going) return;
    going = true;
    try {
      await action(...given);
    } finally {
      going = false;
    }
  };
}

// Why something wasn't saved, in the site's words; the server's own sentence when it gave one.
function whyNotSaved(error) {
  if (error.kind === 'says') return error.says;
  return error.kind === 'offline' ? words.refused.saveOffline : words.refused.save;
}

function whyNotSignedIn(error) {
  const said = { credentials: words.refused.credentials, code: words.refused.code, wait: words.refused.wait, off: words.refused.off, offline: words.refused.offline };
  return said[error.kind] ?? words.refused.signIn;
}

// A refusal has a kind. Anything else is a mistake in the site itself, and is not kept quiet.
function mustBeRefusal(error) {
  if (!error?.kind) throw error;
}

export function createApp({ session, guide, page, clock }) {
  // Where signing in stands: 'out', 'code', 'setUp', 'notAdmin' or 'in'. Nothing, until the first
  // screen shows: a tab opened on a session that has ended still has its sign-in screen to draw.
  let step = null;
  // Counts every screen put up. What comes back for a screen that was left is not drawn.
  let visit = 0;
  // The three lists, as the server last gave them.
  let data = nothing;
  // Said once, above the next roster: what became of the page that was open.
  let notice = '';
  let asking = false;
  // The picture and key of an authenticator being set up, kept so a wrong code shows them again.
  let settingUp = null;
  // Whether the header says the next page is being read.
  let reading = false;

  // Changes on their way to the server, one at a time and in the order they were made: an answer
  // never overtakes the change made before it, and the page opened next reads what they left.
  let saves = Promise.resolve();

  const still = (mine) => mine === visit;

  function inTurn(change) {
    const turn = saves.then(change);
    saves = turn.catch(() => {});
    return turn;
  }

  function closeQuestion() {
    if (!asking) return;
    asking = false;
    page.draw('question', null);
  }

  // Asked before anything is deleted or removed. The question closes before the answer is acted on.
  function ask(question, then) {
    asking = true;
    page.draw('question', frame.question(question, {
      cancel: closeQuestion,
      confirm: once(async () => {
        closeQuestion();
        await then();
      }),
    }));
  }

  // --- Signing in ---

  function showSignIn(name, facts = {}) {
    step = name;
    visit += 1;
    notice = '';
    closeQuestion();
    reading = false;
    page.draw('frame', null);
    const on = { signIn: once(signIn), giveCode: once(giveCode), retry: once(checkAdmin), signOut };
    const screen = { out: signin.password, code: signin.code, setUp: signin.setUp, notAdmin: signin.notAdmin }[name];
    page.draw('main', screen(facts, on));
  }

  // A page that couldn't be read: why, and Try Again.
  function cantOpen(error, retry) {
    if (error?.kind === 'signedOut') return signedOut();
    mustBeRefusal(error);
    visit += 1;
    closeQuestion();
    arrived();
    const text = error.kind === 'offline' ? words.refused.offline : words.refused.load;
    return page.draw('main', frame.failed({ text }, { retry: once(retry) }));
  }

  async function enter(where) {
    if (where === 'out') return showSignIn('out');
    if (where === 'code') return showSignIn('code');
    if (where === 'setUp') {
      try {
        settingUp = await session.setUp();
      } catch (error) {
        return cantOpen(error, () => enter('setUp'));
      }
      // One is set up after all (see session.setUp): its code is asked for.
      if (!settingUp) return showSignIn('code');
      return showSignIn('setUp', settingUp);
    }
    return checkAdmin();
  }

  // Signed in with a code. Whether that sign-in is an admin is the server's to say.
  async function checkAdmin() {
    let isAdmin;
    try {
      isAdmin = await guide.isAdmin();
    } catch (error) {
      return cantOpen(error, checkAdmin);
    }
    if (!isAdmin) return showSignIn('notAdmin', { email: session.email() ?? '' });
    step = 'in';
    // The step of signing in goes before the header comes: the two never stand together.
    page.draw('main', frame.loading());
    return show();
  }

  async function signIn({ email = '', password = '' }) {
    const typed = String(email).trim();
    // Nothing to check: no request is spent on it.
    if (typed === '' || password === '') return showSignIn('out', { error: words.refused.credentials, email: typed });
    let where;
    try {
      where = await session.signIn(typed, password);
    } catch (error) {
      mustBeRefusal(error);
      return showSignIn('out', { error: whyNotSignedIn(error), email: typed });
    }
    return enter(where);
  }

  async function giveCode({ code = '' }) {
    const again = (error) => showSignIn(step, { ...(step === 'setUp' ? settingUp : {}), error });
    const digits = String(code).replace(/\s+/g, '');
    // What can't be a code is never sent: each try counts against the sign-in.
    if (!/^\d{6}$/.test(digits)) return again(words.refused.code);
    let where;
    try {
      where = await session.giveCode(digits);
    } catch (error) {
      if (error?.kind === 'signedOut') return signedOut();
      mustBeRefusal(error);
      return again(whyNotSignedIn(error));
    }
    if (where !== 'in') return again(words.refused.code);
    settingUp = null;
    return checkAdmin();
  }

  // Asked for: the sign-in screen at once, and the server is told after.
  async function signOut() {
    data = nothing;
    settingUp = null;
    showSignIn('out');
    await session.signOut();
  }

  // Not asked for: the session ended. The address stays, so signing in again opens the same page.
  async function signedOut() {
    if (step === 'out') return;
    data = nothing;
    settingUp = null;
    showSignIn('out', { error: words.refused.signedOut });
    await session.signOut();
  }

  // What ends a page whatever was being done on it. True when it did, once what follows shows.
  async function ends(error, mine) {
    if (error?.kind === 'signedOut') {
      await signedOut();
      return true;
    }
    mustBeRefusal(error);
    if (error.says === notAnAdmin) {
      if (still(mine)) await checkAdmin();
      return true;
    }
    if (error.kind === 'gone' || error.says === mentorGone) {
      if (still(mine)) await gone();
      return true;
    }
    return false;
  }

  // --- Pages ---

  function takeNotice() {
    const said = notice;
    notice = '';
    return said;
  }

  // `busy` while the page it stands over is still being read.
  function drawHeader(current, busy) {
    reading = busy;
    page.draw('frame', frame.header({ email: session.email() ?? '', current, busy }, { signOut }));
  }

  // The page was read, or couldn't be: the header no longer says it is on its way.
  function arrived() {
    if (!reading) return;
    reading = false;
    page.draw('busy', frame.busy(false));
  }

  // A page as it opens. The page before it stays until this one is read, so a question asked
  // on that page meanwhile goes with it.
  function drawPage(tree) {
    closeQuestion();
    arrived();
    page.draw('main', tree);
  }

  // The mentor whose page was open was deleted: the roster, saying so.
  function gone({ fresh = false } = {}) {
    notice = words.refused.deleted;
    page.setHash('#/mentors', { replace: true });
    if (!fresh) return show();
    return showRoster();
  }

  // Opens the page the address names. Every page is read from the server as it opens.
  async function show() {
    visit += 1;
    const mine = visit;
    closeQuestion();
    let route = parse(page.hash());
    if (!route) {
      page.setHash('#/mentors', { replace: true });
      route = { name: 'mentors' };
    }
    // New Mentor asks the server nothing: it is there at once.
    drawHeader(route.name === 'admins' ? 'admins' : 'mentors', route.name !== 'new');
    if (route.name === 'new') return showNew(mine);
    if (route.name === 'admins') return showAdmins(mine);

    let read;
    try {
      read = await guide.load();
      // Someone who is no admin reads nothing at all: say so, not "No mentors yet."
      if (read.mentors.length === 0 && !(await guide.isAdmin())) {
        if (still(mine)) showSignIn('notAdmin', { email: session.email() ?? '' });
        return undefined;
      }
    } catch (error) {
      if (still(mine)) cantOpen(error, show);
      return undefined;
    }
    if (!still(mine)) return undefined;
    data = read;
    if (route.name === 'mentors') return showRoster();
    return showMentor(mine, route);
  }

  function showRoster() {
    const listed = rows(data, clock);
    const on = {
      // The address makes the code, and then turns into the mentor's own.
      invite: once((id) => {
        page.setHash(`#/mentors/${id}/invite`);
        return show();
      }),
    };
    drawPage(roster.page({ rows: listed, count: count(listed), notice: takeNotice() }, on));
  }

  async function showMentor(mine, route) {
    const { id } = route;
    const facts = () => mentorFacts(id, data, clock);
    if (!facts()) return gone({ fresh: true });

    // The code just made, shown this once; which notes say something; and what was typed in a
    // field and couldn't be sent, in the order it was typed.
    const state = { code: null, copied: false, noted: new Set(), unsaved: new Map() };
    let failed = null;

    if (route.name === 'invite') {
      // The address changes before the code is made, so loading it again never makes a second.
      page.setHash(`#/mentors/${id}`, { replace: true });
      if (!facts().codeOut) {
        try {
          state.code = await guide.makeCode(id);
          // Read again for when the code ends. The code shows even if this can't be read.
          const read = await guide.load().catch((error) => (error?.kind === 'signedOut' ? Promise.reject(error) : null));
          if (read && still(mine)) data = read;
        } catch (error) {
          if (await ends(error, mine)) return undefined;
          failed = error;
        }
        if (!still(mine)) return undefined;
        if (!facts()) return gone({ fresh: true });
      }
    }

    const draw = (part, tree) => {
      if (still(mine)) page.draw(part, tree);
    };

    // The note beside a field or in a part: "Saved", or why not, and Try Again where there is
    // something to send again.
    function say(where, text, kind, retry) {
      if (text) state.noted.add(where);
      else state.noted.delete(where);
      draw(`note-${where}`, mentor.note({ field: where, text, kind, retry }));
    }

    // "Saved" stays until something else is changed. A field that couldn't be saved goes on
    // saying so until it is, or is put back: it still shows what the server doesn't have.
    function clearNotes() {
      for (const where of [...state.noted]) if (!state.unsaved.has(where)) say(where, '', '');
    }

    const on = {};

    // A field drawn again shows what the server has: whatever was typed in it is gone.
    function drawField(name, text = '', kind = '') {
      state.unsaved.delete(name);
      if (text) state.noted.add(name);
      else state.noted.delete(name);
      draw(`field-${name}`, mentor.field({ name, facts: facts(), text, kind }, on));
    }

    function drawInvite() {
      state.noted.delete('invite');
      draw('invite', mentor.invite({ facts: facts(), code: state.code, copied: state.copied }, on));
    }

    // Everything on the page that holds no field someone could be typing in.
    function drawParts(shortNameWasTheirs) {
      const now = facts();
      draw('identity', mentor.identity(now));
      state.noted.delete('phones');
      draw('phones', mentor.phones(now, on));
      drawInvite();
      drawField('photo');
      // The short name turns into a field, or stops being one, as phones leave and join.
      if (now.shortNameIsTheirs !== shortNameWasTheirs) drawField('short_name');
    }

    // Reads the lists again, so the page says what the server has. False when the page is over.
    async function readAgain() {
      try {
        const read = await guide.load();
        if (!still(mine)) return false;
        data = read;
      } catch (error) {
        if (await ends(error, mine)) return false;
        // Couldn't be read just now: the page keeps what it knows.
      }
      if (!still(mine)) return false;
      if (!facts()) {
        gone({ fresh: true });
        return false;
      }
      return true;
    }

    // Sends what a field holds. False when the page is over.
    async function send(name, typed) {
      const before = facts();
      if (!before) return false;
      let row;
      try {
        row = await guide.changeMentor(id, name, typed);
      } catch (error) {
        if (await ends(error, mine)) return false;
        // It only failed: what was typed stays, and the note says it isn't saved until it is.
        if (error.kind !== 'says') {
          state.unsaved.set(name, typed);
          // Only what is still waiting is sent again: never a field that has since been saved.
          say(name, whyNotSaved(error), 'bad', () => inTurn(() => (state.unsaved.has(name) ? save(name, state.unsaved.get(name)) : undefined)));
          return still(mine);
        }
        // The server refused, so it knows something this page doesn't: the page is read again,
        // and the field is put back as the server has it, with the server's reason.
        if (await readAgain()) drawParts(before.shortNameIsTheirs);
        if (!still(mine) || !facts()) return false;
        drawField(name, error.says, 'bad');
        return true;
      }
      state.unsaved.delete(name);
      data = { ...data, mentors: data.mentors.map((each) => (each.id === id ? { ...each, ...row } : each)) };
      const after = facts();
      if (!still(mine) || !after) return false;
      say(name, words.mentor.saved, 'ok');
      if (name === 'full_name' || name === 'level') draw('identity', mentor.identity(after));
      // What sentences call the mentor changed: the parts that name them say the new name.
      if (after.called !== before.called) {
        drawInvite();
        drawField('photo');
      }
      return true;
    }

    async function save(name, value) {
      const before = facts();
      if (!before) return;
      const typed = String(value ?? '').trim();
      const had = { full_name: before.fullName, short_name: before.shortName, level: before.level ?? '', phone: before.phone }[name];
      if (typed === had) {
        // Left as the server has it: nothing changed. If it was waiting to be sent, it no longer is.
        if (state.unsaved.delete(name)) say(name, '', '');
        return;
      }
      clearNotes();
      if (name === 'full_name' && typed === '') {
        drawField(name, words.refused.needsName, 'bad');
        return;
      }
      // What couldn't be sent before goes first, in the order it was typed.
      for (const [earlier, waiting] of [...state.unsaved]) {
        if (earlier !== name && !(await send(earlier, waiting))) return;
      }
      await send(name, typed);
    }

    on.change = (name, value) => inTurn(() => save(name, value));

    // Something done to the mentor that isn't a field: then the page is read again.
    async function act(where, doing) {
      const before = facts();
      if (!before) return;
      clearNotes();
      try {
        await doing();
      } catch (error) {
        if (await ends(error, mine)) return;
        say(where, whyNotSaved(error), 'bad');
        return;
      }
      if (await readAgain()) drawParts(before.shortNameIsTheirs);
    }

    const asks = words.questions;

    // The mentor's unused codes are gone from the server.
    const codesGone = () => {
      data = { ...data, invites: data.invites.filter((each) => each.mentor_id !== id || each.used_at !== null) };
    };

    on.makeCode = once(() => act('invite', async () => {
      state.code = null;
      state.copied = false;
      try {
        state.code = await guide.makeCode(id, codesGone);
      } catch (error) {
        // The old code may be gone with no new one made: the part says what is so now.
        drawInvite();
        throw error;
      }
    }));

    on.copy = async () => {
      if (!state.code) return;
      let copied = false;
      try {
        copied = (await page.copy(state.code)) === true;
      } catch {
        // The browser wouldn't: the code is still there to be read.
      }
      state.copied = copied;
      drawInvite();
      // Some browsers refuse the clipboard: say so, or the button looks as if it did nothing.
      if (!copied) say('invite', words.mentor.notCopied, 'bad');
    };

    on.takeBack = () => ask({ title: asks.takeBack, body: asks.takeBackBody, action: asks.takeBackAction }, () => act('invite', async () => {
      await guide.takeBackCodes(id);
      state.code = null;
      codesGone();
    }));

    on.removePhone = (deviceID) => ask({ title: asks.removePhone, body: asks.removePhoneBody(facts()?.called ?? ''), action: asks.removeAction }, () => act('phones', async () => {
      await guide.removePhone(deviceID);
      data = { ...data, devices: data.devices.filter((each) => each.id !== deviceID) };
    }));

    on.removePhoto = () => ask({ title: asks.removePhoto(facts()?.called ?? ''), body: asks.removePhotoBody, action: asks.removePhotoAction }, () => act('photo', async () => {
      await guide.removePhoto(id);
      data = { ...data, mentors: data.mentors.map((each) => (each.id === id ? { ...each, photo: null } : each)) };
    }));

    on.deleteMentor = () => ask({ title: asks.deleteMentor(facts()?.fullName ?? ''), body: asks.deleteMentorBody, action: asks.deleteAction }, async () => {
      clearNotes();
      try {
        await guide.deleteMentor(id);
      } catch (error) {
        if (await ends(error, mine)) return;
        say('mentor', whyNotSaved(error), 'bad');
        return;
      }
      if (!still(mine)) return;
      page.setHash('#/mentors', { replace: true });
      await show();
    });

    drawPage(mentor.page({ facts: facts(), code: state.code, copied: false }, on));
    if (failed) say('invite', whyNotSaved(failed), 'bad');
    return undefined;
  }

  function showNew(mine) {
    const on = {
      add: once(async (values) => {
        const again = (error) => {
          if (still(mine)) page.draw('main', mentor.newPage({ error, values }, on));
        };
        if (String(values.full_name ?? '').trim() === '') return again(words.refused.needsName);
        let row;
        try {
          row = await guide.addMentor(values);
        } catch (error) {
          if (await ends(error, mine)) return undefined;
          return again(whyNotSaved(error));
        }
        if (!still(mine)) return undefined;
        page.setHash(isID(row.id) ? `#/mentors/${row.id}` : '#/mentors');
        return show();
      }),
    };
    drawPage(mentor.newPage({}, on));
  }

  async function showAdmins(mine) {
    const state = { list: [], error: '', addError: '', email: '' };
    const me = session.userID();
    const on = {};
    const drawList = () => {
      if (still(mine)) page.draw('admins-list', admins.list({ admins: adminRows(state.list, me, clock), error: state.error }, on));
    };
    const drawAdding = () => {
      if (still(mine)) page.draw('admins-add', admins.adding({ addError: state.addError, email: state.email }, on));
    };

    // False when the list couldn't be read: the page keeps the list it had.
    async function read() {
      try {
        state.list = await guide.admins();
        return true;
      } catch (error) {
        if (!(await ends(error, mine))) state.error = whyNotSaved(error);
        return false;
      }
    }

    on.add = once(async ({ email = '' }) => {
      try {
        await guide.addAdmin(email);
      } catch (error) {
        if (await ends(error, mine)) return;
        state.addError = whyNotSaved(error);
        state.email = String(email);
        drawAdding();
        return;
      }
      state.addError = '';
      state.email = '';
      state.error = '';
      await read();
      drawList();
      drawAdding();
    });

    on.remove = (userID) => {
      const admin = adminRows(state.list, me, clock).find((each) => each.id === userID);
      if (!admin) return;
      const asks = words.questions;
      ask({ title: asks.removeAdmin(admin.email), body: asks.removeAdminBody, action: asks.removeAction }, async () => {
        state.error = '';
        try {
          await guide.removeAdmin(userID);
        } catch (error) {
          if (await ends(error, mine)) return;
          state.error = whyNotSaved(error);
          drawList();
          return;
        }
        // Having removed themself, this sign-in is no admin: the page closes.
        if (userID === me) {
          if (still(mine)) await checkAdmin();
          return;
        }
        await read();
        drawList();
      });
    };

    try {
      state.list = await guide.admins();
    } catch (error) {
      // Removed as an admin meanwhile: that is said, not that the page couldn't open.
      if (!(await ends(error, mine)) && still(mine)) cantOpen(error, show);
      return;
    }
    if (!still(mine)) return;
    drawPage(admins.page({ admins: adminRows(state.list, me, clock), error: '', addError: '', email: '' }, on));
  }

  return {
    // Opens the tab where it was: signed out, part way through signing in, or on its page.
    async start() {
      // A link followed, Back, or an address typed. What the page being left was still saving
      // goes first, so the page that opens reads it.
      page.onHash(() => saves.then(() => (step === 'in' ? show() : undefined)));
      session.onSignedOut(() => {
        signedOut();
      });
      const resume = async () => {
        let where;
        try {
          where = await session.resume();
        } catch (error) {
          return cantOpen(error, resume);
        }
        return enter(where);
      };
      return resume();
    },
  };
}
