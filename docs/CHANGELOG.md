# Cornelieur change log

Every change a Claude pushes to this repo gets an entry here, newest at the top, in the same commit as the change. Ocha's Claude and Ejak's Claude both write here, so either account can see what happened and how to undo it. Robot and scout data commits are not logged.

Live site: https://sambeltempoyak.github.io/cornelieur/

**If something is broken:** find the newest entry that touches that page, then revert its commit (`git revert <sha>`, never reset or force-push). "Revert to" is the commit from just before the change, for comparing; the change's own commit is the one whose message matches the "What changed" summary (`git log --oneline -10`).

## Template (copy this, fill it in, put it at the top under the line)

```
### YYYY-MM-DD · <short title>
- **Who:** Ocha (via Claude) / Reza (via Claude)
- **Asked for:** what Ocha or Ejak wanted, in one line
- **What changed:** plain words; version now vX.Y if visible
- **Files:** list
- **Revert to:** <commit hash from before this change>
- **If it breaks:** what to check first, how to undo, anything that won't heal by itself
- **Needs Ejak:** anything only he can do (redeploy Apps Script, repo settings), or "nothing"
```

---

### 2026-12-03 · My files moves into the Library
- **Who:** Ocha (via Claude)
- **Asked for:** remove the separate documents page, since the Library is now where her documents live.
- **What changed:**
  - "My files" is gone from the menu. Its upload box and the list of filed files are now the Library's "Upload & read" tab.
  - Old links to `#/files` open that tab, and the Read page's link points there.
  - Uploading, the readable copies and Drive filing all work as before.
  - Version v2.5.
- **Files:** `index.html`, `js/app.js`, `js/library.js`, `js/files.js`, `js/read.js`, `CLAUDE.md` (map), `README.md`, `docs/CHANGELOG.md`
- **Revert to:** 91197a6
- **If it breaks:** open Library → Upload & read and drop a small PDF; it should file to Drive. If it doesn't, revert this commit. No saved data changed.
- **Needs Ejak:** nothing.

### 2026-12-03 · Progress: application pack, in-app reading and a to-do list
- **Who:** Ocha (via Claude)
- **Asked for:** pick a PhD from the radar, draft every file it needs in her voice, and show the drafts and what's left to do inside the app.
- **What changed:**
  - Progress cards can show the pieces a specific application needs (e.g. Supervisor, Lay summary, Proposal) instead of the fixed CV / Letter / Form / Sent row, plus "n to do · next: …".
  - Tapping a card shows "Your application pack" (each piece with Draft ready / Needs you / Not started and a Read button) and "What's left to do" with tick boxes.
  - Read opens Claude's draft inside the app (read from her Drive, nothing stored in the repo), with Back and "Open in Drive".
  - New optional fields, all additive: snapshot `required`, `todo`; library document `path`; tracker `required`, `todo`, `todoDone` (her ticks, synced like the rest). Applications without them look exactly as before.
  - Version v2.4.
- **Files:** `js/progress.js`, `css/style.css`, `js/app.js`, `CLAUDE.md` (map), `docs/CHANGELOG.md`
- **Revert to:** de54df0
- **If it breaks:** open Progress and tap an application. If the page or detail fails, revert this commit; her tracker is untouched (the new fields are simply ignored by the old code).
- **Needs Ejak:** nothing

### 2026-12-03 · Drive server v3: fixed address after GitHub sign-in
- **Who:** Reza (via Claude)
- **Asked for:** Ejak got "Maaf, saat ini tidak dapat membuka file" when coming back from GitHub.
- **What changed:** the v3 script no longer guesses its own address (`ScriptApp.getService().getUrl()` can return the head-deployment URL, which doesn't open). It reads a new Script property `WEB_APP_URL` instead. Setup README updated. No app change; nothing live until Ejak redeploys.
- **Files:** `docs/drive-server-v3/Code.gs`, `docs/drive-server-v3/README.md`, `docs/CHANGELOG.md`
- **Revert to:** 5c8eaee
- **If it breaks:** in Apps Script, Manage deployments → pick the previous version; the passcode keeps working.
- **Needs Ejak:** add Script property `WEB_APP_URL` (the /exec URL from Cornelieur Settings), set the GitHub OAuth callback to the same URL, paste the new Code.gs (keep ROOT_ID and PASSCODE), deploy a new version.

### 2026-12-03 · Sign in with GitHub (app side), calmer Files icon, fuller Library
- **Who:** Ocha (via Claude)
- **Asked for:** a safer Drive login than the shared passcode, using GitHub; a Files icon that matches the others; every file of hers mapped in the Library.
- **What changed:**
  - Settings → Google Drive shows "Sign in with GitHub" when the Drive server offers it. A signed-in device keeps its own private session key instead of the passcode, shows "@username", and has Sign out. A new `#/signedin` page receives the session after GitHub.
  - With today's (v2) server the app falls back to the passcode exactly as before.
  - The Files icon is now a line icon like the rest.
  - Library documents show where each file lives, mark private papers 🔒 and dim duplicate scans.
  - New server code and setup steps are in `docs/drive-server-v3/`.
  - Version v2.3.
- **Files:** `js/drive.js`, `js/app.js`, `js/library.js`, `css/style.css`, `index.html`, `docs/drive-server-v3/Code.gs`, `docs/drive-server-v3/README.md`, `CLAUDE.md` (map), `README.md` (3.6), `docs/CHANGELOG.md`
- **Revert to:** b984635
- **If it breaks:** check Settings → Google Drive still connects with the passcode. If it doesn't, revert this commit; her Drive data is untouched. Library data comes from Drive (`04 Library`, written by Claude), not from this repo.
- **Needs Ejak:** install Drive server v3 by following `docs/drive-server-v3/README.md` (about 10 minutes: create a GitHub OAuth App, add `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` to Script properties, paste the code, keep your ROOT_ID and PASSCODE, deploy a new version). Later, set `ALLOW_PASSCODE = false` once every device is signed in with GitHub.

### 2026-12-03 · Ocha's Claude may push anything; shared change log starts
- **Who:** Reza (via Claude)
- **Asked for:** Ejak trusts Ocha's Claude to make any change, with every change logged for both accounts.
- **What changed:** `CLAUDE.md` now pre-approves every change once Ocha says yes, including `data/`, the workflow, `Code.gs`, the stall model and saved-state changes (each with care notes). Only three hard limits remain: no secrets or personal details in this public repo, no force-push or history rewriting, never lose her saved progress. Logging every push here is now required (step 12). README points to this log. No visible app change.
- **Files:** `CLAUDE.md`, `README.md`, `docs/CHANGELOG.md`
- **Revert to:** e75b823
- **If it breaks:** nothing in the app changed. If Ejak wants the old stricter "never" list back, revert this commit.
- **Needs Ejak:** nothing. Optional: "Watch" the repo on GitHub to get a notification for each change.
