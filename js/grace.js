/* A little grace: one gentle line, a few warm words and a Bible verse (NABRE) for each day.
   - Each item also has `push` {title, body, silent?}: exactly what the lock screen shows (the title is the bold first
     line, the message itself), and `voice` (verse, writer, saint, saying, affirm, soothe, encourage, blessing, smile).
     Old items without `push` still work: Today and the archive fall back on `line`.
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

// Each date has a 'morning' and a 'night' item (items without a slot count as morning).
// If the scout missed a week, rotate through earlier items of the same slot so the same one never shows two days running.
// Same rule as pick_for() in scripts/send_grace.py: keep them in step.
export const slotOf = x => x.slot === 'night' ? 'night' : 'morning';
export function pickFor(items, date, slot = 'morning') {
  const mine = items.filter(x => slotOf(x) === slot);
  const exact = mine.find(x => x.date === date);
  if (exact) return exact;
  const past = mine.filter(x => x.date < date);
  const pool = past.length ? past : mine;
  if (!pool.length) return null;
  const n = Math.floor(Date.parse(date + 'T00:00:00Z') / DAY);
  return pool[((n % pool.length) + pool.length) % pool.length];
}
// Which grace fits right now (London time): night from 17:00; before 05:00 it is still last night.
export function nowSlot(d = new Date()) {
  const h = +d.toLocaleString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hour12: false }) % 24;
  if (h < 5) return { date: londonDate(new Date(d.getTime() - 6 * 3600e3)), slot: 'night' };
  return { date: londonDate(d), slot: h >= 17 ? 'night' : 'morning' };
}
// Everything already "delivered": earlier dates, and today's morning (plus tonight's once it is evening).
export function pastGraces(items, d = new Date()) {
  const { date, slot } = nowSlot(d);
  return items.filter(x => x.date < date || (x.date === date && (slotOf(x) === 'morning' || slot === 'night')))
    .sort((a, b) => a.date === b.date ? (slotOf(a) === 'night' ? -1 : 1) : (a.date < b.date ? 1 : -1));
}
// The notification's headline (push.title) leads; the longer line sits under it when they differ.
const head = g => (g.push && g.push.title) || g.line;
const subLine = g => head(g) !== g.line ? `<p class="grace-sub">${esc(g.line)}</p>` : '';
const ICON = { morning: '☀️', night: '🌙' };
const quoteHTML = q => q ? `<p class="grace-quote">“${esc(q.text)}”${q.note ? `<br><small class="muted">${esc(q.note)}</small>` : ''}<br><small class="muted">— ${esc(q.by)}${q.origin && q.origin !== q.by ? ` · ${esc(q.origin)}` : ''}${q.source ? ` · ${esc(q.source)}` : ''}</small></p>` : '';
const fmt = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/* ---------- Today ---------- */
export async function mountTodayGrace(box, want) {
  if (!box) return;
  const items = await loadGrace();
  const now = nowSlot();
  const slot = want || now.slot;
  const g = pickFor(items, now.date, slot);
  if (!g) { box.hidden = true; return; }
  const other = slot === 'night' ? 'morning' : 'night';
  const otherReady = other === 'morning' || now.slot === 'night';   // tonight's stays a surprise until the evening
  box.hidden = false;
  box.classList.toggle('grace-night', slot === 'night');
  box.innerHTML = `
    <div class="eyebrow">${slot === 'night' ? '🌙 A little grace for tonight' : '🌸 A little grace for today'}</div>
    <p class="grace-line">${esc(head(g))}</p>
    ${subLine(g)}
    <details class="grace-more"><summary>Read a little more</summary>
      <p>${esc(g.words || '')}</p>
      ${quoteHTML(g.quote)}
    </details>
    <p class="grace-verse">“${esc(g.verse.text)}”<br><a href="${esc(g.verse.url)}" target="_blank" rel="noopener">${esc(g.verse.ref)}</a></p>
    ${otherReady && pickFor(items, now.date, other) ? `<button type="button" class="linkbtn grace-swap">${ICON[other]} ${other === 'night' ? "Tonight's" : "This morning's"}</button>` : ''}
    <div class="grace-bell" id="graceBell"></div>`;
  const sw = box.querySelector('.grace-swap'); if (sw) sw.onclick = () => mountTodayGrace(box, other);
  bellLink(box.querySelector('#graceBell'));
  resyncPush();
}

/* ---------- Learn archive (small) ---------- */
export async function mountGraceArchive(box) {
  if (!box) return;
  const items = await loadGrace();
  const past = pastGraces(items);
  if (!past.length) { box.hidden = true; return; }
  const days = new Set(past.map(x => x.date)).size;
  box.hidden = false;
  box.innerHTML = `<details><summary><span class="eyebrow" style="margin:0">🌸 Little graces</span>
      <b>${days} gentle day${days > 1 ? 's' : ''} so far</b><small class="muted"> · tap to look back</small></summary>
    <div class="grace-list">${past.slice(0, 120).map(g => `
      <details class="grace-item"><summary><small class="muted">${ICON[slotOf(g)]} ${fmt(g.date)}</small> ${esc(head(g))}</summary>
        ${subLine(g)}
        <p>${esc(g.words || '')}</p>
        ${quoteHTML(g.quote)}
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
  toast(saved ? 'Lovely 🌸 A little grace will arrive each morning and night.' : 'Turned on 🌸 One more step: tap “Copy code for Ejak” in Settings and send it to him.');
  return 'on';
}

export async function turnOff() {
  try { const reg = await swReady(); const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (_) {}
  localStorage.removeItem(SEALED_KEY); localStorage.removeItem(EP_KEY);
  if (connected()) { try { await putJSONFile(SUB_FILE, { off: new Date().toISOString().slice(0, 10) }); } catch (_) {} }
  toast('Notifications are off. The little grace is still on Today.');
}

// A quiet link under today's grace, only while notifications could be turned on.
async function bellLink(box) {
  if (!box) return;
  const st = await pushState();
  if (st !== 'off') { box.innerHTML = ''; return; }
  box.innerHTML = `<button type="button" class="linkbtn">🔔 Get these on your phone, morning and night</button>`;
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
    off: `Twice a day, a few gentle words: sometimes a Bible verse, sometimes a line from a writer or a saint, sometimes just something kind. One in the morning (about 8am, a bit later on your days off) and one when you're home after your shift (about 11pm). They come quietly, with nothing to do or answer.`,
    on: `On 🌸 A little grace arrives quietly each morning (about 8am, later on your days off) and each night (about 11pm).`,
  }[st];
  box.innerHTML = `<p class="muted" style="margin-top:0">${msg}</p>
    ${st === 'off' ? `<button class="btn" id="pushOn">Turn on notifications</button>` : ''}
    ${st === 'on' ? `<div class="row"><button class="btn ghost" id="pushOff">Turn off</button>${sealed ? `<button class="btn soft" id="pushCopy">Copy code for Ejak</button>` : ''}</div>
      ${sealed ? `<p class="muted" style="font-size:13px;margin-bottom:0">If no notification has come after a few days, copy the code and send it to Ejak. It's sealed, so it's safe to send by chat.</p>` : ''}` : ''}`;
  const on = box.querySelector('#pushOn'); if (on) on.onclick = async () => { await turnOn(); mountPushSettings(box); };
  const off = box.querySelector('#pushOff'); if (off) off.onclick = async () => { await turnOff(); mountPushSettings(box); };
  const cp = box.querySelector('#pushCopy'); if (cp) cp.onclick = () => copyText('CORNELIEUR-PUSH ' + btoa(sealed));
}
