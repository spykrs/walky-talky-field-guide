// Why a call didn't do what was asked. The screens choose their words from `kind`; the only words
// of the server's that ever reach a screen are `says`, and only when the sentence is one of the
// server's own that the site knows (words.js).
//
// credentials: the email and password don't match.    code: the authenticator's code is wrong.
// wait: too many tries.                                off: the sign-in was turned off.
// offline: the server couldn't be reached.             signedOut: the session is over.
// gone: what was to change is no longer there.         says: the server refused, in its own sentence.
// other: anything else, with the HTTP status and nothing of the answer's text.
export class Refused extends Error {
  constructor(kind, { says = null, status = null } = {}) {
    super(says ?? kind);
    this.name = 'Refused';
    this.kind = kind;
    this.says = says;
    this.status = status;
  }
}
