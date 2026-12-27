// Ocha's figure, the very one of the game: this file draws nothing itself. It opens the game's own drawing
// (CornelieurRx/src/ui/ocha3d.js, on the same site) with her private files, so whatever is improved in the game,
// her body, clothes, hair or movements, is improved here too, with nothing to copy.
// What is used of it: openKit, and mount, unmount, dress, dye, mood, talk, play, show, tap, dance, turn, step, cam, canvas.
import { GAME, openKit, gameLook, lastLook, hasLook } from '../crx.js';

let K = null, coming = null, choice = null, look = null, at = null, seenAs = '';

// where she stands: the game's scene, and here and there a camera of our own [x, y, z, look-at height]
const VIEWS = {
  today: { scene: 'home' },                                   // half of her, as on the game's town page
  stage: { scene: 'wardrobe' },                               // all of her; a finger turns her
  bubble: { scene: 'cards', cam: [0.12, 1.6, 1.12, 1.555] },  // her face
  beside: { scene: 'cards', cam: [0.2, 1.45, 2.5, 1.3] },     // small, next to a step of the tour
};
const wearing = () => ({ outfit: (choice && choice.outfit) || look.wear, hair: (choice && choice.hair) || look.hair });

/** Brings her in, once. own: { outfit, hair } picked here, or null to wear what she wears in the game. */
export function bring(own) {
  choice = own || null;
  return coming ||= (async () => {
    const folder = globalThis.CRX_KIT;                         // for tests: her files from a folder, as the game allows
    const [m, kit] = await Promise.all([import(GAME + 'src/ui/ocha3d.js'), folder ? null : openKit()]);
    look = hasLook() ? lastLook() : await gameLook();          // the first time, wait to hear what she wears
    K = await m.openKit(folder || '', kit, wearing());
    K.dye(look.dyes);
    gameLook().then(l => { look = l; K.dye(l.dyes); dress(choice); });      // changed clothes in the game since
  })().catch(e => { coming = null; throw e; });
}
export const here = () => !!K;
export const standsIn = () => at;

export function place(el, view) {
  if (!K || !el) return;
  if (at === el && seenAs === view) return;
  const v = VIEWS[view], old = el.querySelector('.ocha-pic'); at = el; seenAs = view;
  K.mount(el, { scene: v.scene, ...wearing() });
  if (v.cam) { K.cam.position.set(...v.cam.slice(0, 3)); K.cam.lookAt(0, v.cam[3], 0); }
  if (old) old.remove();
}
/** She stops moving and a picture of her stays: for a corner nobody is looking at, so the phone can rest too. */
export function pause() {
  if (!K || !at) return;
  K.step(0);
  const c = K.canvas, pic = document.createElement('canvas'); pic.className = 'ocha-pic'; pic.width = c.width; pic.height = c.height;
  pic.getContext('2d').drawImage(c, 0, 0);
  pic.style.cssText = c.style.cssText;
  const el = at; leave(); el.appendChild(pic);
}
export function leave() { if (K && at) K.unmount(); at = null; }

export function dress(own) {
  choice = own || null; if (!K) return Promise.resolve();
  const w = wearing(); return Promise.resolve(K.dress(w.outfit, w.hair)).catch(() => {});
}
/** What she can put on here: what she owns in the game. */
export function wardrobe() { return { ...look, now: wearing(), own: choice }; }
export const garments = () => import(GAME + 'src/content/outfits.js');

const safely = fn => { try { return (K && fn()) || 0; } catch (e) { console.warn('Ocha:', e); return 0; } };
export const mood = m => safely(() => K.mood(m));             // smile, wink, think, proud, soft, cheer: her face, and a pose to talk in
export const talk = on => safely(() => K.talk(on));
export const showOff = () => safely(() => K.show('any'));
export const greet = () => safely(() => { K.play('E362', { face: 'smile' }); });
export const point = () => safely(() => { K.play('E340', { face: 'curious' }); });
export const clap = () => safely(() => { K.play('E338', { face: 'beam' }); });
export const pleased = () => safely(() => K.tap());
export const dance = () => safely(() => K.dance());           // answers its length in milliseconds

/** Where her head is on the screen, for the menu around it. */
export function headAt() {
  if (!K || !at) return null;
  const v = K.cam.position.clone().set(0, 1.62, 0).project(K.cam), r = K.canvas.getBoundingClientRect();
  return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
}
