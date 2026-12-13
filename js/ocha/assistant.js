// js/ocha/assistant.js — Little Ocha, Cornelieur's little assistant (ported from the Little Ocha draft 4 onto the Meshy model of Ocha).
// A floating bubble on the right (drag it anywhere; it snaps to the nearest side), a hug every time the app opens,
// and a Sims-style menu around her head: Tutorial, Greeting, Dance, Joke.
// Loaded from js/app.js after start-up; styles in css/ocha.css. The model comes from her Drive (see view3.js).
// Keeps its own small settings under localStorage 'cornelieur.littleOcha' (never touches 'compass.v1').

import { loadModel, OchaView, OchaRig } from './view3.js';
import * as L from './lines.js';
import { PAGES, TOUR, pageKey, findTarget, waitFor } from './coach.js';

const KEY = 'cornelieur.littleOcha';
const BASE = new URL('./', import.meta.url);
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } }, set(p) { try { localStorage.setItem(KEY, JSON.stringify({ ...store.get(), ...p })); } catch (_) {} } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = (fn, ms = 12000) => new Promise(r => { const t0 = performance.now(), tick = () => (fn() || performance.now() - t0 > ms ? r() : setTimeout(tick, 100)); tick(); });
const moving = name => () => !(S.rig.playing || []).some(p => p.name === name);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

const S = { mode: 'bubble', token: 0, cam: null, camGoal: null, timeOverride: null, look: null, busy: false };

/* ------------------------------------------------------------------ DOM */
function build() {
  const root = h('div', 'lo-root'); root.id = 'lo-root';
  const bubble = h('button', '', '<span class="lo-dot"></span>'); bubble.id = 'lo-bubble'; bubble.type = 'button'; bubble.setAttribute('aria-label', 'Little Ocha, your assistant');
  const stage = h('div'); stage.id = 'lo-stage'; stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-label', 'Little Ocha');
  stage.innerHTML = `<div class="lo-backdrop"></div><div class="lo-halo"></div><div class="lo-fx"></div><div class="lo-scene"><div class="lo-shadow"></div></div>
    <div class="lo-pie"></div><div class="lo-hugword">*hug*</div>
    <div class="lo-talk" aria-live="polite"><span class="lo-name">${L.NAME} 🌸</span><span class="lo-count" hidden></span><p class="lo-text"></p><div class="lo-choices"></div><span class="lo-next">▼</span></div>
    <button class="lo-close" type="button" aria-label="Close">✕</button>`;
  const spot = h('div'); spot.id = 'lo-spot';
  const glow = h('div', 'lo-glow');
  root.append(bubble, glow, spot, stage); document.body.appendChild(root);
  Object.assign(S, { root, bubble, stage, spot, glow, scene: stage.querySelector('.lo-scene'), pie: stage.querySelector('.lo-pie'), halo: stage.querySelector('.lo-halo'),
    talk: stage.querySelector('.lo-talk'), text: stage.querySelector('.lo-text'), choices: stage.querySelector('.lo-choices'), count: stage.querySelector('.lo-count'),
    fx: stage.querySelector('.lo-fx'), hugword: stage.querySelector('.lo-hugword') });
  stage.querySelector('.lo-close').onclick = () => close();
  stage.querySelector('.lo-backdrop').onclick = () => { if (S.pieOpen) close(); else if (S.sayTap && S.waiting) S.sayTap(); else close(); };
  S.talk.onclick = e => { if (e.target.closest('button')) return; S.sayTap && S.sayTap(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && S.stage.classList.contains('on')) close(); });
}

