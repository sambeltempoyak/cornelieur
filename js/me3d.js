// "You, in 3D": the phone-size Meshy model of Ocha on the Today page.
// The model is personal (her face), so it never lives in this public repo: it is read from her Drive
// ("99 System/ocha-lite.glb", via the Drive server) and kept in the browser cache after the first visit.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getBlob } from './drive.js';

const PATH = '99 System/ocha-lite.glb';
const CACHE = 'cornelieur-me-v1';
const LOOK = ['base_head', 'base_lids', 'base_hands', 'base_legs', 'outfit_dress', 'feet_sandals', 'hair_long'];

async function modelBuffer() {
  try {
    const c = await caches.open(CACHE); const hit = await c.match('/me/ocha-lite.glb');
    if (hit) return await hit.arrayBuffer();
    const blob = await getBlob(PATH, 'model/gltf-binary');
    await c.put('/me/ocha-lite.glb', new Response(blob));
    return await blob.arrayBuffer();
  } catch (_) { return null; }
}

export async function mountMe(card) {
  if (!card || card.dataset.on) return;
  const buf = await modelBuffer(); if (!buf || !card.isConnected) return;
  card.dataset.on = '1'; card.hidden = false;
  card.innerHTML = `<div class="eyebrow">You, in 3D</div><div class="me3d-stage" style="position:relative;height:340px;touch-action:none"><canvas style="width:100%;height:100%;display:block"></canvas></div>
    <p class="muted" style="margin:6px 0 0;font-size:14px">Tap her to say hello.</p>`;
  const cv = card.querySelector('canvas'), stage = card.querySelector('.me3d-stage');
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cfd2, 2.0));
  const key = new THREE.DirectionalLight(0xffffff, 1.0); key.position.set(1, 2.5, 2.5); scene.add(key);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 20); cam.position.set(0, 1.15, 4.4); cam.lookAt(0, 0.98, 0);
  const gltf = await new GLTFLoader().parseAsync(buf, '');
  const root = gltf.scene; scene.add(root);
  root.traverse(o => { if (o.isMesh) { o.visible = LOOK.includes(o.name); o.frustumCulled = false; } });
  const mixer = new THREE.AnimationMixer(root);
  for (const c of gltf.animations) for (const t of c.tracks) if (/Hips\.position$/.test(t.name)) {
    const v = t.values, x0 = v[0], z0 = v[2]; for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
  }
  const clip = n => gltf.animations.find(a => a.name === n);
  const idle = clip('idle'); if (idle) mixer.clipAction(idle).play();
  const once = n => { const c = clip(n); if (!c) return; const a = mixer.clipAction(c); a.reset(); a.setLoop(THREE.LoopOnce, 1); a.play(); };
  stage.addEventListener('click', () => once('face_smile'));
  const size = () => { const r = stage.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); };
  new ResizeObserver(size).observe(stage); size();
  const clock = new THREE.Clock(); let nextBlink = 2, visible = true;
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(stage);
  renderer.setAnimationLoop(() => {
    if (!card.isConnected) { renderer.setAnimationLoop(null); renderer.dispose(); return; }
    const dt = Math.min(clock.getDelta(), 0.05); if (!visible) return;
    if ((nextBlink -= dt) <= 0) { once('face_blink'); nextBlink = 2.5 + Math.random() * 3.5; }
    mixer.update(dt); renderer.render(scene, cam);
  });
}
