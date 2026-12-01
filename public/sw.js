/* Electro service worker: fast start + offline fallback.
 *
 * - Hashed JS/CSS bundles, fonts and icons: cache first (they never change).
 * - Pages: network first with a short timeout, then the cached copy.
 * - Elering data (/api/elering/...): network first, cached copy when offline.
 * Bump VERSION to force-drop old caches.
 */
const VERSION = 'electro-v2';
const SHELL = ['/', '/manifest.json', '/favicon-32.png', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];
const PAGE_TIMEOUT_MS = 2500;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/ics')) return; // calendar files: always live

  if (url.pathname.startsWith('/_expo/static/') || /\.(png|ico|ttf|woff2?)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(req));
  } else if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, { timeout: PAGE_TIMEOUT_MS, fallback: '/' }));
  } else {
    event.respondWith(networkFirst(req, {}));
  }
});

async function put(req, res) {
  if (res && res.ok) {
    const cache = await caches.open(VERSION);
    await cache.put(req, res);
  }
}

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  put(req, res.clone());
  return res;
}

async function networkFirst(req, { timeout, fallback }) {
  const network = fetch(req).then((res) => {
    put(req, res.clone());
    return res;
  });

  try {
    if (!timeout) return await network;
    // Slow network: show the cached page right away (if there is one).
    const cached = await caches.match(req);
    if (!cached) return await network;
    return await Promise.race([
      network,
      new Promise((resolve) => setTimeout(() => resolve(cached), timeout)),
    ]);
  } catch (err) {
    const hit = (await caches.match(req)) || (fallback && (await caches.match(fallback)));
    if (hit) return hit;
    throw err;
  }
}
