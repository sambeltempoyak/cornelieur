// Progress: every application (job, PhD, programme) at a glance, with its steps and whether anyone answered.
// Data = Ocha's tracker (S().tracker, synced to Drive) merged with Claude's snapshot in Drive "04 Library/4 Progress".
// Claude and the daily check add events (CV made, statement written, submitted, reply...); the page works out
// which applications are waiting, quiet or likely ghosted. New tracker fields are optional and additive.
import { S, save, keep, esc, $, $$, fmtDate, today, uid, daysBetween, daysLeft, toast, modal, logChange, addXP } from './util.js';
import { connected, getText } from './drive.js';
import { loadLibrary } from './library.js';
import { renderMd } from './md.js';

const STAGES = ['Saved', 'Preparing', 'Applied', 'Interview', 'Outcome'];
const GHOST = { job: 35, phd: 56, programme: 70 };
const EV = {
  saved: ['Saved', '🔖'], cv: ['CV tailored', '📄'], cover: ['Cover letter', '✉️'], statement: ['Statement', '🖋'], form: ['Form filled', '🗒'],
  submitted: ['Submitted', '📮'], followup: ['Followed up', '↻'], reply: ['Reply', '💬'], interview: ['Interview', '🎤'],
  offer: ['Offer', '🌷'], rejected: ['Not this time', '🍂'], note: ['Note', '·']
};
const RESULT = { offer: ['Offer', 'good'], rejected: ['Not this time', ''], closed: ['Closed by them', ''], withdrawn: ['Withdrawn', ''], ghosted: ['Let go', ''] };
const STEPS = [['cv', 'Tailor your CV'], ['cover', 'Write the cover letter or statement'], ['form', 'Fill in the application form'], ['submitted', 'Submit'], ['followup', 'Follow up if it goes quiet']];
const has = (x, ...types) => (x.events || []).some(e => types.includes(e.type));
const PACK = { ready: ['Draft ready', 'good'], needs: ['Needs you', 'warn'], sent: ['Sent', 'good'], todo: ['Not started', ''] };
let DOCS = {};   // library documents by id (title, path, url), filled once Drive answers

/* ---------- merge Claude's snapshot into the tracker ---------- */
function mergeSnapshot(snap) {
  if (!snap || !Array.isArray(snap.applications)) return 0;
  const st = S(); st.claudeMerged = st.claudeMerged || {};
  if (snap.rules && snap.rules.ghostAfterDays) Object.assign(GHOST, snap.rules.ghostAfterDays);
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  let changed = 0;
  for (const c of snap.applications) {
    let t = st.tracker.find(x => x.claudeId === c.id) || st.tracker.find(x => !x.claudeId && norm(x.org) === norm(c.org) && norm(x.title) === norm(c.title));
    if (!t) {
      if (st.claudeMerged[c.id]) continue;                       // she removed it from the tracker: respect that
      const ev = c.events || [];
      t = { id: uid(), claudeId: c.id, oppId: 'claude:' + c.id, title: c.title, org: c.org || '', link: c.link || '', type: c.type || 'job', route: '',
        deadline: c.deadline || '', stage: c.stage || 'Preparing', notes: c.confirm ? 'Claude asks: ' + c.confirm : '', added: (ev[0] && ev[0].date) || today(),
        events: [], result: '', applied: '', docs: [], track: c.track || '', steps: STEPS.map(([k, s]) => ({ t: s, done: false, k })) };
      st.tracker.push(t); changed++;
    }
    st.claudeMerged[c.id] = true; t.claudeId = c.id; t.events = t.events || [];
    const ids = new Set(t.events.map(e => e.id));
    for (const e of c.events || []) if (!ids.has(e.id)) { t.events.push(e); changed++; }
    if (!t.statusByMe) {                                          // she set the status herself: Claude never overrides it
      if (STAGES.indexOf(c.stage) > STAGES.indexOf(t.stage)) { t.stage = c.stage; changed++; }
      if (c.result && !t.result) { t.result = c.result; changed++; }
    }
    if (c.applied && !t.applied) t.applied = c.applied;
    t.docs = [...new Set([...(t.docs || []), ...(c.docs || [])])];
    if (Array.isArray(c.required) && JSON.stringify(c.required) !== JSON.stringify(t.required || null)) { t.required = c.required; changed++; }
    if (Array.isArray(c.todo) && JSON.stringify(c.todo) !== JSON.stringify(t.todo || null)) { t.todo = c.todo; changed++; }
    syncSteps(t);
  }
  if (changed) keep();      // Claude's news, the same on every device
  return changed;
}
function syncSteps(t) {
  for (const s of t.steps || []) if (s.k && !s.done && (has(t, s.k) || (s.k === 'cover' && has(t, 'statement')))) s.done = true;
}

