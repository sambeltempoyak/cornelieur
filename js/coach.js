// Ocha, the coach: a small 3D Ocha in a bubble at the side of every page.
// She greets once per visit, and a tap opens a little menu around her: Hello, Dance, Joke, Tour.
// The model is personal (her face), so it is never in this public repo: it is read from her Drive
// ("99 System/ocha-coach.glb", through the Drive server) and kept in the browser cache after the first visit.
// Its textures already carry the light and shadows of a ray-traced render, so it is drawn unlit.
// Settings live in localStorage 'cornelieur.coach' (side, height, toured). compass.v1 is never touched.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getBlob } from './drive.js';
import { randomJoke } from './jokes.js';

const PATH = '99 System/ocha-coach.glb', CACHE = 'cornelieur-coach-v1', KEY = '/coach/ocha-coach.glb', PREF = 'cornelieur.coach';
const LOOK = ['base_head', 'base_lids', 'base_hands', 'base_legs', 'outfit_dress', 'feet_sandals', 'hair_long'];
const TOUR = [
  ['home', 'Today is your morning table: one lesson, your next steps, and the best opportunities. Nothing more.'],
  ['radar', 'The radar finds PhDs and jobs for you every day. The top of the list fits you best.'],
  ['progress', 'Progress keeps every application in one place, with a small to-do list for each.'],
  ['learn', 'Learn has short lessons. One a day is plenty.'],
  ['read', 'Read gives you papers as easy digests, so you can skim before you commit.'],
  ['library', 'Your Library keeps your CV, your writing and your stories, ready for any application.'],
  ['settings', 'And Settings is where you change how the app looks. That\'s the tour. I\'m right here if you need me.'],
];
const prefs = () => { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch (_) { return {}; } };
const setPref = o => { try { localStorage.setItem(PREF, JSON.stringify({ ...prefs(), ...o })); } catch (_) {} };

async function modelBuffer() {
  try {
    const c = await caches.open(CACHE); const hit = await c.match(KEY);
    if (hit) return await hit.arrayBuffer();
    caches.delete('cornelieur-me-v1').catch(() => {});
    const blob = await getBlob(PATH, 'model/gltf-binary');
    await c.put(KEY, new Response(blob));
    return await blob.arrayBuffer();
  } catch (_) { return null; }
}

function greeting() {
  const h = new Date().getHours();
  const part = h < 5 ? 'Still up? Be gentle with yourself tonight.' : h < 12 ? 'Good morning! One small step today is enough.'
    : h < 17 ? 'Good afternoon! Shall we do one little thing?' : h < 22 ? 'Good evening. You did more today than you think.' : 'It\'s late. Rest is part of the work too.';
  return part;
}

