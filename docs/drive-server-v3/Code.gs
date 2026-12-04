/**
 * Cornelieur — Google Drive server (Google Apps Script) · v3: Sign in with GitHub
 * ------------------------------------------------------------------------------
 * Saves and reads files in ONE Drive folder (ROOT_ID) for the Cornelieur web app.
 * v3 adds "Sign in with GitHub": only the GitHub accounts in GITHUB_ALLOWED get a private
 * session key for their device. The old shared passcode still works until you set
 * ALLOW_PASSCODE = false (do that once every device is signed in with GitHub).
 *
 * One-time setup for GitHub sign-in (README 3.6):
 *  1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.
 *     Homepage URL: https://sambeltempoyak.github.io/cornelieur/
 *     Authorization callback URL: this script's Web app URL (ends in /exec).
 *  2. Copy the Client ID, generate a Client secret.
 *  3. Here: Project Settings (⚙) → Script properties → add GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and WEB_APP_URL
 *     (WEB_APP_URL = the exact /exec URL that Cornelieur Settings uses; the OAuth callback URL must be the same).
 *     (They live only in Script properties, never in this file or the repo.)
 *  4. Deploy → Manage deployments → ✏ → Version: New version → Deploy. The URL stays the same.
 */
const ROOT_ID = 'PASTE-YOUR-DRIVE-FOLDER-ID-HERE';
const PASSCODE = 'CHANGE-THIS-TO-A-LONG-PRIVATE-PHRASE';
const ALLOW_PASSCODE = true;                              // set to false once everyone signs in with GitHub
const GITHUB_ALLOWED = ['cornelieur', 'sambeltempoyak'];  // GitHub usernames that may open the Drive folder
const APP_URL = 'https://sambeltempoyak.github.io/cornelieur/';
const SESSION_DAYS = 90;                                  // a device stays signed in this long
const MAX_FETCH_CHARS = 700000;
const VERSION = 4;   // 4: hand-over for the installed app (pair + claim)

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'login') return login_(p.pair);
  if (p.code && p.state) return callback_(p);
  return handle_(p);
}
function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Bad request body' }); }
  return handle_(body);
}

function handle_(req) {
  try {
    if (req.action === 'hello') return out_({ ok: true, version: VERSION, auth: methods_(), pair: true });   // no secrets: tells the app which sign-in to show
    if (req.action === 'claim') return out_(claim_(req.pair));   // the installed app collects its sign-in (the pair code is the key)
    var who = whoIs_(req);
    if (!who) return out_({ ok: false, error: req.token ? 'Signed out' : 'Wrong passcode', signedOut: !!req.token });
    switch (req.action) {
      case 'ping': return out_({ ok: true, version: VERSION, root: DriveApp.getFolderById(ROOT_ID).getName(), user: who });
      case 'logout': if (req.token) props_().deleteProperty('sess_' + hash_(req.token)); return out_({ ok: true });
      case 'list': return out_({ ok: true, files: list_(req.path || '') });
      case 'put': return out_(put_(req));
      case 'get': return out_(get_(req));
      case 'del': return out_(del_(req.path));
      case 'move': return out_(move_(req.from, req.to));
      case 'fetch': return out_(fetch_(req.url));
      default: return out_({ ok: false, error: 'Unknown action: ' + req.action });
    }
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/* ---------- who is asking ---------- */
function methods_() {
  var m = [];
  if (props_().getProperty('GITHUB_CLIENT_ID')) m.push('github');
  if (ALLOW_PASSCODE && PASSCODE !== 'CHANGE-THIS-TO-A-LONG-PRIVATE-PHRASE') m.push('passcode');
  return m;
}
function whoIs_(req) {
  if (req.token) {
    var raw = props_().getProperty('sess_' + hash_(String(req.token)));
    if (!raw) return null;
    var s = JSON.parse(raw);
    return s.exp > Date.now() ? '@' + s.login : null;
  }
  if (ALLOW_PASSCODE && PASSCODE !== 'CHANGE-THIS-TO-A-LONG-PRIVATE-PHRASE' && req.key && req.key === PASSCODE) return 'passcode';
  return null;
}
function props_() { return PropertiesService.getScriptProperties(); }
/* This script's public address. ScriptApp.getService().getUrl() can return the editor's head-deployment address,
   which shows "Sorry, unable to open the file" after GitHub. So the exact /exec URL is set in Script properties as WEB_APP_URL. */
function selfUrl_() { return String(props_().getProperty('WEB_APP_URL') || ScriptApp.getService().getUrl()).trim(); }
function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s))
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

