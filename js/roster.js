// What the roster and a mentor's page say about each mentor, worked out from the three lists the
// server gave. Pure: the same lists and the same clock give the same words, so all of it is
// tested without a page.
//
// A clock is { now, zone, locale }: `now` gives milliseconds, `zone` is the browser's time zone,
// and `locale` only decides how a time of day is written (9:41 AM, or 09:41).
import { words } from './words.js';

const idShape = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// A photo comes as text. It is shown as an image only when it is base64 and nothing else, and no
// longer than the server keeps: anything else could be an address or markup. The page checks the
// same shape again before it shows one (dom.js); what isn't a photo here gets initials.
const base64 = /^[A-Za-z0-9+/]+={0,2}$/;
const longestPhoto = 24000;
const collator = new Intl.Collator('en', { sensitivity: 'base' });
const dayLength = 86400000;

export function isID(text) {
  return typeof text === 'string' && idShape.test(text);
}

export function photoSource(photo) {
  if (typeof photo !== 'string' || photo.length > longestPhoto || !base64.test(photo)) return null;
  return `data:image/jpeg;base64,${photo}`;
}

export function initials(fullName) {
  const parts = String(fullName ?? '').trim().split(/\s+/).filter(Boolean);
  const first = (word) => [...word][0].toLocaleUpperCase('en');
  if (parts.length === 0) return '';
  return parts.length === 1 ? first(parts[0]) : first(parts[0]) + first(parts.at(-1));
}

// The app's name for a level. A level the site doesn't know yet (the server may gain one) is
// shown as it's written, so it isn't hidden or lost.
export function levelName(level) {
  if (typeof level !== 'string') return '';
  return Object.hasOwn(words.levels, level) ? words.levels[level] : level;
}

function text(value) {
  return typeof value === 'string' ? value : '';
}

function moment(value) {
  const at = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isNaN(at) ? null : at;
}

// The calendar day a moment falls on in the browser's zone, as a count of days.
function dayOf(at, zone) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(at);
  const part = (type) => Number(parts.find((each) => each.type === type).value);
  return { year: part('year'), count: Date.UTC(part('year'), part('month') - 1, part('day')) / dayLength };
}

// "2 December", or "2 Dec" in the roster; with the year when it isn't this one. Always written
// this one way, in English, whatever the browser's language.
function date(at, clock, month) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: clock.zone, day: 'numeric', month, year: 'numeric' }).formatToParts(at);
  const part = (type) => parts.find((each) => each.type === type).value;
  const sameYear = Number(part('year')) === dayOf(clock.now(), clock.zone).year;
  return `${part('day')} ${part('month')}${sameYear ? '' : ` ${part('year')}`}`;
}

// A day that has been: "today", "yesterday", or its date.
function pastDay(at, clock, month) {
  const ago = dayOf(clock.now(), clock.zone).count - dayOf(at, clock.zone).count;
  if (ago === 0) return words.days.today;
  if (ago === 1) return words.days.yesterday;
  return date(at, clock, month);
}

// "9:41", or "9:41 AM" where the browser's clock has twelve hours. Only that choice is the
// browser's: the digits and AM are written as the rest of the page is, whatever the browser's
// language writes. Put together from its parts, so every browser writes it the same way: some
// write 09:41, some put a narrow space before AM.
function timeOfDay(at, clock) {
  const twelve = new Intl.DateTimeFormat(clock.locale, { hour: 'numeric' }).resolvedOptions().hour12 === true;
  const parts = new Intl.DateTimeFormat('en', { timeZone: clock.zone, hour: 'numeric', minute: '2-digit', hourCycle: twelve ? 'h12' : 'h23' }).formatToParts(at);
  const part = (type) => parts.find((each) => each.type === type)?.value;
  const half = part('dayPeriod');
  return `${Number(part('hour'))}:${part('minute')}${half ? ` ${half}` : ''}`;
}

