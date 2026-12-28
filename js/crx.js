// The bridge to the game, Cornelieur Rx: its sign-in, and Ocha's own figure.
//
// Both apps live on the same site, so in one browser Cornelieur can use the sign-in the game already has. It only
// ever READS what the game keeps on the device (crx-account, crx-save-05, the her-kit-… files) and never writes there:
// that is her game. An app on an iPhone's home screen has storage of its own; there she signs in once with Google.
//
// Her figure's files are private (her face). They are not in either repo: the game's server hands them to accounts
// Ejak approved, and this device keeps a copy that is removed on sign-out or when the approval ends.

export const GAME = new URL('../CornelieurRx/', document.baseURI).href;
const KEY = 'cornelieur.crx', OUT = 'cornelieur.crxOut', DEAD = 'cornelieur.crxDead';
const NOTE = 'cornelieur.kit', LOOK = 'cornelieur.coachLook', STORE = 'cornelieur-kit';   // sw.js leaves STORE alone
const CFG = {   // the game's public addresses; its config.json is asked first, in case they moved
  api: 'https://script.google.com/macros/s/AKfycbx35w4091gRq08YHe_nrS8-TldvCRDXULaezAeRaINHqFaMQ3OuJGautAYHXSBtbjb6/exec',
  googleClientId: '104355065613-39hb9l3uknt749q8ca2nu4vjvf62pan2.apps.googleusercontent.com',
};
const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* full or private: asked for again next time */ } };
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);

let cfgOnce = null;
const config = () => cfgOnce ||= within(fetch(GAME + 'config.json').then(r => r.json()), 3000)
  .then(j => { for (const k in CFG) if (j[k]) CFG[k] = j[k]; }, () => {}).then(() => CFG);

/* ---------- the game's session ---------- */
/** { token, user, own }: her sign-in here, or the one the game has in this browser; null when there is none. */
export function session() {
  const mine = read(KEY); if (mine && mine.token) return { ...mine, own: true };
  if (localStorage.getItem(OUT)) return null;                      // she signed out here: do not walk back in by the game's door
  const g = read('crx-account');
  return g && g.token && g.user && sessionStorage.getItem(DEAD) !== g.token ? { token: g.token, user: g.user, own: false } : null;
}
export class CrxError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

