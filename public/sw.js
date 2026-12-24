/* Arcane Island : l'appli sur l'écran d'accueil (2.213).
   - la page du jeu : d'abord en ligne (toujours la dernière version), sinon la copie gardée ;
   - les fichiers du jeu (three.js, sons, modèles, icônes, anglais) : gardés pour s'ouvrir vite et sans réseau ;
   - les échanges avec le serveur (/api, /version) ne sont jamais gardés. */
const CACHE = 'arcane-v3'; /* 2.245 : v3 vide l'ancien cache (il pouvait garder l'écran partagé à la place du jeu) */
const CORE = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* garde la page et enlève les fichiers /jeu/… dont elle ne se sert plus */
const keepPage = async res => {
  const c = await caches.open(CACHE), html = await res.clone().text(); await c.put('/', res);
  for (const k of await c.keys()) { const p = new URL(k.url).pathname; if (p.startsWith('/jeu/') && !html.includes(p)) await c.delete(k); }
};
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (same && (url.pathname.startsWith('/api') || url.pathname === '/version' || url.pathname === '/sw.js')) return;
  if (req.mode === 'navigate') {
    /* seule la page du jeu (/) est gardée pour jouer sans réseau : pas l'écran partagé (/duo), qui s'afficherait sinon à la place du jeu */
    e.respondWith(fetch(req).then(res => { if (res.ok && url.pathname === '/') { keepPage(res.clone()); } return res; })
      .catch(() => caches.match('/').then(r => r || caches.match(req))));
    return;
  }
  /* scripts du jeu : leur nom change avec leur contenu, la copie gardée est toujours la bonne */
  if (same && url.pathname.startsWith('/jeu/')) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  const keep = same ? /^\/(lang|models|sfx|icons)\//.test(url.pathname) || url.pathname === '/manifest.webmanifest' : /cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.(googleapis|gstatic)\.com/.test(url.hostname);
  if (!keep) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  })));
});

/* 2.221 : vraies notifications (écran verrouillé compris), même jeu fermé. Le serveur envoie un signal vide :
   on lui demande quoi afficher, puis toucher la notification ouvre le jeu. */
self.addEventListener('push', e => {
  e.waitUntil(self.registration.pushManager.getSubscription()
    .then(sub => fetch('/api/push/derniere', {method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'}, body: JSON.stringify({endpoint: sub ? sub.endpoint : ''})}))
    .then(r => r.json()).catch(() => ({}))
    .then(d => {
      const n = d && d.notification;
      return self.registration.showNotification(n ? n.title : 'Arcane Island', {
        body: n ? n.body : 'Tu as une nouvelle notification.', icon: '/icons/icon-192.png', badge: '/icons/icon-192.png',
        tag: n ? 'arcane-' + n.id : 'arcane', renotify: true, data: {url: '/'}
      });
    }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    for (const c of list) if (new URL(c.url).origin === self.location.origin && 'focus' in c) return c.focus();
    return self.clients.openWindow('/');
  }));
});
