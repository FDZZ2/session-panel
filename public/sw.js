'use strict';
// Lets the panel open as an app. It only keeps the "panel is off" page, with its icons and letters.
// It never stores /api answers or the page itself, so old chats can never look like current ones.
const CACHE = 'panel-off-{{version}}', FILES = ['/offline.html', '/offline.css', '/offline.js', '/offline-copy.js', '/icon.svg', '/icon-paper.svg', '/newsreader.woff2', '/instrument-sans.woff2'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')));
  else if (FILES.includes(url.pathname)) e.respondWith(fetch(e.request).catch(() => caches.match(url.pathname)));
});
