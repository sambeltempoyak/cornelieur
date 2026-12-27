// js/ocha/assistant.js: Ocha, Cornelieur's company. She is the figure of the game Cornelieur Rx (figure.js) with her own things
// to say here (lines.js). On Today she stands at the top with a line and one small step to take; on the other pages she waits in a
// small bubble. A tap brings her out large, with a menu around her head: Cheer me on, Small step, I'm lieur, Show me,
// Wardrobe, Dance. Nothing she does covers the page unless she was tapped.
// Loaded from js/app.js after start-up; styles in css/ocha.css. Her own small settings are in localStorage 'cornelieur.littleOcha'
// (never 'compass.v1'); what she knows of Ocha's progress she only reads.

import * as fig from './figure.js';
import * as L from './lines.js';
import { PAGES, TOUR, pageKey, waitFor } from './coach.js';
import { session, googleButton } from '../crx.js';
import { S as progress, save, daysThisMonth, esc } from '../util.js';
import { nextTrackerSteps } from '../radar.js';
import { nextLesson, reviewCount } from '../learn.js';

const KEY = 'cornelieur.littleOcha';
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } }, set(p) { try { localStorage.setItem(KEY, JSON.stringify({ ...store.get(), ...p })); } catch (_) {} } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

const S = { mode: 'bubble', token: 0 };

/* ------------------------------------------------------------------ DOM */
function build() {
  const root = h('div', 'lo-root'); root.id = 'lo-root';
  const bubble = h('button', '', '<span class="lo-dot"></span>'); bubble.id = 'lo-bubble'; bubble.type = 'button'; bubble.setAttribute('aria-label', 'Ocha: ask her something');
  const stage = h('div'); stage.id = 'lo-stage'; stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-label', 'Ocha');
  stage.innerHTML = `<div class="lo-backdrop"></div><div class="lo-halo"></div><div class="lo-fx"></div><div class="lo-scene"><div class="lo-shadow"></div></div>
    <div class="lo-pie"></div>
    <div class="lo-talk" aria-live="polite"><span class="lo-name">${L.NAME}</span><span class="lo-count" hidden></span><p class="lo-text"></p><div class="lo-choices"></div><span class="lo-next">▼</span></div>
    <button class="lo-close" type="button" aria-label="Close">✕</button>`;
  const spot = h('div'); spot.id = 'lo-spot';
  const glow = h('div', 'lo-glow');
  root.append(bubble, glow, spot, stage); document.body.appendChild(root);
  Object.assign(S, { root, bubble, stage, spot, glow, scene: stage.querySelector('.lo-scene'), pie: stage.querySelector('.lo-pie'), halo: stage.querySelector('.lo-halo'),
    talk: stage.querySelector('.lo-talk'), text: stage.querySelector('.lo-text'), choices: stage.querySelector('.lo-choices'), count: stage.querySelector('.lo-count'),
    fx: stage.querySelector('.lo-fx') });
  stage.querySelector('.lo-close').onclick = () => close();
  stage.querySelector('.lo-backdrop').onclick = () => { if (S.pieOpen) close(); else if (S.sayTap && S.waiting) S.sayTap(); else close(); };
  S.talk.onclick = e => { if (e.target.closest('button')) return; S.sayTap && S.sayTap(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && S.stage.classList.contains('on')) close(); });
}

/* ------------------------------------------------------------------ where she is */
// At rest she is on Today's page, or in the bubble. After a while without a touch the bubble keeps a still of her, and on Today
// she rests when she is scrolled out of sight: a phone should not draw her all day for nobody.
const QUIET = 25000;
let hero = null, watch = null;
const homeBox = () => (hero && hero.isConnected ? hero.querySelector('.ch-fig') : null);
function settle() {
  if (S.mode !== 'bubble' || !fig.here()) return;
  clearTimeout(S.quietT);
  const box = homeBox(); S.bubble.classList.toggle('home', !!box);
  if (box) { if (S.heroSeen !== false) fig.place(box, 'today'); else fig.leave(); return; }
  fig.place(S.bubble, 'bubble'); if (reduced) fig.pause(); else S.quietT = setTimeout(() => { if (S.mode === 'bubble' && !homeBox()) fig.pause(); }, QUIET);
}

