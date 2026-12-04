// Library: Ocha's documents, writing voice and experience, read from Drive "04 Library".
// Claude keeps that folder up to date (it writes new dated snapshots; the newest file wins).
// Nothing here is stored in the public repo: everything is fetched from her Drive at runtime.
import { esc, $, $$, fmtDate, toast } from './util.js';
import { connected, list, getText, FILE_INDEX } from './drive.js';
import { DIR_MAP } from './folders.js';
import { renderMd } from './md.js';
import { renderFiles } from './files.js';

const ROOT = DIR_MAP.lib;
let cache = null, cacheAt = 0;

const newest = (files, re) => files.filter(f => re.test(f.name)).sort((a, b) => b.name.localeCompare(a.name) || (b.updated || '').localeCompare(a.updated || ''))[0];
const parse = t => { try { return JSON.parse(t); } catch (_) { return null; } };

/** Loads every Library part once per 5 minutes. Shared with the Progress page. */
export async function loadLibrary(force) {
  if (cache && !force && Date.now() - cacheAt < 300000) return cache;
  const files = await list(ROOT);
  const pick = re => newest(files, re);
  const read = async f => (f ? getText(f.path) : null);
  const [idxT, voiceT, ledgerT, storyT, progT, upT] = await Promise.all([
    read(pick(/^library-index.*\.json$/i)), read(pick(/^voice_profile.*\.json$/i)), read(pick(/^experience_ledger.*\.json$/i)),
    read(pick(/^story_bank.*\.md$/i)), read(pick(/^progress .*\.json$/i)), getText(FILE_INDEX).catch(() => null)]);
  cache = { files, index: parse(idxT) || { documents: [], categories: [], tracks: [], authorship: {}, activity: [], gaps: [] },
    voice: parse(voiceT), ledger: parse(ledgerT), stories: storyT || '', progress: parse(progT), uploads: (parse(upT) || {}).files || [] };
  cacheAt = Date.now();
  return cache;
}

const AUTH = { self: ['Written by me', 'good'], assisted: ['Mine + AI help', 'water'], unclear: ['Not sure', 'warn'], ai: ['Drafted by AI', 'bad'], others: ['Someone else', ''] };
const VOICE = { high: ['Strong voice', 'good'], medium: ['Some voice', 'water'], low: ['Generic', 'warn'], none: ['', ''] };
const authChip = a => { const x = AUTH[a] || AUTH.unclear; return `<span class="chip ${x[1]}">${x[0]}</span>`; };
const voiceChip = v => { const x = VOICE[v] || VOICE.none; return x[0] ? `<span class="chip ${x[1]}">${x[0]}</span>` : ''; };
const TABS = [['', 'Overview'], ['documents', 'Documents'], ['upload', 'Upload & read'], ['voice', 'My voice'], ['experience', 'Experience'], ['stories', 'Stories']];

export async function renderLibrary(el, sub = []) {
  const tab = sub[0] || '';
  el.innerHTML = `<div class="eyebrow">Library</div><h1>Your words, your record</h1>
    <p class="lede">Every document you've made, how you write, and what you've done. Claude reads this before writing anything for an application, so it sounds like you and only uses true facts. New file? Drop it in <a href="#/library/upload">Upload &amp; read</a>.</p>
    <nav class="tabs">${TABS.map(([id, l]) => `<a href="#/library${id ? '/' + id : ''}" class="${tab === id ? 'on' : ''}">${l}</a>`).join('')}</nav>
    <div id="libBody"><p class="muted">Opening your library…</p></div>`;
  const body = $('#libBody', el);
  if (tab === 'upload') { body.innerHTML = ''; return renderFiles(body, sub.slice(1), { embedded: true }); }
  if (!connected()) { body.innerHTML = `<div class="notice">Your library lives in your private Google Drive. Connect Drive on this device first (<a href="#/settings">Settings → Google Drive</a>), then come back.</div>`; return; }
  let L;
  try { L = await loadLibrary(); } catch (e) { body.innerHTML = `<div class="notice dew">Couldn't open the library: ${esc(e.message)}</div>`; return; }
  ({ '': overview, documents, voice, experience, stories })[tab] ? ({ '': overview, documents, voice, experience, stories })[tab](body, L, sub.slice(1)) : overview(body, L);
}

