// Progress: every application (job, PhD, programme) at a glance, with its steps and whether anyone answered.
// Data = Ocha's tracker (S().tracker, synced to Drive) merged with Claude's snapshot in Drive "04 Library/4 Progress".
// Claude and the daily check add events (CV made, statement written, submitted, reply...); the page works out
// which applications are waiting, quiet or likely ghosted. New tracker fields are optional and additive.
import { S, save, esc, $, $$, fmtDate, today, uid, daysBetween, toast, modal } from './util.js';
import { connected } from './drive.js';
import { loadLibrary } from './library.js';

const STAGES = ['Saved', 'Preparing', 'Applied', 'Interview', 'Outcome'];
const GHOST = { job: 35, phd: 56, programme: 70 };
const EV = {
  saved: ['Saved', '🔖'], cv: ['CV tailored', '📄'], cover: ['Cover letter', '✉️'], statement: ['Statement', '🖋'], form: ['Form filled', '🗒'],
  submitted: ['Submitted', '📮'], followup: ['Followed up', '↻'], reply: ['Reply', '💬'], interview: ['Interview', '🎤'],
  offer: ['Offer', '🌷'], rejected: ['Declined', '🍂'], note: ['Note', '·']
};
const RESULT = { offer: ['Offer', 'good'], rejected: ['Declined', 'bad'], closed: ['Closed by them', ''], withdrawn: ['Withdrawn', ''], ghosted: ['Ghosted', 'bad'] };
const STEPS = [['cv', 'Tailor your CV'], ['cover', 'Write the cover letter or statement'], ['form', 'Fill in the application form'], ['submitted', 'Submit'], ['followup', 'Follow up if it goes quiet']];
const has = (x, ...types) => (x.events || []).some(e => types.includes(e.type));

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
    if (STAGES.indexOf(c.stage) > STAGES.indexOf(t.stage)) { t.stage = c.stage; changed++; }
    if (c.result && !t.result) { t.result = c.result; changed++; }
    if (c.applied && !t.applied) t.applied = c.applied;
    t.docs = [...new Set([...(t.docs || []), ...(c.docs || [])])];
    syncSteps(t);
  }
  if (changed) save();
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
  if (days >= lim) return { key: 'ghosted', label: 'Likely ghosted', cls: 'bad', days, lim };
  if (days >= lim / 2) return { key: 'quiet', label: 'Gone quiet', cls: 'warn', days, lim };
  return { key: 'waiting', label: 'Waiting', cls: 'water', days, lim };
}

/* ---------- page ---------- */
export async function renderProgress(el) {
  el.innerHTML = `<div class="eyebrow">Progress</div><h1>Every application, at a glance</h1>
    <p class="lede">What you've prepared, what you've sent, and who answered. Claude adds steps for you while you work, and checks your email for replies once a day.</p>
    <div id="pgSync" class="muted" style="font-size:13px;margin:-8px 0 14px">${connected() ? 'Checking Drive for updates from Claude…' : 'Drive is not connected on this device, so this shows only what is saved here. <a href="#/settings">Connect Drive</a>.'}</div>
    <div id="pgBody"></div>`;
  draw($('#pgBody', el));
  if (connected()) {
    try {
      const L = await loadLibrary(true);
      const n = mergeSnapshot(L.progress);
      $('#pgSync', el).textContent = L.progress ? `Up to date with Claude's notes from ${fmtDate(L.progress.updated)}${n ? ` · ${n} new update${n === 1 ? '' : 's'} added` : ''}.` : 'No notes from Claude yet.';
      if (n) draw($('#pgBody', el));
    } catch (e) { $('#pgSync', el).textContent = 'Could not reach Drive just now: showing what is saved on this device.'; }
  }
}

