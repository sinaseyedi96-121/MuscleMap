/*
 * Offline support. The page itself is always asked from the network first, so a new version shows up on the next
 * visit; the last good copy is used when there is no connection. Files in assets/ have a content hash in their name,
 * so a saved copy is always right: they are served from the cache. Figures are saved the first time they are shown.
 * Only this app's own cache is touched; the weekly plan lives in localStorage and is never read or changed here.
 */
const CACHE = 'musclemap-v1';
const SHELL = new URL('./', self.registration.scope).href;

const assetsIn = (html) => [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => new URL(m[1], SHELL).href);

async function saveShell(cache, response) {
  const html = await response.clone().text();
  const old = await cache.match(SHELL);
  const oldHtml = old ? await old.text() : null;
  if (oldHtml === html) return;
  await cache.addAll(assetsIn(html));
  await cache.put(SHELL, response);
  if (oldHtml === null) return;
  // New version: drop the entry files of the old one. Figures keep their names until they change.
  const keep = new Set(assetsIn(html));
  await Promise.all(assetsIn(oldHtml).filter((u) => !keep.has(u)).map((u) => cache.delete(u)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const response = await fetch(SHELL, { cache: 'no-cache' });
      if (!response.ok) throw new Error('shell not available');
      await saveShell(cache, response);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !request.url.startsWith(SHELL)) return;
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const response = await fetch(request);
          if (response.ok && url.href.split(/[?#]/)[0] === SHELL) event.waitUntil(saveShell(cache, response.clone()).catch(() => {}));
          return response;
        } catch {
          return (await cache.match(SHELL)) ?? Response.error();
        }
      })(),
    );
    return;
  }
  if (!url.pathname.includes('/assets/')) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(request.url);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(request.url, response.clone()).catch(() => {}));
      return response;
    })(),
  );
});
