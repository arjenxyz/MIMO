// Which tours this device has shown. It lives here, not beside the tour itself, so that the
// sync can say "this learner knows MIMO" without loading the tour.

const KEY = "mimo.tour";
const keyOf = (id: string) => (id === "home" ? `${KEY}.done` : `${KEY}.${id}`);
/** Set when the account brings answers from another device: this learner has met MIMO before. */
const KNOWS = `${KEY}.knows`;

export function tourDone(id = "home") {
  try {
    return localStorage.getItem(keyOf(id)) === "1" || localStorage.getItem(KNOWS) === "1";
  } catch {
    return true;
  }
}

export function markTourDone(id: string) {
  try {
    localStorage.setItem(keyOf(id), "1");
  } catch {
    // Private mode: it may show again next time.
  }
}

/** A learner who studied somewhere else signed in here: no "Welcome to MIMO!" for them. */
export function knowsMimo() {
  try {
    localStorage.setItem(KNOWS, "1");
  } catch {
    // Private mode: the tours show, and can be skipped.
  }
}

/** Lets Settings bring every tour back: the home page, the menu and each page. */
export function resetTour() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(KEY)) localStorage.removeItem(k);
  } catch {
    // Private mode: nothing was saved, so they show again anyway.
  }
}