/* ------------------------------------------------------------------ 3D */
let model0 = null;
async function getModel() { return model0 || (model0 = await loadModel()); }
function useModel(model) {
  const old = S.rig; S.model = model; S.view.setModel(model); S.rig = new OchaRig(model);
  if (old && old.look) S.rig.look = old.look;
  const b = model.bones, idx = model.boneIndex, eL = b[idx.EyeL].pivot, eR = b[idx.EyeR].pivot;
  S.eyeY = (eL[1] + eR[1]) / 2; S.headPt = [0, S.eyeY + 0.02, b[idx.Head].pivot[2]]; S.H = model.height; S.hs = model.headTop - b[idx.Head].pivot[1];
  S.view.setOutfit(store.get().outfit || 'dress'); S.view.setHair(store.get().hair || 'long');
}
async function initGL() {
  S.canvas = document.createElement('canvas');
  try {
    const model = await getModel();
    S.view = new OchaView(S.canvas, null, { maxDpr: 2 }); useModel(model);
  } catch (err) {
    console.warn('Little Ocha: model not available, she stays hidden.', err); S.view = null;
    S.rig = { play: () => 2, busy: () => false, update: () => ({}), look: { x: 0, y: 0 }, talking: false };
  }
}
const CAMS = {
  bubble: () => ({ target: [0, S.eyeY - 0.12 * S.hs, 0], dist: 4.2 * S.hs, yaw: 0, pitch: 0.10, fov: 0.55 }),
  stage: () => ({ target: [0, S.H * 0.53, 0], dist: S.H * 0.6 / Math.tan(0.275), yaw: 0.0, pitch: 0.07, fov: 0.55 }),
  hug: () => ({ target: [0, S.H * 0.68, 0], dist: S.H * 0.3 / Math.tan(0.275), yaw: 0, pitch: 0.04, fov: 0.55 }),
  coach: () => ({ target: [0, S.H * 0.5, 0], dist: S.H * 0.6 / Math.tan(0.275), yaw: -0.15, pitch: 0.05, fov: 0.55 }),
};
function setCam(name, snap) { S.camName = name; S.camGoal = CAMS[name](); if (snap || !S.cam) S.cam = structuredClone(S.camGoal); }

function loop(now) {
  requestAnimationFrame(loop);
  if (document.hidden || !S.view) return;
  const calm = S.mode === 'bubble' && !S.rig.busy() && !S.dragging;
  if (now - (S.lastDraw || 0) < (calm ? 1000 / 24 : 1000 / 60) - 2) return;
  const dt = Math.min(0.05, (now - (S.lastDraw || now)) / 1000) || 1 / 60; S.lastDraw = now;
  if (S.camGoal) { const k = 1 - Math.exp(-dt * 4.5), c = S.cam, g = S.camGoal; for (const p of ['dist', 'yaw', 'pitch', 'fov']) c[p] += (g[p] - c[p]) * k; for (let i = 0; i < 3; i++) c.target[i] += (g.target[i] - c.target[i]) * k; }
  const { pose, morphs } = S.rig.update(dt);
  if (S.dragging) { morphs.EyesWide = Math.max(morphs.EyesWide || 0, 0.6); morphs.JawOpen = Math.max(morphs.JawOpen || 0, 0.35); morphs.BrowUp = 0.6; }
  S.view.draw(pose, morphs, S.cam);
  if (S.mode !== 'bubble') placeHead();
  if (S.spotEl) placeSpot();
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
function wake() { S.bubble.classList.remove('rest'); clearTimeout(S.restT); S.restT = setTimeout(() => S.bubble.classList.add('rest'), 3500); }
function bubbleEvents() {
  const b = S.bubble; let st = null;
  b.addEventListener('pointerdown', e => { if (e.button > 0) return; b.setPointerCapture(e.pointerId); const r = b.getBoundingClientRect(); st = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, moved: false }; wake(); });
  b.addEventListener('pointermove', e => {
    if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.moved && Math.hypot(dx, dy) > 7) { st.moved = true; S.dragging = true; b.classList.add('drag'); }
    if (!st.moved) return;
    const s = SIZE(); b.style.left = Math.max(2, Math.min(innerWidth - s - 2, st.l + dx)) + 'px'; b.style.top = Math.max(2, Math.min(innerHeight - s - 2, st.t + dy)) + 'px';
    S.rig.look = { x: Math.max(-1, Math.min(1, dx / 60)), y: Math.max(-1, Math.min(1, dy / 60)) };
  });
  const up = e => {
    if (!st) return; const moved = st.moved; st = null; S.dragging = false; b.classList.remove('drag'); S.rig.look = { x: 0, y: 0 };
    if (!moved) { tap(); return; }
    const r = b.getBoundingClientRect(); store.set({ side: r.left + r.width / 2 < innerWidth / 2 ? 'left' : 'right', y: r.top / innerHeight }); placeBubble(); wake();
  };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
  addEventListener('resize', () => { placeBubble(false); if (S.mode !== 'bubble') setCam(S.camName || 'stage'); });
  // she follows your pointer with her eyes while she's in the bubble
  addEventListener('pointermove', e => {
    if (S.mode !== 'bubble' || S.dragging) return; const r = b.getBoundingClientRect();
    S.rig.look = { x: Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 260)), y: Math.max(-0.8, Math.min(0.8, (e.clientY - r.top - r.height / 2) / 320)) };
    clearTimeout(S.lookT); S.lookT = setTimeout(() => (S.rig.look = { x: 0, y: 0 }), 2200);
  }, { passive: true });
  addEventListener('hashchange', tipCheck);
}
function tipCheck() { const k = pageKey(), seen = store.get().seen || {}; S.bubble.classList.toggle('has-tip', !!PAGES[k] && !seen[k]); }