function latest(moments) {
  const known = moments.filter((each) => each !== null);
  return known.length === 0 ? null : Math.max(...known);
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

// The mentors that can be listed: a row without an ID of the server's kind can't be opened or
// changed, and its ID would go into an address.
function mentorsOf(data) {
  return list(data.mentors).filter((each) => isID(each?.id));
}

// A mentor's phones, and the unused code that is still good, if one is out.
function belongings(mentor, data, clock) {
  const devices = list(data.devices).filter((each) => each?.mentor_id === mentor.id);
  const codes = list(data.invites)
    .filter((each) => each?.mentor_id === mentor.id && each.used_at === null)
    .map((each) => moment(each.expires_at))
    .filter((ends) => ends !== null && ends > clock.now());
  return { devices, codeEnds: latest(codes) };
}

function row(mentor, data, clock) {
  const { devices, codeEnds } = belongings(mentor, data, clock);
  const fullName = text(mentor.full_name);
  const shortName = text(mentor.short_name);
  const src = photoSource(mentor.photo);

  let under = '';
  if (devices.length > 0) {
    // When the guide was last picked up by any of the phones; until one has, when one joined.
    const asked = latest(devices.map((each) => moment(each.last_asked_at)));
    const joined = latest(devices.map((each) => moment(each.joined_at)));
    if (asked !== null) under = words.roster.updated(pastDay(asked, clock, 'short'));
    else if (joined !== null) under = words.roster.joinedOn(pastDay(joined, clock, 'short'));
  } else if (codeEnds !== null) {
    under = words.roster.codeGoodUntil(date(codeEnds, clock, 'short'));
  }

  return {
    id: mentor.id,
    fullName,
    shortName,
    // What sentences call the mentor: the short name, or the full name when there is none.
    called: shortName || fullName,
    level: typeof mentor.level === 'string' ? mentor.level : null,
    levelName: levelName(mentor.level),
    phone: text(mentor.phone),
    picture: src ? { src } : { initials: initials(fullName) },
    phones: devices.length,
    status: devices.length === 0 ? words.roster.notJoined : words.roster.phones(devices.length),
    under,
  };
}

export function rows(data, clock) {
  return mentorsOf(data)
    .map((mentor) => row(mentor, data, clock))
    .sort((a, b) => collator.compare(a.fullName, b.fullName) || String(a.id).localeCompare(String(b.id)));
}

export function mentorFacts(id, data, clock) {
  const mentor = mentorsOf(data).find((each) => each.id === id);
  if (!mentor) return null;
  const { devices, codeEnds } = belongings(mentor, data, clock);
  return {
    ...row(mentor, data, clock),
    // The server's rule: a short name a phone sent is the mentor's own while a phone is joined.
    shortNameIsTheirs: text(mentor.short_name_stamp) !== '' && devices.length > 0,
    // Whether the server holds a photo, shown or not: Remove Photo is offered either way.
    hasPhoto: text(mentor.photo) !== '',
    devices: devices
      .map((each) => ({ each, joined: moment(each.joined_at), asked: moment(each.last_asked_at) }))
      .sort((a, b) => (a.joined ?? 0) - (b.joined ?? 0))
      .map(({ each, joined, asked }) => ({
        id: each.id,
        joined: joined === null ? '' : words.roster.joinedOn(pastDay(joined, clock, 'long')),
        updated: asked === null ? '' : words.roster.updatedAt(pastDay(asked, clock, 'long'), timeOfDay(asked, clock)),
      })),
    codeOut: codeEnds === null ? null : { until: date(codeEnds, clock, 'long') },
  };
}

export function count(listed) {
  if (listed.length === 0) return words.roster.none;
  return `${words.roster.mentors(listed.length)} ${words.roster.joined(listed.filter((each) => each.phones > 0).length)}`;
}

// The admins as the server lists them, the one signed in marked.
export function adminRows(admins, myID, clock) {
  return list(admins).filter((each) => isID(each?.user_id)).map((each) => {
    const added = moment(each.added_at);
    return {
      id: each.user_id,
      email: text(each.email),
      isMe: each.user_id === myID,
      added: added === null ? '' : words.admins.added(pastDay(added, clock, 'long')),
    };
  });
}