/* ------------------------------------------------------------------ on Today */
const low = () => progress().energy === 'low';
function facts() {
  const s = progress();
  return { sent: (s.tracker || []).filter(x => x.applied || ['Applied', 'Interview'].includes(x.stage) || (x.events || []).some(e => e.type === 'submitted')).length,
    tracked: (s.tracker || []).filter(x => x.stage !== 'Outcome').length, lessons: Object.values(s.lessons || {}).filter(l => l.done).length,
    papers: (s.papers || []).filter(p => p.status === 'done').length, days: daysThisMonth() };
}
function doneLines() { const f = facts(); return L.DONE.filter(d => f[d.of] >= d.min).map(d => d.say(f[d.of])); }
function helloLine() {
  if (low()) return L.pick(L.REST, 'rest');
  const t = L.timeOfDay(), own = t === 'night' ? [] : doneLines();
  return own.length && Math.random() < 0.4 ? L.pick(own, 'done') : L.pick(L.HELLO[t], 'hello-' + t);
}
/** The next small thing, and after it a smaller one: { line, href, go }. An application first when one is near, then a review, a lesson, a paper. */
function steps() {
  const out = [], [t] = nextTrackerSteps(9).filter(x => x.days == null || x.days >= 0), n = reviewCount(), nl = nextLesson();
  const apply = t && { line: L.STEP.apply(t.step.replace(/[.\s]+$/, ''), t.title.length > 60 ? t.title.slice(0, 58) + '…' : t.title), href: '#/progress', go: 'Open it' };
  const near = t && t.days != null && t.days <= 21;
  if (near) out.push(apply);
  if (n) out.push({ line: L.STEP.review(n), href: '#/lesson/review', go: 'Review' });
  if (nl) out.push({ line: L.STEP.lesson(nl.lesson.title), href: '#/lesson/' + nl.lesson.id, go: 'Start' });
  out.push({ line: L.STEP.paper(), href: '#/read', go: 'Read' });
  if (apply && !near) out.push(apply);
  if (!t) out.push({ line: L.STEP.radar(), href: '#/radar', go: 'Look' });
  return out;
}
function heroSay([mood, text], buttons) {
  const box = hero.querySelector('.ch-say'); box.querySelector('p').textContent = text;
  const row = box.querySelector('.ch-acts'); row.innerHTML = '';
  for (const b of buttons) { const e = h(b.href ? 'a' : 'button', 'btn sm ' + (b.cls ?? 'ghost'), esc(b.t)); if (b.href) e.href = b.href; else { e.type = 'button'; e.onclick = b.do; } row.appendChild(e); }
  if (fig.standsIn() === homeBox()) { fig.mood(mood); clearTimeout(S.talkT); S.talkT = setTimeout(() => fig.talk(false), 5000); }
}
function heroHello(line = helloLine()) {
  heroSay(line, low() ? [{ t: 'Talk', do: () => tap() }] : [{ t: 'One small step', cls: '', do: () => heroStep(0) }, { t: 'Talk', do: () => tap() }]);
}
function heroStep(i) {
  const l = steps(), s = l[i % l.length];
  heroSay(s.line, [{ t: s.go, cls: '', href: s.href }, ...(l.length > 1 ? [{ t: 'Something else', do: () => heroStep(i + 1) }] : [])]);
}
function mountHero() {
  const el = document.getElementById('coachHero'); if (watch) { watch.disconnect(); watch = null; }
  hero = null; S.heroSeen = true;
  if (!el) return;
  if (!fig.here() && !session()) return invite(el);
  if (!fig.here() && S.failed) { el.hidden = true; return; }
  hero = el; el.hidden = false; el.className = 'coach-hero' + (fig.here() ? '' : ' coming');
  el.innerHTML = '<button type="button" class="ch-fig" aria-label="Ocha: ask her something"></button><div class="ch-say"><p aria-live="polite"></p><div class="ch-acts"></div></div>';
  el.querySelector('.ch-fig').onclick = () => tap();
  heroHello(S.lastHello = S.lastHello && Date.now() - S.lastHelloAt < 20 * 60000 && !low() === S.lastHelloLively ? S.lastHello : (S.lastHelloAt = Date.now(), S.lastHelloLively = !low(), helloLine()));
  watch = new IntersectionObserver(([e]) => { if (S.heroSeen !== e.isIntersecting) { S.heroSeen = e.isIntersecting; settle(); } }); watch.observe(el);
}
// No sign-in from the game on this device yet: one quiet invitation, on Today only, that can be put away.
function invite(el) {
  if (store.get().noInvite || document.querySelector('.gate')) { el.hidden = true; return; }
  el.hidden = false; el.className = 'coach-hero invite';
  el.innerHTML = `<div class="ch-say"><b>Ocha from Cornelieur Rx can sit with you here.</b><p>Sign in with the same Google account as in the game. Once on this device is enough.</p><div class="ch-google"></div><p class="ch-err" role="status"></p><button type="button" class="linkbtn">Not now</button></div>`;
  el.querySelector('.linkbtn').onclick = () => { store.set({ noInvite: 1 }); el.hidden = true; };
  googleButton(el.querySelector('.ch-google'), () => dispatchEvent(new Event('cornelieur:crx')), m => { el.querySelector('.ch-err').textContent = m; });
}