/* ------------------------------------------------------------------ modes */
function putCanvas(where) {
  if (!S.view) { // picture fallback
    S.img = S.img || h('img'); S.img.src = new URL((where === 'bubble' ? 'portrait-' : 'body-') + (S.ver || 'full') + '.png', BASE).href; S.img.alt = ''; (where === 'bubble' ? S.bubble : S.scene).appendChild(S.img); return;
  }
  (where === 'bubble' ? S.bubble : S.scene).appendChild(S.canvas);
}
async function open(mode = 'stage') {
  const tok = ++S.token; S.mode = mode; S.pieOpen = false;
  S.stage.classList.add('on'); S.stage.classList.toggle('coach', mode === 'coach'); S.bubble.classList.add('away'); document.body.classList.add('lo-open');
  putCanvas('stage'); setCam(mode === 'coach' ? 'coach' : 'stage', true);
  // pop out of the bubble
  const br = S.bubble.getBoundingClientRect(), sr = S.scene.getBoundingClientRect();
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
  const br = S.bubble.getBoundingClientRect(), sr = S.scene.getBoundingClientRect();
  S.scene.style.transform = `translate(${br.left + br.width / 2 - (sr.left + sr.width / 2)}px,${br.top + br.height / 2 - (sr.top + sr.height / 2)}px) scale(.16)`; S.scene.style.opacity = '0';
  await sleep(380); if (tok !== S.token) return;
  S.stage.classList.remove('on', 'coach', 'top', 'flip', 'ward'); S.scene.style.transform = ''; S.mode = 'bubble';
  putCanvas('bubble'); setCam('bubble', true); S.bubble.classList.remove('away'); document.body.classList.remove('lo-open'); wake(); tipCheck();
}

/* ------------------------------------------------------------------ talking */
function say(text, { choices = null, auto = 0, count = '' } = {}) {
  const tok = S.token;
  return new Promise(resolve => {
    const chars = [...text]; let i = 0, iv, at, typedDone = false;
    S.talk.classList.add('on'); S.talk.classList.remove('wait'); S.text.textContent = ''; S.choices.innerHTML = ''; S.count.hidden = !count; S.count.textContent = count;
    const finish = v => { clearInterval(iv); clearTimeout(at); S.rig.talking = false; S.sayTap = null; S.waiting = false; resolve(v); };
    const typed = () => {
      typedDone = true; clearInterval(iv); S.text.textContent = text; S.rig.talking = false;
      if (choices) { for (const c of choices) { const bt = h('button', c.main ? 'main' : '', c.t); bt.type = 'button'; bt.onclick = () => finish(c.v); S.choices.appendChild(bt); } }
      else { S.talk.classList.add('wait'); S.waiting = true; if (auto) at = setTimeout(() => finish(true), auto); }
    };
    S.rig.talking = true;
    iv = setInterval(() => { if (tok !== S.token) return finish(null); i += 1; S.text.textContent = chars.slice(0, i).join(''); if (i >= chars.length) typed(); }, reduced ? 8 : 30);
    S.sayTap = () => { if (!typedDone) typed(); else if (!choices) finish(true); };
  });
}
const alive = tok => tok === S.token;

