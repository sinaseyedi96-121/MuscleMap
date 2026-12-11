/**
 * A small hash router, so GitHub Pages works without a 404 fallback:
 *   #/  #/exercises?q=…  #/exercise/<id>  #/muscle/<id>  #/about
 */
import { useMemo, useSyncExternalStore } from 'react';

export interface Route {
  /** Path without the query, always starting with "/" (e.g. "/exercise/barbell-curl"). */
  path: string;
  segments: string[];
  query: URLSearchParams;
}

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', emit);
  window.addEventListener('popstate', emit);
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

/** Navigate to a path such as "/exercise/barbell-curl?zoom=1". */
export function navigate(to: string, opts: { replace?: boolean; state?: unknown } = {}): void {
  const url = `#${to.startsWith('/') ? to : `/${to}`}`;
  if (url === window.location.hash && !opts.state) return;
  if (opts.replace) window.history.replaceState(opts.state ?? null, '', url);
  else window.history.pushState(opts.state ?? null, '', url);
  emit();
}

/** href for a link to a path. */
export const href = (path: string) => `#${path}`;
export const exerciseHref = (id: string) => href(`/exercise/${encodeURIComponent(id)}`);
export const muscleHref = (id: string) => href(`/muscle/${encodeURIComponent(id)}`);
