// js/ocha/view3.js: the 3D side of Little Ocha, for the Meshy model of Ocha (three.js).
// It gives assistant.js the same small interface the old draft renderer had:
//   loadModel() -> model, new OchaView(canvas), new OchaRig(model).
// The model is personal (her face), so it is never in this public repo: it comes from her Drive
// ("99 System/ocha-coach.glb", through the Drive server) and is kept in the browser cache after the first visit.
// Its textures already hold the light and shadows of a ray-traced render, so it is drawn unlit.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getBlob } from '../drive.js';

const PATH = '99 System/ocha-coach.glb', CACHE = 'cornelieur-coach-v1', KEY = '/coach/ocha-coach.glb';

// the wardrobe that is in the model (pieces are swapped by showing and hiding meshes)
const BASE = ['base_head', 'base_lids', 'base_hands'];
export const OUTFITS = [
  { id: 'dress', name: 'White dress', show: ['outfit_dress', 'feet_sandals', 'base_legs'] },
  { id: 'casual', name: 'Tank top', show: ['outfit_casual', 'feet_sneakers', 'base_legs'] },
  { id: 'gym', name: 'Gym set', show: ['outfit_gym', 'feet_trainers'] },
];
export const HAIRS = [
  { id: 'long', name: 'Long hair', show: ['hair_long'] },
  { id: 'waves', name: 'Soft waves', show: ['hair_wig'] },
];

async function modelBuffer() {
  const c = await caches.open(CACHE); const hit = await c.match(KEY);
  if (hit) return await hit.arrayBuffer();
  caches.delete('cornelieur-me-v1').catch(() => {});
  const blob = await getBlob(PATH, 'model/gltf-binary');
  if (!blob || blob.size < 100000) throw new Error('no model');
  await c.put(KEY, new Response(blob));
  return await blob.arrayBuffer();
}

export async function loadModel() {
  const gltf = await new GLTFLoader().parseAsync(await modelBuffer(), '');
  const root = gltf.scene, meshes = {};
  root.traverse(o => {
    if (!o.isMesh) return; meshes[o.name] = o; o.frustumCulled = false;
    const m = o.material; o.material = new THREE.MeshBasicMaterial({ map: m.map, transparent: m.transparent, alphaTest: m.alphaTest, side: m.side, depthWrite: m.depthWrite });
  });
  // dances travel; keep her on her spot
  for (const c of gltf.animations) for (const t of c.tracks) if (/Hips\.position$/.test(t.name)) {
    const v = t.values, x0 = v[0], z0 = v[2]; for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
  }
  root.updateMatrixWorld(true);
  const bone = re => { let f = null; root.traverse(o => { if (!f && o.isBone && re.test(o.name)) f = o; }); return f; };   // three drops the ':' in 'mixamorig:Head'
  const head = bone(/Head$/), top = bone(/HeadTop_End$/);
  const hp = head.getWorldPosition(new THREE.Vector3()), tp = top.getWorldPosition(new THREE.Vector3());
  const box = new THREE.Box3().setFromObject(meshes.base_legs || root);
  const H = tp.y - Math.min(0, box.min.y) + 0.02, eyeY = hp.y + 0.42 * (tp.y - hp.y);
  const eye = [0, eyeY, hp.z];
  return {
    gltf, root, meshes, head, height: H, headTop: tp.y,
    bones: [{ pivot: eye }, { pivot: eye }, { pivot: [0, hp.y, hp.z] }], boneIndex: { EyeL: 0, EyeR: 1, Head: 2 },
    outfitList: OUTFITS, hairList: HAIRS,
  };
}

