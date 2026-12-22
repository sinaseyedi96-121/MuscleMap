/**
 * A small hash router, so GitHub Pages works without a 404 fallback:
 *   #/  #/exercises?q=…  #/exercise/<id>  #/muscle/<id>  #/about
 *
 * It also remembers where the user was: each history entry gets an index (in history.state), the path and
 * scroll position of every entry are kept in sessionStorage, and going back restores the previous page,
 * its query (filters, selected muscle) and its scroll position.
 */
import { useMemo, useSyncExternalStore } from 'react';

export interface Route {
  /** Path without the query, always starting with "/" (e.g. "/exercise/barbell-curl"). */
  path: string;
  segments: string[];
  query: URLSearchParams;
}

type NavState = Record<string, unknown> & { mmIdx?: number };

const NAV_KEY = 'musclemap.nav';
interface NavStore {
  /** Full hash path ("/exercise/x?zoom=1") of each history index visited in this tab. */
  paths: Record<number, string>;
  /** Saved window.scrollY of each history index. */
  scroll: Record<number, number>;
}

function loadStore(): NavStore {
  try {
    const raw = window.sessionStorage.getItem(NAV_KEY);
    if (raw) {
      const s = JSON.parse(raw) as NavStore;
      if (s && typeof s === 'object' && s.paths && s.scroll) return s;
    }
  } catch {
    /* storage unavailable: navigation still works, it just forgets */
  }
  return { paths: {}, scroll: {} };
}
let store: NavStore = { paths: {}, scroll: {} };
let saveTimer = 0;
function saveStore() {
  if (saveTimer) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = 0;
    try {
      window.sessionStorage.setItem(NAV_KEY, JSON.stringify(store));
    } catch {
      /* ignore */
    }
  }, 150);
}

const hashPath = () => {
  const h = window.location.hash.replace(/^#/, '');
  return h.startsWith('/') ? h : `/${h}`;
};
const stateOf = (): NavState => {
  const s = window.history.state as unknown;
  return s && typeof s === 'object' ? (s as NavState) : {};
};

/** History index of the entry on screen. */
let current = 0;
/** Set when the last change came from the back/forward buttons (or history.back()). */
let lastWasPop = false;
/** Scroll position to restore after a back/forward navigation, read before the new page renders. */
let pendingScroll: number | null = null;
/** Set by navigate() just before it pushes a new entry. */
let pushing = false;

/** Gives the entry on screen an index when it has none (first load, or a plain link click). */
function syncIndex(): void {
  const st = stateOf();
  if (typeof st.mmIdx === 'number') {
    lastWasPop = !pushing && st.mmIdx !== current;
    pendingScroll = lastWasPop ? (store.scroll[st.mmIdx] ?? 0) : null;
    current = st.mmIdx;
  } else {
    // A new entry created by a link click (hashchange without our state).
    const idx = current + 1;
    window.history.replaceState({ ...st, mmIdx: idx }, '', window.location.href);
    lastWasPop = false;
    pendingScroll = null;
    current = idx;
    for (const k of Object.keys(store.paths)) if (Number(k) > idx) delete store.paths[Number(k)];
  }
  pushing = false;
  store.paths[current] = hashPath();
  saveStore();
}

const listeners = new Set<() => void>();
let lastHash = '';
const onHistory = () => {
  if (window.location.hash === lastHash && typeof stateOf().mmIdx === 'number' && stateOf().mmIdx === current) return;
  lastHash = window.location.hash;
  syncIndex();
  listeners.forEach((l) => l());
};

if (typeof window !== 'undefined') {
  store = loadStore();
  const st = stateOf();
  if (typeof st.mmIdx === 'number') current = st.mmIdx;
  else {
    // First load in this tab (or a reload of an entry without an index).
    current = Math.max(-1, ...Object.keys(store.paths).map(Number)) + 1;
    window.history.replaceState({ ...st, mmIdx: current }, '', window.location.href);
  }
  lastHash = window.location.hash;
  store.paths[current] = hashPath();
  saveStore();
  window.addEventListener('hashchange', onHistory);
  window.addEventListener('popstate', onHistory);
  window.addEventListener(
    'scroll',
    () => {
      store.scroll[current] = Math.round(window.scrollY);
      saveStore();
    },
    { passive: true },
  );
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
const getHash = () => window.location.hash;

export function parseHash(hash: string): Route {
  let h = hash.replace(/^#/, '');
  if (!h.startsWith('/')) h = `/${h}`;
  const qi = h.indexOf('?');
  const path = qi === -1 ? h : h.slice(0, qi);
  const segments = path
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
  return { path: `/${segments.join('/')}`, segments, query: new URLSearchParams(qi === -1 ? '' : h.slice(qi + 1)) };
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHash, () => '');
  return useMemo(() => parseHash(hash), [hash]);
}

/**
 * Navigate to a path such as "/exercise/barbell-curl?zoom=1". `replace` keeps the current history entry
 * (and its index and state, merged with `state`).
 */
export function navigate(to: string, opts: { replace?: boolean; state?: Record<string, unknown> } = {}): void {
  const url = `#${to.startsWith('/') ? to : `/${to}`}`;
  if (url === window.location.hash && !opts.state) return;
  if (opts.replace) {
    window.history.replaceState({ ...stateOf(), ...opts.state, mmIdx: current }, '', url);
  } else {
    store.scroll[current] = Math.round(window.scrollY);
    for (const k of Object.keys(store.paths)) if (Number(k) > current) delete store.paths[Number(k)];
    window.history.pushState({ ...opts.state, mmIdx: current + 1 }, '', url);
    pushing = true;
  }
  onHistory();
}

/**
 * For the page shell after a route change: the scroll position to restore when the user came back with
 * the back/forward buttons, or null for a new page (scroll to the top). Read once per change.
 */
export function takeRestoreScroll(): number | null {
  const y = lastWasPop ? pendingScroll : null;
  pendingScroll = null;
  return y;
}

/** The in-app page before this one in this tab's history, or null. */
export function previousPath(): string | null {
  return current > 0 ? (store.paths[current - 1] ?? null) : null;
}

/** Go back one page when there is an in-app page to go back to; otherwise open `fallback`. */
export function goBack(fallback: string): void {
  if (previousPath() !== null) window.history.back();
  else navigate(fallback);
}

/** href for a link to a path. */
export const href = (path: string) => `#${path}`;
export const exerciseHref = (id: string) => href(`/exercise/${encodeURIComponent(id)}`);
/** An exercise page opened at its setup comparison, with this variation picked. */
export const compareHref = (id: string, variation: string) => href(`/exercise/${encodeURIComponent(id)}?compare=${encodeURIComponent(variation)}`);
export const painHref = (id: string) => href(`/pain/${encodeURIComponent(id)}`);
export const tendonHref = (id: string) => href(`/tendon/${encodeURIComponent(id)}`);
export const muscleHref = (id: string) => href(`/muscle/${encodeURIComponent(id)}`);