/* ------------------------------------------------------------------ bubble: drag, snap, rest */
const SIZE = () => (innerWidth < 420 ? 58 : 62);
function bottomLimit() { const t = document.getElementById('tabbar'); const r = t && getComputedStyle(t).display !== 'none' ? t.getBoundingClientRect() : null; return (r ? r.top : innerHeight) - SIZE() - 10; }
function placeBubble(anim = true) {
  const st = store.get(), s = SIZE(), b = S.bubble; b.style.width = b.style.height = s + 'px';
  const side = st.side || 'right', yf = st.y ?? 0.66;
  const top = Math.max(12 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0), Math.min(bottomLimit(), yf * innerHeight));
  if (!anim) b.style.transition = 'none';
  b.style.left = (side === 'left' ? 8 : innerWidth - s - 8) + 'px'; b.style.top = top + 'px';
  if (!anim) requestAnimationFrame(() => (b.style.transition = ''));
}
function wake() { if (S.mode === 'bubble' && fig.here() && !fig.standsIn()) settle(); S.bubble.classList.remove('rest'); clearTimeout(S.restT); S.restT = setTimeout(() => S.bubble.classList.add('rest'), 3500); }
function bubbleEvents() {
  const b = S.bubble; let st = null;
  b.addEventListener('pointerdown', e => { if (e.button > 0) return; b.setPointerCapture(e.pointerId); const r = b.getBoundingClientRect(); st = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, moved: false }; wake(); });
  b.addEventListener('pointermove', e => {
    if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.moved && Math.hypot(dx, dy) > 7) { st.moved = true; S.dragging = true; b.classList.add('drag'); }
    if (!st.moved) return;
    const s = SIZE(); b.style.left = Math.max(2, Math.min(innerWidth - s - 2, st.l + dx)) + 'px'; b.style.top = Math.max(2, Math.min(innerHeight - s - 2, st.t + dy)) + 'px';
  });
  const up = e => {
    if (!st) return; const moved = st.moved; st = null; S.dragging = false; b.classList.remove('drag');
    if (!moved) { tap(); return; }
    const r = b.getBoundingClientRect(); store.set({ side: r.left + r.width / 2 < innerWidth / 2 ? 'left' : 'right', y: r.top / innerHeight }); placeBubble(); wake();
  };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
  addEventListener('resize', () => { placeBubble(false); });
  addEventListener('hashchange', tipCheck);
}
function tipCheck() { const k = pageKey(), seen = store.get().seen || {}; S.bubble.classList.toggle('has-tip', !!PAGES[k] && !seen[k]); }

