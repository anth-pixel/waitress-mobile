const CACHE = 'serveuse-mobile-touch-bridge-v3';
const CORE = [
  './', './index.html', './manifest.webmanifest', './serveuse.swf',
  './icon-192.png', './icon-512.png', './ruffle/ruffle.js'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Cache the application shell. Ruffle's version-specific JS/WASM chunks are
    // cached automatically by the fetch handler as the game loads them.
    await Promise.all(CORE.map(async path => {
      try {
        const response = await fetch(path, { cache: 'no-cache' });
        if (response.ok) await cache.put(path, response);
      } catch (error) {
        // A missing Ruffle file is surfaced by the page itself; don't block SW install.
        console.warn('Pré-cache ignoré :', path, error);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('serveuse-mobile-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: false });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && (response.type === 'basic' || response.type === 'default')) {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      if (request.mode === 'navigate') {
        const fallback = await cache.match('./index.html');
        if (fallback) return fallback;
      }
      return new Response('Cette ressource n’est pas encore disponible hors connexion. Ouvre le jeu une première fois avec Internet.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
