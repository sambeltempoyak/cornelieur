// Google Drive "server" client. Talks to the Apps Script web app (apps-script/Code.gs).
import { S, replaceState, toast, modal } from './util.js';
import { DIR_MAP } from './folders.js';

const CFG_KEY = 'cornelieur.drive';

/* ---- Folder design (everything lives under the Drive root folder) ---- */
export const DIR = DIR_MAP;
export const FILE_INDEX = DIR.sys + '/files-index.json';
export const STATE_FILE = DIR.sys + '/progress.json';

/* ---- connection settings (kept only in this browser, never in the GitHub repo) ---- */
export const driveCfg = () => { try { return JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); } catch (_) { return null; } };
export const setDriveCfg = c => { if (c) localStorage.setItem(CFG_KEY, JSON.stringify(c)); else localStorage.removeItem(CFG_KEY); };
export const connected = () => { const c = driveCfg(); return !!(c && c.url && (c.token || c.key)); };
export const signedInGh = () => { const c = driveCfg(); return !!(c && c.url && c.token); };

/* ---- the Drive script's public address (config/drive.json) ----
   Published so a new device only needs "Sign in with GitHub". That is safe only because the server (v3)
   lets in just the GitHub accounts it lists and the old passcode is switched off (ALLOW_PASSCODE = false). */
let publicUrl = null;
export async function loadPublicUrl() {
  if (publicUrl !== null) return publicUrl;
  try {
    const j = await (await fetch('config/drive.json', { cache: 'no-store' })).json();
    publicUrl = /^https:\/\/script\.google\.com\//.test(String(j.url || '').trim()) ? String(j.url).trim() : '';
  } catch (_) { publicUrl = ''; }
  if (publicUrl) { const c = driveCfg() || {}; if (c.url !== publicUrl) setDriveCfg({ ...c, url: publicUrl, sync: c.sync !== false }); }
  return publicUrl;
}
/* Called when the server no longer accepts this device (session expired or signed out, or passcode switched off). */
function lostAccess() {
  const c = driveCfg(); if (c) { delete c.token; delete c.login; delete c.key; setDriveCfg(c); }
  window.dispatchEvent(new Event('cornelieur:signedout'));
}

export async function call(action, payload = {}) {
  const c = driveCfg();
  if (!c || !c.url) throw new Error('Google Drive is not connected yet (Settings → Google Drive).');
  let r;
  try {
    // No custom headers on purpose: keeps this a "simple" request so the browser does not need a CORS pre-flight.
    r = await fetch(c.url, { method: 'POST', body: JSON.stringify({ key: c.key || '', token: c.token || '', action, ...payload }) });
  } catch (e) { throw new Error('Could not reach your Drive script (offline, or the URL is wrong).'); }
  let j;
  try { j = await r.json(); } catch (_) { throw new Error('The Drive script answered with something unexpected. Check the Web app URL and that access is set to "Anyone".'); }
  if (!j.ok && (j.signedOut || (j.error === 'Wrong passcode' && !c.token))) lostAccess();
  if (!j.ok) { const err = new Error(j.signedOut || j.error === 'Wrong passcode' ? 'This device needs to sign in with GitHub again.' : (j.error || 'Drive error')); err.notFound = !!j.notFound; err.signedOut = !!j.signedOut; throw err; }
  return j;
}