/* ------------------------------------------------------------------ modes */
async function open(mode = 'stage') {
  const tok = ++S.token; S.mode = mode; S.pieOpen = false;
  S.stage.classList.add('on'); S.stage.classList.toggle('coach', mode === 'coach'); S.bubble.classList.add('away'); document.body.classList.add('lo-open');
  clearTimeout(S.quietT); fig.place(S.scene, mode === 'coach' ? 'beside' : 'stage'); followHead();
  // pop out of the bubble
  const br = (homeBox() || S.bubble).getBoundingClientRect(), sr = S.scene.getBoundingClientRect();
  S.scene.style.transition = 'none'; S.scene.style.opacity = '0';
  S.scene.style.transform = `translate(${br.left + br.width / 2 - (sr.left + sr.width / 2)}px,${br.top + br.height / 2 - (sr.top + sr.height / 2)}px) scale(.16)`;
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  S.scene.style.transition = ''; S.scene.style.transform = ''; S.scene.style.opacity = '1';
  requestAnimationFrame(() => S.stage.classList.add('show'));
  await sleep(380); return tok;
}
async function close() {
  const tok = ++S.token; S.sayTap = null; S.waiting = false; hidePie(true); coachOff();
  S.talk.classList.remove('on', 'wait'); S.glow.classList.remove('on'); S.stage.classList.remove('show');
  const br = (homeBox() || S.bubble).getBoundingClientRect(), sr = S.scene.getBoundingClientRect();
  S.scene.style.transform = `translate(${br.left + br.width / 2 - (sr.left + sr.width / 2)}px,${br.top + br.height / 2 - (sr.top + sr.height / 2)}px) scale(.16)`; S.scene.style.opacity = '0';
  await sleep(380); if (tok !== S.token) return;
  S.stage.classList.remove('on', 'coach', 'top', 'flip', 'ward'); S.scene.style.transform = ''; S.mode = 'bubble';
  S.bubble.classList.remove('away'); document.body.classList.remove('lo-open'); settle(); wake(); tipCheck();
}

/* ------------------------------------------------------------------ talking */
// a sentence still being written stops when the next one starts, or it would write over it
function hush() { S.hush?.(); S.hush = null; }
// line: a text, or [mood, text]
function say(line, { choices = null, auto = 0, count = '' } = {}) {
  const tok = S.token, [mood, text] = Array.isArray(line) ? line : ['smile', line];
  hush();
  return new Promise(resolve => {
    const chars = [...text]; let i = 0, iv, at, typedDone = false;
    S.talk.classList.add('on'); S.talk.classList.remove('wait'); S.text.textContent = ''; S.choices.innerHTML = ''; S.count.hidden = !count; S.count.textContent = count;
    const finish = v => { clearInterval(iv); clearTimeout(at); fig.talk(false); S.sayTap = null; S.waiting = false; resolve(v); };
    const typed = () => {
      typedDone = true; clearInterval(iv); S.text.textContent = text;
      if (choices) { for (const c of choices) { const bt = h('button', c.main ? 'main' : '', c.t); bt.type = 'button'; bt.onclick = () => finish(c.v); S.choices.appendChild(bt); } }
      else { S.talk.classList.add('wait'); S.waiting = true; if (auto) at = setTimeout(() => finish(true), auto); }
    };
    if (mood) fig.mood(mood);
    S.hush = () => { clearInterval(iv); clearTimeout(at); };
    iv = setInterval(() => { if (tok !== S.token) return finish(null); i += 1; S.text.textContent = chars.slice(0, i).join(''); if (i >= chars.length) typed(); }, reduced ? 8 : 20);
    S.sayTap = () => { if (!typedDone) typed(); else if (!choices) finish(true); };
  });
}
const alive = tok => tok === S.token;

