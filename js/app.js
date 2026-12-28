import { S, save, esc, $, $$, toast, daysThisMonth, today, download, replaceState, resetState, fmtDate, daysLeft, copyText } from './util.js';
import { renderRadar, topOpportunities, nextTrackerSteps } from './radar.js';
import { renderLearn, renderLesson, nextLesson, renderSetup, reviewCount } from './learn.js';
import { renderRead, paperOfDay } from './read.js';
import { jokeOfDay, randomJoke } from './jokes.js';
import { renderFiles } from './files.js';
import { renderLibrary, loadLibrary } from './library.js';
import { renderProgress } from './progress.js';
import { driveCfg, setDriveCfg, connected, ping, initSync, forgetLevel, pushState, pullState, githubLoginUrl, signOut, signedIn, enter, loadPublicUrl, serverInfo, serverInfoNow, claimSession } from './drive.js';
import { session, googleButton } from './crx.js';
import { watchNewer } from './newer.js';
import { VERDICT } from './analyze.js';
import { getStall, SLOTS, stallMode, setStallPref, POSTER } from './stall.js';
import { mountTodayGrace, mountPushSettings } from './grace.js';

/* ---- theme: light / dark / follow the phone ---- */
const THEME_KEY = 'cornelieur.theme';
export const themePref = () => localStorage.getItem(THEME_KEY) || 'auto';
export function applyTheme() {
  const p = themePref();
  const dark = p === 'dark' || (p === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#151D1F' : '#5E7F69';
}
function cycleTheme() {
  const next = { auto: 'dark', dark: 'light', light: 'auto' }[themePref()];
  localStorage.setItem(THEME_KEY, next); applyTheme();
  toast({ auto: 'Theme: follows your phone', dark: 'Night mode on', light: 'Light mode on' }[next]);
  document.querySelectorAll('[data-theme-btn]').forEach(b => b.textContent = themeIcon());
}
const themeIcon = () => ({ auto: '🌗', dark: '🌙', light: '☀️' }[themePref()]);
applyTheme();
if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);


const app = document.getElementById('app');

