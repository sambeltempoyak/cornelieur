// js/ocha/coach.js — Little Ocha's tutorials for Cornelieur. One feature per step, in plain words.
// Each step: { sel: CSS selector(s) to spotlight (first match that is visible wins), say: text }.
// A step whose element isn't on the page is skipped, so the tour survives small layout changes.

export const PAGES = {
  home: { title: 'Today', steps: [
    { sel: '.hello h1', say: 'This is Today. Every time you open Cornelieur, it says hi and picks three small moves.' },
    { sel: '.energy', say: 'Feeling very lieur? Tap 🌙 and the day gets lighter. Less lieur? Tap ☀.' },
    { sel: '#graceToday', say: 'A little grace for today, with a verse. Tap “Read a little more” when you want it.' },
    { sel: '#stallView, .stall', say: 'Your flower stall! Each pot is one part of the app. Tap a pot, or drag to walk round.' },
    { sel: '#stallCard .sc-moves, #stallCard', say: 'Your three small moves. Doing just one is already lovely. 🌷' },
    { sel: '#card-relief', say: 'Need a giggle? Tap “Another dose”. I have jokes too, just ask me!' },
    { sel: '#tabbar, #sidebar nav', say: 'This is how you get around: Radar, Progress, Learn, Read, Library and More.' },
  ] },
  radar: { title: 'Radar', steps: [
    { sel: '.lede', say: 'The Opportunity radar. A little robot reads public feeds every morning and brings fresh finds here.' },
    { sel: '#radarBody .chip', say: 'These chips filter the list: PhDs, jobs, or only international-friendly ones.' },
    { sel: '#fq', say: 'Type anything here, like a city or a topic, to search the list.' },
    { sel: '#startHere', say: 'Not sure where to begin? “Start here” picks one good bet first.' },
    { sel: '#feedList .opp', say: 'Tap any card to read more. Save the ones you like, and they go to your tracker.' },
    { sel: '#addOpp', say: 'Found one yourself? Add it here and it joins the list.' },
  ] },
  progress: { title: 'Progress', steps: [
    { sel: '.tabs', say: 'Progress keeps your applications in one place, from first idea to sent. 💌' },
    { sel: '.ad-bar', say: 'Auto-draft helps you start an application. It\'s only a draft: you read it, you decide.' },
    { sel: '#pgSync', say: 'When Google Drive is connected, your progress follows you to every device.' },
  ] },
  learn: { title: 'Learn', steps: [
    { sel: '.lede', say: 'Learn! Each lesson takes about five minutes. Perfect with a cup of tea. 🍵' },
    { sel: '.path .node.open', say: 'Tap a star to start a lesson. The next one unlocks when you finish.' },
    { sel: '.grid .card.dew', say: 'Questions you miss come back here later, so they really stick.' },
    { sel: '#graceArchive', say: 'And every little grace you\'ve had is kept here, to look back on.' },
  ] },
  read: { title: 'Read', steps: [
    { sel: '#sf', say: 'The reading room. Search millions of free life-science papers here.' },
    { sel: '#results', say: 'Results land here. “Digest” gives you a calm, short version first.' },
    { sel: '.tabs', say: 'My library keeps papers you saved. You can upload your own PDFs too.' },
  ] },
  library: { title: 'Library', steps: [
    { sel: '.lede', say: 'Your Library: every document you\'ve made, and how you write.' },
    { sel: '.tabs', say: 'Documents, uploads, your voice, your experience: each has its own tab.' },
    { sel: '.lib-shelf, .card', say: 'Shelves sort your files, like little drawers. Tap one to open it.' },
  ] },
  settings: { title: 'More', steps: [
    { sel: '#themeSeg', say: 'Light, dark or follow your phone: choose how Cornelieur looks. 🌗' },
    { sel: '#driveCard', say: 'Connect Google Drive here so your files and progress are kept safe.' },
    { sel: '#pushCard', say: 'Turn on a little grace each morning and night, as a gentle notification. 🌸' },
  ] },
};

// the whole tour: one favourite feature per page
export const TOUR = [
  { page: 'home', sel: '#stallView, .stall', say: 'Let\'s start at Today. This flower stall is your map: each pot is a part of the app.' },
  { page: 'radar', sel: '#startHere, .lede', say: 'Radar: fresh finds every morning. “Start here” shows one good bet first.' },
  { page: 'progress', sel: '.tabs', say: 'Progress: your applications, all in one place.' },
  { page: 'learn', sel: '.path .node.open', say: 'Learn: five-minute lessons. Tap a star to begin.' },
  { page: 'read', sel: '#sf', say: 'Read: search free papers, and get a short digest first.' },
  { page: 'library', sel: '.tabs', say: 'Library: your documents and your writing voice.' },
  { page: 'settings', sel: '#themeSeg', say: 'And More: how the app looks, Drive, and little graces.' },
];

export function pageKey() {
  const h = (location.hash || '#/home').replace(/^#\/?/, '').split('/')[0] || 'home';
  return h === 'files' ? 'library' : h === 'lesson' ? 'learn' : h;
}

export function findTarget(sel) {
  for (const s of sel.split(',').map(x => x.trim())) {
    for (const el of document.querySelectorAll(s)) {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none') return el;
    }
  }
  return null;
}

export function waitFor(sel, ms = 3000) {
  return new Promise(ok => { const t0 = performance.now(); const tick = () => { const el = findTarget(sel); if (el || performance.now() - t0 > ms) ok(el); else setTimeout(tick, 120); }; tick(); });
}