/* ---------- Key work: the documents Claude marks as featured (paper, dissertation) ---------- */
function keyWork(L) {
  const D = L.index.documents || [], byId = Object.fromEntries(D.map(d => [d.id, d]));
  const F = (L.index.featured || []).map(f => ({ ...f, d: byId[f.id] })).filter(f => f.d);
  if (!F.length) return '';
  return `<section class="lib-key" aria-label="Your key work"><h3>⭐ Your key work</h3>
    <div class="lib-keygrid">${F.map(({ label, d }) => `<article class="lib-keycard">
      <span class="chip good">${esc(label)}</span><b>${esc(d.title)}</b>
      ${d.highlight ? `<p class="lib-keyline">${esc(d.highlight)}</p>` : ''}<p>${esc(d.summary || '')}</p>
      <div class="row">${d.paperUrl ? `<a class="btn sm" href="${esc(d.paperUrl)}" target="_blank" rel="noopener">Read the paper ↗</a>` : ''}${d.url ? `<a class="btn sm ${d.paperUrl ? 'ghost' : ''}" href="${esc(d.url)}" target="_blank" rel="noopener">${/doi\.org/.test(d.url) ? 'Journal page ↗' : 'Open ↗'}</a>` : ''}${d.textUrl ? `<a class="btn sm ghost" href="${esc(d.textUrl)}" target="_blank" rel="noopener">Text ↗</a>` : ''}</div>
    </article>`).join('')}</div></section>`;
}

/* ---------- Overview ---------- */
function overview(el, L) {
  const D = L.index.documents || [], cats = L.index.categories || [];
  const byAuth = Object.keys(AUTH).map(k => [k, D.filter(d => (d.authorship || 'unclear') === k).length]).filter(x => x[1]);
  const facts = (L.ledger && L.ledger.facts) || [], toConfirm = facts.filter(f => f.confirmed === false).length;
  const fresh = new Set(D.map(d => d.url));
  const uncat = L.uploads.filter(u => !fresh.has(u.url)).length;
  el.innerHTML = `${keyWork(L)}
  <div class="lib-hero card">
    <div class="lib-figs">
      <a href="#/library/documents"><b>${D.length}</b><small>documents</small></a>
      <a href="#/library/experience"><b>${facts.length}</b><small>facts on record</small></a>
      <a href="#/library/voice"><b>${(L.voice && L.voice.signature_terms || []).length}</b><small>signature phrases</small></a>
      <a href="#/progress"><b>${(L.progress && L.progress.applications || []).length}</b><small>applications</small></a>
    </div>
    <div class="lib-auth" aria-label="Who wrote your documents">
      <div class="lib-authbar">${byAuth.map(([k, n]) => `<i class="a-${k}" style="flex:${n}" title="${AUTH[k][0]}: ${n}"></i>`).join('')}</div>
      <div class="row lib-legend">${byAuth.map(([k, n]) => `<span><i class="sw a-${k}"></i>${AUTH[k][0]} · ${n}</span>`).join('')}</div>
      <small class="muted">Only "Written by me" and "Mine + AI help" shape your voice profile. Everything else is used for facts only.</small>
    </div>
  </div>
  <h3 style="margin-top:22px">Shelves</h3>
  <div class="lib-shelves">${cats.map(c => { const n = D.filter(d => d.category === c.id).length; return `
    <a class="lib-shelf ${n ? '' : 'empty-shelf'}" href="#/library/documents/${c.id}"><span class="lib-ico">${c.icon || '📁'}</span><b>${esc(c.label)}</b><small>${n} ${n === 1 ? 'item' : 'items'}</small></a>`; }).join('')}</div>
  <div class="grid g2" style="margin-top:20px">
    <div class="card flat"><h3>Needs you</h3>
      ${toConfirm ? `<div class="check"><span class="pill-n">${toConfirm}</span><div><a href="#/library/experience/confirm">facts to confirm</a><br><small class="muted">Your CVs disagree on these.</small></div></div>` : ''}
      ${uncat ? `<div class="check"><span class="pill-n">${uncat}</span><div>uploads not catalogued yet<br><small class="muted">Claude adds them at the next check.</small></div></div>` : ''}
      ${(L.index.gaps || []).map(g => `<div class="check"><span class="pill-n">•</span><div><small>${esc(g)}</small></div></div>`).join('') || '<p class="muted">Nothing waiting.</p>'}
    </div>
    <div class="card flat"><h3>Recently</h3>
      ${(L.index.activity || []).slice(0, 6).map(a => `<div class="lib-act"><small class="muted">${fmtDate(a.date)} · ${esc(a.by)}</small><div>${esc(a.text)}</div></div>`).join('') || '<p class="muted">No activity yet.</p>'}
      <p class="muted" style="margin-top:10px;font-size:13px">Updated ${L.index.updated ? fmtDate(L.index.updated) : '—'} by ${esc(L.index.updatedBy || 'Claude')}.</p>
    </div>
  </div>`;
}