function draw(el) {
  const T = S().tracker.map(x => ({ x, s: statusOf(x) }));
  const count = k => T.filter(t => t.s.key === k).length;
  const sent = T.filter(t => !['preparing'].includes(t.s.key));
  const answered = sent.filter(t => ['replied', 'interview', 'offer', 'rejected', 'closed'].includes(t.s.key)).length;
  if (!T.length) { el.innerHTML = `<div class="empty">Nothing tracked yet. Save an opportunity from the <a href="#/radar">radar</a>, or ask Claude to help with an application and it will appear here.</div>`; return; }

  /* 1. headline figures */
  const figs = [['Preparing', count('preparing'), 'water'], ['Waiting', count('waiting') + count('replied'), 'water'], ['Gone quiet', count('quiet'), 'warn'],
    ['Likely ghosted', count('ghosted'), 'bad'], ['Interviews', count('interview'), 'good'], ['Offers', count('offer'), 'good']];
  /* 2. pipeline */
  const stageN = STAGES.map(s => T.filter(t => t.x.stage === s).length), maxN = Math.max(1, ...stageN);
  /* 3. outcomes of everything sent */
  const outKeys = [['offer', 'Offer'], ['interview', 'Interview'], ['replied', 'Replied'], ['waiting', 'Waiting'], ['quiet', 'Quiet'], ['ghosted', 'Ghosted'], ['rejected', 'Declined'], ['closed', 'Closed']];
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
      <p class="muted" style="font-size:13px;margin:10px 0 0">${sent.length ? `${answered} of ${sent.length} sent ${sent.length === 1 ? 'application has' : 'applications have'} had an answer (${Math.round(answered / sent.length * 100)}%).` : 'Nothing sent yet.'}</p></div>
    <div class="card"><h3>What happened to what you sent</h3>
      ${sent.length ? `<div class="pg-stack">${outKeys.map(([k]) => { const n = count(k); return n ? `<i class="o-${k}" style="flex:${n}" title="${k}: ${n}"></i>` : ''; }).join('')}</div>
      <div class="row lib-legend">${outKeys.map(([k, l]) => count(k) ? `<span><i class="sw o-${k}"></i>${l} · ${count(k)}</span>` : '').join('')}</div>` : '<p class="muted">Once you submit something, its fate shows here.</p>'}
      <h3 style="margin-top:16px">Activity, last 12 months</h3>
      <div class="pg-weeks" aria-label="Application steps per week">${weeks.map(w => `<span title="${w.me + w.ai} steps"><i class="ai" style="height:${w.ai / wMax * 100}%"></i><i class="me" style="height:${w.me / wMax * 100}%"></i></span>`).join('')}</div>
      <div class="row lib-legend"><span><i class="sw me"></i>by you</span><span><i class="sw ai"></i>by Claude / found in email</span></div></div>
  </div>
  ${waiting.length ? `<div class="card" style="margin-top:16px"><h3>Waiting room</h3><p class="muted" style="margin-top:0">Days since you last heard anything. The mark is when silence usually means no.</p>
    ${waiting.map(({ x, s }) => `<div class="pg-wait"><div><b>${esc(x.org)}</b><small class="muted">${esc(x.title)}</small></div>
      <div class="pg-clock"><i class="${s.cls}" style="width:${Math.min(100, s.days / (s.lim * 1.3) * 100)}%"></i><em style="left:${100 / 1.3}%"></em></div><span class="chip ${s.cls}">${s.days}d · ${s.label}</span></div>`).join('')}</div>` : ''}
  <h3 style="margin-top:22px">All applications</h3>
  <div class="pg-list">${T.sort((a, b) => lastDate(b.x).localeCompare(lastDate(a.x))).map(({ x, s }) => card(x, s)).join('')}</div>
  <p class="muted" style="font-size:13px;margin-top:14px">The step-by-step plans and email templates are still in <a href="#/radar/tracker">Radar → My tracker</a>.</p>`;
  $$('[data-pg]', el).forEach(b => b.onclick = () => openApp(b.dataset.pg, () => draw(el)));
}
const lastDate = x => ((x.events || []).map(e => e.date).sort().pop()) || x.added || '';

function card(x, s) {
  const ready = [['CV', has(x, 'cv')], ['Letter / statement', has(x, 'cover', 'statement')], ['Form', has(x, 'form')], ['Sent', !!(x.applied || has(x, 'submitted'))]];
  const ev = (x.events || []).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  return `<button type="button" class="pg-card" data-pg="${x.id}">
    <div class="row between"><span class="chip">${x.type === 'phd' ? '🎓 PhD' : x.type === 'programme' ? '🏛 Programme' : '💼 Job'}</span><span class="chip ${s.cls}">${s.label}${s.days != null && s.key !== 'replied' ? ` · ${s.days}d` : ''}</span></div>
    <b>${esc(x.title)}</b><small class="muted">${esc(x.org)}</small>
    <div class="pg-ready">${ready.map(([l, ok]) => `<span class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${l}</span>`).join('')}</div>
    ${ev.length ? `<ul class="pg-ev">${ev.map(e => `<li><span>${(EV[e.type] || EV.note)[1]}</span>${esc(e.label || (EV[e.type] || EV.note)[0])}<small> · ${fmtDate(e.date)}</small></li>`).join('')}</ul>` : ''}
    ${x.notes && /^Claude asks:/.test(x.notes) ? `<p class="pg-ask">${esc(x.notes)}</p>` : ''}</button>`;
}

function openApp(id, onChange) {
  const x = S().tracker.find(t => t.id === id); if (!x) return;
  x.events = x.events || [];
  const add = (type, label, extra = {}) => { x.events.push({ id: 'me-' + uid(), date: $('#pgDate').value || today(), type, label, by: 'me' }); Object.assign(x, extra); syncSteps(x); save(); onChange(); };
  modal(`<div class="row between"><div class="eyebrow">${esc(x.org)}</div><button class="btn sm ghost" data-close>Close</button></div>
    <h2>${esc(x.title)}</h2><p class="muted">${statusOf(x).label}${x.link ? ` · <a href="${esc(x.link)}" target="_blank" rel="noopener">advert ↗</a>` : ''}</p>
    <label class="f" for="pgDate">What happened, and when?</label><input type="date" id="pgDate" value="${today()}">
    <div class="row" style="margin-top:10px">
      <button class="btn sm soft" data-a="submitted">📮 I submitted it</button><button class="btn sm soft" data-a="reply">💬 They replied</button>
      <button class="btn sm soft" data-a="interview">🎤 Interview</button><button class="btn sm soft" data-a="followup">↻ I followed up</button>
      <button class="btn sm soft" data-a="offer">🌷 Offer</button><button class="btn sm soft" data-a="rejected">🍂 Declined</button><button class="btn sm soft" data-a="ghosted">👻 Call it ghosted</button></div>
    <h3 style="margin-top:18px">Timeline</h3>
    <ul class="pg-ev full">${x.events.slice().sort((a, b) => b.date.localeCompare(a.date)).map(e => `<li><span>${(EV[e.type] || EV.note)[1]}</span>${esc(e.label || (EV[e.type] || EV.note)[0])}<small> · ${fmtDate(e.date)} · ${esc(e.by || '')}</small></li>`).join('') || '<li class="muted">No steps recorded yet.</li>'}</ul>`, (m, close) => {
    $$('[data-a]', m).forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'submitted') add('submitted', 'Submitted', { stage: STAGES.indexOf(x.stage) < 2 ? 'Applied' : x.stage, applied: x.applied || $('#pgDate', m).value });
      else if (a === 'interview') add('interview', 'Interview', { stage: 'Interview' });
      else if (a === 'offer') add('offer', 'Offer!', { stage: 'Outcome', result: 'offer' });
      else if (a === 'rejected') add('rejected', 'Declined', { stage: 'Outcome', result: 'rejected' });
      else if (a === 'ghosted') add('note', 'Marked as ghosted', { stage: 'Outcome', result: 'ghosted' });
      else add(a, (EV[a] || EV.note)[0]);
      toast('Noted. Claude will see it next time.'); close();
    });
  });
}
