// Signing in with a password and an authenticator's code, staying signed in, and signing out,
// through Supabase's sign-in calls.
//
// The session is kept in the tab only, under one key: closing the tab signs out. Every site under
// one github.io name shares its storage, so nothing here outlives the tab, and a token goes only
// into a request's header, never into an address, the page or the console.
import { base, publishableKey } from './config.js';
import { Refused } from './refused.js';

const storageKey = 'fieldGuide.session.v1';
// What the authenticator app shows the entry as. Without it, the app would show the project's address.
const name = 'Field Guide';
const qrPrefix = 'data:image/svg+xml;charset=utf-8,';
// What the server says when the token itself is no longer taken, as against a rule refusing the call.
const tokenRefused = new Set(['bad_jwt', 'session_not_found', 'session_expired', 'no_authorization']);

// What a token says about itself: its middle part, read only to pick a screen. The server is
// what checks it.
function claimsOf(token) {
  try {
    const binary = atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'));
    const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (letter) => letter.charCodeAt(0))));
    return typeof claims === 'object' && claims !== null ? claims : null;
  } catch {
    return null;
  }
}

function asSession(answer) {
  const { access_token: access, refresh_token: refresh, expires_at: expires } = answer ?? {};
  if (typeof access !== 'string' || typeof refresh !== 'string' || typeof expires !== 'number') return null;
  if (!claimsOf(access)) return null;
  return { access_token: access, refresh_token: refresh, expires_at: expires };
}

function refusal(status, answer) {
  const code = answer?.error_code ?? answer?.error ?? '';
  if (status === 429 || code === 'over_request_rate_limit') return new Refused('wait');
  // `invalid_grant` is how older versions of the sign-in said the same.
  if (code === 'invalid_credentials' || code === 'invalid_grant') return new Refused('credentials');
  if (code === 'mfa_verification_failed') return new Refused('code');
  if (code === 'user_banned') return new Refused('off');
  const refused = new Refused('other', { status });
  refused.tokenRefused = tokenRefused.has(code);
  return refused;
}