export class OchaView {
  constructor(canvas, _gl, opts = {}) {
    this.canvas = canvas; this.maxDpr = opts.maxDpr || 2;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.setClearColor(0, 0);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 0.02, 30);
    this.outfit = 'dress'; this.hair = 'long';
  }
  setModel(m) { if (this.model) this.scene.remove(this.model.root); this.model = m; this.scene.add(m.root); this.apply(); }
  apply() {
    const m = this.model; if (!m) return;
    const of = OUTFITS.find(o => o.id === this.outfit) || OUTFITS[0], hr = HAIRS.find(o => o.id === this.hair) || HAIRS[0];
    const on = new Set([...BASE, ...of.show, ...hr.show]);
    for (const [n, o] of Object.entries(m.meshes)) o.visible = on.has(n);
  }
  setOutfit(id) { this.outfit = OUTFITS.some(o => o.id === id) ? id : 'dress'; this.apply(); }
  setHair(id) { this.hair = HAIRS.some(o => o.id === id) ? id : 'long'; this.apply(); }
  draw(_pose, _morphs, c) {
    const cv = this.canvas, w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, this.maxDpr);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); }
    const cam = this.cam; cam.aspect = w / h; cam.fov = c.fov * 180 / Math.PI; cam.updateProjectionMatrix();
    const cp = Math.cos(c.pitch);
    cam.position.set(c.target[0] + c.dist * Math.sin(c.yaw) * cp, c.target[1] + c.dist * Math.sin(c.pitch), c.target[2] + c.dist * Math.cos(c.yaw) * cp);
    cam.lookAt(c.target[0], c.target[1], c.target[2]);
    this.renderer.render(this.scene, cam);
  }
  // where her head is on screen right now (CSS pixels inside the canvas), for the menu and halo
  project(pt) {
    const m = this.model; if (!m) return null;
    const v = m.head.getWorldPosition(new THREE.Vector3()); v.y += pt[1] - m.bones[2].pivot[1] + 0.06;
    v.project(this.cam); const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h };
  }
}

// what each move in assistant.js plays: [body clip, seconds (null = whole clip), face clip]
const MOVES = {
  hello: ['talking', 2.2, 'face_smile'], hug: ['celebration', null, 'face_smile'], shy: [null, 1.6, 'face_smile'],
  dance: ['kpop_dance', null, 'face_smile'], think: ['talking', 2.4, null], giggle: ['celebration', 2.0, 'face_smile'],
  point: ['talking', 1.8, null], cheer: ['celebration', null, 'face_smile'], twirl: ['kpop_dance_2', 2.4, 'face_surprise'],
  curtsy: ['celebration', 2.0, 'face_smile'],
};

export class OchaRig {
  constructor(model) {
    this.m = model; this.mixer = new THREE.AnimationMixer(model.root);
    this.clip = n => model.gltf.animations.find(a => a.name === n);
    this.idle = this.mixer.clipAction(this.clip('idle')); this.idle.play(); this.body = this.idle;
    this.look = { x: 0, y: 0 }; this.lookNow = { x: 0, y: 0 }; this.talking = false; this.mood = 0.4;
    this.playing = []; this.until = 0; this.t = 0; this.nextBlink = 2; this.nextTalk = 0;
  }
  face(n) { const c = n && this.clip(n); if (!c) return; const a = this.mixer.clipAction(c); a.reset(); a.setLoop(THREE.LoopOnce, 1); a.play(); }
  play(name) {
    const mv = MOVES[name] || MOVES.hello, c = mv[0] && this.clip(mv[0]);
    const secs = mv[1] || (c ? c.duration : 1.5);
    if (c) {
      const a = this.mixer.clipAction(c); a.reset(); a.setLoop(THREE.LoopRepeat, Infinity); a.play();
      if (this.body !== a) a.crossFadeFrom(this.body, 0.3, false); this.body = a;
    }
    this.face(mv[2]); this.playing = [{ name }]; this.until = this.t + secs;
    return secs;
  }
  busy() { return this.playing.length > 0; }
  update(dt) {
    this.t += dt;
    if (this.playing.length && this.t >= this.until) {
      this.playing = [];
      if (this.body !== this.idle) { this.idle.reset().play(); this.idle.crossFadeFrom(this.body, 0.45, false); this.body = this.idle; }
    }
    if ((this.nextBlink -= dt) <= 0) { this.face('face_blink'); this.nextBlink = 2.5 + Math.random() * 3.5; }
    if (this.talking && (this.nextTalk -= dt) <= 0) { this.face('face_talk'); this.nextTalk = 1.5; }
    this.mixer.update(dt);
    // she turns her head a little towards what she looks at
    const k = 1 - Math.exp(-dt * 6); this.lookNow.x += (this.look.x - this.lookNow.x) * k; this.lookNow.y += (this.look.y - this.lookNow.y) * k;
    this.m.head.rotateY(this.lookNow.x * 0.35); this.m.head.rotateX(this.lookNow.y * 0.22);
    return { pose: null, morphs: {} };
  }
}
