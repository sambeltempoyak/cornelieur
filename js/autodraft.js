// Auto-draft with Ocha's own Claude (route B).
// 1. "Draft with my Claude" builds one prompt: the rules (docs/auto-draft-rules.md), the opportunity, and her
//    Library (voice, experience facts, stories) read from Drive at runtime. It opens claude.ai with the prompt
//    filled in (claude.ai/new?q=…, cut at ~14,000 characters) and also copies it, in case the link drops it.
// 2. Claude replies with a "CORNELIEUR PACK v1" block. "Paste pack" parses it, saves each file to Drive
//    (04 Library/3 Documents/Applications/…), writes a new library-index snapshot, and fills her tracker entry
//    (required pieces, to-do list, timeline), so Progress shows the drafts like any other Claude pack.
// Nothing personal goes into the public repo: the Library is fetched from Drive in her browser only.
import { S, save, esc, $, toast, modal, today, uid, copyText } from './util.js';
import { connected, putText, safeName } from './drive.js';
import { loadLibrary } from './library.js';
import { trackOpp } from './radar.js';

const Q_MAX = 13000;                       // claude.ai truncates q at about 14,000 characters
const WAIT_TODO = { id: 'ad-wait', text: 'Send the prompt in Claude, then paste its pack here' };
const MARK = '=== CORNELIEUR PACK v1 ===';