/* ------------------------------------------------------------------ pie menu around her head */
let headXY = { x: 0, y: 0 };
function placeHead() {
  const p = fig.headAt(); if (!p) return; headXY = p;
  S.halo.style.left = p.x + 'px'; S.halo.style.top = p.y + 'px';
  if (S.pieOpen && S.pieAt && Math.hypot(p.x - S.pieAt.x, p.y - S.pieAt.y) > 28) { S.pieAt = { ...p }; placeOpts(); }
}
// while she is out: the menu keeps to her head, the ring to what she points at
function followHead() { if (S.following) return; S.following = true; const go = () => { if (S.mode === 'bubble') { S.following = false; return; } placeHead(); if (S.spotEl) placeSpot(); requestAnimationFrame(go); }; requestAnimationFrame(go); }
function placeOpts() {   // around her head, but never off the screen edge
  for (const o of S.pie.children) { const w = o.offsetWidth || 120, wide = Math.min(innerWidth / 2, 250), mid = innerWidth / 2, x = Math.max(mid - wide + w / 2 + 8, Math.min(mid + wide - w / 2 - 8, headXY.x + o._dx)); o.style.left = x + 'px'; o.style.top = (headXY.y + o._dy) + 'px'; }
}
function pie(items) {
  const tok = S.token;
  return new Promise(resolve => {
    S.pie.innerHTML = ''; S.pie.classList.remove('leaving');
    const n = items.length, R = Math.min(118, innerWidth * 0.3);
    // spread around the head, upper side first, like The Sims
    const ang = n === 5 ? [-152, -90, -28, 160, 20] : n === 4 ? [-150, -30, 160, 20] : n === 3 ? [-150, -30, 18] : items.map((_, i) => -90 + i * 360 / n);
    items.forEach((it, i) => {
      const o = h('button', 'lo-opt', `<span class="ico">${it.ico}</span>${it.t}`); o.type = 'button';
      const a = ang[i] * Math.PI / 180; o._dx = Math.cos(a) * R * (n >= 4 ? 1.08 : 1); o._dy = Math.sin(a) * R * (ang[i] === -90 ? 1.0 : 0.86) - (ang[i] > 0 && ang[i] < 180 ? -6 : 8);
      if (n === 6) { o._dx = (i % 2 ? 1 : -1) * 400; o._dy = [-104, -34, 36][i >> 1]; }      // two columns, kept to the edges of a phone, so her face stays free
      o.style.transitionDelay = (i * 55) + 'ms';
      o.onclick = () => { if (!alive(tok)) return; o.classList.add('picked'); S.pie.classList.add('leaving'); setTimeout(() => { hidePie(); resolve(it.v); }, 300); };
      S.pie.appendChild(o);
    });
    S.pieOpen = true; S.halo.classList.add('on'); placeHead(); S.pieAt = { ...headXY }; placeOpts(); requestAnimationFrame(() => requestAnimationFrame(() => S.pie.classList.add('on')));
    S.pieResolve = resolve;
  });
}
function hidePie(cancel) { S.pie.classList.remove('on'); S.halo.classList.remove('on'); S.pieOpen = false; if (cancel && S.pieResolve) S.pieResolve(null); S.pieResolve = null; setTimeout(() => { if (!S.pieOpen) S.pie.innerHTML = ''; }, 350); }

/* ------------------------------------------------------------------ little effects */
function burst(chars, n = 10, from = null) {
  const r = S.stage.getBoundingClientRect(), c = from || headXY;
  for (let i = 0; i < (reduced ? Math.ceil(n / 3) : n); i++) {
    const e = h('i', '', chars[i % chars.length]); e.style.left = (c.x - r.left + (Math.random() - 0.5) * 140) + 'px'; e.style.top = (c.y - r.top + 40 + Math.random() * 60) + 'px';
    e.style.setProperty('--dx', ((Math.random() - 0.5) * 120) + 'px'); e.style.setProperty('--r', ((Math.random() - 0.5) * 50) + 'deg'); e.style.animationDelay = (i * 0.09) + 's'; e.style.fontSize = (18 + Math.random() * 14) + 'px';
    S.fx.appendChild(e); setTimeout(() => e.remove(), 2600 + i * 90);
  }
}
const vibrate = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (_) {} };

