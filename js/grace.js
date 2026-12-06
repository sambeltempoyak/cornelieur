/* A little grace: one gentle line, a few warm words and a Bible verse (NABRE) for each day.
   - data/daily-grace.json holds one item per date (Europe/London). The weekly scout writes it and keeps 10+ days queued.
   - Today shows today's item; Learn keeps a small archive of the days gone by.
   - The morning notification (sent by the daily GitHub robot, scripts/send_grace.py) uses the same item and the same
     fallback, so the phone and the app always agree.
   - Notifications: the phone gives us a "push subscription" (an address only the push service can use). We encrypt it
     to the robot's public key before it leaves the phone, then save it in her Drive (99 System/push-subscription.json).
     A Claude session or the weekly scout copies that sealed blob into config/push-subscriptions.json; only the robot,
     holding the private key in GitHub Secrets, can open it. Nothing readable about her phone goes into the public repo. */
import { esc, toast, copyText } from './util.js';
import { connected, putJSONFile, DIR } from './drive.js';

// Public half of the robot's key (VAPID). Safe to publish; the private half lives only in GitHub Secrets.
export const VAPID_PUBLIC = 'BEDTJLXyKh7U7SyS1ABceUYcdVDg7Ue4KXn8UkZ1ZlCXoOxvwAhaf6wNEdIX7zlAQW5y9SiAUP2ExN5jf20LJqk';
export const SUB_FILE = DIR.sys + '/push-subscription.json';
const SEALED_KEY = 'cornelieur.push.sealed';
const EP_KEY = 'cornelieur.push.ep';        // the endpoint last sealed and saved to Drive (iPhones can change it quietly)
const DAY = 86400000;

export const londonDate = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

let mem = null;
export async function loadGrace() {
  if (mem) return mem;
  try {
    const r = await fetch('data/daily-grace.json', { cache: 'no-cache' });
    const j = await r.json();
    mem = (j.items || []).filter(x => x && x.date && x.line).sort((a, b) => a.date < b.date ? -1 : 1);
  } catch (_) { mem = []; }
  return mem;
}

// Today's item. If the scout missed a week, rotate through earlier days so it never shows the same one two days running.
// Same rule as pick_for() in scripts/send_grace.py: keep them in step.
export function pickFor(items, date) {
  const exact = items.find(x => x.date === date);
  if (exact) return exact;
  const past = items.filter(x => x.date < date);
  const pool = past.length ? past : items;
  if (!pool.length) return null;
  const n = Math.floor(Date.parse(date + 'T00:00:00Z') / DAY);
  return pool[((n % pool.length) + pool.length) % pool.length];
}
export const pastGraces = (items, date) => items.filter(x => x.date <= date).reverse();
const fmt = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/* ---------- Today ---------- */
export async function mountTodayGrace(box) {
  if (!box) return;
  const items = await loadGrace();
  const g = pickFor(items, londonDate());
  if (!g) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `
    <div class="eyebrow">🌸 A little grace for today</div>
    <p class="grace-line">${esc(g.line)}</p>
    <details class="grace-more"><summary>Read a little more</summary>
      <p>${esc(g.words || '')}</p>
      ${g.quote ? `<p class="grace-quote">“${esc(g.quote.text)}”<br><small class="muted">${esc(g.quote.by)}</small></p>` : ''}
    </details>
    <p class="grace-verse">“${esc(g.verse.text)}”<br><a href="${esc(g.verse.url)}" target="_blank" rel="noopener">${esc(g.verse.ref)}</a></p>
    <div class="grace-bell" id="graceBell"></div>`;
  bellLink(box.querySelector('#graceBell'));
  resyncPush();
}

