// The calls for mentors, phones, codes and admins: the field guide's tables and functions, asked
// as the signed-in admin. The server decides what is seen and changed; nothing here is a rule.
import { base, publishableKey } from './config.js';
import { Refused } from './refused.js';
import { isID } from './roster.js';
import { serverSays } from './words.js';

// A signed-in session may read only some columns of the phones and codes, so every list names
// its columns: asking for all of them is refused.
const lists = {
  mentors: 'id,full_name,short_name,short_name_stamp,level,phone,photo',
  devices: 'id,mentor_id,joined_at,last_asked_at',
  invites: 'id,mentor_id,expires_at,used_at',
};
// What an admin writes. A mentor's photo and the stamps are their phone's.
const written = ['full_name', 'short_name', 'level', 'phone'];
const mentorGone = 'That mentor is gone.';

// An ID goes into an address, so anything that isn't one stops here.
function mustBeID(value) {
  if (!isID(value)) throw new TypeError('not an ID');
  return value;
}

function tidy(value) {
  return typeof value === 'string' ? value.trim() : value;
}

function emptyIsNothing(value) {
  const text = tidy(value);
  return text === '' || text === undefined ? null : text;
}

export function createGuide({ fetch, session }) {
  async function ask(method, path, { body, prefer } = {}) {
    const send = async (token) => {
      const headers = { apikey: publishableKey, authorization: `Bearer ${token}` };
      if (body !== undefined) headers['content-type'] = 'application/json';
      if (prefer) headers.prefer = prefer;
      try {
        return await fetch(`${base}/rest/v1${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      } catch {
        throw new Refused('offline');
      }
    };

    const token = await session.token();
    let response = await send(token);
    if (response.status === 401) {
      // The token ran out. Another call may have renewed the session meanwhile: then its token is
      // tried, since a second refresh would spend a refresh token for nothing.
      let next = await session.token();
      if (next === token) {
        if (!(await session.refresh())) throw new Refused('signedOut');
        next = await session.token();
      }
      response = await send(next);
      if (response.status === 401) throw new Refused('signedOut');
    }

    let answer = null;
    try {
      answer = await response.json();
    } catch {
      // A delete, or a function that gives nothing back, answers with nothing.
    }
    if (response.ok) return answer;
    if (typeof answer?.message === 'string' && serverSays.includes(answer.message)) {
      throw new Refused('says', { says: answer.message, status: response.status });
    }
    if (response.status === 429) throw new Refused('wait');
    throw new Refused('other', { status: response.status });
  }

  async function rows(path) {
    const answer = await ask('GET', path);
    if (!Array.isArray(answer)) throw new Refused('other');
    return answer;
  }

  async function call(name, args = {}) {
    return ask('POST', `/rpc/${name}`, { body: args });
  }

  async function takeBackCodes(mentorId) {
    await ask('DELETE', `/invites?mentor_id=eq.${mustBeID(mentorId)}&used_at=is.null`);
  }

  return {
    async isAdmin() {
      return (await call('is_admin')) === true;
    },

    async load() {
      const [mentors, devices, invites] = await Promise.all(
        Object.entries(lists).map(([table, select]) => rows(`/${table}?select=${select}`)),
      );
      return { mentors, devices, invites };
    },

    async addMentor({ full_name: fullName, short_name: shortName, level, phone }) {
      const body = { full_name: tidy(fullName) };
      for (const [field, value] of [['short_name', shortName], ['level', level], ['phone', phone]]) {
        if (emptyIsNothing(value) !== null) body[field] = emptyIsNothing(value);
      }
      const answer = await ask('POST', '/mentors', { body, prefer: 'return=representation' });
      if (!Array.isArray(answer) || !answer[0]) throw new Refused('other');
      return answer[0];
    },

    // One field at a time: two admins changing different fields of one mentor both keep theirs.
    async changeMentor(id, field, value) {
      mustBeID(id);
      if (!written.includes(field)) throw new TypeError(`${field} isn't an admin's to write`);
      const body = { [field]: field === 'full_name' ? tidy(value) : emptyIsNothing(value) };
      const answer = await ask('PATCH', `/mentors?id=eq.${id}`, { body, prefer: 'return=representation' });
      if (!Array.isArray(answer)) throw new Refused('other');
      // No row came back: another admin deleted the mentor meanwhile.
      if (!answer[0]) throw new Refused('gone');
      return answer[0];
    },

    async deleteMentor(id) {
      await ask('DELETE', `/mentors?id=eq.${mustBeID(id)}`);
    },

    async removePhone(deviceId) {
      await ask('DELETE', `/devices?id=eq.${mustBeID(deviceId)}`);
    },

    async removePhoto(mentorId) {
      await call('remove_photo', { mentor_id: mustBeID(mentorId) });
    },

    takeBackCodes,

    // A code can't be shown again, so a new one replaces the mentor's unused ones: one good code
    // per mentor. That is two requests, and the second can fail alone: `tookBack` is told as soon
    // as the old ones are gone, so a page never says a code is out that no longer is.
    async makeCode(mentorId, tookBack = () => {}) {
      await takeBackCodes(mentorId);
      tookBack();
      let code;
      try {
        code = await call('make_invite', { mentor_id: mentorId });
      } catch (error) {
        if (error.says === mentorGone) throw new Refused('gone', { says: mentorGone });
        throw error;
      }
      if (typeof code !== 'string') throw new Refused('other');
      return code;
    },

    async admins() {
      const answer = await call('list_admins');
      if (!Array.isArray(answer)) throw new Refused('other');
      return answer;
    },

    async addAdmin(email) {
      return call('add_admin', { email: tidy(email) });
    },

    async removeAdmin(userId) {
      await call('remove_admin', { user_id: mustBeID(userId) });
    },
  };
}