/* ---------- status of one application ---------- */
export function statusOf(x) {
  const ev = (x.events || []).slice().sort((a, b) => a.date.localeCompare(b.date));
  if (x.stage === 'Outcome' || x.result) return { key: x.result || 'closed', label: (RESULT[x.result] || RESULT.closed)[0], cls: (RESULT[x.result] || RESULT.closed)[1] };
  const sentAt = x.applied || (ev.find(e => e.type === 'submitted') || {}).date;
  if (x.stage === 'Interview' || has(x, 'interview')) return { key: 'interview', label: 'Interviewing', cls: 'good' };
  if (!sentAt && x.stage !== 'Applied') return { key: 'preparing', label: x.stage === 'Saved' ? 'Saved' : 'Preparing', cls: 'water' };
  const lastContact = ev.filter(e => ['submitted', 'followup', 'interview', 'reply'].includes(e.type)).map(e => e.date).pop() || sentAt || x.added;
  if (ev.some(e => e.type === 'reply' && e.date >= (sentAt || ''))) return { key: 'replied', label: 'They replied', cls: 'good', days: daysBetween(lastContact, today()) };
  const days = daysBetween(lastContact, today()), lim = GHOST[x.type] || GHOST.job;
  if (days >= lim) return { key: 'ghosted', label: 'No reply yet: fine to let go', cls: '', days, lim };
  if (days >= lim / 2) return { key: 'quiet', label: 'Quiet for a while', cls: 'water', days, lim };
  return { key: 'waiting', label: 'Waiting', cls: 'water', days, lim };
}

/* ---------- page ---------- */
export async function renderProgress(el, sub = []) {
  const all = sub[0] === 'all', paint = all ? draw : drawOngoing;
  el.innerHTML = `<div class="eyebrow">Progress</div><h1>${all ? 'Every application, at a glance' : 'What you are working on'}</h1>
    <nav class="tabs"><a href="#/progress" class="${all ? '' : 'on'}">Ongoing</a><a href="#/progress/all" class="${all ? 'on' : ''}">Overall progress</a></nav>
    <div id="pgSync" class="muted" style="font-size:13px;margin:0 0 14px">${connected() ? 'Checking Drive for updates from Claude…' : 'Drive is not connected on this device, so this shows only what is saved here. <a href="#/settings">Connect Drive</a>.'}</div>
    <div id="pgBody"></div>`;
  paint($('#pgBody', el));
  if (connected()) {
    try {
      const L = await loadLibrary(true);
      DOCS = Object.fromEntries(((L.index && L.index.documents) || []).map(d => [d.id, d]));
      const n = mergeSnapshot(L.progress);
      $('#pgSync', el).textContent = L.progress ? `Up to date with Claude's notes from ${fmtDate(L.progress.updated)}${n ? ` · ${n} new update${n === 1 ? '' : 's'} added` : ''}.` : 'No notes from Claude yet.';
      paint($('#pgBody', el));
    } catch (e) { $('#pgSync', el).textContent = 'Could not reach Drive just now: showing what is saved on this device.'; }
  }
}