function route() {
  const hash = location.hash.replace(/^#\/?/, '') || 'home';
  const [page, ...rest] = hash.split('/');
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === page || (page === 'lesson' && a.dataset.nav === 'learn') || (page === 'setup' && a.dataset.nav === 'learn') || (page === 'signedin' && a.dataset.nav === 'settings') || (page === 'files' && a.dataset.nav === 'library')));
  getStall().detach();
  app.innerHTML = '';
  document.querySelectorAll('.modal-bg').forEach(m => m.remove());
  window.scrollTo(0, 0);
  const sub = rest.map(decodeURIComponent);
  try {
    switch (page) {
      case 'home': renderHome(app); break;
      case 'radar': renderRadar(app, sub); break;
      case 'learn': renderLearn(app); break;
      case 'lesson': renderLesson(app, sub[0]); break;
      case 'setup': renderSetup(app, sub[0]); break;
      case 'read': renderRead(app, sub); break;
      case 'files': renderLibrary(app, ['upload', ...sub]); break;   // My files now lives inside Library
      case 'library': renderLibrary(app, sub); break;
      case 'progress': renderProgress(app, sub); break;
      case 'signedin': fromGithub(sub); break;
      case 'settings': renderSettings(app); break;
      default: renderHome(app);
    }
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="card"><h2>Something went wrong</h2><p class="muted">${esc(e.message)}</p><a class="btn" href="#/home">Back to Today</a></div>`;
  }
  sideStats();
  app.focus({ preventScroll: true });
  if (page !== 'home') window.dispatchEvent(new Event('cornelieur:page'));   // Ocha follows (js/ocha/assistant.js)
}
window.addEventListener('hashchange', route);
window.addEventListener('compass:stats', sideStats);

function sideStats() {
  const s = S();
  const el = document.getElementById('sideStats');
  if (el) el.innerHTML = `<div>🌼 <b>${daysThisMonth()}</b> days you showed up this month</div><div>💌 <b>${sentCount()}</b> things you sent</div><div style="margin-top:8px;opacity:.75">Saved in this browser and, once connected, in Drive.</div>`;
}
/** Applications she actually sent: the brave part, counted for her. */
function sentCount() {
  return (S().tracker || []).filter(x => x.applied || ['Applied', 'Interview'].includes(x.stage) || (x.events || []).some(e => e.type === 'submitted')).length;
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

/* ---- Today: Ocha's flower stall (her watercolour, in 3D) + the cards ---- */
const SLOT_INFO = {
  opps:   { title: 'Fresh picks', where: 'Opportunity radar', quip: 'Picked fresh this morning by the robot.', card: 'card-opps', p: 1, short: 'Picks' },
  apply:  { title: 'Your applications', where: 'Tracker', quip: 'Tulips need tending. So do applications.', card: 'card-apply', p: 2, short: 'Applications' },
  learn:  { title: 'Learn · 5 minutes', where: 'Learn', quip: 'Succulents grow slowly. That is the whole point.', card: 'card-learn', p: 3, short: 'Lesson' },
  paper:  { title: 'Paper of the day', where: 'Read', quip: 'One paper, standing tall in its vase.', card: 'card-paper', p: 4, short: 'Paper' },
  relief: { title: 'Lieur relief', where: 'Joke of the day', quip: 'Hydrangeas, but make it pharmacology.', card: 'card-relief', p: 5, short: 'Joke' },
  week:   { title: 'Your month', where: 'The awning', quip: 'Every day you turned up counts. Missed days don’t take anything away.', card: 'card-week', p: 0, short: 'Your month' },
};
const SLOT_ORDER = ['opps', 'apply', 'learn', 'paper', 'relief', 'week'];
const pot = (id, cls = '') => `<i class="pot p${SLOT_INFO[id].p} ${cls}" aria-hidden="true"></i>`;
const flowerOf = id => SLOTS.find(x => x.id === id).flower;

function todayMoves(H) {
  if (!H.low) return ['opps', 'learn', 'paper'];
  const st = H.steps[0];
  if (st && st.days != null && st.days >= 0 && st.days <= 14) return ['apply'];
  return H.nl ? ['learn'] : ['opps'];
}
function stallTags(H) {
  const t = {};
  if (H.opps == null) t.opps = { big: '…', small: 'picks', label: 'loading the radar' };
  else {
    const shown = H.opps.slice(0, H.low ? 1 : 3), n = shown.length;
    const soon = shown.map(o => daysLeft(o.an.deadline || o.deadline)).filter(d => d != null && d >= 0 && d <= 7);
    t.opps = { big: String(n), small: n === 1 ? 'pick' : 'picks', urgent: soon.length > 0, label: `${n} fresh ${n === 1 ? 'pick' : 'picks'}${soon.length ? ', one closes within a week' : ''}` };
  }
  const all = nextTrackerSteps(99), d = all.length ? all[0].days : null;
  if (d != null && d >= 0 && d <= 7) t.apply = { big: String(d), small: d === 1 ? 'day' : 'days', urgent: true, label: `next deadline in ${d} ${d === 1 ? 'day' : 'days'}` };
  else t.apply = { big: String(all.length), small: all.length === 1 ? 'step' : 'steps', label: `${all.length} next ${all.length === 1 ? 'step' : 'steps'} on your applications` };
  t.learn = H.rc ? { big: String(H.rc), small: 'to review', label: `${H.rc} questions to review` } : H.nl ? { big: '5', small: 'min', label: 'a five-minute lesson' } : { big: '✓', small: 'done', label: 'every lesson done' };
  t.paper = H.paper === undefined ? { big: '…', small: 'paper', label: 'finding a paper' } : H.paper ? { big: '1', small: 'paper', label: 'one paper of the day' } : { big: '–', small: 'offline', label: 'paper not reachable right now' };
  t.relief = { big: '1', small: 'joke', label: 'joke of the day' };
  return t;
}
function slotLine(id, H) {          // one line for the overview rows
  switch (id) {
    case 'opps': return H.opps == null ? 'Reading the radar…' : H.opps.length ? `${esc(H.opps[0].title.slice(0, 70))}${H.opps[0].title.length > 70 ? '…' : ''}` : 'No fresh matches today. The robot is still looking.';
    case 'apply': return H.steps.length ? `${esc(H.steps[0].step)}${H.steps[0].days != null && H.steps[0].days >= 0 ? ` · ${H.steps[0].days} ${H.steps[0].days === 1 ? 'day' : 'days'} left` : ''}` : 'Nothing tracked yet. Save an opportunity to plant one.';
    case 'learn': return H.nl ? `${esc(H.nl.lesson.title)}${H.rc ? ` · ${H.rc} to review` : ''}` : 'Path complete. Replay any unit to keep it fresh.';
    case 'paper': return H.paper === undefined ? 'Finding one open-access review…' : H.paper ? esc(H.paper.title.slice(0, 80)) + (H.paper.title.length > 80 ? '…' : '') : 'Europe PMC is not answering right now.';
    case 'relief': return esc(H.joke.length > 76 ? H.joke.slice(0, 74) + '…' : H.joke);
    case 'week': return `🌼 ${daysThisMonth()} days this month · 💌 ${sentCount()} sent · ${H.lessonsDone} lessons`;
  }
}
function slotBody(id, H) {
  switch (id) {
    case 'opps': {
      if (H.opps == null) return `<p class="muted">Reading the radar…</p>`;
      const list = H.opps.slice(0, H.low ? 1 : 3);
      return (list.length ? `<div class="sc-opps">${list.map(o => { const V = VERDICT[o.an.verdict]; return `
        <a class="sc-opp" href="#/radar/item/${encodeURIComponent(o.id)}"><span class="pri ${o.priority >= 68 ? 'p-top' : o.priority >= 50 ? 'p-good' : o.priority >= 34 ? 'p-maybe' : 'p-low'}" title="Priority for you, out of 99">${o.priority}</span>
        <span><b>${esc(o.title)}</b><small>${esc(o.org || o.source || '')}${o.an.deadline ? ' · closes ' + fmtDate(o.an.deadline) : ''}</small><span class="chip v ${V.cls}">${V.icon} ${V.label}</span></span></a>`; }).join('')}</div>`
        : `<p class="muted">No compiled matches yet. Meanwhile, the one-tap searches still work.</p>`) +
        `<div class="row sc-acts"><a class="btn" href="#/radar">Open the radar</a><a class="btn soft" href="#/radar/digest">5-minute digest</a></div>`;
    }
    case 'apply':
      return (H.steps.length ? `<div>${H.steps.map(st => `<div class="check"><span class="pill-n">${st.days == null ? '•' : st.days < 0 ? '!' : st.days}</span><div><b class="sc-strong">${esc(st.step)}</b><br><small>${esc(st.title)}${st.deadline ? ' · deadline ' + fmtDate(st.deadline) : ''}</small></div></div>`).join('')}</div>`
        : `<p class="muted">Nothing tracked yet. Save an opportunity from the radar and Cornelieur breaks it into small steps, like bulbs waiting for spring.</p>`) +
        `<div class="row sc-acts"><a class="btn" href="#/progress">See my progress</a><a class="btn ghost" href="#/radar/tracker">Tracker</a>${H.steps.length ? '' : '<a class="btn soft" href="#/radar">Find one to save</a>'}</div>`;
    case 'learn':
      return H.nl ? `<h3 class="sc-h">${esc(H.nl.lesson.title)}</h3><p class="muted">${esc(H.nl.unit.title)}${H.nl.lesson.blurb ? ' — ' + esc(H.nl.lesson.blurb) : ''}</p>
        <div class="row sc-acts"><a class="btn" href="#/lesson/${H.nl.lesson.id}">${H.nl.started ? 'Continue' : 'Start'} lesson →</a>${H.rc ? `<a class="btn soft" href="#/lesson/review">Review ${H.rc} missed</a>` : ''}</div>
        <p class="sc-note">🌼 ${daysThisMonth()} days you showed up this month</p>`
        : `<h3 class="sc-h">Path complete 🎉</h3><p class="muted">You've finished every lesson. Replay any unit to keep it fresh.</p><div class="row sc-acts"><a class="btn" href="#/learn">Open the path</a></div>`;
    case 'paper':
      if (H.paper === undefined) return `<p class="muted">Finding one open-access review in your interests…</p>`;
      if (!H.paper) return `<p class="muted">Couldn't reach Europe PMC right now.</p><div class="row sc-acts"><a class="btn" href="#/read">Open the reading room</a></div>`;
      return `<h3 class="sc-h">${esc(H.paper.title)}</h3><p class="muted">${esc(H.paper.journal || '')} · ${esc(H.paper.year || '')} · open access review</p>
        <div class="row sc-acts"><a class="btn" href="#/read/paper/${encodeURIComponent(H.paper.key)}">Read the digest</a><a class="btn ghost" href="#/read">Reading room</a></div>`;
    case 'relief':
      return `<p class="sc-joke" id="scJoke">${esc(H.joke)}</p><div class="row sc-acts"><button class="btn soft" type="button" data-act="joke">Another dose</button></div>`;
    case 'week':
      return `<div class="sc-stats">
        <div><b>🌼 ${daysThisMonth()}</b><small>days you showed up this month</small></div><div><b>💌 ${sentCount()}</b><small>things you sent</small></div>
        <div><b>${H.lessonsDone}</b><small>lessons done</small></div><div><b>${H.s.tracker.length}</b><small>applications tracked</small></div>
        <div><b>${H.s.papers.filter(p => p.status === 'done').length}</b><small>papers digested</small></div></div>`;
  }
}
function stallCardHTML(H, sel) {
  if (!sel) {
    const moves = todayMoves(H), rest = SLOT_ORDER.filter(id => !moves.includes(id));
    return `<div class="sc-over">
      <div class="eyebrow">${H.low ? 'Very lieur · one pot today' : 'Today at your stall'}</div>
      <h2 class="sc-title">${H.low ? 'Just this one. It still counts.' : 'Three small moves'}</h2>
      <div class="sc-moves">${moves.map(id => `<button type="button" class="sc-row" data-slot="${id}">${pot(id)}<span><b>${SLOT_INFO[id].title}</b><small>${slotLine(id, H)}</small></span><em aria-hidden="true">›</em></button>`).join('')}</div>
      <div class="sc-also"><span class="sc-also-l">Also at the stall</span>${rest.map(id => `<button type="button" class="sc-chip" data-slot="${id}">${pot(id, 'sm')}${SLOT_INFO[id].short}</button>`).join('')}</div>
    </div>`;
  }
  const I = SLOT_INFO[sel], i = SLOT_ORDER.indexOf(sel);
  const prev = SLOT_ORDER[(i + SLOT_ORDER.length - 1) % SLOT_ORDER.length], next = SLOT_ORDER[(i + 1) % SLOT_ORDER.length];
  return `<div class="sc-detail" data-current="${sel}">
    <div class="sc-top">${pot(sel, 'big')}<div class="sc-top-t"><div class="eyebrow">${flowerOf(sel)} · ${I.where}</div><h2 class="sc-title">${I.title}</h2><p class="sc-quip">${I.quip}</p></div>
      <button type="button" class="sc-x" data-act="close" aria-label="Back to the whole stall">×</button></div>
    <div class="sc-body">${slotBody(sel, H)}</div>
    <div class="sc-foot"><button type="button" class="sc-nav" data-slot="${prev}" aria-label="Previous: ${flowerOf(prev)}">‹ ${SLOT_INFO[prev].short}</button>
      <a class="sc-card-link" href="#${I.card}" data-act="card">See the card ↓</a>
      <button type="button" class="sc-nav" data-slot="${next}" aria-label="Next: ${flowerOf(next)}">${SLOT_INFO[next].short} ›</button></div>
  </div>`;
}

