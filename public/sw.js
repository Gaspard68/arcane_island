/* Arcane Island : l'appli sur l'écran d'accueil (2.213).
   - la page du jeu : d'abord en ligne (toujours la dernière version), sinon la copie gardée ;
   - les fichiers du jeu (three.js, sons, modèles, icônes, anglais) : gardés pour s'ouvrir vite et sans réseau ;
   - les échanges avec le serveur (/api, /version) ne sont jamais gardés. */
const CACHE = 'arcane-v1';
const CORE = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (same && (url.pathname.startsWith('/api') || url.pathname === '/version' || url.pathname === '/sw.js')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); if (res.ok) caches.open(CACHE).then(c => c.put('/', copy)); return res; })
      .catch(() => caches.match('/').then(r => r || caches.match(req))));
    return;
  }
  const keep = same ? /^\/(lang|models|sfx|icons)\//.test(url.pathname) || url.pathname === '/manifest.webmanifest' : /cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.(googleapis|gstatic)\.com/.test(url.hostname);
  if (!keep) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  })));
});
