/* Cornelieur's worker: the app on her phone, its updates, and the little grace.
   The same way of updating as the game, Cornelieur Rx:
   - The app's own files (page, code, styles, pictures) answer from the phone, each kept under its own fingerprint, so
     Cornelieur opens at once, with or without a signal. When a newer version is published this file has changed; the worker then
     fetches only the files that are new, and js/newer.js opens the newer version at a quiet moment. Nothing is ever installed again.
   - data/ and config/ (what the robot and the scout write every day): the site first, the phone's copy when it is slow or away.
   - The game's drawing of Ocha (CornelieurRx/src, vendor, config.json): the site first too, so it always fits her newest files.
   - Pinned libraries and fonts: their addresses carry versions, so the phone's copy is always right.
   - Everything else (Drive, Europe PMC, webR ...): not touched.
   FILES is filled in when the site is published (scripts/stamp_site.py, run by the workflow). Here it is empty, and then every
   file is simply asked from the site: for working on the app locally. Do not write into it by hand. */
const FILES = /*FILES*/{};
const SHELL = 'cornelieur-app', LATER = 'cornelieur-later', LIBS = 'cornelieur-libs-v1';
const MINE = [SHELL, LATER, LIBS, 'cornelieur-kit'];      // cornelieur-kit: Ocha's private files, js/crx.js looks after them
const LIB_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const MAX_BYTES = 12 * 1024 * 1024, WAIT = 3000;
const ROOT = new URL('./', self.location).pathname;
const GAME = /^\/CornelieurRx\/(src\/|vendor\/|config\.json)/;
const keyOf = p => new URL(p + '?h=' + FILES[p], self.location).href;

self.addEventListener('install', ev => {
  // All or nothing: a version with a file missing is never started.
  ev.waitUntil(caches.open(SHELL).then(c => Promise.all(Object.keys(FILES).map(async p => {
    if (await c.match(keyOf(p))) return;
    const r = await fetch(new URL(p, self.location), { cache: 'no-cache' });
    if (r.status !== 200) throw new Error(p + ' ' + r.status);
    await c.put(keyOf(p), r);
  }))));
});
self.addEventListener('message', ev => { if (ev.data === 'take over') self.skipWaiting(); });
self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('cornelieur-') && !MINE.includes(k)) await caches.delete(k);
    const c = await caches.open(SHELL), now = new Set(Object.keys(FILES).map(keyOf));
    for (const r of await c.keys()) if (!now.has(r.url)) await c.delete(r);
    await self.clients.claim();
  })());
});

async function keep(store, req, res) {
  try {
    if (!res.ok || res.status !== 200 || res.type === 'opaque' || +res.headers.get('content-length') > MAX_BYTES) return;
    await (await caches.open(store)).put(req, res);
  } catch (_) { /* full: just not kept */ }
}
async function siteFirst(ev) {
  const req = ev.request, net = fetch(req, { cache: 'no-cache' });
  ev.waitUntil(net.then(r => keep(LATER, req, r.clone())).catch(() => {}));
  const hit = await caches.open(LATER).then(c => c.match(req, { ignoreSearch: true }));
  if (!hit) return net;
  return Promise.race([net.then(r => (r.ok ? r : hit), () => hit), new Promise(ok => setTimeout(() => ok(hit), WAIT))]);
}
async function phoneFirst(ev) {
  const hit = await caches.open(LIBS).then(c => c.match(ev.request));
  if (hit) return hit;
  const net = fetch(ev.request);
  ev.waitUntil(net.then(r => keep(LIBS, ev.request, r.clone())).catch(() => {}));
  return net;
}

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (LIB_HOSTS.includes(url.hostname)) return ev.respondWith(phoneFirst(ev));
  if (url.origin !== self.location.origin) return;
  if (GAME.test(url.pathname)) return ev.respondWith(siteFirst(ev));
  if (!url.pathname.startsWith(ROOT)) return;
  const p = url.pathname.slice(ROOT.length) || 'index.html';
  if (Object.hasOwn(FILES, p)) return ev.respondWith(caches.open(SHELL).then(c => c.match(keyOf(p))).then(r => r || fetch(req)));
  if (/^(data|config)\//.test(p)) return ev.respondWith(siteFirst(ev));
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
