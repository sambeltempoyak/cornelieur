// Shared helpers: storage, escaping, toast, dates, modal
const KEY = 'compass.v1';

// Added Dec 2026 when her profile was corrected: health economics / market access direction and her topical-nanocarrier review.
// Topped up once into saved profiles too (see load), without removing anything she typed.
const KW_2026_12 = ['health economics', 'pharmacoeconomic', 'health technology assessment', 'market access', 'outcomes research',
  'real-world evidence', 'health policy', 'cost-effectiveness', 'nanocarrier', 'nanoparticle', 'topical'];

// Added 4 Dec 2026 after the fit review: more words from her strongest lane.
const KW_2026_12B = ['heor', 'economic evaluation', 'pricing', 'reimbursement', 'systematic review', 'evidence synthesis', 'health services research', 'value evidence'];
const OLD_READING = 'drug delivery nanoparticles OR pharmaceutical biotechnology OR antimicrobial resistance';
const NEW_READING = 'health economics OR health technology assessment OR market access OR cost-effectiveness OR topical drug delivery';

const DEFAULT_STATE = {
  profile: {
    name: 'Ocha',
    indonesian: true,
    keywords: ['pharmaceutics', 'pharmaceutical', 'pharmacy', 'pharmacology', 'biotechnology', 'drug delivery',
      'formulation', 'biopharmaceutical', 'drug discovery', 'medicinal', 'pharmacokinetics', 'microbiology',
      'quality control', 'regulatory', 'pharmacovigilance', 'clinical trial', 'bioprocess', 'antimicrobial',
      ...KW_2026_12, ...KW_2026_12B],
    avoid: ['pharmacist (registered)', 'GPhC registration required'],
    location: 'London',
    readingInterests: NEW_READING,
  },
  energy: 'normal',            // 'low' | 'normal'
  xp: 0,
  streak: { count: 0, last: null },
  activity: {},                // 'YYYY-MM-DD': xp earned that day
  lessons: {},                 // id: {done:true, best:score, at:date}
  review: [],                  // missed questions for spaced review: {lesson, idx, due}
  seen: {},                    // opportunity id -> 'saved'|'skip'|'later'
  tracker: [],                 // tracked opportunities with plan
  changeLog: [],               // her own edits in Progress/tracker {at, app, org, title, what}; Claude reads it
  papers: [],                  // saved papers
  customOpps: [],              // added manually
  flags: {},                   // opportunity id -> {reason, note, at}  (marked not relevant)
  updatedAt: 0,                // last change (for syncing between devices)
};

let state = load();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) return structuredClone(DEFAULT_STATE);
    const st = deepMerge(structuredClone(DEFAULT_STATE), raw);
    if (st.profile && !st.profile.kwTopUp202612) {          // one-time, additive: new field words after the profile fix
      const have = new Set((st.profile.keywords || []).map(k => k.toLowerCase()));
      st.profile.keywords = [...(st.profile.keywords || []), ...KW_2026_12.filter(k => !have.has(k))];
      st.profile.kwTopUp202612 = true;
    }
    if (st.profile && !st.profile.kwTopUp202612b) {         // one-time, additive (4 Dec 2026): strongest-lane words + reading
      const have = new Set((st.profile.keywords || []).map(k => k.toLowerCase()));
      st.profile.keywords = [...(st.profile.keywords || []), ...KW_2026_12B.filter(k => !have.has(k))];
      if (st.profile.readingInterests === OLD_READING) st.profile.readingInterests = NEW_READING;   // only if she never changed it
      st.profile.kwTopUp202612b = true;
    }
    return st;
  } catch (e) {
    return structuredClone(DEFAULT_STATE);
  }
}
function deepMerge(base, add) {
  for (const k of Object.keys(add)) {
    if (add[k] && typeof add[k] === 'object' && !Array.isArray(add[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      base[k] = deepMerge(base[k], add[k]);
    } else base[k] = add[k];
  }
  return base;
}
export const S = () => state;
/** Every change she makes in the app is kept in S().changeLog (synced to Drive), so Claude can see it next visit. */
export function logChange(x, what) {
  const st = S();
  st.changeLog = (st.changeLog || []).concat({ at: new Date().toISOString(), app: x.claudeId || x.id, org: x.org || '', title: x.title || '', what }).slice(-300);
}

export function save() {
  state.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); window.dispatchEvent(new Event('cornelieur:saved')); } catch (e) { toast('Could not save — browser storage is full or blocked'); }
}
/** Keeps what the app worked out by itself (the paper of the day, tidying). It is not a change of hers: it never makes this device look newer than Drive. */
export function keep() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) { /* full: worked out again next time */ } }
/** `at`: the progress comes from Drive and keeps the time it was saved there. Without it, this counts as a change made here. */
export function replaceState(obj, at) { state = deepMerge(structuredClone(DEFAULT_STATE), obj); if (at) { state.updatedAt = at; keep(); } else save(); }
export function resetState() { state = structuredClone(DEFAULT_STATE); save(); }

export const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const today = () => new Date().toISOString().slice(0, 10);
export function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }
export function fmtDate(d) {
  if (!d) return '';
  const x = new Date(d); if (isNaN(x)) return d;
  return x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function daysLeft(d) {
  if (!d) return null; const x = new Date(d); if (isNaN(x)) return null;
  return Math.ceil((x - new Date(today())) / 86400000);
}
export function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

let toastTimer;
export function toast(msg) {
  const t = document.getElementById('toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

export function addXP(n) {
  state.xp += n;
  const d = today();
  state.activity[d] = (state.activity[d] || 0) + n;
  const last = state.streak.last;
  if (last !== d) {
    if (last && daysBetween(last, d) === 1) state.streak.count += 1;
    else state.streak.count = 1;
    state.streak.last = d;
  }
  save();
}
/** Days she showed up this calendar month. Never falls back to zero mid-month for a missed day. */
export function daysThisMonth() {
  const m = today().slice(0, 7);
  return Object.entries(state.activity || {}).filter(([d, n]) => d.startsWith(m) && n > 0).length;
}
export function streakAlive() {
  const last = state.streak.last; if (!last) return 0;
  const gap = daysBetween(last, today());
  return gap <= 1 ? state.streak.count : 0;
}

export function modal(html, onMount) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(bg);
  onMount && onMount(bg.querySelector('.modal'), close);
  return close;
}

export async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); toast('Copied to clipboard'); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Copied to clipboard'); } catch (_) { toast('Copy failed — select and copy manually'); }
    ta.remove();
  }
}

export async function getJSON(url, fallback = null) {
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } catch (e) { return fallback; }
}

export function download(name, text, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) return res();
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Failed to load ' + src));
    document.head.appendChild(s);
  });
}