export async function startCoach() {
  if (document.querySelector('.coach')) return;
  const buf = await modelBuffer(); if (!buf) return;
  const P = prefs();
  const el = document.createElement('div'); el.className = 'coach' + (P.side === 'left' ? ' left' : '');
  el.style.bottom = (P.b ?? 90) + 'px';
  el.innerHTML = `<div class="coach-say" hidden><p></p><div class="coach-acts"></div></div>
    <div class="coach-menu" hidden>${['Hello', 'Dance', 'Joke', 'Tour'].map((t, i) => `<button type="button" data-m="${t}" style="--i:${i}">${t}</button>`).join('')}</div>
    <button type="button" class="coach-bub" aria-label="Ocha, your coach. Tap for a menu"><canvas></canvas></button>`;
  document.body.appendChild(el);
  const bub = el.querySelector('.coach-bub'), cv = el.querySelector('canvas'), say = el.querySelector('.coach-say'), menu = el.querySelector('.coach-menu');

  // --- 3D ---
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 0.72, 0.05, 20);
  cam.position.set(0, 0.92, 4.6); cam.lookAt(0, 0.9, 0);
  let gltf; try { gltf = await new GLTFLoader().parseAsync(buf, ''); } catch (_) { el.remove(); return; }
  const root = gltf.scene; scene.add(root); root.rotation.y = P.side === 'left' ? 0.35 : -0.35;
  root.traverse(o => {
    if (!o.isMesh) return; o.visible = LOOK.includes(o.name); o.frustumCulled = false;
    const m = o.material; o.material = new THREE.MeshBasicMaterial({ map: m.map, transparent: m.transparent, alphaTest: m.alphaTest, side: m.side, depthWrite: m.depthWrite });
  });
  for (const c of gltf.animations) for (const t of c.tracks) if (/Hips\.position$/.test(t.name)) {
    const v = t.values, x0 = v[0], z0 = v[2]; for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
  }
  const mixer = new THREE.AnimationMixer(root), clip = n => gltf.animations.find(a => a.name === n);
  const idle = clip('idle') && mixer.clipAction(clip('idle')); idle?.play();
  let body = idle, bodyTimer = 0;
  const face = n => { const c = clip(n); if (!c) return; const a = mixer.clipAction(c); a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = false; a.play(); };
  const move = (n, secs) => {
    const c = clip(n); if (!c) return; const a = mixer.clipAction(c); a.reset(); a.setLoop(THREE.LoopRepeat, Infinity); a.play();
    if (body && body !== a) a.crossFadeFrom(body, 0.35, false); body = a; bodyTimer = secs;
  };
  const backToIdle = () => { if (idle && body !== idle) { idle.reset().play(); idle.crossFadeFrom(body, 0.5, false); body = idle; } };

  // --- words ---
  let sayTimer;
  const speak = (text, acts = [], secs = 6) => {
    clearTimeout(sayTimer); say.hidden = false; say.querySelector('p').textContent = text;
    const box = say.querySelector('.coach-acts'); box.innerHTML = '';
    for (const [label, fn] of acts) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = label; b.onclick = e => { e.stopPropagation(); fn(); }; box.appendChild(b); }
    face('face_talk'); if (secs) sayTimer = setTimeout(() => { say.hidden = true; }, secs * 1000);
  };

  // --- tour ---
  const navLink = id => [...document.querySelectorAll(`a[data-nav="${id}"], #tabbar a[href="#/${id}"]`)].find(a => a.offsetParent !== null);
  const tour = i => {
    document.querySelectorAll('.coach-spot').forEach(n => n.classList.remove('coach-spot'));
    while (i < TOUR.length && !navLink(TOUR[i][0])) i++;
    if (i >= TOUR.length) { say.hidden = true; setPref({ toured: true }); return; }
    navLink(TOUR[i][0]).classList.add('coach-spot');
    const last = i === TOUR.length - 1;
    speak(TOUR[i][1], last ? [['Thank you', () => tour(99)]] : [['Next', () => tour(i + 1)], ['Later', () => tour(99)]], 0);
  };

  const act = {
    Hello: () => { move('talking', 3.5); face('face_smile'); speak(greeting()); },
    Dance: () => { move('kpop_dance', 9); face('face_smile'); speak('A little dance break. You\'ve earned it.', [], 4); },
    Joke: () => { move('talking', 3); speak(randomJoke(), [], 9); setTimeout(() => face('face_smile'), 1800); },
    Tour: () => { move('talking', 2.5); tour(0); },
  };
  menu.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; menu.hidden = true; act[b.dataset.m](); });
  document.addEventListener('pointerdown', e => { if (!el.contains(e.target)) menu.hidden = true; });

  // --- drag (snap to the nearer side) or tap (menu) ---
  let drag = null;
  bub.addEventListener('pointerdown', e => { drag = { y0: e.clientY, x0: e.clientX, b: parseFloat(el.style.bottom), moved: false }; bub.setPointerCapture(e.pointerId); });
  bub.addEventListener('pointermove', e => {
    if (!drag) return; const dy = e.clientY - drag.y0, dx = e.clientX - drag.x0;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return; drag.moved = true; menu.hidden = true;
    el.style.bottom = Math.min(Math.max(70, drag.b - dy), innerHeight - 220) + 'px';
    el.classList.toggle('left', e.clientX < innerWidth / 2);
  });
  bub.addEventListener('pointerup', () => {
    if (!drag) return; const moved = drag.moved; drag = null;
    if (moved) { const left = el.classList.contains('left'); root.rotation.y = left ? 0.35 : -0.35; setPref({ side: left ? 'left' : 'right', b: parseFloat(el.style.bottom) }); }
    else { menu.hidden = !menu.hidden; if (!menu.hidden) face('face_smile'); }
  });

  // --- loop: calm 24 fps in the bubble, paused when the tab is hidden or the gate / reader is open ---
  const clock = new THREE.Clock(); let nextBlink = 2, acc = 0;
  const draw = () => {
    if (!el.isConnected) { renderer.setAnimationLoop(null); renderer.dispose(); return; }
    const dt = Math.min(clock.getDelta(), 0.1);
    const away = document.hidden || document.querySelector('.gate') || document.body.classList.contains('reading');
    el.classList.toggle('away', !!away); if (away) return;
    acc += dt; if (body === idle && say.hidden && acc < 1 / 24) return;
    const step = acc; acc = 0;
    if ((nextBlink -= step) <= 0) { face('face_blink'); nextBlink = 2.5 + Math.random() * 3.5; }
    if (bodyTimer > 0 && (bodyTimer -= step) <= 0) backToIdle();
    mixer.update(step); renderer.render(scene, cam);
  };
  const size = () => { const r = bub.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); };
  size(); renderer.setAnimationLoop(draw);

  // --- greeting, once per visit ---
  el.classList.add('in');
  if (!sessionStorage.getItem(PREF)) {
    sessionStorage.setItem(PREF, '1');
    setTimeout(() => {
      move('celebration', 3); face('face_smile');
      const P2 = prefs();
      speak(P2.toured ? greeting() : 'Hi, I\'m here to help. Want a quick tour of the app?', P2.toured ? [] : [['Show me', () => tour(0)], ['Not now', () => { say.hidden = true; setPref({ toured: true }); }]], P2.toured ? 6 : 0);
    }, 700);
  }
}