/* ---------- 1. the prompt ---------- */
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
function oppBlock(o) {
  const a = o.an || {}, R = a.requirements || {};
  const reqs = [...(R.degree || []), ...(R.skills || []), ...(R.english || []), ...(R.eligibility || [])].slice(0, 12);
  return [
    `oppId: ${o.id}`, `Title: ${o.title}`, `Organisation: ${o.org || ''}`, `Type: ${o.type || 'job'}`,
    `Advert: ${o.link || ''}`, `Deadline: ${a.deadline || o.deadline || 'not found, check the advert'}`,
    o.location ? `Location: ${o.location}` : '', a.pay ? `Pay / stipend: ${clip(a.pay, 160)}` : '',
    (a.contacts || []).length ? `Contacts in the advert: ${a.contacts.join(', ')}` : '',
    o.summary ? `Summary: ${clip(o.summary, 700)}` : '', o.why ? `Why the scout picked it: ${clip(o.why, 300)}` : '',
    reqs.length ? `Requirements spotted by the app:\n${reqs.map(r => '- ' + clip(r, 200)).join('\n')}` : '',
    (o.steps || []).length ? `Suggested steps:\n${o.steps.map(s => '- ' + clip(s, 200)).join('\n')}` : '',
    o.research && o.research.angle ? `Research angle: ${clip(o.research.angle, 400)}` : '',
  ].filter(Boolean).join('\n');
}
function voiceBlock(v) {
  if (!v) return '(no voice profile yet: write formally, British spelling)';
  const f = v.fingerprint || {};
  return [`Register: ${f.register || ''}`, `Arc: ${f.argument_arc || ''}`, `Closing: ${f.closing || ''}`, `Spelling: ${f.spelling || 'British'}`,
    `Sentence length: mean ${f.sentence_words_mean || ''} words, range ${(f.sentence_range || []).join('–')}`,
    `Her words: ${(v.signature_terms || []).join(', ')}`, `Drift words (max once per document): ${(v.drift_terms || []).join(', ')}`,
    `Rules: ${(v.rules || []).join(' · ')}`].join('\n');
}
function ledgerBlock(l) {
  if (!l || !(l.facts || []).length) return '(no experience ledger yet: ask Ocha for her facts before drafting)';
  return l.facts.map(f => `${f.id} · ${f.when} · ${f.item}: ${f.fact}${f.confirmed === false ? ' [UNCONFIRMED]' : ''}`).join('\n');
}
const storyBlock = md => (md || '').split('\n').filter(l => /^##\s|^-\s\*\*Good for/.test(l)).map(l => l.replace(/^-\s\*\*Good for:\*\*/, '   good for:')).join('\n');

export async function buildPrompt(o) {
  const L = await loadLibrary(true);
  let rules = await fetch('docs/auto-draft-rules.md', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').catch(() => '');
  rules = rules.replace(/^# .*\n+/, '').replace(/^Cornelieur's "Draft with my Claude".*\n+/m, '');
  const head = `Hi Claude. Please draft a complete application pack for me (Cornelia, "Ocha") for the opportunity below, following my Cornelieur auto-draft rules exactly. Today is ${today()}. Open the advert link and read it in full before writing. If anything you need is missing, say so in the checklist rather than guessing.`;
  const core = [head, '## Rules', rules.trim(), '## The opportunity', oppBlock(o), '## My voice', voiceBlock(L.voice), '## My experience facts (use only these)', ledgerBlock(L.ledger)];
  const extra = L.stories ? ['## My stories (from my story bank)', storyBlock(L.stories)] : [];
  let text = [...core, ...extra].join('\n\n');
  if (text.length > Q_MAX) text = core.join('\n\n');
  return text;
}

/* ---------- 2. start: modal with "Open Claude" (a real tap, so phones allow the new tab and the copy) ---------- */
function markWaiting(o) {
  trackOpp(o, true);
  const t = S().tracker.find(x => x.oppId === o.id); if (!t) return null;
  t.autodraft = { state: 'waiting', started: today() };
  if (!t.stage || t.stage === 'Saved') t.stage = 'Preparing';
  if (!(t.required || []).length) t.todo = [WAIT_TODO];
  save();
  return t;
}

export function startDraft(o, onDone) {
  if (!connected()) { toast('Sign in first, so Claude can read your Library'); location.hash = '#/settings'; return; }
  const close = modal(`<div class="row between"><div class="eyebrow">Auto-draft</div><button class="btn sm ghost" data-close>Close</button></div>
    <h2>Draft with my Claude</h2><p class="muted" style="margin-top:0">${esc(o.title)}${o.org ? ' · ' + esc(o.org) : ''}</p>
    <div id="adBody"><p class="muted">Gathering your voice and experience from the Library…</p></div>`);
  buildPrompt(o).then(prompt => {
    const t = markWaiting(o);
    const fits = prompt.length <= Q_MAX;
    const url = 'https://claude.ai/new' + (fits ? '?q=' + encodeURIComponent(prompt) : '');
    const box = document.getElementById('adBody'); if (!box) return;
    box.innerHTML = `<ol class="ad-steps">
        <li><b>Open Claude</b>: your prompt is ${fits ? 'already typed in' : 'copied: paste it in the message box'}. Just send it.</li>
        <li>Wait until Claude has written the whole pack.</li>
        <li>Copy Claude's whole answer (the copy button under it), come back here and tap <b>Paste pack</b>.</li></ol>
      <div class="row" style="margin-top:12px"><a class="btn" id="adOpen" href="${esc(url)}" target="_blank" rel="noopener">✨ Open Claude</a>
        <button class="btn soft" id="adPaste">Paste pack</button><button class="btn ghost sm" id="adCopy">Copy prompt again</button></div>
      <p class="muted" style="font-size:12.5px;margin:10px 0 0">Claude only sees your Library inside this one chat. Nothing is sent or submitted for you.</p>`;
    $('#adOpen', box).onclick = () => { copyText(prompt); };
    $('#adCopy', box).onclick = () => copyText(prompt);
    $('#adPaste', box).onclick = () => { close(); pastePack(t && t.id, onDone); };
    onDone && onDone();
  }).catch(e => { const box = document.getElementById('adBody'); if (box) box.innerHTML = `<div class="notice dew">Couldn't read your Library just now: ${esc(e.message)}</div>`; });
}

/* ---------- 3. paste: parse the pack ---------- */
export function parsePack(raw) {
  let s = String(raw || '').replace(/\r\n?/g, '\n');
  const i = s.indexOf(MARK); if (i < 0) throw new Error("That doesn't look like a pack: it should start with \"" + MARK + '".');
  s = s.slice(i + MARK.length);
  const end = s.indexOf('=== END PACK ==='); if (end >= 0) s = s.slice(0, end);
  const firstFile = s.search(/^--- FILE:/m);
  const head = (firstFile >= 0 ? s.slice(0, firstFile) : s).replace(/^\s*```\w*\s*$/gm, '').replace(/[“”]/g, '"').trim();
  let man;
  try { man = JSON.parse(head.slice(head.indexOf('{'), head.lastIndexOf('}') + 1)); }
  catch (e) { throw new Error('The list at the top of the pack is not readable. Ask Claude: "Please resend the pack with valid JSON."'); }
  const files = [], re = /^--- FILE:\s*(.+?)\s*---\s*$([\s\S]*?)^--- END FILE ---\s*$/gm;
  let m; while ((m = re.exec(s))) files.push({ name: m[1].trim(), text: m[2].replace(/^\n+|\s+$/g, '') + '\n' });
  if (!files.length) throw new Error('No files found in the pack. Did the copy include the whole answer?');
  if (!man.app || !man.app.title) throw new Error('The pack is missing its "app" details.');
  return { man, files };
}

/* ---------- 4. file it: Drive + library index + tracker ---------- */
const stamp = () => new Date().toISOString().slice(0, 16).replace(':', '');
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || uid();
const CAT_EVENT = { cv: ['cv', 'Drafted CV'], letter: ['cover', 'Drafted letter / email'], statement: ['statement', 'Drafted statement'], form: ['form', 'Drafted form answers'] };

export async function filePack({ man, files }, trackerId) {
  const A = man.app, base = slug(A.oppId || A.title);
  const folder = `04 Library/3 Documents/Applications/${today().slice(0, 7)} ${safeName(A.org || 'Organisation').slice(0, 40)} - ${safeName(A.title).slice(0, 50)}`;
  const meta = Object.fromEntries((man.files || []).map(f => [f.name, f]));
  const docs = [];
  for (const [n, f] of files.entries()) {
    const info = await putText(`${folder}/${safeName(f.name)}`, f.text, 'text/markdown');
    const mf = meta[f.name] || {};
    docs.push({ id: `${base}-${String(n).padStart(2, '0')}`, name: f.name, title: mf.title || f.name.replace(/\.md$/, ''), category: mf.category || 'output',
      track: A.type === 'phd' ? 'phd' : 'industry', application: 'ad-' + base, date: today(), authorship: 'ai', voice: 'none',
      words: f.text.split(/\s+/).filter(Boolean).length, url: (info && info.url) || '', path: (info && info.path) || `${folder}/${safeName(f.name)}`,
      location: 'Library · Applications', summary: mf.summary || '', reuse: '' });
  }
  /* new library-index snapshot (newest file wins), built on the current one */
  const L = await loadLibrary(true), idx = structuredClone(L.index || {});
  idx.schema = idx.schema || 'cornelieur-library/1';
  const paths = new Set(docs.map(d => d.path));
  idx.documents = [...(idx.documents || []).filter(d => !paths.has(d.path)), ...docs.map(({ name, ...d }) => d)];
  idx.activity = [{ date: today(), by: 'claude', text: `New application started: ${A.org ? A.org + ', ' : ''}${A.title}. ${files.length} drafts and a to-do list are in Progress` }, ...(idx.activity || [])].slice(0, 60);
  idx.updated = new Date().toISOString(); idx.updatedBy = 'ocha-claude';
  await putText(`04 Library/library-index ${stamp()}.json`, JSON.stringify(idx, null, 1), 'application/json');

  /* tracker entry: reuse the waiting one, or the one for this advert, or make one */
  const st = S();
  let t = st.tracker.find(x => x.id === trackerId) || st.tracker.find(x => A.oppId && x.oppId === A.oppId);
  if (!t) { t = { id: uid(), oppId: A.oppId || 'pack:' + base, title: A.title, org: A.org || '', link: A.link || '', type: A.type || 'job', route: '', deadline: A.deadline || '', stage: 'Preparing', notes: '', steps: [], added: today() }; st.tracker.unshift(t); }
  const byName = Object.fromEntries(docs.map(d => [d.name, d.id]));
  t.claudeId = t.claudeId || 'ad-' + base;
  t.title = t.title || A.title; t.org = t.org || A.org || ''; t.link = t.link || A.link || ''; t.deadline = A.deadline || t.deadline || '';
  if (!t.stage || t.stage === 'Saved') t.stage = 'Preparing';
  t.docs = [...new Set([...(t.docs || []), ...docs.map(d => d.id)])];
  t.required = (man.required || []).map(r => ({ id: r.id || uid(), label: r.label || r.short || '', short: r.short || r.label || '', status: r.status || 'ready', note: r.note || '', ...(r.file && byName[r.file] ? { doc: byName[r.file] } : {}) }));
  t.todo = (man.todo || []).map((x, i) => ({ id: x.id || 't' + (i + 1), text: x.text, due: x.due || '' }));
  t.todoDone = {};
  if (A.confirm) t.notes = 'Claude asks: ' + A.confirm;
  t.events = t.events || [];
  const seen = new Set(t.events.map(e => e.type));
  const add = (type, label) => { if (!seen.has(type)) { t.events.push({ id: 'ad-' + uid(), date: today(), type, label, by: 'claude' }); seen.add(type); } };
  add('saved', 'Auto-draft started from the radar');
  for (const d of docs) if (CAT_EVENT[d.category]) add(...CAT_EVENT[d.category]);
  t.autodraft = { state: 'done', started: (t.autodraft || {}).started || today(), filed: today(), files: docs.length };
  save();
  return { t, docs };
}

export function pastePack(trackerId, onDone) {
  if (!connected()) { toast('Sign in first, so the pack can be saved to your Drive'); return; }
  const close = modal(`<div class="row between"><div class="eyebrow">Auto-draft</div><button class="btn sm ghost" data-close>Close</button></div>
    <h2>Paste Claude's pack</h2><p class="muted" style="margin-top:0">Copy Claude's whole answer, then paste it here.</p>
    <textarea id="adText" rows="8" placeholder="${esc(MARK)} …" style="width:100%;font-family:var(--mono);font-size:12px"></textarea>
    <div class="row" style="margin-top:10px"><button class="btn soft sm" id="adClip">Paste from clipboard</button><button class="btn" id="adGo">File it</button></div>
    <p class="muted" id="adMsg" style="font-size:13px;margin:10px 0 0"></p>`, m => {
    const msg = $('#adMsg', m), ta = $('#adText', m);
    $('#adClip', m).onclick = async () => { try { ta.value = await navigator.clipboard.readText(); msg.textContent = ''; } catch (_) { msg.textContent = 'Your phone blocked it: long-press the box and choose Paste.'; } };
    $('#adGo', m).onclick = async () => {
      let pack; try { pack = parsePack(ta.value); } catch (e) { msg.textContent = e.message; return; }
      const go = $('#adGo', m); go.disabled = true; msg.textContent = `Saving ${pack.files.length} files to your Drive…`;
      try { const { docs } = await filePack(pack, trackerId); close(); toast(`Filed ${docs.length} drafts in Progress 🌷`); onDone && onDone(); }
      catch (e) { go.disabled = false; msg.textContent = "Couldn't save just now: " + e.message + ' Your paste is still here; try again.'; }
    };
  });
}

/* ---------- 5. "Auto-draft" picker on Progress: the top few from the radar ---------- */
export async function pickAndDraft(onDone) {
  const { topOpportunities } = await import('./radar.js');
  // Good bets first, then reaches; long shots only if nothing else is left.
  const rankFit = o => ({ bet: 0, reach: 1, long: 2 }[o.an && o.an.fit] ?? 1);
  const tops = (await topOpportunities(20)).filter(o => !S().tracker.some(t => t.oppId === o.id))
    .sort((a, b) => rankFit(a) - rankFit(b) || b.priority - a.priority).slice(0, 4);
  modal(`<div class="row between"><div class="eyebrow">Auto-draft</div><button class="btn sm ghost" data-close>Close</button></div>
    <h2>Which one shall Claude draft?</h2><p class="muted" style="margin-top:0">Good bets from your radar first: the ones closest to what you're strongest at.</p>
    <div class="ad-pick">${tops.map(o => `<button type="button" class="pg-ix" data-ad="${esc(o.id)}"><div class="row between"><span class="chip">${o.type === 'phd' ? '🎓 PhD' : '💼 Job'}</span><span class="chip water">${o.an && o.an.fit ? { bet: '🌱 Good bet', reach: '🪜 Reach', long: '🎯 Long shot' }[o.an.fit] : o.priority + '/99'}</span></div>
      <b>${esc(o.title)}</b><small class="muted">${esc(o.org || '')}</small></button>`).join('') || '<p class="muted">Nothing new on the radar right now.</p>'}</div>
    <p class="muted" style="font-size:13px;margin:12px 0 0">Already have Claude's answer? <a href="#" id="adPasteAny">Paste a pack</a>.</p>`, (m, close) => {
    m.querySelectorAll('[data-ad]').forEach(b => b.onclick = () => { const o = tops.find(x => x.id === b.dataset.ad); close(); startDraft(o, onDone); });
    $('#adPasteAny', m).onclick = e => { e.preventDefault(); close(); pastePack(null, onDone); };
  });
}