/* ---------- Ongoing: a calm index of what is still in your hands ---------- */
const isOngoing = ({ x, s }) => {
  if (x.stage === 'Outcome' || x.result || ['ghosted', 'closed', 'offer', 'rejected'].includes(s.key)) return false;
  if (s.key === 'preparing' && x.deadline && daysLeft(x.deadline) < 0) return false;   // its deadline has passed
  return true;
};
function cheer(left, next) {
  if (!left) return 'Everything on your list is done. Well done, really. 🌷';
  const n = left === 1 ? 'just one step' : left <= 3 ? `only ${left} small steps` : `${left} steps`;
  const lines = [`Come on, you can do it: ${n} left.`, `You're closer than it feels: ${n} to go.`, `One at a time, Ocha: ${n} left.`];
  return lines[left % lines.length] + (next ? ` Next: ${next.text.charAt(0).toLowerCase() + next.text.slice(1)}.` : '');
}
const AD_BAR = `<div class="ad-bar"><button class="btn soft sm" data-adpick>✨ Auto-draft an application</button><button class="btn ghost sm" data-adpaste>Paste a pack</button></div>`;
function wireAd(el, redraw) {
  const p = $('[data-adpick]', el), q = $('[data-adpaste]', el);
  if (p) p.onclick = () => import('./autodraft.js').then(m => m.pickAndDraft(redraw));
  if (q) q.onclick = () => import('./autodraft.js').then(m => m.pastePack(null, redraw));
}
function drawOngoing(el) {
  const T = S().tracker.map(x => ({ x, s: statusOf(x) })).filter(isOngoing)
    .sort((a, b) => (a.x.deadline || '9').localeCompare(b.x.deadline || '9'));
  const redraw = () => refreshAfterPack(el);
  if (!T.length) { el.innerHTML = `${AD_BAR}<div class="empty">Nothing in progress right now. Tap ✨ Auto-draft and Claude will start the highest-rated one from your <a href="#/radar">radar</a> with you. Everything else is in <a href="#/progress/all">Overall progress</a>.</div>`; wireAd(el, redraw); return; }
  el.innerHTML = `${AD_BAR}<div class="pg-index">${T.map(({ x, s }) => {
    const req = x.required || [], ready = req.filter(r => r.status === 'ready' || r.status === 'sent');
    const files = req.length ? ready.map(r => r.short || r.label) : (x.docs || []).map(id => (DOCS[id] || {}).title || '').filter(Boolean);
    const left = todoLeft(x), dl = x.deadline ? daysLeft(x.deadline) : null;
    return `<button type="button" class="pg-ix" data-pg="${x.id}">
      <div class="row between"><span class="chip">${x.type === 'phd' ? '🎓 PhD' : x.type === 'programme' ? '🏛 Programme' : '💼 Job'}</span>
        ${dl != null ? `<span class="chip ${dl <= 14 ? 'warn' : 'water'}">⏳ ${fmtDate(x.deadline)} · ${dl === 0 ? 'today' : dl + ' days'}</span>` : `<span class="chip">${esc(s.label)}</span>`}</div>
      <b>${esc(x.title)}</b><small class="muted">${esc(x.org)}</small>
      ${files.length ? `<div class="pg-files"><small>Ready${req.length ? ` · ${ready.length} of ${req.length}` : ''}</small>${files.map(f => `<span>✓ ${esc(f)}</span>`).join('')}</div>` : ''}
      ${x.todo && x.todo.length ? `<div class="pg-meter" aria-label="${x.todo.length - left.length} of ${x.todo.length} steps done"><i style="width:${(x.todo.length - left.length) / x.todo.length * 100}%"></i></div>` : ''}
      <p class="pg-cheer">${esc(cheer(x.todo && x.todo.length ? left.length : 0, left[0]))}</p></button>`; }).join('')}</div>
    <p class="muted" style="font-size:13px;margin-top:14px">Tap a card for its files and to-do list. Sent, quiet and finished applications are in <a href="#/progress/all">Overall progress</a>.</p>`;
  $$('[data-pg]', el).forEach(b => b.onclick = () => openApp(b.dataset.pg, () => drawOngoing(el)));
  wireAd(el, redraw);
}
/* after a pack is filed: re-read the Library so the new drafts open in the reader */
async function reloadDocs() {
  if (!connected()) return;
  try { const L = await loadLibrary(true); DOCS = Object.fromEntries(((L.index && L.index.documents) || []).map(d => [d.id, d])); } catch (_) {}
}
async function refreshAfterPack(el) {
  drawOngoing(el); await reloadDocs();
  if (document.body.contains(el)) drawOngoing(el);
}

