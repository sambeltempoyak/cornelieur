# CLAUDE.md: rules for any Claude working on Cornelieur

Read this whole file before you change anything in this repo. It applies to every Claude session that edits Cornelieur: Ocha's, Ejak's, or a scheduled task.

## 1. Who is who
- **Ocha** uses the app, and the app is hers. She can ask for changes, but she does not code. You do all the technical work: reading, editing, testing, committing, pushing. Never ask her to run a command, edit a file, or read code.
- **Ejak** built the app and maintains it. `README.md` is his maintenance guide (it talks to him as "you").
- **Three other writers push to `main` too.** Expect to find their commits:
  - `cornelieur-robot` (GitHub Actions): every day around 06:17 UTC it commits `data/opportunities.json`, `data/sponsors.json` and `data/people.json`.
  - The **weekly scout** (Ejak's scheduled Claude task, Thursdays around 12:00 London): it commits `data/agent-radar.json` and `data/emailed-picks.json`, and sometimes `config/ocha-profile.md` or `docs/weekly-scout-prompt.md`.
  - **Ejak's Claude sessions** (author "Reza (via Claude)" or "Claude"): they can change anything.

## 2. What the app is (map)
A static web app with no build step. It is plain HTML, CSS and ES modules, published by GitHub Pages from `main`. Live: https://sambeltempoyak.github.io/cornelieur/
```
index.html        page shell, menu, import map (three.js 0.160 from jsDelivr)
css/style.css     all styling. Macaron palette as CSS variables at the top; night mode and the stall block at the end
js/app.js         router, pages (Today, Settings, About + version number ~line 334)
js/util.js        state in localStorage (key 'compass.v1'), helpers, toast
js/radar.js       Opportunity radar (reads data/*.json)
js/analyze.js     rule-based advert reader
js/learn.js, lessons.js, coderunner.js   Learn (R via webR, Python via Pyodide)
js/read.js, reader.js, md.js             Read (papers)
js/files.js, classify.js, pdf2md.js, folders.js, drive.js   My files + Google Drive sync
js/library.js     Library (#/library): documents, voice, experience, stories, read from Drive "04 Library" (written by Claude)
js/progress.js    Progress (#/progress): application infographic; merges Claude's Drive snapshot into S().tracker
js/stall.js       the 3D flower stall on Today (three.js) with painting fallback
js/jokes.js       jokes on Today
assets/           stall model and pictures, logo, favicons
config/           sources.json (robot feeds + keywords), people.json, ocha-profile.md (read by the scout)
data/             written ONLY by the robot and the scout
scripts/          the robot's Python
apps-script/Code.gs   Drive server, runs in Ejak's Google account (not from this repo)
.github/workflows/    the one workflow: robot + deploy
docs/             weekly scout prompt, feed strategy
```
Every push to `main` triggers "Update radar and publish". The site updates about 3 minutes later.

## 3. What you may change, and what you never touch

**Ocha decides. Once she says yes, the change goes straight to `main`.** No pull requests and no waiting for Ejak. This includes new pages and features, removing or restructuring things, styles, lessons, radar settings and bug fixes. Ejak is kept informed afterwards (step 12 in section 4); he does not approve beforehand.

**Small changes** (wording, jokes, lessons, colours or layout within the style, `config/sources.json` keywords and feeds, `config/people.json`, a one- or two-file bug fix): follow section 4 as written.

**Bigger changes need extra care, but still no approval.** These are: a new page or feature; removing or restructuring something; anything in `js/util.js`, `js/drive.js` or the Drive sync, `js/stall.js` or `assets/stall/`; adding a library or CDN, or changing a pinned version; anything in `scripts/` (the robot); anything that touches how her progress is saved. For these:
- Before you start, tell Ocha in plain words what will change and anything she would lose or notice, e.g. "the Files tab moves into the More menu". Wait for her yes.
- Test in a real browser (section 6), not only `node --check`. Check every page you touched at phone and desktop width, and check that her existing progress still loads.
- Note the commit hash from before your change, so you can revert to it at once if something breaks.
- Push it as one commit (or a few clear ones) so a single revert can undo it.
- After it is live, open the site yourself if you can and click through the changed pages once more.

**Her profile** (`config/ocha-profile.md`) is fine to edit. **The repo is public:** no surname, phone, email, address, passport, visa or ID numbers, and nothing she would not want strangers to read. Personal material (CVs, letters, her writing) belongs in her Drive, read by the app at runtime, never in the repo.

**Never:**
- Edit anything in `data/`. The robot and the scout overwrite it. If something in the radar is wrong, fix the cause (keywords in `config/`, code in `js/radar.js`) or tell Ejak.
- Edit `.github/` or add a second workflow file. It would deploy twice or break publishing.
- Edit `apps-script/Code.gs` without Ejak. The live copy runs in his Google account, and editing the repo copy does nothing until he redeploys it.
- Commit any secret: the Drive web-app URL, the passcode, API keys, tokens, or the Drive folder id.
- Force-push, rewrite history, delete branches you didn't create, or change repo settings, Pages, collaborators or Actions.
- Rename the localStorage key `compass.v1` or change the shape of saved state in a way that loses data. Her progress lives in her browser and in Drive (`99 System/progress.json`). Add new fields with defaults, and never remove or rename existing ones.
- Hand-edit `assets/stall/stall-lite.glb`. It is built outside this repo.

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
10. **Confirm it's live.** Check the latest "Update radar and publish" run in Actions, if you can see it, and wait until it's green (about 3 minutes). Then tell Ocha: "It's live. Close and reopen the tab (or press Ctrl+Shift+R on a laptop), and Settings → About should say v2.x."
11. **If the run is red,** or she says something broke, revert it: `git revert <sha>`, commit as above, push. Tell her it's undone, in one sentence.
12. **Keep Ejak informed (after, not before).** Small changes: the commit message is enough, since he reads `git log --author=Ocha`. Bigger changes (section 3): also open a GitHub issue titled `FYI: <what changed>` with a few plain lines: what Ocha asked for, what changed, which files, the commit hash, and how to revert. This is a heads-up, not a request for approval; don't wait for an answer.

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
- She doesn't need Ejak's permission for changes to the app. Only the "never" list (section 3) needs him: say kindly that this part has to be done by Ejak, and offer to open a GitHub issue asking him.
- If anything goes wrong and you can't fix it in one try, revert it, tell her it's back to how it was, and say Ejak will look.

## 8. Keep this file and the README true
If you change the structure (new file, new page, new config), update the map in section 2 here and the matching part of `README.md` in the same commit.
