// A newer version takes over by itself, at a quiet moment. Taken over from the game (Cornelieur Rx, src/ui/newer.js), where it is
// explained as for the game; here "quiet" is decided in js/app.js. The worker is sw.js.
//
// The worker (sw.js) fetches a release beside the game that is open and then waits until every copy of the game is closed. On a
// phone that moment may not come for days: a game that was "closed" often only sleeps, and wakes up as it was. So:
//   - right after opening, each time the game wakes, and every half hour while it is open, the site is asked whether there is a newer version
//     (the browser asks by itself too, but puts it off as long as the game is busy: in a short visit it may not come to it);
//   - when one is ready it opens at once if nothing is going on: she is on the town page with nothing open, and either nobody has touched the
//     game since it was opened, or it has just come back from a sleep;
//   - else the game says so, with a button, the next time all is quiet. Without an answer it waits for the next sleep.
// The game is saved first, and nothing is ever changed in the middle of a shift, a run, a puzzle, a card or a page that is moving.
//
//   reg: the registration of the worker; quiet(): is nothing going on; save(): keep the game; offer(open): say it, open() opens it;
//   leave(): open this page anew.
const NAP = 20000, OFTEN = 30 * 60000, SOON = 60000, FIRST = 1200, ONCE = 'cornelieur-newer';

export function watchNewer(reg, { quiet, save, offer, leave = () => location.reload(), sw = navigator.serviceWorker, doc = document, store = sessionStorage, now = Date.now }) {
  let had = !!sw.controller, ready = !!reg.waiting, gone = false, going = false, said = false, touched = false, asked = now(), slept = 0;      // asked: the last time the site was asked

  // by itself only once in two minutes, so that no trouble with a worker can make the game open over and over
  const lately = () => { try { return now() - (+store.getItem(ONCE) || 0) < 120000; } catch (e) { return true; } };
  const open = () => {
    if (going) return; going = true; save(); try { store.setItem(ONCE, String(now())); } catch (e) { /* private window */ }
    if (gone || !reg.waiting) return leave();
    reg.waiting.postMessage('take over'); setTimeout(() => { going = false; }, 8000);      // the page is opened anew when the new worker is in charge, below
  };
  const look = () => {
    if (!(ready || gone) || going || doc.hidden || !quiet()) return;
    if (!touched && !lately()) open(); else if (!said) { said = true; offer(open); }
  };
  const ask = () => { asked = now(); Promise.resolve(reg.update()).catch(() => { /* no signal */ }); };

  const follow = next => next && next.addEventListener('statechange', () => { if (next.state === 'installed' && sw.controller) { ready = true; said = false; look(); } });
  reg.addEventListener('updatefound', () => follow(reg.installing)); follow(reg.installing);
  sw.addEventListener('controllerchange', () => {
    if (!had) { had = true; return; }        // the very first visit: the worker starts, the game is the same
    if (going) return leave();
    gone = true; said = false; look();       // another window of the game opened the newer version: this one's files are gone from the phone
  });
  for (const what of ['pointerdown', 'keydown']) doc.addEventListener(what, () => { touched = true; }, true);
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) { slept = now(); return; }
    if (slept && now() - slept >= NAP) touched = false;
    slept = 0; look(); if (now() - asked > SOON) ask();
  });
  const clock = setInterval(() => { if (!doc.hidden && now() - asked > OFTEN) ask(); look(); }, 3000);
  const first = setTimeout(ask, FIRST); look();
  return () => { clearInterval(clock); clearTimeout(first); };
}