/* One quiet line on Today: the newest thing Claude added to the Library or Progress (last 14 days). */
async function fromClaude(el) {
  if (!connected()) return;
  try {
    const L = await loadLibrary(), a = (L.index.activity || [])[0];
    const box = el.querySelector('#fromClaude'); if (!box || !a || daysLeft(a.date) < -14) return;
    box.innerHTML = `<span class="fc-dot">✦</span><span><b>New from Claude</b> · ${esc(a.text)}</span><em>${/progress|application|reply|submitted/i.test(a.text) ? 'Progress' : 'Library'} ›</em>`;
    if (!/progress|application|reply|submitted/i.test(a.text)) box.href = '#/library';
    box.hidden = false;
  } catch (_) { /* offline: stay quiet */ }
}

const ALL_KEY = 'cornelieur.todayAll';   // she likes the long page open
async function renderHome(el) {
  const s = S();
  const low = s.energy === 'low';
  const nl = nextLesson();
  const rc = reviewCount();
  const steps = nextTrackerSteps(low ? 1 : 3);
  const H = { s, low, nl, rc, steps, joke: jokeOfDay(), opps: null, paper: undefined, lessonsDone: Object.values(s.lessons).filter(l => l.done).length };
  const stall = getStall();
  const mode = stallMode();
  el.innerHTML = `
  <div class="hello">
    <div>
      <div class="eyebrow">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      <h1>${greeting()}, ${esc(s.profile.name)}.</h1>
      ${low ? '<p class="muted" style="margin:0">Very-lieur mode: one pot on the stall today. That still counts.</p>' : ''}
    </div>
    <div class="row">
      <button class="theme-btn" data-theme-btn type="button" aria-label="Switch light / night mode">${themeIcon()}</button>
      <div class="energy" role="group" aria-label="Energy today">
        <button data-energy="low" class="${low ? 'on' : ''}">🌙 Very lieur</button>
        <button data-energy="normal" class="${!low ? 'on' : ''}">☀ Less lieur</button>
      </div>
    </div>
  </div>
  <section class="coach-hero" id="coachHero" hidden aria-label="Ocha"></section>
  <a class="from-claude" id="fromClaude" href="#/progress" hidden></a>
  <section class="card grace" id="graceToday" hidden aria-label="A little grace for today"></section>
  <section class="stall" aria-label="Your flower stall">
    <div class="stall-view" id="stallView" tabindex="0" data-mode="${mode}" aria-label="Your flower stall: each pot holds one part of today. Use the tags, or the arrow keys to browse.">
      <img class="stall-poster" src="${POSTER}" alt="Your watercolour flower stall: a striped awning over five pots of flowers on a wooden crate" draggable="false">
      <div class="stall-tags" id="stallTags"></div>
      <button type="button" class="stall-chip stall-back" data-act="close">‹ Whole stall</button>
      <button type="button" class="stall-chip stall-mode" id="stallMode" title="Switch between the 3D stall and the flat painting">${mode === '3d' ? 'Painting' : '3D'}</button>
      <p class="stall-hint ${localStorage.getItem('cornelieur.stall.hinted') ? 'gone' : ''}">${mode === '3d' ? 'Tap a pot · drag to walk round' : 'Tap a pot to look inside'}</p>
      <span class="stall-sign">painted by you</span>
    </div>
    <div class="stall-card" id="stallCard" aria-live="polite"></div>
  </section>
  ${low ? `<p class="muted lieur-enough" style="text-align:center;margin:14px 0 4px">That’s all for today. The rest of the stall will wait for you. 🌙</p>` : `
  <details class="today-all" id="todayAll" ${localStorage.getItem(ALL_KEY) ? 'open' : ''}><summary>Everything on one page</summary>
  <section class="card joke" id="card-relief" style="margin-bottom:16px">
    <div class="joke-ico">💊</div>
    <div style="flex:1"><div class="eyebrow">${pot('relief', 'xs')}Today's dose of lieur relief</div><p id="joke" style="margin:0;font-family:var(--serif);font-size:17px">${esc(H.joke)}</p></div>
    <button class="btn sm soft" id="jokeBtn" type="button">Another dose</button>
  </section>
  <div class="statline" id="card-week" style="margin-bottom:20px">
    <div class="stat"><b>🌼 ${daysThisMonth()}</b><small>days you showed up this month</small></div>
    <div class="stat"><b>💌 ${sentCount()}</b><small>things you sent</small></div>
    <div class="stat"><b>${H.lessonsDone}</b><small>lessons done</small></div>
    <div class="stat"><b>${s.tracker.length}</b><small>applications tracked</small></div>
    <div class="stat"><b>${s.papers.filter(p => p.status === 'done').length}</b><small>papers digested</small></div>
  </div>
  <div class="grid g2">
    <section class="card dark" id="card-learn">
      <div class="eyebrow" style="color:var(--dew)">${pot('learn', 'xs')}Learn · 5 minutes</div>
      ${nl ? `<h2>${esc(nl.lesson.title)}</h2><p class="muted">${esc(nl.unit.title)} — ${esc(nl.lesson.blurb || '')}</p>
      <div class="row"><a class="btn dew big" href="#/lesson/${nl.lesson.id}">${nl.started ? 'Continue' : 'Start'} lesson →</a>${rc ? `<a class="btn ghost" style="color:#fff;border-color:#fff" href="#/lesson/review">Review ${rc} missed</a>` : ''}</div>`
      : `<h2>Path complete 🎉</h2><p class="muted">You've finished every lesson. Replay any unit to keep it fresh.</p><a class="btn dew" href="#/learn">Open path</a>`}
    </section>
    <section class="card" id="card-apply">
      <div class="row between"><div class="eyebrow">${pot('apply', 'xs')}Next steps on your applications</div><a href="#/radar/tracker" class="btn sm ghost">Tracker</a></div>
      ${steps.length ? `<div>${steps.map(st => `<div class="check"><span class="pill-n">${st.days == null ? '•' : st.days < 0 ? '!' : st.days}</span><div><b style="color:var(--forest)">${esc(st.step)}</b><br><small>${esc(st.title)}${st.deadline ? ' · deadline ' + fmtDate(st.deadline) : ''}</small></div></div>`).join('')}</div>`
      : `<div class="empty">Nothing tracked yet. Save an opportunity from the radar and Cornelieur will break it into small steps.</div>`}
    </section>
  </div>
  <div class="spacer"></div>
  <section class="card" id="card-opps">
    <div class="row between"><div><div class="eyebrow">${pot('opps', 'xs')}Opportunity radar</div><h2 style="margin:0">Best matches right now</h2></div><div class="row"><a class="btn soft" href="#/radar/digest">5-minute digest</a><a class="btn ghost" href="#/radar">All</a></div></div>
    <div id="homeOpps"><p class="muted">Loading…</p></div>
  </section>
  <div class="spacer"></div>
  <section class="card dew" id="card-paper">
    <div class="eyebrow">${pot('paper', 'xs')}Paper of the day</div>
    <div id="homePaper"><p class="muted">Finding one open-access review in your interests…</p></div>
  </section></details>`}`;
  const all = $('#todayAll', el); if (all) all.ontoggle = () => (all.open ? localStorage.setItem(ALL_KEY, '1') : localStorage.removeItem(ALL_KEY));
  window.dispatchEvent(new Event('cornelieur:page'));
  fromClaude(el);
  mountTodayGrace($('#graceToday', el));

  $('[data-theme-btn]', el).onclick = cycleTheme;
  const newJoke = () => { H.joke = randomJoke(); const jk = $('#joke', el); if (jk) jk.textContent = H.joke; const sj = $('#scJoke', el); if (sj) sj.textContent = H.joke; stall.hearts('relief', 5); };
  const jb = $('#jokeBtn', el); if (jb) jb.onclick = newJoke;
  $$('[data-energy]', el).forEach(b => b.onclick = () => { S().energy = b.dataset.energy; save(); renderHome(el); });

  /* ---- the stall ---- */
  const card = $('#stallCard', el), view = $('#stallView', el);
  const paint = () => {
    card.innerHTML = stallCardHTML(H, stall.sel);
    card.dataset.sel = stall.sel || '';
    $$("button[data-slot]", card).forEach(b => b.onclick = () => stall.select(b.dataset.slot));
  };
  const lit = id => { $$('.lit', el).forEach(x => x.classList.remove('lit')); if (id) { const c = document.getElementById(SLOT_INFO[id].card); if (c) c.classList.add('lit'); } };
  card.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'close') stall.select(null);
    else if (a.dataset.act === 'joke') newJoke();
    else if (a.dataset.act === 'card') { e.preventDefault(); const c = document.getElementById(SLOT_INFO[stall.sel].card); if (c) { const d = c.closest('details'); if (d) d.open = true; c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); c.classList.remove('flash-lit'); void c.offsetWidth; c.classList.add('flash-lit'); } }
  });
  view.querySelector('.stall-back').onclick = () => stall.select(null);
  $('#stallMode', el).onclick = () => { const m = stallMode() === '3d' ? '2d' : '3d'; setStallPref(m); renderHome(el); toast(m === '3d' ? 'The stall is 3D again: drag to walk round it' : 'Showing the painting: lighter on the battery'); };
  view.addEventListener('stall:slow', () => { const b = $('#stallMode', el); if (b) b.textContent = '3D'; toast('Switched to the painting so your phone stays cool. Tap 3D to try again.'); });
  stall.attach(view, {
    onSelect: id => { paint(); lit(id); },
    onHover: id => { $$('.sc-row,.sc-chip', card).forEach(b => b.classList.toggle('hov', b.dataset.slot === id)); },
  });
  const tags = () => stall.setTags(stallTags(H), todayMoves(H));
  tags(); paint(); lit(stall.sel);

  topOpportunities(20).then(list => {
    H.opps = list; tags(); if (!stall.sel || stall.sel === 'opps') paint();
    const box = $('#homeOpps', el); if (!box) return;
    list = list.slice(0, low ? 1 : 3);
    box.innerHTML = list.length ? list.map((o, i) => { const V = VERDICT[o.an.verdict]; return `
      <a class="opp" href="#/radar/item/${encodeURIComponent(o.id)}" style="text-decoration:none;color:inherit"><div class="opp-main"><h3>${esc(o.title)}</h3>
      <div class="meta">${esc(o.org || o.source || '')} ${o.an.deadline ? '· closes ' + fmtDate(o.an.deadline) : ''}</div>
      <div class="why"><span class="chip v ${V.cls}">${V.icon} ${V.label}</span> ${esc((o.an.verdictText || '').slice(0, 120))}</div></div>
      <div class="acts"><span class="pri ${o.priority >= 68 ? 'p-top' : o.priority >= 50 ? 'p-good' : o.priority >= 34 ? 'p-maybe' : 'p-low'}" title="Priority for you, out of 99">${o.priority}</span></div></a>`; }).join('')
      : `<div class="empty">No compiled opportunities yet. Once the daily robot runs on GitHub, matches appear here. Meanwhile, use <a href="#/radar/search">one-tap searches</a>.</div>`;
  }).catch(() => { H.opps = []; tags(); paint(); });
  paperOfDay().then(p => {
    H.paper = p || null; tags(); if (!stall.sel || stall.sel === 'paper') paint();
    const box = $('#homePaper', el); if (!box) return;
    if (!p) { box.innerHTML = `<p>Couldn't reach Europe PMC right now. <a href="#/read">Open the reading room</a>.</p>`; return; }
    box.innerHTML = `<h3 style="margin:2px 0 4px">${esc(p.title)}</h3><p class="muted" style="margin:0 0 10px">${esc(p.journal || '')} · ${esc(p.year || '')} · open access review</p>
    <div class="row"><a class="btn" href="#/read/paper/${encodeURIComponent(p.key)}">Read the digest</a></div>`;
  }).catch(() => { H.paper = null; tags(); paint(); });
}