/* ------------------------------------------------------------------ pie menu around her head */
let headXY = { x: 0, y: 0 };
function placeHead() {
  if (!S.view || !S.headPt) return; const p = S.view.project(S.headPt, 'Head'); if (!p) return;
  const r = S.canvas.getBoundingClientRect(); headXY = { x: r.left + p.x, y: r.top + p.y };
  S.halo.style.left = headXY.x + 'px'; S.halo.style.top = headXY.y + 'px';
  if (S.pieOpen && S.pieAt && Math.hypot(headXY.x - S.pieAt.x, headXY.y - S.pieAt.y) > 28) { S.pieAt = { ...headXY }; placeOpts(); }
}
function placeOpts() {   // around her head, but never off the screen edge
  for (const o of S.pie.children) { const w = o.offsetWidth || 120, x = Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, headXY.x + o._dx)); o.style.left = x + 'px'; o.style.top = (headXY.y + o._dy) + 'px'; }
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
      o.style.transitionDelay = (i * 55) + 'ms';
      o.onpointerenter = () => (S.rig.look = { x: Math.cos(a) * 0.9, y: Math.sin(a) * 0.6 });
      o.onclick = () => { if (!alive(tok)) return; o.classList.add('picked'); S.pie.classList.add('leaving'); S.rig.look = { x: 0, y: 0 }; setTimeout(() => { hidePie(); resolve(it.v); }, 300); };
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
function tod() { return S.timeOverride || L.timeOfDay(); }

async function hugMoment(tok) {
  S.rig.mood = 1; const len = S.rig.play('hug');
  await sleep(500); if (!alive(tok)) return;
  if (!reduced) setCam('hug');
  await sleep(500); if (!alive(tok)) return;
  S.glow.classList.add('on'); S.hugword.classList.add('on'); burst(['💗', '🌸', '💕', '✨'], 12); vibrate([14, 70, 22]);
  await sleep(1600); if (!alive(tok)) return;
  S.hugword.classList.remove('on'); S.glow.classList.remove('on'); setCam('stage');
  await until(moving('hug'), len * 1000); S.rig.mood = 0.4;
}

async function greet({ again = false } = {}) {
  let tok = S.mode === 'bubble' ? await open('stage') : S.token;
  if (S.mode === 'coach') { coachOff(); S.stage.classList.remove('coach'); S.mode = 'stage'; setCam('stage'); }
  S.rig.play('hello');
  const line = again ? L.pick(L.AGAIN, 'again') : L.pick(L.GREET[tod()], 'greet-' + tod());
  await say(line, { auto: 2300 }); if (!alive(tok)) return;
  S.talk.classList.remove('on'); await hugMoment(tok); if (!alive(tok)) return;
  store.set({ lastGreet: Date.now() });
  const flip = !store.get().flip; store.set({ flip }); const after = flip ? L.pick(L.PLUSH, 'plush') : L.pick(L.PRINCESS, 'princess');
  S.rig.play('shy');
  const v = await say(after, { choices: [{ t: 'Hehe, love you 🤗', v: 'bye', main: true }, { t: 'What can you do?', v: 'menu' }] });
  if (!alive(tok)) return;
  if (v === 'menu') return menu(true); return bye();
}

async function bye() { const tok = S.token; S.rig.play('hello'); await say(L.pick(L.BYE, 'bye'), { auto: 1100 }); if (alive(tok)) close(); }

async function menu(already) {
  const tok = already ? S.token : await open('stage');
  if (!already) S.rig.play('hello');
  say(L.pick(L.MENU, 'menu'));
  const v = await pie([{ ico: '📖', t: 'Tutorial', v: 'tutorial' }, { ico: '🤗', t: 'Greeting', v: 'greet' }, { ico: '👗', t: 'Wardrobe', v: 'wardrobe' }, { ico: '💃', t: 'Dance', v: 'dance' }, { ico: '😆', t: 'Joke', v: 'joke' }]);
  if (!alive(tok) || !v) return;
  S.talk.classList.remove('on');
  if (v === 'tutorial') return tutorMenu();
  if (v === 'greet') return greet({ again: true });
  if (v === 'dance') return dance();
  if (v === 'joke') return joke();
  if (v === 'wardrobe') return wardrobe();
}

