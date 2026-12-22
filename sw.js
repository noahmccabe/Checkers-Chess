/* Offline support for Chess and Checkers.
   Saves the game on the device the first time it is opened, so it keeps working without internet.
   If you change files and want everyone to get them straight away, bump the version below. */
const CACHE = 'chess-checkers-v4';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon-64.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('peerjs.com')) return; // online-room signalling must stay live
  if (req.mode === 'navigate') {
    // newest page when online, saved copy when offline
    const net = fetch(req).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return r; });
    const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 7000));
    e.respondWith(Promise.race([net, timeout]).catch(() => caches.match('./index.html').then(hit => hit || net)));
    return;
  }
  // everything else (icons, fonts, online library): saved copy first, refreshed in the background
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
