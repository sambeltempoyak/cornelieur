/* Cornelieur service worker: makes the app installable and usable offline.
   How it caches (so updates always arrive):
   - The app's own files (pages, code, styles, pictures, data/*.json): NETWORK FIRST. Online, every open gets the newest
     files from GitHub Pages and keeps a copy; offline (or if the network takes longer than 4 s), the copy is used.
     So a push to main reaches her phone on the next open, never stuck on an old version.
   - Pinned libraries and fonts (jsDelivr, Google Fonts): CACHE FIRST. Their URLs carry exact versions, so they never change.
   - Everything else (the Drive server, Europe PMC, OpenAlex, GitHub, webR's own server, POST requests): not touched.
   Change CACHE_VERSION only if this file's logic changes; app updates don't need it. */
const CACHE_VERSION = 'v1';
const SHELL = 'cornelieur-shell-' + CACHE_VERSION;
const LIBS = 'cornelieur-libs-' + CACHE_VERSION;
const CORE = ['./', 'index.html', 'css/style.css', 'js/app.js', 'manifest.webmanifest',
  'assets/logo/icon-192.png', 'assets/logo/stall-logo-160.png'];
const LIB_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const MAX_BYTES = 12 * 1024 * 1024;   // don't keep anything bigger (e.g. whole Pyodide packages)
const NET_WAIT = 4000;

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(SHELL)
    .then(c => Promise.allSettled(CORE.map(u => c.add(new Request(u, { cache: 'reload' })))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('cornelieur-') && k !== SHELL && k !== LIBS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function keep(cacheName, req, res) {
  try {
    if (!res || !res.ok || res.type === 'opaque') return;
    const len = +res.headers.get('content-length') || 0;
    if (len > MAX_BYTES) return;
    const blob = await res.clone().blob();
    if (blob.size > MAX_BYTES) return;
    const c = await caches.open(cacheName);
    await c.put(req, new Response(blob, { status: res.status, statusText: res.statusText, headers: res.headers }));
  } catch (_) { /* storage full or blocked: just don't keep it */ }
}

async function networkFirst(ev) {
  const req = ev.request;
  const net = fetch(req);
  ev.waitUntil(net.then(res => keep(SHELL, req, res)).catch(() => {}));   // keep a copy; a late failure is fine
  const cached = () => caches.match(req, { ignoreSearch: true }).then(r => r ||
    (req.mode === 'navigate' ? caches.match('index.html').then(x => x || caches.match('./')) : undefined));
  let timer;
  const slow = new Promise(resolve => { timer = setTimeout(() => cached().then(r => r && resolve(r)), NET_WAIT); });
  try {
    const res = await Promise.race([net, slow]);
    clearTimeout(timer);
    return res;
  } catch (e) {
    clearTimeout(timer);
    const r = await cached();
    if (r) return r;
    throw e;
  }
}

async function cacheFirst(ev) {
  const hit = await caches.match(ev.request);
  if (hit) return hit;
  const net = fetch(ev.request);
  ev.waitUntil(net.then(res => keep(LIBS, ev.request, res)).catch(() => {}));
  return net;
}

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
    ev.respondWith(networkFirst(ev));
  } else if (LIB_HOSTS.includes(url.hostname)) {
    ev.respondWith(cacheFirst(ev));
  }
});

/* Grace notifications (v2.18): one grace at a time, arriving quietly. The robot sends {title, body, url, tag, silent};
   iPhones require a visible notification for every push, so always show one. Older graces still sitting in the
   notification centre (old tags were 'grace-<date>-<slot>') are closed first, so only the newest waits there.
   Tapping it opens Today. */
self.addEventListener('push', ev => {
  let d = {};
  try { d = ev.data ? ev.data.json() : {}; } catch (_) { d = { body: ev.data ? ev.data.text() : '' }; }
  const scope = self.registration.scope;
  ev.waitUntil((async () => {
    try {   // best effort, and never longer than 1.5 s: a push that shows nothing can cost the subscription on iPhone
      const old = await Promise.race([self.registration.getNotifications(), new Promise(ok => setTimeout(() => ok([]), 1500))]);
      for (const n of old) if ((n.tag || '').startsWith('grace')) n.close();
    } catch (_) {}
    await self.registration.showNotification(d.title || 'A little grace 🌸', {
      body: d.body || 'A little grace is waiting for you on Today.',
      icon: scope + 'assets/logo/icon-192.png',
      badge: scope + 'assets/logo/icon-192.png',
      tag: d.tag || 'grace',
      silent: d.silent === true,
      data: { url: new URL(d.url || './#/home', scope).href },
    });
  })());
});

self.addEventListener('notificationclick', ev => {
  ev.notification.close();
  const url = (ev.notification.data && ev.notification.data.url) || self.registration.scope;
  ev.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && 'focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