/* ------------------------------------------------------------------ what she does */
async function bye() { const tok = S.token; await say(L.pick(L.BYE, 'bye'), { auto: 1100 }); if (alive(tok)) close(); }

async function menu(already) {
  const tok = already ? S.token : await open('stage');
  if (!alive(tok)) return;
  if (!already) fig.greet();
  say(L.pick(L.MENU, 'menu'));
  const v = await pie([{ ico: '🌷', t: 'Cheer me on', v: cheer }, { ico: '🌙', t: 'I’m lieur', v: rest }, { ico: '🌱', t: 'Small step', v: step },
    { ico: '👗', t: 'Wardrobe', v: wardrobe }, { ico: '📖', t: 'Show me', v: tutorMenu }, { ico: '💃', t: 'Dance', v: dance }]);
  if (!alive(tok) || !v) return;
  S.talk.classList.remove('on'); v();
}
// Her line, then what next. again: { t, v } options of its own; Menu and Bye are always there.
async function after(tok, line, own) {
  const v = await say(line, { choices: [...own.map((o, i) => ({ t: o.t, v: o.v, main: !i })), { t: 'Menu', v: () => menu(true) }, { t: 'Bye', v: bye }] });
  if (alive(tok) && v) v();
}
const goTo = href => () => { location.hash = href; close(); };

function cheer() {
  const own = doneLines(), mine = own.length && !S.saidOwn; S.saidOwn = !S.saidOwn;      // every other time, something she did herself
  after(S.token, mine ? L.pick(own, 'done') : L.pick(L.CHEER, 'cheer'), [{ t: 'Another', v: cheer }, { t: 'One small step', v: step }]);
}
function step(i = 0) {
  const l = steps(), s = l[i % l.length];
  after(S.token, s.line, [{ t: s.go, v: goTo(s.href) }, ...(l.length > 1 ? [{ t: 'Something else', v: () => step(i + 1) }] : [])]);
}
function rest() {
  after(S.token, L.pick(L.REST, 'rest'), [{ t: 'Tell me a joke', v: joke }, ...(low() ? [] : [{ t: 'Make today lighter', v: () => { progress().energy = 'low'; save(); location.hash = '#/home'; dispatchEvent(new Event('hashchange')); close(); } }])]);
}
async function joke() {
  const tok = S.token, [q, a] = L.pick(L.JOKES, 'joke');
  await say(['think', q], { auto: 3600 }); if (!alive(tok)) return;
  burst(['✨', '🌸', '💗'], 5); after(tok, ['wink', a], [{ t: 'Another one', v: joke }]);
}
async function dance() {
  const tok = S.token;
  await say(L.pick(L.DANCE_IN, 'dance-in'), { auto: 1300 }); if (!alive(tok)) return;
  S.talk.classList.remove('on'); const ms = fig.dance() || 2000;
  const notes = setInterval(() => alive(tok) ? burst(['🎵', '🎶', '✨', '🌸'], 3) : clearInterval(notes), 1100);
  await sleep(ms); clearInterval(notes); if (!alive(tok)) return;
  after(tok, L.pick(L.DANCE_OUT, 'dance-out'), [{ t: 'Again', v: dance }]);
}
async function tutorMenu() {
  const tok = S.token, k = pageKey(), page = PAGES[k];
  say(L.pick(L.TUTOR_MENU, 'tutor'));
  const v = await pie([{ ico: '📍', t: page ? `This page: ${page.title}` : 'This page', v: 'page' }, { ico: '🗺️', t: 'Full tour', v: 'tour' }, { ico: '↩︎', t: 'Back', v: 'back' }]);
  if (!alive(tok) || !v) return;
  if (v === 'back') return menu(true);
  S.talk.classList.remove('on');
  return v === 'page' ? coach(page ? page.steps : [], { key: k }) : coach(TOUR, { tour: true });
}