function draw(el) {
  const T = S().tracker.map(x => ({ x, s: statusOf(x) }));
  const count = k => T.filter(t => t.s.key === k).length;
  const sent = T.filter(t => !['preparing'].includes(t.s.key));
  const answered = sent.filter(t => ['replied', 'interview', 'offer', 'rejected', 'closed'].includes(t.s.key)).length;
  if (!T.length) { el.innerHTML = `<div class="empty">Nothing tracked yet. Save an opportunity from the <a href="#/radar">radar</a>, or ask Claude to help with an application and it will appear here.</div>`; return; }

  /* 1. headline figures */
  // The brave part first: what she sent. Silence is not counted as a score.
  const figs = [['Things you sent', sent.length, 'good'], ['Preparing', count('preparing'), 'water'], ['Waiting', count('waiting') + count('replied') + count('quiet'), 'water'],
    ['Interviews', count('interview'), 'good'], ['Offers', count('offer'), 'good']];
  /* 2. pipeline */
  const stageN = STAGES.map(s => T.filter(t => t.x.stage === s).length), maxN = Math.max(1, ...stageN);
  /* 3. outcomes of everything sent */
  const outKeys = [['offer', 'Offer'], ['interview', 'Interview'], ['replied', 'Replied'], ['waiting', 'Waiting'], ['quiet', 'Quiet'], ['ghosted', 'Let go'], ['rejected', 'Not this time'], ['closed', 'Closed']];
  /* 4. waiting room */
  const waiting = T.filter(t => ['waiting', 'quiet', 'ghosted'].includes(t.s.key)).sort((a, b) => b.s.days - a.s.days);
  /* 5. activity by week (last 52 weeks) */
  const weeks = Array.from({ length: 52 }, () => ({ me: 0, ai: 0 })), now = new Date(today());
  T.forEach(({ x }) => (x.events || []).forEach(e => { const w = Math.floor((now - new Date(e.date)) / 6048e5); if (w >= 0 && w < 52) weeks[51 - w][e.by === 'me' ? 'me' : 'ai']++; }));
  const wMax = Math.max(1, ...weeks.map(w => w.me + w.ai));

  el.innerHTML = `
  <div class="pg-figs">${figs.map(([l, n, c]) => `<div class="pg-fig ${c} ${n ? '' : 'zero'}"><b>${n}</b><small>${l}</small></div>`).join('')}</div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><h3>Your pipeline</h3>
      ${STAGES.map((s, i) => `<div class="pg-row"><span>${s}</span><div class="pg-bar"><i style="width:${stageN[i] / maxN * 100}%"></i></div><b>${stageN[i]}</b></div>`).join('')}
      <p class="muted" style="font-size:13px;margin:10px 0 0">${sent.length ? `You've sent ${sent.length}. Each one took courage, whatever comes back.` : 'Nothing sent yet. The first one is the hardest.'}</p></div>
    <div class="card"><h3>What happened to what you sent</h3>
      ${sent.length ? `<div class="pg-stack">${outKeys.map(([k]) => { const n = count(k); return n ? `<i class="o-${k}" style="flex:${n}" title="${k}: ${n}"></i>` : ''; }).join('')}</div>
      <div class="row lib-legend">${outKeys.map(([k, l]) => count(k) ? `<span><i class="sw o-${k}"></i>${l} · ${count(k)}</span>` : '').join('')}</div>` : '<p class="muted">Once you submit something, its fate shows here.</p>'}
      <h3 style="margin-top:16px">Activity, last 12 months</h3>
      <div class="pg-weeks" aria-label="Application steps per week">${weeks.map(w => `<span title="${w.me + w.ai} steps"><i class="ai" style="height:${w.ai / wMax * 100}%"></i><i class="me" style="height:${w.me / wMax * 100}%"></i></span>`).join('')}</div>
      <div class="row lib-legend"><span><i class="sw me"></i>by you</span><span><i class="sw ai"></i>Claude helping</span></div></div>
  </div>
  ${waiting.length ? `<div class="card" style="margin-top:16px"><h3>Waiting room</h3><p class="muted" style="margin-top:0">Places that haven't answered yet. Many never reply to anyone; it says nothing about you. Let one go whenever you're ready.</p>
    ${waiting.map(({ x, s }) => `<div class="pg-wait"><div><b>${esc(x.org)}</b><small class="muted">${esc(x.title)}</small></div><span class="chip ${s.cls}">${s.label}</span></div>`).join('')}</div>` : ''}
  <h3 style="margin-top:22px">All applications</h3>
  <div class="pg-list">${T.sort((a, b) => lastDate(b.x).localeCompare(lastDate(a.x))).map(({ x, s }) => card(x, s)).join('')}</div>
  ${(S().changeLog || []).length ? `<details class="card flat pg-log" style="margin-top:16px"><summary>Your changes <span class="pill-n">${S().changeLog.length}</span></summary>
    <p class="muted" style="margin:6px 0">Everything you changed here. Claude reads this at the start of each chat.</p>
    <ul class="pg-ev full">${S().changeLog.slice(-30).reverse().map(c => `<li><span>✎</span>${esc(c.org)} · ${esc(c.what)}<small> · ${fmtDate(c.at.slice(0, 10))}</small></li>`).join('')}</ul></details>` : ''}
  <p class="muted" style="font-size:13px;margin-top:14px">The step-by-step plans and email templates are still in <a href="#/radar/tracker">Radar → My tracker</a>.</p>`;
  $$('[data-pg]', el).forEach(b => b.onclick = () => openApp(b.dataset.pg, () => draw(el)));
}
const lastDate = x => ((x.events || []).map(e => e.date).sort().pop()) || x.added || '';

/* A gentle moment after a "not this time": what to keep, then one good bet. Agreed in advance, so a no has somewhere to land. */
function afterNo(x, onChange) {
  modal(`<h2 style="font-size:20px">🍂 That one's closed</h2>
    <p>It's a no from one post, on one day. It isn't a verdict on you, and it doesn't undo the work you put in.</p>
    <p class="muted" style="margin-bottom:6px">If you like, one line to keep: what could you reuse next time?</p>
    <input type="text" id="anKeep" placeholder="e.g. my answer on cost modelling was good">
    <div class="row" style="margin-top:14px"><button class="btn" id="anSave">Keep it</button><a class="btn soft" href="#/radar" data-close>Show me a good bet</a><button class="btn ghost" data-close>Not now</button></div>`, (m, close) => {
    $('#anSave', m).onclick = () => {
      const t = $('#anKeep', m).value.trim();
      if (t) { x.events.push({ id: 'me-' + uid(), date: today(), type: 'note', label: 'To reuse: ' + t, by: 'me' }); logChange(x, 'To reuse: ' + t); save(); onChange && onChange(); }
      close(); toast(t ? 'Kept. It goes with you to the next one.' : 'Okay. Be kind to yourself today.');
    };
  });
}

function card(x, s) {
  const ready = x.required && x.required.length ? x.required.map(r => [r.short || r.label, r.status === 'ready' || r.status === 'sent'])
    : [['CV', has(x, 'cv')], ['Letter / statement', has(x, 'cover', 'statement')], ['Form', has(x, 'form')], ['Sent', !!(x.applied || has(x, 'submitted'))]];
  const left = todoLeft(x), next = left[0];
  const ev = (x.events || []).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  return `<button type="button" class="pg-card" data-pg="${x.id}">
    <div class="row between"><span class="chip">${x.type === 'phd' ? '🎓 PhD' : x.type === 'programme' ? '🏛 Programme' : '💼 Job'}</span><span class="chip ${s.cls}">${s.label}${s.days != null && s.key !== 'replied' ? ` · ${s.days}d` : ''}</span></div>
    <b>${esc(x.title)}</b><small class="muted">${esc(x.org)}</small>
    <div class="pg-ready">${ready.map(([l, ok]) => `<span class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${l}</span>`).join('')}</div>
    ${ev.length ? `<ul class="pg-ev">${ev.map(e => `<li><span>${(EV[e.type] || EV.note)[1]}</span>${esc(e.label || (EV[e.type] || EV.note)[0])}<small> · ${fmtDate(e.date)}</small></li>`).join('')}</ul>` : ''}
    ${next ? `<p class="pg-next"><b>${left.length} to do</b> · next: ${esc(next.text)}${next.due ? ` <small>by ${fmtDate(next.due)}</small>` : ''}</p>` : ''}
    ${x.notes && /^Claude asks:/.test(x.notes) ? `<p class="pg-ask">${esc(x.notes)}</p>` : ''}</button>`;
}
const todoLeft = x => (x.todo || []).filter(t => !(x.todoDone || {})[t.id]).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));

/* ---------- read a drafted document inside the app ---------- */
async function openDoc(docId, back) {
  const d = DOCS[docId] || {};
  const close = modal(`<div class="row between"><button class="btn sm ghost" data-back>‹ Back</button><button class="btn sm ghost" data-close>Close</button></div>
    <h2>${esc(d.title || 'Document')}</h2><div class="row" style="margin:-4px 0 10px">${d.authorship === 'ai' ? '<span class="chip warn">Drafted by Claude · make it yours</span>' : ''}${d.url ? `<a class="btn sm ghost" href="${esc(d.url)}" target="_blank" rel="noopener">Open in Drive ↗</a>` : ''}</div>
    <div class="lib-md pg-doc" id="pgDoc"><p class="muted">Opening…</p></div>`, m => { $('[data-back]', m).onclick = () => { close(); back && back(); }; });
  const box = document.getElementById('pgDoc');
  if (!d.path) { box.innerHTML = '<p class="muted">This one only opens in Drive.</p>'; return; }
  if (!connected()) { box.innerHTML = '<p class="muted">Connect Drive on this device to read it here (<a href="#/settings">Settings</a>).</p>'; return; }
  try { const t = await getText(d.path); box.innerHTML = t ? renderMd(t).html : '<p class="muted">Not found in Drive yet.</p>'; }
  catch (e) { box.innerHTML = `<p class="muted">Couldn't open it just now: ${esc(e.message)}</p>`; }
}

