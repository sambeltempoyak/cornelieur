# CLAUDE.md: rules for any Claude working on Cornelieur

Read this whole file before you change anything in this repo. It applies to every Claude session that edits Cornelieur: Ocha's, Ejak's, or a scheduled task.

## 1. Who is who
- **Ocha** uses the app, and the app is hers. She can ask for changes, but she does not code. You do all the technical work: reading, editing, testing, committing, pushing. Never ask her to run a command, edit a file, or read code.
- **Ejak** built the app and maintains it. `README.md` is his maintenance guide (it talks to him as "you").
- **Ejak sometimes works in Ocha's Claude on her laptop**, so a commit or log entry marked "Ocha (via Claude)" is not always hers (v2.12, 4 Dec 2026, was his). Don't assume she asked for, or knows about, a feature because it carries her name.
- **She is still finding her way around the app** and finds it a lot at once. Introduce one feature at a time, in plain words, and prefer quieter, simpler changes over more features.
- **Three other writers push to `main` too.** Expect to find their commits:
  - `cornelieur-robot` (GitHub Actions): every day around 06:17 UTC it commits `data/opportunities.json`, `data/sponsors.json` and `data/people.json`.
  - The **weekly scout** (Ejak's scheduled Claude task, Thursdays around 12:00 London): it commits `data/agent-radar.json`, `data/emailed-picks.json`, `data/daily-grace.json` (the daily little grace) and `config/push-subscriptions.json`, and sometimes `config/ocha-profile.md` or `docs/weekly-scout-prompt.md`.
  - **Ejak's Claude sessions** (author "Reza (via Claude)" or "Claude"): they can change anything.

## 2. What the app is (map)
A static web app with no build step. It is plain HTML, CSS and ES modules, published by GitHub Pages from `main`. Live: https://sambeltempoyak.github.io/cornelieur/
```
index.html        page shell, menu, import map (three.js 0.160 from jsDelivr)
manifest.webmanifest, sw.js   installable app (PWA): name/icons; service worker = app files from the phone by fingerprint, data/ and config/ from the site first. Its FILES list is filled in at publishing: never by hand
css/style.css     all styling. Macaron palette as CSS variables at the top; night mode and the stall block at the end
js/app.js         router, pages (Today, Settings, About + version number ~line 334)
js/app.js also holds the start-up sign-in screen (gate): shown when this device isn't signed in with Google
js/crx.js         the bridge to the game Cornelieur Rx: its Google sign-in and Ocha's private figure files. Only READS what the game keeps on the device
js/newer.js       opens a newer version by itself at a quiet moment (the game's own way; quiet() is in js/app.js)
js/util.js        state in localStorage (key 'compass.v1'), helpers, toast
js/radar.js       Opportunity radar (reads data/*.json)
js/analyze.js     rule-based advert reader
js/learn.js, lessons.js, coderunner.js   Learn (R via webR, Python via Pyodide)
js/lessons-heor.js  Learn units u8-u10: health economics, HE models, UK market access (her strongest lane)
js/read.js, reader.js, md.js             Read (papers)
js/files.js, classify.js, pdf2md.js, folders.js, drive.js   uploads (now the Library's "Upload & read" tab; #/files redirects there) + Google Drive sync
js/library.js     Library (#/library): documents, upload & read, voice, experience, stories; reads Drive "04 Library" (written by Claude)
js/progress.js    Progress (#/progress): application infographic, per-application pack + to-do list, in-app reader for Claude drafts; merges Claude's Drive snapshot into S().tracker
js/autodraft.js   "Draft with my Claude": builds the prompt (rules + advert + her Library), opens claude.ai, files the pasted pack to Drive + tracker
js/stall.js       the 3D flower stall on Today (three.js) with painting fallback
js/ocha/          Ocha the coach: the same figure, clothes and movements as in the game, with Cornelieur's own words. assistant.js (her place on Today, bubble,
                  stage, menu, wardrobe), figure.js (draws her with the game's LIVE code: CornelieurRx/src/ui/ocha3d.js openKit, src/content/outfits.js),
                  coach.js (steps per page + tour), lines.js (what she says: facts only from config/ocha-profile.md, never rejection, visas, money, family or her body);
                  styles css/ocha.css; prefs in localStorage cornelieur.littleOcha. Her model files are never in the repo
js/jokes.js       jokes on Today
js/grace.js       "a little grace": morning/night card on Today (led by the notification's headline), small archive in Learn, notification sign-up (seals the push subscription to the robot's key)
assets/           stall model and pictures, logo, favicons
config/           sources.json (robot feeds + keywords), people.json, ocha-profile.md (read by the scout), push-subscriptions.json (sealed phones for the morning grace),
                  drive.json (the Drive script's public /exec URL, for the start-up sign-in)
data/             written by the robot and the scout (hand edits get overwritten)
scripts/          the robot's Python; send_grace.py = the morning (~08:00, days off ~09:30) and night (~23:00) notifications (workflow job "grace", six crons, needs secret VAPID_PRIVATE_KEY); check_grace.py = checks the grace queue (run it after editing data/daily-grace.json); stamp_site.py = fingerprints for sw.js + version.json, run by the workflow
apps-script/Code.gs   Drive server, runs in Ejak's Google account (not from this repo); sign-in and updating: docs/drive-server.md
.github/workflows/    the one workflow: robot + deploy
docs/             weekly scout prompt, grace-guide.md (how every grace and its notification are written: the scout follows it), feed strategy, auto-draft-rules.md (what any Claude follows when drafting a pack; the app pastes it into the prompt), CHANGELOG.md (the shared change log), drive-server.md (who gets into the Drive server, updating it, trouble)
```
Every push to `main` triggers "Update radar and publish". The site updates about 3 minutes later.

## 3. What you may change, and what you never touch

**Ocha decides. Once she says yes, the change goes straight to `main`.** No pull requests and no waiting for Ejak, for anything in this repo, except the three hard limits at the end of this section. This includes new pages and features, removing or restructuring things, styles, lessons, radar settings, the robot, the workflow and bug fixes. Ejak has pre-approved all of it (Dec 2026). He is kept informed afterwards through the change log, `docs/CHANGELOG.md` (step 12 in section 4); he does not approve beforehand.

**Small changes** (wording, jokes, lessons, colours or layout within the style, `config/sources.json` keywords and feeds, `config/people.json`, a one- or two-file bug fix): follow section 4 as written.

**Bigger changes need extra care, but still no approval.** These are: a new page or feature; removing or restructuring something; anything in `js/util.js`, `js/drive.js` or the Drive sync, `js/stall.js` or `assets/stall/`; adding a library or CDN, or changing a pinned version; anything in `scripts/` (the robot); anything that touches how her progress is saved. For these:
- Before you start, tell Ocha in plain words what will change and anything she would lose or notice, e.g. "the Files tab moves into the More menu". Wait for her yes.
- Test in a real browser (section 6), not only `node --check`. Check every page you touched at phone and desktop width, and check that her existing progress still loads.
- Note the commit hash from before your change, so you can revert to it at once if something breaks.
- Push it as one commit (or a few clear ones) so a single revert can undo it.
- After it is live, open the site yourself if you can and click through the changed pages once more.

**Her profile** (`config/ocha-profile.md`) is fine to edit. **The repo is public:** no surname, phone, email, address, passport, visa or ID numbers, and nothing she would not want strangers to read. Personal material (CVs, letters, her writing) belongs in her Drive, read by the app at runtime, never in the repo.

**Allowed, but take care and say so in the change log** (these used to need Ejak; they no longer do):
- `data/`: allowed, but the robot and the scout overwrite it, so a hand edit usually vanishes within a day. Prefer fixing the cause (keywords in `config/`, code in `js/radar.js`). If you do edit it, say in the log that it will be overwritten.
- `.github/workflows/`: allowed. Keep it to the one workflow file (a second one deploys twice). After pushing, watch the "Update radar and publish" run until it's green; if it's red, revert at once. Note the old behaviour in the log.
- `apps-script/Code.gs`: allowed, but editing the repo copy does nothing until Ejak pastes it into his Apps Script and redeploys. Write in the log, under "Needs Ejak", exactly what to redeploy.
- `assets/stall/stall-lite.glb`: it's built outside the repo, so replace it whole rather than hand-editing. Keep the previous file's commit hash in the log.
- Repo settings, Pages, collaborators, Actions settings: Ocha's account may not have rights to these. If a change needs them, write it in the log under "Needs Ejak" and tell Ocha he'll do that part.
- Saved state (`compass.v1`, Drive `99 System/progress.json`): you may add fields freely (with defaults). If you must restructure, keep a migration that reads the old shape, and test with her existing progress loaded.

**Three hard limits (these protect her, not Ejak's control, so they stay):**
1. **No secrets in the repo.** The repo is public: no passcode, API keys, tokens, client secrets, Drive folder id, and none of her personal details (surname, phone, email, address, passport, visa or ID numbers). A secret pushed to a public repo can't be taken back by reverting. One exception: the Drive script's `/exec` URL may sit in `config/drive.json` (Ejak decided, 4 Dec 2026), because the server only lets in the Google accounts in its script property `CRX_ALLOWED` and the GitHub accounts in `GITHUB_ALLOWED` (docs/drive-server.md). It must stay empty while the live script has `ALLOW_PASSCODE = true`; never add the passcode or a connect link anywhere.
2. **No force-push or history rewriting**, and don't delete branches you didn't create. History is what makes every change undoable and readable for both accounts. Undo with `git revert`, never `reset`.
3. **Never lose her progress.** Anything the app stores by itself goes through `keep()`, never `save()`: `save()` means she changed something. Drive's copy is only ever written through `js/drive.js`, which compares first. Don't rename or drop the localStorage key `compass.v1` or existing saved fields without a migration that carries her data over.

## 4. The workflow, step by step
1. **Get the repo** with push access. In a Claude cloud session, use `add_repo` (owner `sambeltempoyak`, repo `cornelieur`, access `push`), then clone it. Otherwise use whatever GitHub connection you have.
2. **Start fresh:** `git pull --rebase origin main` before you edit. Other writers commit every day.
3. **Understand before editing.** Read the files involved. Don't rewrite a file you haven't read in full. Keep each change small and focused on what she asked for.
4. **Restate the change to Ocha in one or two plain sentences** ("I'll make the Learn text bigger and change the button to blush pink"). For anything visual, show her a screenshot or describe the before and after.
5. **Test** (section 6).
6. **Bump the version** for any change she can see: in `js/app.js`, About section, raise the minor number and set today's date (e.g. `v2.2 · 3 Dec 2026` → `v2.3 · <today's date>`). She can then check Settings → About to confirm the update arrived.
7. **Ask her "Shall I put it live?"** and wait for a yes. Do not push without it.
8. **Commit:**
   - Author: `git -c user.name="Ocha (via Claude)" -c user.email="<her GitHub noreply email>" commit ...`. Ejak's sessions then find her changes with `git log --author=Ocha`.
   - Message: a short summary line, then a blank line, then what changed and why, in plain English. Example: `Learn: bigger lesson text on phones` followed by `Ocha found the lesson text too small on her iPhone; raised from 15px to 17px.`
9. **Push safely:** `git pull --rebase origin main`, then `git push origin main`. If the push is rejected, pull with rebase again and retry. If a rebase conflict is in `data/`, keep the remote version (theirs). For any other conflict, keep both sides' intent: someone else's change must survive alongside hers. If you can't tell how to combine them, run `git rebase --abort`, don't push, tell Ocha it has to wait a moment, and open a GitHub issue for Ejak describing the clash.
10. **Confirm it's live.** Check the latest "Update radar and publish" run in Actions, if you can see it, and wait until it's green (about 3 minutes). Then tell Ocha: "It's live. It comes by itself the next time you open Cornelieur, and Settings → About should say v3.x."
11. **If the run is red,** or she says something broke, revert it: `git revert <sha>`, commit as above, push. Tell her it's undone, in one sentence.
12. **Write it in the change log, every time.** Every push from any Claude (Ocha's or Ejak's; not the robot or the scout's data commits) adds an entry at the top of `docs/CHANGELOG.md`, **in the same commit as the change**, using the template in that file: date, who, what she asked for, what changed, files, the commit to revert to, and "If it breaks" notes (what to check, how to undo, anything that needs Ejak). This is how both accounts follow what happened. It's a heads-up, not a request for approval. For bigger changes you may also open a GitHub issue titled `FYI: <what changed>`, but the log entry is the one that's required. Reverts get their own log entry too.

**Undo on request:** if Ocha says "undo that" or "put it back", revert her last commit(s) with `git revert`. Never use reset or force-push.

## 5. The Cornelieur style (keep it)
- Soft, rounded, calm, a little playful. Palette: sage `#8FA876`, sky `#93B5C8`, blush `#F2A2A2`, mint `#C5E3DE`, cream `#EBE6E2`. Ink `#2B3A3C`. Headings Fraunces, body Inter, code JetBrains Mono.
- Use the CSS variables at the top of `style.css` (`--sage`, `--g-main`, `--r`, `--shadow`…), never hard-coded new colours. Check that text contrast stays readable in light **and** night mode.
- **Phone first.** She mostly uses it on an iPhone, so check about 390 px wide as well as desktop.
- **Keep the main pages calm.** Today shows only what matters for her day. Put extra detail behind a tap (a detail view, a "more" section) rather than adding it to the main page. If a change would make Today or the radar list busier, suggest the quieter option.

## 6. Testing before every push
- Serve the site locally: `python3 -m http.server 8000` in the repo, then open `http://localhost:8000/`. ES modules don't load from `file://`.
- If you have a browser tool, open the pages you changed at phone width (~390 px) and desktop width, in light and night mode, and read the console. There must be no new errors.
- No browser? At least run `node --check` on every JS file you changed, and `python3 -m json.tool` on every JSON file you changed.
- Don't run the robot scripts locally to "refresh" data; the robot does that.

## 7. Talking to Ocha
- Short and warm. No code, no file paths, no jargon unless she asks. She doesn't like long messages.
- Reply in the language she writes in (Indonesian or English).
- Always tell her what will change, wait for her yes, then tell her when it's live and how to see it.
- She doesn't need Ejak's permission for any change to the app. If something truly can't be done from her side (the hard limits, or a step that needs his Google or GitHub account), say kindly that Ejak will do that part, and note it under "Needs Ejak" in the change log.
- If anything goes wrong and you can't fix it in one try, revert it, tell her it's back to how it was, and say Ejak will look.

## 8. Keep this file and the README true
If you change the structure (new file, new page, new config), update the map in section 2 here and the matching part of `README.md` in the same commit. If you change these rules, log that too.