/* ------------------------------------------------------------------ wardrobe: what she owns in the game */
async function wardrobe() {
  const tok = S.token, { OUTFITS, HAIR } = await fig.garments(); if (!alive(tok)) return;
  const w = fig.wardrobe(), fits = OUTFITS.filter(o => w.owned.includes(o.id) || o.id === w.wear), hairs = HAIR.filter(x => w.hairs.includes(x.id) || x.id === w.hair);
  let own = w.own; const scrolled = [];
  const put = async next => { own = next; store.set({ wears: own }); await fig.dress(own); if (!alive(tok)) return; draw(); fig.showOff(); S.text.textContent = L.pick(L.DRESSED, 'dressed')[1]; };
  const draw = () => {
    const now = fig.wardrobe().now, seg = (list, kind) => list.map(o => `<button type="button" data-${kind}="${o.id}" class="${now[kind] === o.id ? 'on' : ''}"><i style="background:${o.bot ? `linear-gradient(135deg,${o.top || o.col} 55%,${o.bot} 55%)` : o.col}"></i>${esc(o.name)}</button>`).join('');
    S.choices.innerHTML = `<div class="lo-ward"><div class="lo-chips">${hairs.length > 1 ? seg(hairs, 'hair') : ''}</div><div class="lo-chips lo-fits">${seg(fits, 'outfit')}</div>
      <div class="lo-wfoot"><button type="button" data-same ${own ? '' : 'disabled'}>As in the game</button><button type="button" class="main" data-done>Done</button></div></div>`;
    S.choices.querySelectorAll('.lo-chips').forEach((l, i) => { l.scrollLeft = scrolled[i] ?? Math.max(0, (l.querySelector('.on')?.offsetLeft || 0) - 40); l.onscroll = () => { scrolled[i] = l.scrollLeft; }; });
    for (const kind of ['hair', 'outfit']) S.choices.querySelectorAll(`[data-${kind}]`).forEach(b => b.onclick = () => put({ ...fig.wardrobe().now, [kind]: b.dataset[kind] }));
    S.choices.querySelector('[data-same]').onclick = () => put(null);
    S.choices.querySelector('[data-done]').onclick = () => { S.choices.innerHTML = ''; close(); };
  };
  hush(); S.stage.classList.add('ward'); S.talk.classList.add('on'); S.talk.classList.remove('wait'); S.count.hidden = true; S.sayTap = null; S.waiting = false;
  const [m, text] = L.pick(L.WARDROBE, 'wardrobe'); fig.mood(m); S.text.textContent = text; draw();
}