export function createSession({ fetch, storage, now }) {
  let kept = null;
  // The authenticator the next code is for: the one set up, or the one being set up.
  let factor = null;
  let refreshing = null;
  const listeners = [];

  function keep(session) {
    kept = session;
    try {
      if (session) storage.setItem(storageKey, JSON.stringify(session));
      else storage.removeItem(storageKey);
    } catch {
      // A browser that won't store still signs in: the session then lasts until the page is left.
    }
  }

  async function ask(method, path, { body, token } = {}) {
    const headers = { apikey: publishableKey };
    if (token) headers.authorization = `Bearer ${token}`;
    if (body !== undefined) headers['content-type'] = 'application/json';
    let response;
    try {
      response = await fetch(`${base}/auth/v1${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      throw new Refused('offline');
    }
    let answer = null;
    try {
      answer = await response.json();
    } catch {
      // Signing out answers with nothing.
    }
    if (!response.ok) throw refusal(response.status, answer);
    return answer;
  }

  // One refresh at a time: a refresh token works once, so two at once would end the session.
  function refresh() {
    if (!kept) return Promise.resolve(false);
    refreshing ??= (async () => {
      const asked = kept;
      try {
        const session = asSession(await ask('POST', '/token?grant_type=refresh_token', { body: { refresh_token: asked.refresh_token } }));
        if (!session) throw new Refused('other');
        // Signed out, or signed in afresh, while this was on its way: the answer is nobody's, and
        // keeping it would sign the tab back in.
        if (kept !== asked) return kept !== null;
        keep(session);
        return true;
      } catch (error) {
        // Not reaching the server says nothing about the session. Anything the server refuses does.
        if (error.kind === 'offline' || error.kind === 'wait' || (error.status ?? 0) >= 500) throw error;
        if (kept !== asked) return kept !== null;
        keep(null);
        factor = null;
        for (const listener of listeners) listener();
        return false;
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  }

  async function token() {
    if (!kept) throw new Refused('signedOut');
    if (kept.expires_at * 1000 - now() < 60000 && !(await refresh())) throw new Refused('signedOut');
    return kept.access_token;
  }

  // A signed-in call. If the server no longer takes the token, it's tried once more after a refresh.
  async function signedIn(method, path, body) {
    try {
      return await ask(method, path, { body, token: await token() });
    } catch (error) {
      if (!error.tokenRefused) throw error;
      if (!(await refresh())) throw new Refused('signedOut');
      return ask(method, path, { body, token: kept.access_token });
    }
  }

  function isIn() {
    return kept !== null && claimsOf(kept.access_token)?.aal === 'aal2';
  }

  // Where a session that gave only its password goes next.
  function nextStep(factors) {
    const setUp = (factors ?? []).find((each) => each.factor_type === 'totp' && each.status === 'verified');
    factor = setUp ? setUp.id : null;
    return setUp ? 'code' : 'setUp';
  }

  return {
    token,
    refresh,

    // Where the tab was: 'out', 'code', 'setUp' or 'in'.
    async resume() {
      let stored = null;
      try {
        stored = asSession(JSON.parse(storage.getItem(storageKey)));
      } catch {
        stored = null;
      }
      if (!stored) {
        keep(null);
        return 'out';
      }
      kept = stored;
      if (isIn()) return 'in';
      try {
        return nextStep((await signedIn('GET', '/user')).factors);
      } catch (error) {
        if (error.kind === 'signedOut') return 'out';
        throw error;
      }
    },

    async signIn(email, password) {
      const answer = await ask('POST', '/token?grant_type=password', { body: { email, password } });
      const session = asSession(answer);
      if (!session) throw new Refused('other');
      keep(session);
      return isIn() ? 'in' : nextStep(answer.user?.factors);
    },

    // Begins an authenticator: a picture to scan and the key behind it. One begun earlier and
    // never finished is dropped first, since the server refuses the same name twice.
    //
    // Gives nothing when one is already set up: in another tab a moment ago, or the password's
    // answer didn't list it. The server refuses a second, so its code is what comes next.
    async setUp() {
      const { factors = [] } = await signedIn('GET', '/user');
      if (nextStep(factors) === 'code') return null;
      for (const unfinished of factors.filter((each) => each.status !== 'verified')) {
        await signedIn('DELETE', `/factors/${unfinished.id}`);
      }
      const begun = await signedIn('POST', '/factors', { factor_type: 'totp', friendly_name: name, issuer: name });
      factor = begun.id;
      // The picture comes as SVG markup. It is shown as an image, where markup can't run.
      return { qr: qrPrefix + encodeURIComponent(begun.totp.qr_code), secret: begun.totp.secret };
    },

    async giveCode(code) {
      if (!factor) nextStep((await signedIn('GET', '/user')).factors);
      if (!factor) throw new Refused('other');
      const challenge = await signedIn('POST', `/factors/${factor}/challenge`);
      const answer = await signedIn('POST', `/factors/${factor}/verify`, { challenge_id: challenge.id, code: String(code).replace(/\s+/g, '') });
      const session = asSession(answer);
      if (!session) throw new Refused('other');
      keep(session);
      return isIn() ? 'in' : 'code';
    },

    // The tab is signed out whatever the server says, or doesn't.
    async signOut() {
      const access = kept?.access_token;
      keep(null);
      factor = null;
      if (!access) return;
      try {
        await ask('POST', '/logout?scope=local', { token: access });
      } catch {
        // Nothing to do: the tab no longer holds the session.
      }
    },

    email() {
      const email = kept ? claimsOf(kept.access_token)?.email : null;
      return typeof email === 'string' ? email : null;
    },

    // Whose session it is, to mark that admin "You".
    userID() {
      const id = kept ? claimsOf(kept.access_token)?.sub : null;
      return typeof id === 'string' ? id : null;
    },

    // Told when a refresh was refused: the session ended without the admin asking.
    onSignedOut(listener) {
      listeners.push(listener);
    },
  };
}