function openApp(id, onChange) {
  const x = S().tracker.find(t => t.id === id); if (!x) return;
  x.events = x.events || [];
  const add = (type, label, extra = {}) => { x.events.push({ id: 'me-' + uid(), date: $('#pgDate').value || today(), type, label, by: 'me' }); Object.assign(x, extra); if (extra.stage || 'result' in extra) x.statusByMe = today(); logChange(x, label); syncSteps(x); save(); onChange(); };
  modal(`<div class="row between"><div class="eyebrow">${esc(x.org)}</div><button class="btn sm ghost" data-close>Close</button></div>
    <h2>${esc(x.title)}</h2><p class="muted">${statusOf(x).label}${x.link ? ` · <a href="${esc(x.link)}" target="_blank" rel="noopener">advert ↗</a>` : ''}</p>
    <label class="f" for="pgDate">What happened, and when?</label><input type="date" id="pgDate" value="${today()}">
    <div class="row" style="margin-top:10px">
      <button class="btn sm soft" data-a="submitted">📮 I submitted it</button><button class="btn sm soft" data-a="reply">💬 They replied</button>
      <button class="btn sm soft" data-a="interview">🎤 Interview</button><button class="btn sm soft" data-a="followup">↻ I followed up</button>
      <button class="btn sm soft" data-a="offer">🌷 Offer</button><button class="btn sm soft" data-a="rejected">🍂 Not this time</button><button class="btn sm soft" data-a="ghosted">🍃 Let it go</button></div>
    ${x.autodraft && x.autodraft.state === 'waiting' ? `<div class="notice" style="margin-top:14px">✨ Claude is drafting this one in your Claude chat. When it has finished, copy its whole answer and <button class="btn sm soft" data-adpaste>Paste pack</button></div>` : ''}
    ${x.required && x.required.length ? `<h3 style="margin-top:18px">Your application pack</h3>
      <div class="pg-pack">${x.required.map(r => { const p = PACK[r.status] || PACK.todo; return `<div class="pg-item">
        <div><b>${esc(r.label)}</b>${r.note ? `<small class="muted">${esc(r.note)}</small>` : ''}</div>
        <span class="chip ${p[1]}">${p[0]}</span>${r.doc ? `<button class="btn sm soft" data-doc="${esc(r.doc)}">Read</button>` : '<span></span>'}</div>`; }).join('')}</div>` : ''}
    ${x.todo && x.todo.length ? `<h3 style="margin-top:18px">What's left to do <small class="muted" id="pgLeft">${todoLeft(x).length} of ${x.todo.length} left</small></h3>
      <div class="pg-todo">${x.todo.map(t => `<label class="pg-tick"><input type="checkbox" data-todo="${esc(t.id)}"${(x.todoDone || {})[t.id] ? ' checked' : ''}>
        <span>${esc(t.text)}${t.due ? ` <small class="muted">· by ${fmtDate(t.due)}</small>` : ''}</span></label>`).join('')}</div>` : ''}
    <h3 style="margin-top:18px">Change the status</h3>
    <div class="row pg-status"><select id="pgStage" aria-label="Stage">${STAGES.map(s => `<option${x.stage === s ? ' selected' : ''}>${s}</option>`).join('')}</select>
      <select id="pgResult" aria-label="Result"><option value="">Still open</option>${Object.entries(RESULT).map(([k, v]) => `<option value="${k}"${x.result === k ? ' selected' : ''}>${v[0]}</option>`).join('')}</select>
      <button class="btn sm" data-setstatus>Save status</button></div>
    <small class="muted">Fix anything Claude guessed. Your change is kept in your log, and Claude won't overwrite it.</small>
    <h3 style="margin-top:18px">Timeline</h3>
    <ul class="pg-ev full">${x.events.slice().sort((a, b) => b.date.localeCompare(a.date)).map(e => `<li><span>${(EV[e.type] || EV.note)[1]}</span>${esc(e.label || (EV[e.type] || EV.note)[0])}<small> · ${fmtDate(e.date)} · ${esc(e.by || '')}</small></li>`).join('') || '<li class="muted">No steps recorded yet.</li>'}</ul>`, (m, close) => {
    $$('[data-doc]', m).forEach(b => b.onclick = () => { close(); openDoc(b.dataset.doc, () => openApp(id, onChange)); });
    const ap = $('[data-adpaste]', m); if (ap) ap.onclick = () => { close(); import('./autodraft.js').then(mod => mod.pastePack(id, async () => { await reloadDocs(); onChange(); })); };
    $('[data-setstatus]', m).onclick = () => {
      const from = statusOf(x).label; let stage = $('#pgStage', m).value; const result = $('#pgResult', m).value;
      if (result && stage !== 'Outcome') stage = 'Outcome';
      if (!result && stage === 'Outcome') stage = 'Applied';
      x.stage = stage; x.result = result; x.statusByMe = today();
      if (STAGES.indexOf(stage) >= 2 && !x.applied) x.applied = $('#pgDate', m).value || today();
      const to = statusOf(x).label, label = `Status changed: ${from} → ${to}`;
      x.events.push({ id: 'me-' + uid(), date: today(), type: 'note', label, by: 'me' });
      logChange(x, label); save(); toast('Saved. Claude will see it next time.'); close(); onChange();
    };
    $$('[data-todo]', m).forEach(b => b.onchange = () => {
      x.todoDone = x.todoDone || {};
      if (b.checked) x.todoDone[b.dataset.todo] = today(); else delete x.todoDone[b.dataset.todo];
      logChange(x, (b.checked ? 'Ticked: ' : 'Unticked: ') + ((x.todo || []).find(t => t.id === b.dataset.todo) || {}).text);
      save(); onChange(); const h = $('#pgLeft', m); if (h) h.textContent = `${todoLeft(x).length} of ${x.todo.length} left`;
    });
    $$('[data-a]', m).forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'submitted') add('submitted', 'Submitted', { stage: STAGES.indexOf(x.stage) < 2 ? 'Applied' : x.stage, applied: x.applied || $('#pgDate', m).value });
      else if (a === 'interview') add('interview', 'Interview', { stage: 'Interview' });
      else if (a === 'offer') add('offer', 'Offer!', { stage: 'Outcome', result: 'offer' });
      else if (a === 'rejected') add('rejected', 'Not this time', { stage: 'Outcome', result: 'rejected' });
      else if (a === 'ghosted') add('note', 'Let it go', { stage: 'Outcome', result: 'ghosted' });
      else add(a, (EV[a] || EV.note)[0]);
      // The brave acts earn the most: sending, following up, interviews.
      const xp = { submitted: 20, interview: 20, offer: 30, followup: 10, reply: 5, rejected: 5, ghosted: 5 }[a]; if (xp) addXP(xp);
      close();
      if (a === 'rejected' || a === 'ghosted') afterNo(x, onChange); else toast(a === 'submitted' ? 'Sent! That took courage. 💌' : 'Noted. Claude will see it next time.');
    });
  });
}