/* ------------------------------------------------------------------ tutorial coach */
function coachOff() { S.spotEl = null; S.spot.classList.remove('on'); S.stage.classList.remove('top', 'flip'); }
function placeSpot() {
  const el = S.spotEl; if (!el || !el.isConnected) return; const r = el.getBoundingClientRect(), pad = 7;
  const top = Math.max(4, r.top - pad), bot = Math.min(innerHeight - 4, r.bottom + pad);
  Object.assign(S.spot.style, { left: (r.left - pad) + 'px', top: top + 'px', width: (r.width + pad * 2) + 'px', height: Math.max(0, bot - top) + 'px' });
}
async function coach(steps, { tour = false, key = null } = {}) {
  let tok = S.token;
  if (!steps.length) { await say('This page explains itself, I think. Shall we take the full tour?', { auto: 2200 }); return menu(true); }
  // switch the stage into coach layout: no backdrop, small Little Ocha beside the card
  S.stage.classList.remove('show'); S.stage.classList.add('coach'); S.mode = 'coach'; fig.place(S.scene, 'beside'); S.spot.classList.add('on');
  let done = true;
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    if (st.page && pageKey() !== st.page) { S.spotEl = null; S.spot.style.opacity = '0'; location.hash = '#/' + st.page; await sleep(450); }
    const el = await waitFor(st.sel, 2600); if (!alive(tok)) return; if (!el) continue;
    // keep the card away from the spotlight, and scroll the spot into the free part of the screen
    const fixed = getComputedStyle(el).position === 'fixed' || !!el.closest('#tabbar');
    let r = el.getBoundingClientRect(); const box = 214, low = r.top + r.height / 2 > innerHeight * 0.56;
    const atTop = fixed ? low : false; S.stage.classList.toggle('top', atTop);
    if (!fixed) {
      const freeTop = 16, freeBot = innerHeight - box - 16, want = Math.min(r.height, freeBot - freeTop) / 2 + freeTop + Math.max(0, (freeBot - freeTop - r.height) / 2) * 0.35;
      const delta = r.top - want; if (Math.abs(delta) > 8) { scrollBy({ top: delta, behavior: reduced ? 'auto' : 'smooth' }); await sleep(reduced ? 60 : 520); }
      r = el.getBoundingClientRect();
    }
    S.stage.classList.toggle('flip', r.left + r.width / 2 > innerWidth * 0.72 && r.width < innerWidth * 0.5);
    S.spotEl = el; S.spot.style.opacity = '1'; placeSpot();
    if (i % 2 === 0) fig.point();
    const last = i === steps.length - 1;
    const v = await say([i % 2 ? 'smile' : null, st.say], { count: `${i + 1} / ${steps.length}`, choices: [{ t: last ? 'Done ✓' : 'Next ›', v: 'next', main: true }, { t: 'Later', v: 'stop' }] });
    if (!alive(tok)) return; if (v !== 'next') { done = false; break; }
  }
  coachOff(); S.count.hidden = true;
  if (done) {
    const seen = store.get().seen || {}; if (tour) TOUR.forEach(s => (seen[s.page] = 1)); if (key) seen[key] = 1; store.set({ seen });
    S.stage.classList.remove('coach'); S.mode = 'stage'; S.stage.classList.add('show'); fig.place(S.scene, 'stage'); fig.clap(); burst(['🎓', '✨', '🌸', '💗'], 10); await say(L.pick(L.TOUR_DONE, 'done'), { auto: 2200 }); if (!alive(tok)) return;
  } else { await say('Okay. Tap me when you want to go on.', { auto: 1300 }); if (!alive(tok)) return; }
  close();
}

/* ------------------------------------------------------------------ tap, start */
function tap() { if (S.mode !== 'bubble') return; wake(); if (fig.here()) menu(false); }

function page() { mountHero(); settle(); }
async function arrive() {
  if (fig.here() || S.coming || !session()) return;
  S.coming = true; S.failed = false; mountHero();
  try { await fig.bring(store.get().wears); }
  catch (e) { console.warn('Ocha stays away:', e.message); S.failed = true; mountHero(); return; }      // the app is whole without her
  finally { S.coming = false; }
  S.bubble.classList.add('ready'); placeBubble(false); page(); if (homeBox()) fig.greet(); wake(); tipCheck();
}
function start() {
  if (S.root) return;
  build(); bubbleEvents();
  const gateWatch = () => { const g = !!document.querySelector('.gate'); if (g !== S.gated) { S.gated = g; document.body.classList.toggle('lo-hide', g); if (!g && !fig.here()) mountHero(); } };
  new MutationObserver(gateWatch).observe(document.body, { childList: true }); gateWatch();
  addEventListener('cornelieur:page', page);
  addEventListener('cornelieur:crx', arrive);                                                                    // signed in
  addEventListener('cornelieur:nocoach', () => { if (fig.here()) location.reload(); });                          // no longer hers to see
  mountHero(); arrive();
}
start();
window.OchaCoach = { state: S, fig, menu, close, quiet: () => S.mode === 'bubble' && !S.dragging };