export const ping = () => call('ping');
/** Which sign-in methods the Drive server offers. Servers before v3 only know the passcode. */
export async function authMethods(url) {
  try {
    const r = await fetch(url, { method: 'POST', body: JSON.stringify({ action: 'hello' }) });
    const j = await r.json();
    return j.ok && Array.isArray(j.auth) ? j.auth : ['passcode'];
  } catch (_) { return ['passcode']; }
}
/** Everything the server's "hello" says (v4 adds pair: true = it can hand a sign-in over to the installed app). */
const helloMem = {};
export async function serverInfo(url) {
  if (helloMem[url]) return helloMem[url];
  try {
    const j = await (await fetch(url, { method: 'POST', body: JSON.stringify({ action: 'hello' }) })).json();
    if (j && j.ok) return (helloMem[url] = j);
  } catch (_) {}
  return { ok: false, auth: ['passcode'] };
}
export const serverInfoNow = url => helloMem[url] || null;
/** The installed app asks whether the browser has finished signing in for its pair code. */
export async function claimSession(url, pair) {
  try { return await (await fetch(url, { method: 'POST', body: JSON.stringify({ action: 'claim', pair }) })).json(); }
  catch (_) { return { ok: false, offline: true }; }
}
/** Start "Sign in with GitHub": the Drive server sends her to GitHub and back to #/signedin/… */
export const githubLoginUrl = url => url + (url.includes('?') ? '&' : '?') + 'action=login';
export async function signOut() { try { await call('logout'); } catch (_) {} const c = driveCfg(); if (c) { delete c.token; delete c.login; setDriveCfg(c); } }
export const list = path => call('list', { path: path || '' }).then(j => j.files);
export const putText = (path, text, mime = 'text/plain') => call('put', { path, text, mime }).then(j => j.file);
export const getText = async path => { try { return (await call('get', { path })).text; } catch (e) { if (e.notFound) return null; throw e; } };
export const del = path => call('del', { path });
export const move = (from, to) => call('move', { from, to }).then(j => j.file);
export const fetchPage = url => call('fetch', { url });

export function blobToB64(blob) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result).split(',')[1] || '');
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(blob);
  });
}
export async function putFile(path, blob, mime) {
  return call('put', { path, b64: await blobToB64(blob), mime: mime || blob.type || 'application/octet-stream' }).then(j => j.file);
}
export async function getBlob(path, mime) {
  const j = await call('get', { path, as: 'b64' });
  const bin = atob(j.b64); const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: mime || j.mime });
}

/* ---- JSON helpers ---- */
export async function getJSONFile(path, fallback = null) {
  const t = await getText(path); if (t == null) return fallback;
  try { return JSON.parse(t); } catch (_) { return fallback; }
}
export const putJSONFile = (path, obj) => putText(path, JSON.stringify(obj), 'application/json');

/* ---- progress sync (so phone and laptop share the same progress) ---- */
let pushTimer = null, syncing = false, lastPushed = 0;
export function autoSyncOn() { const c = driveCfg(); return !!(c && c.url && c.sync !== false); }

export async function pushState(manual) {
  if (!connected()) return;
  syncing = true;
  try {
    const st = S();
    await putJSONFile(STATE_FILE, { app: 'cornelieur', updatedAt: st.updatedAt || Date.now(), state: st });
    lastPushed = Date.now();
    if (manual) toast('Progress saved to your Drive');
  } catch (e) { if (manual) toast(e.message); }
  finally { syncing = false; }
}
export async function pullState() {
  const j = await getJSONFile(STATE_FILE, null);
  if (!j || !j.state) return null;
  return j;
}
window.addEventListener('cornelieur:saved', () => {
  if (!autoSyncOn() || syncing) return;
  clearTimeout(pushTimer); pushTimer = setTimeout(() => pushState(false), 9000);
});

/** On app start: if Drive holds newer progress than this device, offer to load it. */
export async function initSync() {
  if (!autoSyncOn()) return;
  try {
    const remote = await pullState();
    const mine = S().updatedAt || 0;
    if (!remote) { if (mine) pushState(false); return; }
    if (remote.updatedAt > mine + 2000) {
      modal(`<h2>Newer progress found on Drive</h2>
        <p class="muted">Your Drive has progress saved on ${new Date(remote.updatedAt).toLocaleString('en-GB')} (another device, maybe your phone).</p>
        <div class="row"><button class="btn" id="dLoad">Load it on this device</button><button class="btn ghost" data-close>Keep this device's</button></div>`, (m, close) => {
        m.querySelector('#dLoad').onclick = () => { replaceState(remote.state); close(); toast('Progress loaded from Drive'); location.reload(); };
      });
    } else if (mine > remote.updatedAt + 2000) pushState(false);
  } catch (e) { /* offline or not reachable: stay silent */ }
}

/* ---- file index (what has been filed where) ---- */
let indexMem = null;
export async function loadIndex(force) {
  if (indexMem && !force) return indexMem;
  indexMem = (await getJSONFile(FILE_INDEX, { files: [] })) || { files: [] };
  if (!Array.isArray(indexMem.files)) indexMem.files = [];
  return indexMem;
}
export async function saveIndex(idx) { indexMem = idx; await putJSONFile(FILE_INDEX, idx); }

export const safeName = s => String(s || 'untitled').replace(/[\\/<>:"|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'untitled';
