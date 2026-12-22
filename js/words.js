// The words the site shows, in one place: what a screen says is changed here and nowhere else.
// A sentence with a name, a date or a number in it is a function.

// The server's own sentences, shown as they come. No other text of the server's ever reaches a
// screen: anything else it says could be about its tables, or could be anything.
export const serverSays = [
  "This short name is the mentor's own. Only their phone changes it.",
  "The last admin can't be removed.",
  'No sign-in has that email. Make one in Supabase first.',
  "That sign-in hasn't set up its authenticator yet. Ask them to sign in to the field guide first.",
  'That mentor is gone.',
  'Only an admin can do this.',
];

export const words = {
  brand: 'Field Guide',

  nav: {
    label: 'Main',
    mentors: 'Mentors',
    admins: 'Admins',
    signOut: 'Sign Out',
    // In the header, while the next page is being read.
    loading: 'Loading…',
  },

  // The apps' own names for the levels (MentorLevel.name), by the value that is saved. A level
  // is never worded as a step toward another: Mentor is complete in itself.
  levels: {
    trainee: 'Mentor Trainee',
    mentor: 'Mentor',
    senior: 'Senior Mentor',
    partner: 'Partner Mentor',
    founding: 'Founding Mentor',
  },
  noLevel: 'None',

  signIn: {
    title: 'Field Guide',
    email: 'Email',
    password: 'Password',
    signIn: 'Sign In',
    codeTitle: 'Enter your code',
    codeBody: 'The six digits your authenticator app shows for Field Guide.',
    code: 'Code',
    next: 'Continue',
    setUpTitle: 'Set up your authenticator',
    setUpBody: 'Scan this with an authenticator app, then enter the six digits it shows.',
    qrAlt: 'QR code to scan',
    cantScan: "Can't scan? Enter this key in the app:",
    notAdminTitle: "This sign-in isn't an admin",
    notAdminBody: 'Ask an admin to add you, then try again.',
    tryAgain: 'Try Again',
    signOut: 'Sign Out',
  },

  refused: {
    credentials: "That email and password don't match.",
    code: "That code isn't right. Try the newest one.",
    wait: 'Too many tries. Wait a minute and try again.',
    off: 'This sign-in is turned off.',
    signIn: "Couldn't sign in. Try again.",
    signedOut: 'You were signed out. Sign in again.',
    offline: "Couldn't reach the field guide. Check your connection.",
    load: "Couldn't open this page. Try again.",
    saveOffline: "Couldn't save. Check your connection.",
    save: "Couldn't save. Try again.",
    needsName: 'A mentor needs a full name.',
    deleted: 'This mentor was deleted.',
    tryAgain: 'Try Again',
  },

  roster: {
    title: 'Mentors',
    add: 'Add Mentor',
    none: 'No mentors yet.',
    mentors: (count) => (count === 1 ? '1 mentor.' : `${count} mentors.`),
    joined: (count) => {
      if (count === 0) return 'None have joined with a phone.';
      return count === 1 ? '1 has joined with a phone.' : `${count} have joined with a phone.`;
    },
    columns: {
      name: 'Name',
      shortName: 'Short name',
      level: 'Level',
      phone: 'Phone number',
      phones: 'Phones',
    },
    phones: (count) => (count === 1 ? '1 phone' : `${count} phones`),
    notJoined: 'Not joined',
    updated: (day) => `Updated ${day}`,
    updatedAt: (day, time) => `Updated ${day} at ${time}`,
    joinedOn: (day) => `Joined ${day}`,
    codeGoodUntil: (day) => `Code good until ${day}`,
    invite: 'Invite',
  },

  days: {
    today: 'today',
    yesterday: 'yesterday',
  },

  mentor: {
    back: 'Mentors',
    details: 'Details',
    fullName: 'Full name',
    shortName: 'Short name',
    shortNameTheirs: (name) => `From ${name}'s phone. It changes only there.`,
    level: 'Level',
    phone: 'Phone number',
    photo: 'Photo',
    photoTheirs: (name) => `From ${name}'s phone.`,
    noPhoto: (name) => `None yet. It comes from ${name}'s phone.`,
    removePhoto: 'Remove Photo',
    saved: 'Saved',
    phones: 'Phones',
    remove: 'Remove',
    noPhones: 'No phone has joined.',
    invite: 'Invite',
    copy: 'Copy',
    copied: 'Copied',
    notCopied: "Couldn't copy. Select the code instead.",
    shownOnce: (until, name) => (until
      ? `Good for one phone, until ${until}. This is the only time it's shown, so send it to ${name} now.`
      : `Good for one phone. This is the only time it's shown, so send it to ${name} now.`),
    codeOut: (until) => `A code is out, good until ${until}. A new one replaces it.`,
    newCode: 'New Code',
    takeBack: 'Take Back',
    deleteMentor: 'Delete Mentor',
    newTitle: 'New Mentor',
    add: 'Add Mentor',
    cancel: 'Cancel',
  },

  questions: {
    cancel: 'Cancel',
    deleteMentor: (fullName) => `Delete ${fullName}?`,
    deleteMentorBody: 'Their phones lose the guide.',
    deleteAction: 'Delete',
    removePhone: 'Remove this phone?',
    removePhoneBody: (name) => `It loses the guide. ${name} can join again with a new code.`,
    removeAction: 'Remove',
    removePhoto: (name) => `Remove ${name}'s photo?`,
    removePhotoBody: 'Their phone keeps it.',
    removePhotoAction: 'Remove Photo',
    takeBack: 'Take this code back?',
    takeBackBody: 'It stops working.',
    takeBackAction: 'Take Back',
    removeAdmin: (email) => `Remove ${email}?`,
    removeAdminBody: 'They can no longer change the field guide.',
  },

  admins: {
    title: 'Admins',
    you: 'You',
    added: (day) => `Added ${day}`,
    remove: 'Remove',
    addTitle: 'Add Admin',
    addBody: 'Make their sign-in in Supabase first. They sign in here once to set up their authenticator. Then add them.',
    email: 'Email',
    add: 'Add Admin',
  },
};
