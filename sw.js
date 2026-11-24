'use strict';

const CACHE = 'pianochords-v15';
const ASSETS = [
  './', './index.html', './chords.js', './keyboard.js', './progress.js', './audio.js',
  './pratique.js', './lecons.js', './app.js', './recueil-demarrage.json',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache d'abord (l'app doit s'ouvrir sans réseau), réseau sinon. Une page
// demandée hors ligne avec une adresse inattendue retombe sur l'app elle-même.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const page = e.request.mode === 'navigate';
  e.respondWith(
    caches.match(e.request, { ignoreSearch: page })
      .then(r => r || fetch(e.request))
      .catch(() => (page ? caches.match('./index.html') : Response.error()))
  );
});