/* ---------- Sign in with GitHub ---------- */
function login_(pair) {
  var id = props_().getProperty('GITHUB_CLIENT_ID');
  if (!id) return page_('GitHub sign-in is not set up yet. Use the passcode for now.', APP_URL + '#/settings');
  var state = Utilities.getUuid();
  // valid for 10 minutes, once. An installed app sends a one-time pair code so it can collect the sign-in afterwards.
  CacheService.getScriptCache().put('st_' + state, okPair_(pair) ? String(pair) : '1', 600);
  var url = 'https://github.com/login/oauth/authorize?client_id=' + encodeURIComponent(id) +
    '&redirect_uri=' + encodeURIComponent(selfUrl_()) +
    '&scope=read:user&allow_signup=false&state=' + encodeURIComponent(state);
  return page_('Continue to GitHub to sign in to Cornelieur.', url, false, 'Continue with GitHub');
}
function callback_(p) {
  var cache = CacheService.getScriptCache();
  var pair = cache.get('st_' + p.state);
  if (!pair) return page_('That sign-in link expired. Please try again.', APP_URL);
  cache.remove('st_' + p.state);
  var P = props_();
  var res = UrlFetchApp.fetch('https://github.com/login/oauth/access_token', {
    method: 'post', muteHttpExceptions: true, headers: { Accept: 'application/json' },
    payload: { client_id: P.getProperty('GITHUB_CLIENT_ID'), client_secret: P.getProperty('GITHUB_CLIENT_SECRET'), code: p.code, redirect_uri: selfUrl_() }
  });
  var tok = {}; try { tok = JSON.parse(res.getContentText()); } catch (e) {}
  if (!tok.access_token) return page_('GitHub did not confirm the sign-in. Please try again.', APP_URL + '#/settings');
  var u = {}; try {
    u = JSON.parse(UrlFetchApp.fetch('https://api.github.com/user', { muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + tok.access_token, Accept: 'application/vnd.github+json', 'User-Agent': 'Cornelieur' } }).getContentText());
  } catch (e) {}
  var login = String(u.login || '').toLowerCase();
  var allowed = GITHUB_ALLOWED.map(function (s) { return s.toLowerCase(); });
  if (!login || allowed.indexOf(login) < 0) return page_('This GitHub account is not allowed into Cornelieur.', APP_URL);
  pruneSessions_();
  var session = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');   // 64 hex characters
  P.setProperty('sess_' + hash_(session), JSON.stringify({ login: login, exp: Date.now() + SESSION_DAYS * 864e5 }));   // only the hash is stored
  if (okPair_(pair)) {   // started in the installed app: leave the session for it to collect, don't sign this browser in
    cache.put('pr_' + hash_(pair), JSON.stringify({ token: session, login: login }), 600);
    return page_('Signed in as @' + login + '. Go back to the Cornelieur app — it opens your Drive by itself. You can close this page.', null);
  }
  var url64 = Utilities.base64EncodeWebSafe(selfUrl_()).replace(/=+$/, '');
  return page_('Signed in as @' + login + '.', APP_URL + '#/signedin/' + session + '/' + encodeURIComponent(login) + '/' + url64, true, 'Back to Cornelieur');
}
function okPair_(pair) { return /^[a-f0-9]{32,128}$/i.test(String(pair || '')); }
function claim_(pair) {
  if (!okPair_(pair)) return { ok: false, error: 'Bad pair code' };
  var cache = CacheService.getScriptCache(), k = 'pr_' + hash_(pair), v = cache.get(k);
  if (!v) return { ok: true, pending: true };   // not signed in yet: the app asks again in a moment
  cache.remove(k);                               // hand over once only
  var o = JSON.parse(v);
  return { ok: true, token: o.token, login: o.login };
}
function pruneSessions_() {
  var all = props_().getProperties(), now = Date.now();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('sess_') !== 0) return;
    try { if (JSON.parse(all[k]).exp < now) props_().deleteProperty(k); } catch (e) { props_().deleteProperty(k); }
  });
}
function page_(msg, href, auto, label) {
  var e = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var html = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<body style="font:16px/1.5 system-ui,sans-serif;padding:36px 22px;color:#2B3A3C;background:#F8F4F1;max-width:520px;margin:auto">' +
    '<h2 style="font-family:Georgia,serif;color:#34474A">Cornelieur</h2><p>' + e(msg) + '</p>' +
    (href ? '<p><a target="_top" href="' + e(href) + '" style="display:inline-block;background:#4D7B90;color:#fff;padding:11px 18px;border-radius:12px;text-decoration:none;font-weight:600">' + e(label || 'Continue') + '</a></p>' : '') +
    (auto && href ? '<script>try{window.top.location.href=' + JSON.stringify(href).replace(/</g, '\\u003c') + '}catch(e){}</script>' : '') + '</body>';
  return HtmlService.createHtmlOutput(html).setTitle('Cornelieur');
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- path helpers (unchanged from v2) ---------- */
function parts_(path) {
  return String(path || '').split('/').map(function (s) { return s.replace(/[\\<>:"|?*\u0000-\u001f]/g, ' ').trim(); })
    .filter(function (s) { return s && s !== '.' && s !== '..'; });
}
function child_(folder, name, create) {
  var it = folder.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return create ? folder.createFolder(name) : null;
}
function folderAt_(segs, create) {
  var f = DriveApp.getFolderById(ROOT_ID);
  for (var i = 0; i < segs.length; i++) {
    f = child_(f, segs[i], create);
    if (!f) return null;
  }
  return f;
}
function fileAt_(path) {
  var segs = parts_(path); if (!segs.length) return null;
  var name = segs.pop(); var f = folderAt_(segs, false); if (!f) return null;
  var it = f.getFilesByName(name);
  return it.hasNext() ? it.next() : null;
}
function info_(file, prefix) {
  return { path: prefix + file.getName(), name: file.getName(), id: file.getId(), mime: file.getMimeType(),
           size: file.getSize(), updated: file.getLastUpdated().toISOString(), url: file.getUrl() };
}

/* ---------- actions (unchanged from v2) ---------- */
function list_(path) {
  var segs = parts_(path); var base = folderAt_(segs, false); var res = [];
  if (!base) return res;
  (function walk(folder, prefix) {
    var files = folder.getFiles();
    while (files.hasNext() && res.length < 3000) res.push(info_(files.next(), prefix));
    var subs = folder.getFolders();
    while (subs.hasNext() && res.length < 3000) { var s = subs.next(); walk(s, prefix + s.getName() + '/'); }
  })(base, segs.length ? segs.join('/') + '/' : '');
  return res;
}
function put_(req) {
  var segs = parts_(req.path); if (!segs.length) return { ok: false, error: 'Missing path' };
  var name = segs.pop(); var folder = folderAt_(segs, true);
  var existing = folder.getFilesByName(name);
  while (existing.hasNext()) existing.next().setTrashed(true);
  var file;
  if (req.b64 != null) {
    var bytes = Utilities.base64Decode(req.b64);
    file = folder.createFile(Utilities.newBlob(bytes, req.mime || 'application/octet-stream', name));
  } else {
    file = folder.createFile(name, req.text == null ? '' : String(req.text), req.mime || MimeType.PLAIN_TEXT);
  }
  return { ok: true, file: info_(file, segs.length ? segs.join('/') + '/' : '') };
}
function get_(req) {
  var file = fileAt_(req.path);
  if (!file) return { ok: false, error: 'Not found', notFound: true };
  if (req.as === 'b64') {
    if (file.getSize() > 25 * 1024 * 1024) return { ok: false, error: 'File too large to send (25 MB limit)' };
    return { ok: true, b64: Utilities.base64Encode(file.getBlob().getBytes()), mime: file.getMimeType(), name: file.getName() };
  }
  return { ok: true, text: file.getBlob().getDataAsString('UTF-8'), updated: file.getLastUpdated().toISOString(), url: file.getUrl() };
}
function del_(path) {
  var file = fileAt_(path);
  if (file) { file.setTrashed(true); return { ok: true, deleted: 1 }; }
  var segs = parts_(path);
  if (segs.length) {
    var folder = folderAt_(segs, false);
    if (folder) { folder.setTrashed(true); return { ok: true, deleted: 1 }; }
  }
  return { ok: true, deleted: 0 };
}
function move_(from, to) {
  var file = fileAt_(from); if (!file) return { ok: false, error: 'Source not found' };
  var segs = parts_(to); var name = segs.pop(); var folder = folderAt_(segs, true);
  var clash = folder.getFilesByName(name);
  while (clash.hasNext()) { var c = clash.next(); if (c.getId() !== file.getId()) c.setTrashed(true); }
  file.moveTo(folder); file.setName(name);
  return { ok: true, file: info_(file, segs.length ? segs.join('/') + '/' : '') };
}
function fetch_(url) {
  if (!/^https?:\/\//i.test(url || '')) return { ok: false, error: 'Only http(s) links' };
  var res = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true, followRedirects: true,
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Cornelieur/2.0; personal job-advert reader)', 'Accept-Language': 'en-GB,en;q=0.8' }
  });
  var type = String(res.getHeaders()['Content-Type'] || res.getHeaders()['content-type'] || '');
  var text = /pdf|octet|image|zip/i.test(type) ? '' : res.getContentText();
  return { ok: true, status: res.getResponseCode(), contentType: type, text: text.slice(0, MAX_FETCH_CHARS) };
}

/** Run once from the editor (Run > authorizeOnce) so Google asks for Drive + web access. */
function authorizeOnce() {
  Logger.log('Root folder: ' + DriveApp.getFolderById(ROOT_ID).getName());
  UrlFetchApp.fetch('https://www.gov.uk/', { muteHttpExceptions: true });
  Logger.log('OK — now deploy as a Web app.');
}