/* ---------- Documents: shelves → grouped list ---------- */
function documents(el, L, sub) {
  const D = L.index.documents || [], cats = L.index.categories || [], tracks = Object.fromEntries((L.index.tracks || []).map(t => [t.id, t.label]));
  const apps = Object.fromEntries(((L.progress && L.progress.applications) || []).map(a => [a.id, `${a.org} · ${a.title}`]));
  let cat = sub[0] || 'all', by = 'application', q = '';
  const draw = () => {
    const list = D.filter(d => (cat === 'all' || d.category === cat) && (!q || (d.title + ' ' + (d.summary || '') + ' ' + (d.org || '') + ' ' + (d.role || '') + ' ' + (d.keywords || []).join(' ')).toLowerCase().includes(q)));
    const key = d => by === 'date' ? (d.date || '').slice(0, 4) || 'Undated' : by === 'track' ? (tracks[d.track] || 'General') : (d.application && apps[d.application]) || d.applicationLabel || (d.application ? d.application : 'Not tied to an application');
    const groups = {}; list.forEach(d => (groups[key(d)] = groups[key(d)] || []).push(d));
    const newest = g => groups[g].reduce((m, d) => (d.date || '') > m ? d.date : m, '');
    const order = Object.keys(groups).sort((a, b) => by === 'date' ? b.localeCompare(a) : a.startsWith('Not tied') ? 1 : b.startsWith('Not tied') ? -1 : by === 'application' ? newest(b).localeCompare(newest(a)) : a.localeCompare(b));
    const row = d => `<div class="lib-doc${d.duplicateOf ? ' dup' : ''}">
        <div><b>${d.sensitive ? '🔒 ' : ''}${esc(d.title)}</b><small class="muted">${fmtDate(d.date)}${d.words ? ' · ' + d.words + ' words' : ''}${d.location ? ' · ' + esc(d.location) : ''}</small>
        <p>${esc(d.summary || '')}</p>${d.reuse ? `<p class="lib-reuse">↺ ${esc(d.reuse)}</p>` : ''}${(d.lessons || []).length ? `<p class="lib-reuse">⚑ ${esc(d.lessons.join(' · '))}</p>` : ''}
        <div class="row">${d.featured ? '<span class="chip good">⭐ Key work</span>' : ''}${authChip(d.authorship)}${voiceChip(d.voice)}${d.duplicateOf ? '<span class="chip">Duplicate scan</span>' : ''}${d.sensitive ? '<span class="chip">Private · opens only for you</span>' : ''}${d.zip ? `<span class="chip">In backup: ${esc(d.zip.replace(/^Originals /, ''))}</span>` : ''}</div></div>
        <span class="row" style="flex-direction:column;gap:6px">${d.textUrl ? `<a class="btn sm soft" href="${esc(d.textUrl)}" target="_blank" rel="noopener" title="${esc(d.textNote || '')}">Text ↗</a>` : ''}${d.url ? `<a class="btn sm ghost" href="${esc(d.url)}" target="_blank" rel="noopener">${d.zip ? 'Backup ↗' : 'Open ↗'}</a>` : ''}</span></div>`;
    $('#docList', el).innerHTML = order.map((g, gi) => {
      const items = groups[g].sort((a, b) => (!!a.duplicateOf - !!b.duplicateOf) || (b.date || '').localeCompare(a.date || ''));
      const seen = new Set(), main = [], older = [];
      items.forEach(d => { const k = d.kind || d.category; (by === 'application' && seen.has(k) ? older : main).push(d); seen.add(k); });
      return `<details${gi < 3 || q ? ' open' : ''}><summary>${esc(g)} <span class="pill-n">${items.length}</span></summary>
      ${main.map(row).join('')}${older.length ? `<details class="lib-older"><summary>${older.length} older version${older.length === 1 ? '' : 's'}</summary>${older.map(row).join('')}</details>` : ''}</details>`;
    }).join('') || `<div class="empty">Nothing here yet.</div>`;
  };
  el.innerHTML = `<div class="row" style="margin-bottom:10px">${[['all', 'All', '']].concat(cats.map(c => [c.id, c.label, c.icon])).map(([id, l, i]) => `<button class="chip ${cat === id ? 'on' : ''}" data-cat="${id}">${i ? i + ' ' : ''}${esc(l)}</button>`).join('')}</div>
    <div class="row between" style="margin-bottom:12px"><div class="searchbar" style="flex:1;min-width:200px"><input type="search" id="docQ" placeholder="Search: organisation, role, skill…"></div>
    <div class="energy" role="group" aria-label="Group by">${[['application', 'By application'], ['track', 'By theme'], ['date', 'By year']].map(([v, l]) => `<button data-by="${v}" class="${by === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    ${cat === 'all' ? keyWork(L) : ''}<div id="docList"></div>`;
  $$('[data-cat]', el).forEach(b => b.onclick = () => { cat = b.dataset.cat; $$('[data-cat]', el).forEach(x => x.classList.toggle('on', x === b)); history.replaceState(null, '', '#/library/documents' + (cat === 'all' ? '' : '/' + cat)); draw(); });
  $$('[data-by]', el).forEach(b => b.onclick = () => { by = b.dataset.by; $$('[data-by]', el).forEach(x => x.classList.toggle('on', x === b)); draw(); });
  $('#docQ', el).oninput = e => { q = e.target.value.trim().toLowerCase(); draw(); };
  draw();
}