async function post(fn, ...args) {
  const { api } = await config();
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
  let j;
  try {
    // text/plain keeps this a "simple" request: Apps Script cannot answer a browser's pre-flight
    j = await (await fetch(api, { method: 'POST', body: JSON.stringify({ fn, args }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: stop.signal })).json();
  } catch (_) { throw new CrxError('NETWORK', 'Could not reach the sign-in server. Check the connection and try again.'); }
  finally { clearTimeout(t); }
  if (!j.ok) throw new CrxError(j.code || 'SERVER', j.error || 'The server said no. Try again in a moment.');
  return j.result;
}
/** A request as the signed-in person. A session that ended is forgotten here. */
async function ask(fn, ...args) {
  const s = session(); if (!s) throw new CrxError('SIGNED_OUT', 'Please sign in.');
  try { return await post(fn, s.token, ...args); }
  catch (e) { if (e.code === 'SIGNED_OUT') sessionEnded(s.token); throw e; }
}
export function sessionEnded(token) {
  const mine = read(KEY);
  if (mine && mine.token === token) localStorage.removeItem(KEY); else sessionStorage.setItem(DEAD, token);
}
/** Signs out here. The game keeps its own sign-in. */
export async function crxSignOut() {
  const s = session(); localStorage.removeItem(KEY); localStorage.setItem(OUT, '1'); localStorage.removeItem(LOOK);
  await forgetKit();
  try { globalThis.google.accounts.id.disableAutoSelect(); } catch (_) { /* not loaded */ }
  if (s && s.own) post('logout', s.token).catch(() => { /* it ends by itself */ });
}

/* ---------- Google's button ---------- */
let gsi = null;
const loadGoogle = () => globalThis.google?.accounts?.id ? Promise.resolve() : gsi ||= new Promise((ok, no) => {
  const el = document.createElement('script'); el.src = 'https://accounts.google.com/gsi/client'; el.async = true;
  el.onload = () => ok(); el.onerror = () => { gsi = null; el.remove(); no(new CrxError('NETWORK', 'Could not reach Google. Check the connection and try again.')); };
  document.head.appendChild(el);
});
/** Draws Google's button in `el`. onDone(session) after a sign-in, onFail(message) when it did not work. */
export async function googleButton(el, onDone, onFail) {
  try {
    const [{ googleClientId }] = await Promise.all([config(), loadGoogle()]);
    const id = globalThis.google.accounts.id;
    id.initialize({ client_id: googleClientId, auto_select: false, cancel_on_tap_outside: true, ux_mode: 'popup', itp_support: true,
      use_fedcm_for_button: false,      // Google's own window: the browser's built-in account picker fails without a word where it cannot be shown
      callback: async r => {
        if (!r || !r.credential) return;
        el.classList.add('wait');
        try {
          const got = await post('google', r.credential);
          write(KEY, { token: got.token, user: got.user }); localStorage.removeItem(OUT);
          await onDone(session());
        } catch (e) { onFail(e.message); } finally { el.classList.remove('wait'); }
      } });
    el.innerHTML = '';
    id.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', logo_alignment: 'left', width: Math.min(320, Math.max(220, el.clientWidth || 280)) });
  } catch (e) { onFail(e.message); }
}

/* ---------- what she wears in the game ---------- */
const lookOf = s => s && typeof s === 'object' ? { wear: s.wear || 'C001', hair: s.hair || 'B001', dyes: s.dyes || {}, owned: s.owned || [], hairs: s.hairs || [] } : null;
export const lastLook = () => read(LOOK) || { wear: 'C001', hair: 'B001', dyes: {}, owned: ['C001'], hairs: ['B001'] };
export const hasLook = () => !!read(LOOK);
export async function gameLook() {
  const s = session(); if (!s) return lastLook();
  try {
    const save = (!s.own && read('crx-save-05')) || JSON.parse((await ask('loadSave')).save || 'null');
    const l = lookOf(save); if (l) write(LOOK, l);
  } catch (_) { /* as last seen */ }
  return lastLook();
}

/* ---------- her files ---------- */
export async function forgetKit() {
  localStorage.removeItem(NOTE);
  try { await caches.delete(STORE); } catch (_) { /* no cache here */ }
}
const TYPES = { glb: 'model/gltf-binary', webp: 'image/webp', json: 'application/json' };
const unpack = (name, b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Blob([u], { type: TYPES[name.split('.').pop()] || 'application/octet-stream' }); };

/** Her files as the game's figure asks for them: { has(name), url(name) }. Throws when this account may not have them. */
export async function openKit() {
  if (!session()) throw new CrxError('SIGNED_OUT', 'Please sign in.');
  const news = ask('kitInfo').then(i => { const n = { version: i.version, sizes: i.files, at: i.at || {} }; write(NOTE, n); return n; });
  news.catch(async e => { if (e.code === 'NOT_APPROVED' || e.code === 'SIGNED_OUT') { await forgetKit(); dispatchEvent(new Event('cornelieur:nocoach')); } });
  const known = read(NOTE);
  let info;
  try { info = await (known ? within(news, 4000) : news); }        // a slow server does not keep her waiting: what this device has will do
  catch (e) { if (!known || e.code === 'NOT_APPROVED' || e.code === 'SIGNED_OUT') throw e; info = known; }

  const store = await caches.open(STORE).catch(() => null);
  const keyOf = n => new URL('/__coach/' + encodeURIComponent(n) + '?at=' + (info.at[n] || info.version), location.origin).href;
  const game = read('crx-kit');                                    // the same file, already on this device for the game
  async function kept(n) {
    const hit = store && await store.match(keyOf(n)); if (hit) return hit.blob();
    if (!game || !game.at || !info.at[n] || game.at[n] !== info.at[n] || !(await caches.has('her-kit-' + game.version))) return null;
    const theirs = await (await caches.open('her-kit-' + game.version)).match('/__her/' + encodeURIComponent(n));
    return theirs ? theirs.blob() : null;
  }
  if (store) store.keys().then(ks => { const now = new Set(Object.keys(info.sizes).map(keyOf)); for (const k of ks) if (!now.has(k.url)) store.delete(k); }).catch(() => {});

  // files asked for in the same moment travel together
  let waiting = new Map(), timer = 0;
  async function flush() {
    const batch = waiting; waiting = new Map(); timer = 0; let names = [...batch.keys()];
    try {
      while (names.length) {
        const got = await ask('kitFiles', names);
        for (const [n, f] of Object.entries(got.files || {})) {
          const w = batch.get(n); if (!w) continue;
          if (!f) { w.no(new Error('not in the kit: ' + n)); continue; }
          const blob = unpack(n, f.b64); if (store) await store.put(keyOf(n), new Response(blob)).catch(() => {});
          w.ok(blob);
        }
        const left = (got.left || []).filter(n => batch.has(n));
        if (left.length >= names.length) throw new Error('the server sent nothing');
        names = left;
      }
    } catch (e) { for (const n of names) batch.get(n).no(e); }
  }
  const coming = new Map();
  const blobOf = n => { if (!coming.has(n)) coming.set(n, kept(n).then(b => b || new Promise((ok, no) => { waiting.set(n, { ok, no }); timer ||= setTimeout(flush, 30); })).catch(e => { coming.delete(n); throw e; })); return coming.get(n); };
  return {
    has: n => Object.hasOwn(info.sizes, n),
    async url(n) { const u = URL.createObjectURL(await blobOf(n)); setTimeout(() => { URL.revokeObjectURL(u); coming.delete(n); }, 60000); return u; },
  };
}