function renderSettings(el) {
  const s = S();
  el.innerHTML = `
  <div class="eyebrow">Settings</div><h1>Your profile &amp; data</h1>
  <p class="lede">Cornelieur uses these words to score opportunities and pick papers. It is saved on this device and, when you are signed in, in your Cornelieur folder.</p>
  <div class="grid g2">
    <section class="card">
      <h2>Profile</h2>
      <label class="f">Name</label><input type="text" id="pName" value="${esc(s.profile.name)}">
      <label class="f">Keywords that describe what you want (comma separated)</label>
      <textarea id="pKw" rows="5">${esc(s.profile.keywords.join(', '))}</textarea>
      <label class="f">Words that make an opportunity NOT for you</label>
      <input type="text" id="pAvoid" value="${esc(s.profile.avoid.join(', '))}">
      <label class="f">Reading interests (used for paper of the day — Europe PMC search syntax)</label>
      <input type="text" id="pRead" value="${esc(s.profile.readingInterests)}">
      <label class="f" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="pIndo" ${s.profile.indonesian ? 'checked' : ''}> Show Indonesian-citizen routes (LPDP and similar)</label>
      <div class="spacer"></div><button class="btn" id="saveProfile">Save profile</button>
    </section>
    <section class="card" id="driveCard">
      <h2>Your sign-in</h2>
      <div id="driveBody"></div>
    </section>
    <section class="card">
      <h2>Appearance</h2>
      <p class="muted" style="margin-top:0">Night mode is easier on the eyes in the evening.</p>
      <div class="seg" id="themeSeg" style="--rd-line:var(--line);--rd-fg:var(--ink);--rd-acc:var(--indigo)">${[['auto', '🌗 Follow phone'], ['light', '☀️ Light'], ['dark', '🌙 Night']].map(([v, l]) => `<button data-v="${v}" class="${themePref() === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    </section>
    <section class="card" id="appCard">
      <h2>Use it like an app</h2>
      <div id="appBody"></div>
    </section>
    <section class="card" id="pushCard">
      <h2>🌸 Morning & night grace</h2>
      <div id="pushBody"></div>
    </section>
    <section class="card">
      <h2>Back up &amp; move devices</h2>
      <p class="muted">Your progress is saved in this browser and, when Drive is connected, synced to Drive. A downloaded backup is still a good safety net.</p>
      <div class="row"><button class="btn soft" id="exp">Download backup</button>
      <label class="btn ghost" style="cursor:pointer">Load backup<input type="file" id="imp" accept=".json" hidden></label></div>
      <hr>
      <h3>Start over</h3>
      <p class="muted">Clears lessons, XP, tracker and saved papers in this browser.</p>
      <button class="btn ghost" id="reset" style="color:var(--bad);border-color:var(--bad)">Reset everything</button>
      <hr>
      <h3>About Cornelieur <small class="muted">v3.0.1 · 28 Dec 2026</small></h3>
      <p class="muted" id="stamp" style="font-size:13.5px">New versions come by themselves. You never need to install it again.</p>
      <p class="muted" style="font-size:13.5px">Built for Ocha by Ejak (with Claude). Opportunity data is compiled daily by a GitHub robot from public feeds and the Home Office sponsor register. Papers come from Europe PMC. R and Python run inside the browser (webR and Pyodide), so nothing needs installing to start. The flower stall on Today is your own watercolour, rebuilt in 3D.</p>
    </section>
  </div>`;
  $$('#themeSeg button').forEach(b => b.onclick = () => { localStorage.setItem(THEME_KEY, b.dataset.v); applyTheme(); $$('#themeSeg button').forEach(x => x.classList.toggle('on', x === b)); });
  driveCard();
  appCard();
  fetch('version.json').then(r => r.json()).then(v => { const p = $('#stamp'); if (p && v.at) p.textContent = `This copy is from ${new Date(v.at).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. New versions come by themselves. You never need to install it again.`; }).catch(() => {});
  mountPushSettings(document.getElementById('pushBody'));
  $('#saveProfile').onclick = () => {
    const split = v => v.split(',').map(x => x.trim()).filter(Boolean);
    s.profile.name = $('#pName').value.trim() || 'Ocha';
    s.profile.keywords = split($('#pKw').value);
    s.profile.avoid = split($('#pAvoid').value);
    s.profile.readingInterests = $('#pRead').value.trim();
    s.profile.indonesian = $('#pIndo').checked;
    save(); toast('Profile saved');
  };
  $('#exp').onclick = () => download(`cornelieur-backup-${today()}.json`, JSON.stringify(S(), null, 1));
  $('#imp').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { replaceState(JSON.parse(await f.text())); toast('Backup loaded'); route(); } catch (_) { toast('That file is not a Cornelieur backup'); }
  };
  $('#reset').onclick = () => { if (confirm('Reset all Cornelieur data in this browser?')) { forgetLevel(); resetState(); toast('Reset done'); route(); } };
}

/* ---- "Your sign-in" in Settings ---- */
function driveCard() {
  const box = $('#driveBody'); if (!box) return;
  const c = driveCfg(), inn = connected(), who = (session() || {}).user;
  box.innerHTML = `${inn ? `<p style="margin-top:0">Signed in${c.via === 'google' || who ? ` as <b>${esc((who && who.name) || c.login || '')}</b>, with the same Google account as Cornelieur Rx` : c.login ? ` as <b>@${esc(c.login)}</b>` : ''}.</p>` : `<p class="muted" style="margin-top:0">Sign in with the same Google account as in Cornelieur Rx. Once on this device is enough.</p>`}
    <div class="drive-state" id="dState"><span class="dot ${inn ? '' : 'bad'}"></span>${inn ? 'Checking the connection…' : 'Not signed in yet'}</div>
    ${inn ? '' : '<div class="spacer"></div><div id="dAuth"></div>'}
    <label class="f" style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="dSync" ${!c || c.sync !== false ? 'checked' : ''}> Keep my progress the same on all my devices</label>
    ${inn ? `<details class="d-more"><summary>More</summary>
      <p class="muted">Everything you upload and everything Cornelieur writes is kept in one folder in Ejak's Google Drive (he set it up and can see it). If you'd rather it lived in your own Drive, just ask and it can be moved.</p>
      <div class="row"><button class="btn soft" id="dPush">Save progress now</button><button class="btn ghost" id="dPull">Load the saved progress</button><button class="btn ghost" id="dOut">Sign out</button></div></details>` : ''}`;
  const state = $('#dState');
  if (inn) ping().then(r => { state.innerHTML = `<span class="dot ok"></span>Connected to “${esc(r.root)}”`; }).catch(e => { state.innerHTML = `<span class="dot bad"></span>${esc(e.message)}`; });
  $('#dSync').onchange = e => { setDriveCfg({ ...(driveCfg() || {}), sync: e.target.checked }); if (e.target.checked) initSync(); };
  if (!inn) signInButton($('#dAuth'));
  const out = $('#dOut'); if (out) out.onclick = async () => { await signOut(); toast('Signed out on this device'); location.reload(); };
  const push = $('#dPush'); if (push) push.onclick = () => pushState();
  const pull = $('#dPull'); if (pull) pull.onclick = async () => {
    try { const j = await pullState(); if (!j) return toast('Nothing saved yet'); if (confirm('Replace this device\'s progress with the one saved on ' + new Date(j.updatedAt).toLocaleString('en-GB') + '?')) { replaceState(j.state, j.updatedAt); toast('Loaded'); location.reload(); } } catch (e) { toast(e.message); }
  };
}

/* The way in, in Settings and on the start screen: Google, as in the game. GitHub only while the Drive server does not know Google yet. */
async function signInButton(box) {
  const url = await loadPublicUrl(), info = url ? await serverInfo(url) : { auth: [] };
  if (!box.isConnected) return;
  if (!info.auth.includes('crx') && info.auth.includes('github')) {
    box.innerHTML = `<a class="btn gate-go" href="${esc(githubLoginUrl(url))}">Sign in with GitHub</a>`;
    box.querySelector('a').onclick = ev => handOver(url, ev);
    return;
  }
  box.innerHTML = '<div class="gate-google"></div><p class="gate-err" role="status"></p>';
  const say = m => { const p = box.querySelector('.gate-err'); if (p) p.textContent = m; };
  googleButton(box.querySelector('.gate-google'), comeIn, say);
}
/** After Google: the Drive folder opens, and Ocha comes. Throws with words for her when this account may not. */
async function comeIn() {
  window.dispatchEvent(new Event('cornelieur:crx'));
  await enter();
  $$('.gate').forEach(g => g.remove()); toast('Signed in 🌸'); route(); initSync();
}
window.addEventListener('cornelieur:crx', () => { if (!signedIn() || (driveCfg() || {}).via !== 'google') enter().catch(() => {}); });   // signed in from Today's invitation: the Drive side follows

/* Back from "Sign in with GitHub": #/signedin/<session>/<login>/<base64url of the Drive URL> */
function fromGithub(sub) {
  const [token, login, u64] = sub;
  let url = (driveCfg() || {}).url;
  try { if (u64) url = atob(u64.replace(/-/g, '+').replace(/_/g, '/')); } catch (_) {}
  history.replaceState(null, '', location.pathname + '#/home');
  if (!token || !/^[a-f0-9]{32,}$/i.test(token) || !/^https:\/\/script\.google\.com\//.test(url || '')) { toast('That sign-in did not finish. Try again in Settings.'); route(); return; }
  const prev = driveCfg() || {};
  setDriveCfg({ url, token, login: login || '', sync: prev.sync !== false });
  document.querySelectorAll('.gate').forEach(g => g.remove());
  toast('Signed in' + (login ? ' as @' + login : '')); route(); initSync();
}

/* ---- Start-up sign-in: once per device. Where the game is signed in already, in the same browser, not even that. ---- */
const GATE_SKIP = 'cornelieur.gateSkip';   // "Not now", remembered for this tab only
let gateBusy = false;
async function gate() {
  const page = location.hash.replace(/^#\/?/, '').split('/')[0];
  if (waiting !== null || gateBusy || page === 'signedin' || signedIn() || sessionStorage.getItem(GATE_SKIP) || document.querySelector('.gate')) return false;
  gateBusy = true;
  try { return await showGate(); } finally { gateBusy = false; }
}
async function showGate() {
  const url = await loadPublicUrl(); if (!url) return false;
  const info = await serverInfo(url);
  if (info.auth.includes('crx') && session()) { try { await enter(); return false; } catch (e) { if (!e.notAllowed) return false; } }
  if (!info.auth.includes('crx') && !info.auth.includes('github')) return false;
  if (signedIn() || document.querySelector('.gate')) return false;
  const g = document.createElement('div');
  g.className = 'gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-label', 'Sign in to Cornelieur');
  g.innerHTML = `<div class="gate-card">
      <img src="assets/logo/stall-logo-160.png" width="96" height="96" alt="">
      <h1>Cornelieur</h1>
      <p class="muted">Welcome back 🌸 Use the same Google account as in Cornelieur Rx. Once on this device is enough.</p>
      <div class="gate-in"></div>
      <button type="button" class="gate-skip">Not now</button>
    </div>`;
  document.body.appendChild(g);
  g.querySelector('.gate-skip').onclick = () => { sessionStorage.setItem(GATE_SKIP, '1'); g.remove(); };
  signInButton(g.querySelector('.gate-in'));
  return true;
}

/* ---- Installable app (PWA): service worker + the "Use it like an app" card in Settings ---- */
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (document.getElementById('appBody')) appCard(); });
window.addEventListener('appinstalled', () => { installEvt = null; toast('Cornelieur is on your home screen 🌸'); if (document.getElementById('appBody')) appCard(); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => watchNewer(reg, { quiet, save: () => {}, offer: offerNewer })).catch(() => {}));
}
// A newer version opens by itself when nothing is going on (js/newer.js). Her progress is written at every change, so there is nothing to save first.
function quiet() {
  const page = location.hash.replace(/^#\/?/, '').split('/')[0] || 'home', at = document.activeElement;
  return ['home', 'radar', 'progress', 'learn', 'library', 'settings'].includes(page) && !(at && /^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName)) &&
    !document.querySelector('.modal-bg,.gate') && !document.body.classList.contains('reading') && (!window.OchaCoach || window.OchaCoach.quiet());
}
function offerNewer(open) {
  document.querySelectorAll('.newer').forEach(x => x.remove());
  const b = document.createElement('div'); b.className = 'newer'; b.setAttribute('role', 'status');
  b.innerHTML = '<span>A newer Cornelieur is ready.</span><button type="button" class="btn sm">Open it now</button>';
  b.querySelector('button').onclick = () => { b.remove(); open(); };
  document.body.appendChild(b);
}
function appCard() {
  const box = document.getElementById('appBody'); if (!box) return;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isInstalled()) {
    box.innerHTML = `<p class="muted" style="margin-top:0">You're in the app version ✓ Pages you've opened before still work without internet; new opportunities and Drive need a connection.</p>`;
  } else if (installEvt) {
    box.innerHTML = `<p class="muted" style="margin-top:0">Put Cornelieur on your home screen: it opens full screen, like a real app, and works offline for pages you've opened.</p>
      <button class="btn" id="appInstall">Install Cornelieur</button>`;
    box.querySelector('#appInstall').onclick = async () => { const e = installEvt; installEvt = null; e.prompt(); try { await e.userChoice; } catch (_) {} appCard(); };
  } else if (ios) {
    box.innerHTML = `<p class="muted" style="margin-top:0">On iPhone: in Safari, tap <b>Share</b> (the square with the arrow), then <b>Add to Home Screen</b>. Open Cornelieur from the new icon.</p>
      <p class="muted" style="font-size:13.5px">The app keeps its own storage, separate from Safari, so sign in once inside it. Your progress then comes back by itself.</p>`;
  } else {
    box.innerHTML = `<p class="muted" style="margin-top:0">In Chrome or Edge, use the install icon at the right of the address bar (or the menu → <b>Install Cornelieur</b>). On iPhone, use Safari → Share → Add to Home Screen.</p>`;
  }
}

/* ---- Installed app (home-screen / desktop app): GitHub sign-in happens in the browser, which can't pass the
   session back. So the app sends a one-time pair code along, and collects the session with it afterwards. ---- */
const PAIR_KEY = 'cornelieur.pair';
const isInstalled = () => navigator.standalone === true ||
  (!!window.matchMedia && ['standalone', 'window-controls-overlay', 'minimal-ui', 'fullscreen'].some(m => matchMedia('(display-mode: ' + m + ')').matches));
function handOver(url, ev) {
  // Normal browser tab: the plain link signs in and comes back here. Server before v4: no hand-over, same as before.
  const info = serverInfoNow(url);   // fetched when the button was drawn
  if (!isInstalled() || !(info && info.pair)) return;
  ev.preventDefault();
  const pair = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');
  localStorage.setItem(PAIR_KEY, JSON.stringify({ url, pair, t: Date.now() }));
  window.open(githubLoginUrl(url) + '&pair=' + pair, '_blank', 'noopener');
  waitForHandOver();
}
let waiting = null;
function waitForHandOver() {
  let p; try { p = JSON.parse(localStorage.getItem(PAIR_KEY) || 'null'); } catch (_) { p = null; }
  if (!p || Date.now() - p.t > 10 * 60e3) { localStorage.removeItem(PAIR_KEY); return; }
  let g = document.querySelector('.gate');
  if (!g) { g = document.createElement('div'); g.className = 'gate'; g.setAttribute('role', 'dialog'); document.body.appendChild(g); }
  g.setAttribute('aria-label', 'Finishing sign-in');
  g.innerHTML = `<div class="gate-card">
      <img src="assets/logo/stall-logo-160.png" width="96" height="96" alt="">
      <h1>Almost there</h1>
      <p class="muted">Finish signing in in the browser window that opened, then come back here. Cornelieur picks it up by itself 🌸</p>
      <p class="gate-wait"><span class="gate-dot"></span> Waiting for GitHub…</p>
      <a class="btn soft gate-again" href="${esc(githubLoginUrl(p.url) + '&pair=' + p.pair)}" target="_blank" rel="noopener">Open the sign-in again</a>
      <button type="button" class="gate-skip">Cancel</button>
    </div>`;
  g.querySelector('.gate-skip').onclick = () => { localStorage.removeItem(PAIR_KEY); clearInterval(waiting); waiting = null; g.remove(); sessionStorage.setItem(GATE_SKIP, '1'); };
  const check = async () => {
    let cur; try { cur = JSON.parse(localStorage.getItem(PAIR_KEY) || 'null'); } catch (_) { cur = null; }
    if (!cur || cur.pair !== p.pair) { clearInterval(waiting); waiting = null; return; }
    if (Date.now() - cur.t > 10 * 60e3) { localStorage.removeItem(PAIR_KEY); clearInterval(waiting); waiting = null; g.remove(); gate(); return; }
    const r = await claimSession(p.url, p.pair);
    if (r && r.ok && r.token && /^[a-f0-9]{32,}$/i.test(r.token)) {
      localStorage.removeItem(PAIR_KEY); clearInterval(waiting); waiting = null;
      const prev = driveCfg() || {};
      setDriveCfg({ url: p.url, token: r.token, login: r.login || '', sync: prev.sync !== false });
      document.querySelectorAll('.gate').forEach(x => x.remove());
      toast('Signed in' + (r.login ? ' as @' + r.login : '') + ' · your Drive is on');
      location.hash = '#/home'; route(); initSync();
    }
  };
  clearInterval(waiting); waiting = setInterval(() => { if (document.visibilityState === 'visible') check(); }, 2500);
  window.addEventListener('focus', check, { once: true });
  check();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && waiting === null && localStorage.getItem(PAIR_KEY)) waitForHandOver(); });
window.addEventListener('cornelieur:signedout', () => { sessionStorage.removeItem(GATE_SKIP); gate(); });

route();
import('./ocha/assistant.js').catch(e => console.warn('Ocha:', e));
if (localStorage.getItem(PAIR_KEY) && !signedIn()) waitForHandOver();
loadPublicUrl().then(() => (document.querySelector('.gate') ? true : gate())).then(shown => { if (!shown) initSync(); }).catch(() => initSync());