async function after(tok, line, again) {
  const v = await say(line, { choices: [{ t: again, v: 'again', main: true }, { t: 'Menu', v: 'menu' }, { t: 'Bye 👋', v: 'bye' }] });
  if (!alive(tok)) return null; if (v === 'menu') { menu(true); return null; } if (v === 'bye') { bye(); return null; } return v;
}

async function dance() {
  const tok = S.token;
  await say(L.pick(L.DANCE_IN, 'dance-in'), { auto: 1300 }); if (!alive(tok)) return;
  S.talk.classList.remove('on'); S.rig.mood = 1; const len = S.rig.play('dance');
  const notes = setInterval(() => alive(tok) ? burst(['🎵', '🎶', '✨', '🌸'], 3) : clearInterval(notes), 900);
  await sleep(1500); await until(moving('dance'), len * 3000); clearInterval(notes); if (!alive(tok)) return; S.rig.mood = 0.4;
  if (await after(tok, L.pick(L.DANCE_OUT, 'dance-out'), 'Again! 💃')) dance();
}

async function joke() {
  const tok = S.token, [q, a] = L.pick(L.JOKES, 'joke');
  S.rig.play('think'); await say(q, { auto: 3600 }); if (!alive(tok)) return;
  S.rig.play('giggle'); burst(['😆', '✨', '💗'], 5);
  if (await after(tok, a, 'Another one 😂')) joke();
}

async function tutorMenu() {
  const tok = S.token, k = pageKey(), page = PAGES[k];
  say(L.pick(L.TUTOR_MENU, 'tutor'));
  const v = await pie([{ ico: '📍', t: page ? `This page: ${page.title}` : 'This page', v: 'page' }, { ico: '🗺️', t: 'Full tour', v: 'tour' }, { ico: '↩︎', t: 'Back', v: 'back' }]);
  if (!alive(tok) || !v) return;
  if (v === 'back') return menu(true);
  S.talk.classList.remove('on');
  if (v === 'page') return coach(page ? page.steps : [], { key: k });
  return coach(TOUR, { tour: true });
}


