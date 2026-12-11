import { useEffect, useReducer } from 'react';

/**
 * A tiny cache for lazily loaded files (SVGs, poses). Values that are already loaded are returned
 * synchronously, so navigating back to a page never flashes a loading state.
 */
export interface AsyncCache<T> {
  /** Value if loaded (null = does not exist), undefined while unknown. */
  peek(key: string): T | null | undefined;
  load(key: string): Promise<T | null>;
  /** React hook: the values for these keys, undefined while loading. */
  use(keys: readonly (string | null | undefined)[]): (T | null | undefined)[];
}

export function createAsyncCache<T>(loader: (key: string) => Promise<T | null>): AsyncCache<T> {
  const done = new Map<string, T | null>();
  const inflight = new Map<string, Promise<T | null>>();

  const load = (key: string): Promise<T | null> => {
    if (done.has(key)) return Promise.resolve(done.get(key) ?? null);
    let p = inflight.get(key);
    if (!p) {
      p = loader(key)
        .catch((e: unknown) => {
          if (import.meta.env.DEV) console.warn(`[MuscleMap] could not load ${key}`, e);
          return null;
        })
        .then((v) => {
          done.set(key, v);
          inflight.delete(key);
          return v;
        });
      inflight.set(key, p);
    }
    return p;
  };

  const peek = (key: string) => (done.has(key) ? (done.get(key) ?? null) : undefined);

  function use(keys: readonly (string | null | undefined)[]) {
    const [, rerender] = useReducer((n: number) => n + 1, 0);
    const sig = keys.map((k) => k ?? '').join('|');
    useEffect(() => {
      const missing = keys.filter((k): k is string => !!k && !done.has(k));
      if (!missing.length) return;
      let alive = true;
      Promise.all(missing.map(load)).then(() => alive && rerender());
      return () => {
        alive = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sig]);
    return keys.map((k) => (k ? peek(k) : null));
  }

  return { peek, load, use };
}