/* ---------- Voice ---------- */
function measure(t, V) {
  const sents = t.trim().split(/(?<=[.!?])\s+/).filter(s => s.split(/\s+/).length > 1);
  const L = sents.map(s => s.split(/\s+/).length), n = L.length || 1, w = (t.match(/[A-Za-z’']+/g) || []).length || 1;
  const mean = L.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(L.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1));
  const hits = list => list.filter(p => new RegExp('\\b' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(t));
  return { n: L.length, mean, sd, iOpen: sents.filter(s => /^I\b/.test(s)).length / n, sig: hits(V.signature_terms || []), drift: hits(V.drift_terms || []), w };
}
function voice(el, L) {
  const V = L.voice;
  if (!V) { el.innerHTML = `<div class="empty">No voice profile yet.</div>`; return; }
  const F = V.fingerprint || {};
  el.innerHTML = `
  <div class="grid g2">
    <div class="card"><h3>How you write</h3>
      <div class="lib-figs small"><div><b>${Math.round(F.sentence_words_mean || 0)}</b><small>words a sentence</small></div><div><b>±${Math.round(F.sentence_words_sd || 0)}</b><small>rhythm spread</small></div><div><b>${Math.round((F.i_opener_share || 0) * 100)}%</b><small>start with "I"</small></div></div>
      <dl class="lib-dl"><dt>Register</dt><dd>${esc(F.register || '')}</dd><dt>Your arc</dt><dd>${esc(F.argument_arc || '')}</dd><dt>Closing</dt><dd>${esc(F.closing || '')}</dd><dt>Spelling</dt><dd>${esc(F.spelling || '')}</dd></dl>
      <p class="muted" style="font-size:13px">${esc(V.notes || '')}</p>
    </div>
    <div class="card"><h3>Your ingredients</h3>
      <p class="muted" style="margin:0">Words and moves that are yours. Claude uses a few per page, never stuffed.</p>
      <div class="lib-chips">${(V.signature_terms || []).map(s => `<span class="chip good">${esc(s)}</span>`).join('')}</div>
      <h3 style="margin-top:14px">Phrases that sound generated</h3>
      <div class="lib-chips">${(V.drift_terms || []).map(s => `<span class="chip bad">${esc(s)}</span>`).join('')}</div>
    </div>
  </div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card flat"><h3>Rules Claude follows</h3><ol class="steps">${(V.rules || []).map(r => `<li>${esc(r)}</li>`).join('')}</ol></div>
    <div class="card flat"><h3>Where this comes from</h3>${(V.corpus || []).map(c => `<div class="lib-doc"><div><b>${esc(c.title)}</b><small class="muted">${esc(c.date || '')} · ${c.words || '?'} words</small></div><span class="chip ${c.voice_confidence === 'high' ? 'good' : c.voice_confidence === 'low' ? 'warn' : 'water'}">${esc(c.voice_confidence)} confidence</span></div>`).join('')}</div>
  </div>
  <div class="card" style="margin-top:16px"><h3>Check a draft</h3><p class="muted" style="margin-top:0">Paste anything you wrote, or something an AI wrote for you, and see how close it is to your own writing.</p>
    <textarea id="vDraft" rows="6" placeholder="Paste a paragraph…"></textarea><div id="vOut" style="margin-top:10px"></div></div>`;
  $('#vDraft', el).oninput = e => {
    const t = e.target.value; if (t.trim().split(/\s+/).length < 25) { $('#vOut', el).innerHTML = '<small class="muted">Paste at least a few sentences.</small>'; return; }
    const m = measure(t, V), base = F.sentence_words_mean || 23, tips = [];
    if (m.drift.length) tips.push('rewrite the red phrases in your own words');
    if (m.sd < 7) tips.push('vary sentence length more, as you naturally do');
    if (!m.sig.length) tips.push('bring back your own connectives or a real turning point');
    if (Math.abs(m.mean - base) > 6) tips.push(m.mean > base ? 'split a few long sentences' : 'join a few short sentences');
    if (m.iOpen > .45) tips.push('start fewer sentences with "I"');
    $('#vOut', el).innerHTML = `<div class="row">${m.sig.map(s => `<span class="chip good">${esc(s)}</span>`).join('')}${m.drift.map(s => `<span class="chip bad">${esc(s)}</span>`).join('')}</div>
      <p style="margin:8px 0 0"><small class="muted">${Math.round(m.mean)} words a sentence (yours ≈ ${Math.round(base)}) · spread ±${Math.round(m.sd)} · ${Math.round(m.iOpen * 100)}% start with "I"</small></p>
      <p style="margin:6px 0 0"><b>${tips.length ? 'To make it sound like you: ' : 'Reads close to your own writing.'}</b>${esc(tips.join('; '))}</p>`;
  };
}

/* ---------- Experience ledger ---------- */
function experience(el, L, sub) {
  const facts = (L.ledger && L.ledger.facts) || [];
  let only = sub[0] === 'confirm';
  const draw = () => {
    const list = facts.filter(f => !only || f.confirmed === false);
    $('#exList', el).innerHTML = list.map(f => `<div class="lib-fact ${f.confirmed === false ? 'unconf' : ''}">
      <div class="lib-when">${esc(f.when)}</div><div><b>${esc(f.item)}</b><p>${f.confirmed === false ? '<span class="chip warn">Confirm</span> ' : ''}${esc(f.fact)}</p><small class="muted">${esc(f.id || '')} · from ${esc(f.source)}</small></div></div>`).join('') || '<div class="empty">Nothing to confirm. 🌿</div>';
  };
  el.innerHTML = `<div class="row between" style="margin-bottom:12px"><p class="muted" style="margin:0">Claude only uses facts from this list. Amber ones disagree between your documents: tell Claude which version is right.</p>
    <div class="energy"><button data-o="0" class="${only ? '' : 'on'}">All ${facts.length}</button><button data-o="1" class="${only ? 'on' : ''}">To confirm ${facts.filter(f => f.confirmed === false).length}</button></div></div><div id="exList"></div>`;
  $$('[data-o]', el).forEach(b => b.onclick = () => { only = b.dataset.o === '1'; $$('[data-o]', el).forEach(x => x.classList.toggle('on', x === b)); draw(); });
  draw();
}

/* ---------- Stories ---------- */
function stories(el, L) {
  el.innerHTML = L.stories ? `<div class="card lib-md">${renderMd(L.stories).html}</div>` : `<div class="empty">No stories yet.</div>`;
}

window.addEventListener('cornelieur:library-refresh', () => { cache = null; toast('Library refreshed'); });