/* ------------------------------------------------------------------ wardrobe: size and outfits */
const SWATCH = { dress: '#F6F1EA', casual: 'linear-gradient(135deg,#F6F1EA 55%,#93B5C8 55%)', gym: 'linear-gradient(135deg,#2B3A3C 55%,#F2A2A2 55%)', long: '#2a2321', waves: 'linear-gradient(135deg,#5a3f30,#8a6248)' };
function twirl(swap) {
  const len = S.rig.play('twirl'); burst(['✨', '🌸', '💖', '⭐'], 12);
  setTimeout(() => { swap && swap(); }, len * 450);
  return sleep(len * 1000);
}
async function setOutfit(id) {
  if (!S.view || S.view.outfit === id) return;
  store.set({ outfit: id }); await twirl(() => S.view.setOutfit(id));
}
async function setHair(id) {
  if (!S.view || S.view.hair === id) return;
  store.set({ hair: id }); await twirl(() => S.view.setHair(id));
}
function wardrobe() {
  const tok = S.token;
  return new Promise(resolve => {
    const draw = () => {
      const of = S.model ? S.model.outfitList : [];
      S.choices.innerHTML = `<div class="lo-ward">
        <div class="lo-seg" role="group" aria-label="Hair">${(S.model ? S.model.hairList : []).map(o => `<button type="button" data-hair="${o.id}" class="${S.view && S.view.hair === o.id ? 'on' : ''}">${o.name}</button>`).join('')}</div>
        <div class="lo-chips">${of.map(o => `<button type="button" data-of="${o.id}" class="${S.view && S.view.outfit === o.id ? 'on' : ''}"><i style="background:${SWATCH[o.id] || '#eee'}"></i>${o.name}</button>`).join('')}</div>
        <div class="lo-wfoot"><button type="button" class="main" data-done>Done</button></div></div>`;
      S.choices.querySelectorAll('[data-hair]').forEach(b => b.onclick = async () => { if (busy) return; busy = true; await setHair(b.dataset.hair); busy = false; if (!alive(tok)) return; draw(); S.text.textContent = L.pick(L.HAIR[b.dataset.hair] || L.HAIR.long, 'hair' + b.dataset.hair); });
      S.choices.querySelectorAll('[data-of]').forEach(b => b.onclick = async () => { if (busy) return; busy = true; await setOutfit(b.dataset.of); busy = false; if (!alive(tok)) return; draw(); S.text.textContent = L.pick(L.OUTFIT[b.dataset.of] || L.OUTFIT.dress, 'of' + b.dataset.of); });
      S.choices.querySelector('[data-done]').onclick = () => { S.choices.innerHTML = ''; S.stage.classList.remove('ward'); resolve(); bye(); };
    };
    let busy = false;
    S.stage.classList.add('ward'); S.talk.classList.add('on'); S.talk.classList.remove('wait'); S.count.hidden = true; S.text.textContent = L.pick(L.WARDROBE, 'wardrobe'); S.rig.play('shy'); draw();
    S.sayTap = null; S.waiting = false;
  });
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
  if (!steps.length) { await say('This page is simple enough, I think! Want the full tour instead?', { auto: 2200 }); return menu(true); }
  // switch the stage into coach layout: no backdrop, small Little Ocha beside the card
  S.stage.classList.remove('show'); S.stage.classList.add('coach'); S.mode = 'coach'; setCam('coach', true); S.spot.classList.add('on');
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
    // point at it
    const sr = S.scene.getBoundingClientRect(), dx = (r.left + r.width / 2) - (sr.left + sr.width / 2), dy = (sr.top + sr.height * 0.3) - (r.top + r.height / 2);
    S.rig.play('point', { dir: dx >= 0 ? 1 : -1, up: Math.max(-0.5, Math.min(1, dy / innerHeight * 2)) });
    const last = i === steps.length - 1;
    const v = await say(st.say, { count: `${i + 1} / ${steps.length}`, choices: [{ t: last ? 'Done ✓' : 'Next ›', v: 'next', main: true }, { t: 'Later', v: 'stop' }] });
    if (!alive(tok)) return; if (v !== 'next') { done = false; break; }
  }
  coachOff(); S.count.hidden = true;
  if (done) {
    const seen = store.get().seen || {}; if (tour) TOUR.forEach(s => (seen[s.page] = 1)); if (key) seen[key] = 1; store.set({ seen });
    S.stage.classList.remove('coach'); S.mode = 'stage'; S.stage.classList.add('show'); setCam('stage');
    S.rig.play('cheer'); burst(['🎓', '✨', '🌸', '💗'], 10); await say(L.pick(L.TOUR_DONE, 'done'), { auto: 2200 }); if (!alive(tok)) return;
  } else { await say('Okay! Tap me when you want to continue. 🌸', { auto: 1300 }); if (!alive(tok)) return; }
  close();
}

/* ------------------------------------------------------------------ tap, start */
function tap() { if (S.busy) return; wake(); menu(false); }

async function start() {
  if (document.getElementById('lo-root')) return;
  await until(() => !document.querySelector('.gate'), 864e5);   // the model comes from her Drive, so wait until she is signed in
  await initGL(); if (!S.view) return;   // no model (no Drive yet): she simply doesn't appear
  build(); setTimeout(() => S.bubble.classList.add('ready'), 60);
  putCanvas('bubble'); setCam('bubble', true);
  placeBubble(false); bubbleEvents(); requestAnimationFrame(loop); tipCheck();
  wake();
  // hide while the sign-in gate is up
  const gateWatch = () => document.body.classList.toggle('lo-hide', !!document.querySelector('.gate'));
  new MutationObserver(gateWatch).observe(document.body, { childList: true }); gateWatch();
  // a hug every time the app opens (a quick one if she saw Ocha a few minutes ago)
  const last = store.get().lastGreet || 0;
  if (!document.querySelector('.gate') && !window.LO_NO_AUTOGREET) setTimeout(() => greet({ again: Date.now() - last < 10 * 60 * 1000 }), 1100);
}

window.LittleOcha = { greet: () => (S.mode === 'bubble' ? greet() : close().then(() => setTimeout(greet, 420))), menu: () => (S.mode === 'bubble' ? menu(false) : null), close,
  setTime: t => (S.timeOverride = t || null), wardrobe: () => (S.mode === 'bubble' ? open('stage').then(() => wardrobe()) : wardrobe()), setHair, setOutfit, resetSpot: () => { store.set({ side: 'right', y: 0.66 }); placeBubble(); }, state: S };

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