/* ---------- Learn archive (small) ---------- */
export async function mountGraceArchive(box) {
  if (!box) return;
  const items = await loadGrace();
  const past = pastGraces(items, londonDate());
  if (!past.length) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<details><summary><span class="eyebrow" style="margin:0">🌸 Little graces</span>
      <b>${past.length} gentle day${past.length > 1 ? 's' : ''} so far</b><small class="muted"> · tap to look back</small></summary>
    <div class="grace-list">${past.slice(0, 60).map(g => `
      <details class="grace-item"><summary><small class="muted">${fmt(g.date)}</small> ${esc(g.line)}</summary>
        <p>${esc(g.words || '')}</p>
        ${g.quote ? `<p class="grace-quote">“${esc(g.quote.text)}” <small class="muted">${esc(g.quote.by)}</small></p>` : ''}
        <p class="grace-verse">“${esc(g.verse.text)}” <a href="${esc(g.verse.url)}" target="_blank" rel="noopener">${esc(g.verse.ref)}</a></p>
      </details>`).join('')}</div>
    <p class="grace-credit">Scripture texts are taken from the New American Bible, revised edition © 2010, 1991, 1986, 1970 Confraternity of Christian Doctrine, Washington, D.C. All rights reserved.</p>
  </details>`;
}

/* ---------- Morning notification ---------- */
const isInstalled = () => navigator.standalone === true || (!!window.matchMedia && matchMedia('(display-mode: standalone)').matches);
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// serviceWorker.ready never settles if the worker failed to register: don't let the page wait forever.
const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('no service worker')), 8000))]);
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export async function pushState() {
  if (!pushSupported()) return isIOS() && !isInstalled() ? 'needs-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  try {
    const reg = await swReady();
    const sub = await reg.pushManager.getSubscription();
    if (sub) return 'on';
  } catch (_) { return 'unsupported'; }
  return 'off';
}

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };

// Seal the subscription for the robot: ECDH (P-256) with its public key -> SHA-256 -> AES-GCM. Mirrored in scripts/send_grace.py.
export async function seal(obj) {
  const subtle = crypto.subtle;
  const robot = await subtle.importKey('raw', unb64u(VAPID_PUBLIC), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const eph = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'ECDH', public: robot }, eph.privateKey, 256);
  const key = await subtle.importKey('raw', await subtle.digest('SHA-256', bits), 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  return { v: 1, epk: b64u(await subtle.exportKey('raw', eph.publicKey)), iv: b64u(iv), ct: b64u(ct) };
}

async function sealedRecord(sub) {
  const j = sub.toJSON();
  return { added: new Date().toISOString().slice(0, 10), device: isIOS() ? 'iPhone' : 'browser',
    sealed: await seal({ endpoint: j.endpoint, keys: j.keys }) };
}

async function saveSealed(sub) {
  const rec = await sealedRecord(sub);
  localStorage.setItem(SEALED_KEY, JSON.stringify(rec));
  if (!connected()) return false;
  try { await putJSONFile(SUB_FILE, rec); localStorage.setItem(EP_KEY, sub.endpoint); return true; } catch (_) { return false; }
}

// On each open of Today: if the phone's address changed, or it never reached Drive, seal and save it again (quietly).
export async function resyncPush() {
  try {
    if (!pushSupported() || Notification.permission !== 'granted' || !connected()) return;
    const reg = await swReady();
    const sub = await reg.pushManager.getSubscription();
    if (sub && localStorage.getItem(EP_KEY) !== sub.endpoint) await saveSealed(sub);
  } catch (_) {}
}

export async function turnOn() {
  const perm = await Notification.requestPermission();   // must come straight from a tap (iOS rule)
  if (perm !== 'granted') { toast('No worries. You can turn it on later in Settings.'); return 'off'; }
  const reg = await swReady();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(VAPID_PUBLIC) });
  const saved = await saveSealed(sub);
  toast(saved ? 'Lovely 🌸 A little grace will arrive each morning, starting within a few days.' : 'Turned on 🌸 One more step: tap “Copy code for Ejak” in Settings and send it to him.');
  return 'on';
}

export async function turnOff() {
  try { const reg = await swReady(); const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (_) {}
  localStorage.removeItem(SEALED_KEY); localStorage.removeItem(EP_KEY);
  if (connected()) { try { await putJSONFile(SUB_FILE, { off: new Date().toISOString().slice(0, 10) }); } catch (_) {} }
  toast('Morning notifications are off. The little grace is still on Today.');
}

// A quiet link under today's grace, only while notifications could be turned on.
async function bellLink(box) {
  if (!box) return;
  const st = await pushState();
  if (st !== 'off') { box.innerHTML = ''; return; }
  box.innerHTML = `<button type="button" class="linkbtn">🔔 Get this on your phone each morning</button>`;
  box.querySelector('button').onclick = async () => { await turnOn(); bellLink(box); };
}

// Settings: the full control.
export async function mountPushSettings(box) {
  if (!box) return;
  const st = await pushState();
  const sealed = localStorage.getItem(SEALED_KEY);
  const msg = {
    'needs-install': `On iPhone, notifications only work in the home-screen app. Add Cornelieur to your home screen (above), open it from the icon, and come back here.`,
    unsupported: `This browser can't show notifications. Try the home-screen app on your iPhone, or Chrome.`,
    blocked: `Notifications are blocked for Cornelieur. On iPhone: Settings → Notifications → Cornelieur → Allow Notifications.`,
    off: `Each morning, a short line of encouragement and a Bible verse, the same one you see on Today. Nothing about work, ever.`,
    on: `On 🌸 A little grace arrives each morning.`,
  }[st];
  box.innerHTML = `<p class="muted" style="margin-top:0">${msg}</p>
    ${st === 'off' ? `<button class="btn" id="pushOn">Turn on morning notifications</button>` : ''}
    ${st === 'on' ? `<div class="row"><button class="btn ghost" id="pushOff">Turn off</button>${sealed ? `<button class="btn soft" id="pushCopy">Copy code for Ejak</button>` : ''}</div>
      ${sealed ? `<p class="muted" style="font-size:13px;margin-bottom:0">If no notification has come after a few days, copy the code and send it to Ejak. It's sealed, so it's safe to send by chat.</p>` : ''}` : ''}`;
  const on = box.querySelector('#pushOn'); if (on) on.onclick = async () => { await turnOn(); mountPushSettings(box); };
  const off = box.querySelector('#pushOff'); if (off) off.onclick = async () => { await turnOff(); mountPushSettings(box); };
  const cp = box.querySelector('#pushCopy'); if (cp) cp.onclick = () => copyText('CORNELIEUR-PUSH ' + btoa(sealed));
}
