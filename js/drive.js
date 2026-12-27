// Google Drive "server" client. Talks to the Apps Script web app (apps-script/Code.gs).
import { S, replaceState, toast, modal } from './util.js';
import { DIR_MAP } from './folders.js';
import { session, crxSignOut, sessionEnded } from './crx.js';

const CFG_KEY = 'cornelieur.drive';

/* ---- Folder design (everything lives under the Drive root folder) ---- */
export const DIR = DIR_MAP;
export const FILE_INDEX = DIR.sys + '/files-index.json';
export const STATE_FILE = DIR.sys + '/progress.json';

/* ---- connection settings (kept only in this browser, never in the GitHub repo) ---- */
export const driveCfg = () => { try { return JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); } catch (_) { return null; } };
export const setDriveCfg = c => { if (c) localStorage.setItem(CFG_KEY, JSON.stringify(c)); else localStorage.removeItem(CFG_KEY); };
export const connected = () => { const c = driveCfg(); return !!(c && c.url && (c.token || c.key)); };
export const signedIn = () => { const c = driveCfg(); return !!(c && c.url && c.token); };

/* ---- the Drive script's public address (config/drive.json) ----
   Published so a new device only needs to sign in. That is safe only because the server lets in just the
   accounts it lists and the old passcode is switched off (ALLOW_PASSCODE = false). */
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

/** Her sign-in from the game (crx.js) in exchange for one the Drive server knows. Resolves when this device is in. */
let entering = null;
export const enter = () => entering ||= (async () => {
  const url = await loadPublicUrl(), s = session();
  if (!url || !s) throw new Error('Please sign in.');
  if (!((await serverInfo(url)).auth || []).includes('crx')) throw Object.assign(new Error('The Drive server does not know this sign-in yet.'), { notYet: true });
  let j;
  try { j = await (await fetch(url, { method: 'POST', body: JSON.stringify({ action: 'crx', crx: s.token }) })).json(); }
  catch (_) { throw new Error('Could not reach your Drive. Check the connection and try again.'); }
  if (j.badSession) sessionEnded(s.token);
  if (!j.ok || !j.token) throw Object.assign(new Error(j.error || 'Please try again.'), { notAllowed: !!j.notAllowed });
  const c = driveCfg() || {}; delete c.key;
  setDriveCfg({ ...c, url, token: j.token, login: j.login || '', via: 'google', sync: c.sync !== false });
})().finally(() => { entering = null; });

export async function call(action, payload = {}, again = false) {
  const c = driveCfg();
  if (!c || !c.url) throw new Error('Google Drive is not connected yet (Settings → Google Drive).');
  let r;
  try {
    // No custom headers on purpose: keeps this a "simple" request so the browser does not need a CORS pre-flight.
    r = await fetch(c.url, { method: 'POST', body: JSON.stringify({ key: c.key || '', token: c.token || '', action, ...payload }) });
  } catch (e) { throw new Error('Could not reach your Drive script (offline, or the URL is wrong).'); }
  let j;
  try { j = await r.json(); } catch (_) { throw new Error('The Drive script answered with something unexpected. Check the Web app URL and that access is set to "Anyone".'); }
  // This device's Drive session ended: with the game's sign-in still good, a new one is fetched without asking her.
  if (!j.ok && j.signedOut && !again && action !== 'logout' && session()) { if (await enter().then(() => true, () => false)) return call(action, payload, true); }
  if (!j.ok && (j.signedOut || (j.error === 'Wrong passcode' && !c.token))) lostAccess();
  if (!j.ok) { const err = new Error(j.signedOut || j.error === 'Wrong passcode' ? 'Please sign in again on this device.' : (j.error || 'Drive error')); err.notFound = !!j.notFound; err.signedOut = !!j.signedOut; throw err; }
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
  return { ok: false, auth: [] };       // no answer: nothing is offered now, the next look asks again
}
export const serverInfoNow = url => helloMem[url] || null;
/** The installed app asks whether the browser has finished signing in for its pair code. */
export async function claimSession(url, pair) {
  try { return await (await fetch(url, { method: 'POST', body: JSON.stringify({ action: 'claim', pair }) })).json(); }
  catch (_) { return { ok: false, offline: true }; }
}
/** Start "Sign in with GitHub": the Drive server sends her to GitHub and back to #/signedin/… */
export const githubLoginUrl = url => url + (url.includes('?') ? '&' : '?') + 'action=login';
export async function signOut() { try { await call('logout'); } catch (_) {} await crxSignOut(); const c = driveCfg(); if (c) { delete c.token; delete c.login; setDriveCfg(c); } }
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
// `updatedAt` of this device's progress when it last was the same as Drive's
const LEVEL = 'cornelieur.level', leveled = () => +localStorage.getItem(LEVEL) || 0, level = at => { try { localStorage.setItem(LEVEL, String(at || 0)); } catch (_) {} };
export function autoSyncOn() { const c = driveCfg(); return !!(c && c.url && c.sync !== false); }

export async function pushState(manual) {
  if (!connected()) return;
  syncing = true;
  try {
    const st = S(), upTo = st.updatedAt;      // she may change something while this travels
    await putJSONFile(STATE_FILE, { app: 'cornelieur', updatedAt: st.updatedAt || Date.now(), state: st });
    lastPushed = Date.now(); level(upTo);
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
      // Nothing was changed on this device since it last matched Drive: take the newer progress without a question.
      if (!mine || mine === leveled()) { replaceState(remote.state); level(S().updatedAt); toast('Up to date with your other device'); if (!/^#\/(lesson|setup)/.test(location.hash)) window.dispatchEvent(new Event('hashchange')); return; }
      modal(`<h2>Which progress shall we keep?</h2>
        <p class="muted">This device and your other one were both used without a connection in between. The other one was last saved on ${new Date(remote.updatedAt).toLocaleString('en-GB')}.</p>
        <div class="row"><button class="btn" id="dLoad">Take the other one</button><button class="btn ghost" data-close>Keep this one</button></div>`, (m, close) => {
        m.querySelector('#dLoad').onclick = () => { replaceState(remote.state); level(S().updatedAt); close(); toast('Progress loaded from Drive'); location.reload(); };
      });
    } else if (mine > remote.updatedAt + 2000) pushState(false);
    else level(mine);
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
