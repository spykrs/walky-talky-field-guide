// Starts the site in the browser's tab, and hands it everything it uses of the browser: the
// tab's own storage, the network, the clock and the page.
import { createSession } from './session.js';
import { createGuide } from './guide.js';
import { createApp } from './app.js';
import { makePage } from './dom.js';

// Inside another site's frame nothing is drawn: a page that isn't seen whole can be made to take
// a press meant for something else.
if (window.top === window.self) {
  const fetch = (...given) => window.fetch(...given);
  const now = () => Date.now();
  // The session lasts as long as the tab: closing it signs out. The tab's storage is reached for
  // only as it's used: a browser set to keep nothing refuses the reaching itself, and the session
  // then lasts until the page is left.
  const storage = {
    getItem: (key) => window.sessionStorage.getItem(key),
    setItem: (key, value) => window.sessionStorage.setItem(key, value),
    removeItem: (key) => window.sessionStorage.removeItem(key),
  };
  const session = createSession({ fetch, storage, now });
  const guide = createGuide({ fetch, session });
  const clock = { now, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, locale: navigator.language };
  createApp({ session, guide, page: makePage(window), clock }).start();
}
