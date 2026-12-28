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

### 2026-12-28 · Her progress can no longer be overwritten by another device; Google sign-in switched on (v3.0.1)
- **Who:** Reza (via Claude)
- **Asked for:** Ejak: set up the sign-in after v3.0 went live.
- **What changed:** the live Drive script is now version 5 with `CRX_ALLOWED` filled, on the same address, so new devices see Google's button instead of GitHub's. Devices that were signed in stay signed in. In night mode Google's button no longer sits on a white box. Tapping it opens Google's own window; the browser's built-in account picker could fail without showing anything.
  - **What went wrong, and the repair:** at 01:14 a browser that had never been used signed in and saved its empty progress over hers in Drive. The app's own "paper of the day" had counted as her newest change (in the app since before v3). Her file (20 applications) was put back from Drive's bin at 01:17, an exact copy.
  - **So that it cannot happen again:** things the app works out by itself no longer count as a change of hers (`keep()` in js/util.js). Each device remembers when it was last the same as Drive and looks there before it saves: a new device takes what is in Drive; if two devices both have something new, she is asked, with what each one holds. "Reset" empties only that browser.
- **Files:** js/drive.js, js/util.js, js/read.js, js/progress.js, js/radar.js, js/crx.js, css/style.css, js/app.js, docs/CHANGELOG.md
- **Revert to:** ba77276
- **If it breaks:** the script: Deploy → Manage deployments → ✏ → the version of 4 December → Deploy. The page: git revert of this commit, but do not go back below it for long: older versions can overwrite her progress from a new device. Every earlier progress.json stays in Drive's bin for 30 days.
- **Needs Ejak:** nothing.

### 2026-12-27 · The game's sign-in, updates that come by themselves, and Ocha herself as the coach (v3.0)
- **Who:** Reza (via Claude)
- **Asked for:** Ejak: sign in the way Cornelieur Rx does, so she isn't confused by logging in and out; update the way the game does, so she never installs again; make the coach her own figure from the game, moving the same way, but talking about her real career and studies; look at the whole app again so it stays easy for her.
- **What changed:**
  - **Sign-in:** Google, the same account as in the game, once per device. Where the game is already signed in (same browser), no sign-in at all. A device in use stays signed in. The passcode and connect-link screens are gone. The GitHub button shows only until the Drive script is updated.
  - **Updates:** the app opens from the phone, asks for news by itself, fetches only the files that changed, and opens the newer version at a quiet moment.
  - **The coach:** drawn by the game's own live code, in the clothes and hair she wears there. She sits on Today with one line and "One small step"; on other pages she is the small bubble. New words, facts only from the profile. She no longer fills the screen by herself when the app opens.
  - **Today is calmer:** she is at the top, then the grace and the stall; the long list of cards is folded.
  - **Progress:** newer progress from another device loads without a question when nothing here would be lost.
- **Files:** js/crx.js, js/newer.js, js/ocha/figure.js, scripts/stamp_site.py (new); js/ocha/view3.js (removed); js/ocha/*, js/app.js, js/drive.js, sw.js, css/*, apps-script/Code.gs (version 5), the workflow (one step added after the robot: "Tell phones which files are new"), docs/drive-server.md (was docs/drive-server-v3/), README.md, CLAUDE.md
- **Revert to:** 161bcf0
- **If it breaks:** `compass.v1` keeps its name and shape, so reverting loses nothing. Coach missing: is the game live, and does it still have `src/ui/ocha3d.js` with `openKit`? The rest of the app works without her. Phones stuck on an old version: did the "Tell phones which files are new" step run? Undo with git revert of this commit; phones follow by themselves.
- **Needs Ejak:** the live Drive script: paste `apps-script/Code.gs`, set the script property `CRX_ALLOWED`, deploy a new version (`docs/drive-server.md`). Until then sign-in to Drive stays GitHub. The old `99 System/ocha-coach.glb` in Drive is no longer read.
- **Not tried yet:** the real Google and Drive servers and a real iPhone; everything was tested against stand-ins.

### 2026-12-13 · Little Ocha assistant, as in the draft (v2.21)
- **Who:** Reza (via Claude)
- **Asked for:** Ejak: v2.20 had no wardrobe, no tutorial, and she didn't come out big like the Little Ocha draft. Follow the draft.
- **What changed:** v2.20's small coach is replaced by the Little Ocha draft 4 assistant, now on the Meshy model of Ocha. A small bubble with her face; a greeting and hug when the app opens; tap and she comes out big on a stage with a menu around her head: Tutorial (this page, step by step with a spotlight, or the full tour), Greeting, Wardrobe (white dress, tank top, gym set; long hair or soft waves; saved), Dance, Joke. Version v2.21.
- **Files:** js/ocha/ (assistant.js, coach.js, lines.js, view3.js; new), css/ocha.css (new), index.html, js/app.js, css/style.css (v2.20 coach styles removed), js/coach.js (removed), CLAUDE.md, docs/CHANGELOG.md
- **Revert to:** ae11552
- **If it breaks:** she only appears once the Drive model loads (99 System/ocha-coach.glb, cached as cornelieur-coach-v1). Settings in localStorage cornelieur.littleOcha (compass.v1 untouched). Undo with git revert of this commit.
- **Needs Ejak:** nothing. Ocha still hasn't been told: introduce her gently.

### 2026-12-13 · Ocha the coach replaces "You, in 3D" (v2.20)
- **Who:** Reza (via Claude)
- **Asked for:** Ejak wanted her as a coach, like the Little Ocha assistant idea, not a card; and the look of the ray-traced render (with shadows)
- **What changed:** the Today card is gone. A small 3D Ocha now sits in a bubble at the side of every page. She greets once per visit, offers a short tour the first time, and a tap opens Hello / Dance / Joke / Tour. Drag her up or down, or to the other side. The model's textures now carry the light and shadows of a Cycles render and are drawn unlit, so the app matches the render. She hides behind the sign-in screen and the reader, and pauses when the tab is hidden. Version v2.20.
- **Files:** js/coach.js (new), js/me3d.js (removed), js/app.js, css/style.css, CLAUDE.md, docs/CHANGELOG.md
- **Revert to:** 3a235fe
- **If it breaks:** the model is read from Drive `99 System/ocha-coach.glb` and cached as `cornelieur-coach-v1`; with no Drive she simply doesn't appear. Settings are in localStorage `cornelieur.coach` (compass.v1 untouched). Undo with `git revert` of this commit. The old `99 System/ocha-lite.glb` can stay or be deleted.
- **Needs Ejak:** nothing. Ocha hasn't been asked about this yet: introduce her gently.

### 2026-12-13 · "You, in 3D" on Today (v2.19)
- **Who:** Reza (via Claude)
- **Asked for:** Ejak: put the phone-size 3D model of Ocha (made in Pawon's wardrobe workshop: Meshy model, baked face, face rig, ray-traced texture, about 30k triangles) into Cornelieur now; the full dress-up game comes later.
- **What changed:** a new card under the stall on Today shows her in 3D (white dress, long hair, sandals): she idles, blinks by herself and smiles when tapped. The model is personal (her face), so it is **not in this repo**: it is read once from her Drive (`99 System/ocha-lite.glb`, through the Drive server) and kept in the browser cache. Without Drive the card stays hidden. Version v2.19.
- **Files:** js/me3d.js (new), js/app.js (card + lazy import + version)
- **Revert to:** 35b8c6b
- **If it breaks:** the card hides itself if the file can't be read. To remove it, revert this commit. To update the model, replace `99 System/ocha-lite.glb` in Drive and change `CACHE` in js/me3d.js (e.g. `cornelieur-me-v2`) so phones fetch the new one.
- **Needs Ejak:** nothing. Tell Ocha about the card in plain words, since she hasn't asked for it (CLAUDE.md: one feature at a time).

### 2026-12-06 · Graces that land: the notification is the message itself (v2.18)
- **Who:** Reza (via Claude)
- **Asked for:** Ejak: review the grace notifications. They must comfort and affirm her, never stress her. She mostly reads only the few words on the lock screen, and a "Good morning" every day will teach her to skip them. Rotate the kinds (a Bible verse, reaffirming, motivating, soothing words…), since the first line decides whether it works. And anything else he'd missed.
- **What changed:**
  - **Notification:** the bold title is now the message itself (`push.title`, ≤32 characters), with no more "Good morning/Good night, Ocha". The body (`push.body`) is the verse, quote or saying with its source, or one more warm sentence. It replaces her line followed by a bare verse reference, which made the app's words look like Scripture.
  - **Voices:** each item has a `voice` (verse, writer, saint, saying, affirm, soothe, encourage, blessing, smile) that rotates. The job search, visas, money, the gym, weight and romance never go on the lock screen.
  - **Today:** the card leads with the same headline as the notification.
  - **Times and delivery:** day-off mornings (Tue/Thu) now go out about 09:30–10:00 instead of 08:00. Graces arrive without a sound, and a new one replaces the last instead of piling up (Android and desktop for sure; on iPhone the service worker closes old ones as a best effort).
  - **Bug fixes:** a night run that fires after midnight now sends that night's item (it used to send tomorrow's, which then came again the next night). A night grace expires after 3 h, so it never turns up in the morning.
  - **Writing rules:** new house style `docs/grace-guide.md`; the scout's step G now just points to it. New checker `scripts/check_grace.py`, logged by the grace job.
  - **Queue:** 6–17 Dec re-queued with push text. Two misquotes fixed: Montgomery's "tomorrow is a new day with no mistakes in it yet", Alcott's "I'm not afraid of storms".
  - Settings text updated. Version v2.18.
- **Files:** `scripts/send_grace.py`, `scripts/check_grace.py` (new), `.github/workflows/Update radar and publish.yml`, `sw.js`, `js/grace.js`, `css/style.css`, `js/app.js`, `data/daily-grace.json`, `docs/grace-guide.md` (new), `docs/weekly-scout-prompt.md`, `README.md` (6d), `CLAUDE.md`
- **Revert to:** c839ce0
- **If it breaks:**
  - **A grace doesn't arrive:** read the `grace` job log. "Day off, the late-morning run sends" and "not a day off; the 08:00 run sent it" are normal, as are "Waiting Ns" and "the other cron sends".
  - **It comes with a sound:** her iPhone ignored `silent`; nothing to fix. To bring the sound back on purpose, set `DEFAULT_SILENT = False` in `send_grace.py`.
  - **Titles look like "For your morning":** an item has no `push`, so the robot made the title from `line`.
  - **To undo everything:** `git revert` this commit. The data keeps working with the old code, because the extra fields are simply ignored.
- **Needs Ejak:** the scout task lives in his other account. Before Thursday 10 Dec, replace its step G and the REPORT's "Daily grace" line with the ones in `docs/weekly-scout-prompt.md`. Otherwise new items come without `push` and fall back to titles made from `line`.

### 2026-12-06 · Graces: fewer common sayings, more writers
- **Who:** Reza (via Claude)
- **Asked for:** Ejak: not too many common sayings (about once a week); add popular quotes from well-known writers such as Shakespeare.
- **What changed:** seeded quotes now: Montgomery, Austen, three Shakespeare, Alcott; sayings cut to one a week (Sundanese, 12 and 16 Dec). Rhythm note in `data/daily-grace.json`, scout doc, README. No app change.
- **Files:** `data/daily-grace.json`, `docs/weekly-scout-prompt.md`, `README.md`
- **Revert to:** 42a4115
- **If it breaks:** nothing structural changed.
- **Needs Ejak:** nothing.

### 2026-12-06 · Night grace time varies; more Sundanese (and Flores) sayings
- **Who:** Reza (via Claude)
- **Asked for:** Ejak: she sometimes gets home later, or is still on the train at 23:00; vary the night time. She is Sundanese, so give Sundanese sayings more weight, and once in a while a saying from Flores (her late father's home).
- **What changed:** night grace runs wait a random 0–45 min, so it lands between about 23:00 and 23:45. Seeded quotes: four Sundanese sayings and one Manggarai (Flores) saying swapped in; rhythm notes in `data/daily-grace.json`; scout doc weighting. No app change.
- **Files:** `.github/workflows/Update radar and publish.yml`, `data/daily-grace.json`, `docs/weekly-scout-prompt.md`, `README.md`
- **Revert to:** 029d65a
- **If it breaks:** a night run now takes up to ~45 minutes; that is expected. If the job is red, check the `case` line in the grace step.
- **Needs Ejak:** nothing.

### 2026-12-06 · Grace twice a day: morning and night, shaped to her week (v2.17)
- **Who:** Reza (via Claude)
- **Asked for:** Ejak wanted two graces a day: a morning one (~08:00, embrace the day, affirm her search for work and love) and a night one (~23:00, after her shift: thanks for today's work, comfort, rest). Days off Tue/Thu ("you deserve rest, treat yourself"), Sunday morning invites her to Mass, the gym twice a week. Quotes from popular culture with who said it, or which culture a saying comes from.
- **What changed:** each date now has a `morning` and a `night` item (`slot`, `kind`), plus a "rhythm" block in the data. Today shows this morning's until 17:00 and tonight's after (with a small link to swap); the night card is a cool blue. Learn's "Little graces" lists ☀️/🌙 rows. Quotes show by · origin · source and an optional translation. Settings text and the bell link say morning and night. The workflow has four grace crons (winter and summer for each slot; the script picks the one that matches London time) and the manual test is now a choice: morning / night. Graces rewritten from 7 Dec to fit her week; 6–17 Dec seeded (24 items, 13 quotes). Version v2.17.
- **Files:** `data/daily-grace.json`, `js/grace.js`, `js/app.js`, `css/style.css`, `scripts/send_grace.py`, `.github/workflows/Update radar and publish.yml`, `docs/weekly-scout-prompt.md`, `README.md` (6d), `CLAUDE.md`
- **Revert to:** 85a166d
- **If it breaks:** the radar must still run at 06:17 UTC and on pushes (check the `update-and-deploy` `if:`). A grace run that says "the other cron sends" is normal (twice a day). The old `grace_only` test switch is gone; use grace = morning/night.
- **Needs Ejak:** nothing.

### 2026-12-06 · Ocha's iPhone added to the morning grace
- **Who:** Reza (via Claude)
- **Asked for:** Ejak passed on the sealed "Copy code for Ejak" code from Ocha's iPhone.
- **What changed:** her sealed subscription added to `config/push-subscriptions.json` (checked: it opens with the robot's key; Apple push). No app change.
- **Files:** `config/push-subscriptions.json`
- **Revert to:** 250a817
- **If it breaks:** nothing in the app can break; if pushes fail, the `grace` job log says why (410 = she turned it off).
- **Needs Ejak:** the `VAPID_PRIVATE_KEY` secret, if not added yet.

### 2026-12-06 · A little grace each morning: Today card, Learn archive, phone notification (v2.16)
- **Who:** Reza (via Claude)
- **Asked for:** Ejak wanted a daily line of encouragement for Ocha (like his own daily verse in Pawon, but Catholic Bible verses and uplifting words, no philosophy): shown on Today, archived in a small Learn card, refreshed weekly by the scout, and sent to her phone each morning. Not work nudges.
- **What changed:** Today has a small card at the top, "🌸 A little grace for today": one encouraging line, a few warm words behind "Read a little more", and a short verse (NABRE). Learn has a folded "Little graces" card with past days. Settings has "🌸 Morning grace" to turn the notification on or off, and Today offers a quiet "🔔 Get this on your phone each morning" link while it's off. The service worker now shows notifications and opens Today when one is tapped. A new workflow job, "grace", runs on its own schedule (~07:47 UTC) and sends today's line. 13 days are seeded (6-18 Dec); the scout adds more weekly. Version v2.16.
- **Files:** `js/grace.js` (new), `scripts/send_grace.py` (new), `data/daily-grace.json` (new, scout-maintained), `config/push-subscriptions.json` (new, empty), `js/app.js`, `js/learn.js`, `sw.js`, `css/style.css`, `.github/workflows/Update radar and publish.yml` (second cron + `grace` job + "grace only" manual input; the old job is unchanged except it skips the grace schedule), `docs/weekly-scout-prompt.md` (steps G, H), `README.md` (6d), `CLAUDE.md` (map)
- **Revert to:** 12a39a4
- **If it breaks:** if Today misbehaves, the card lives in `#graceToday` (remove the `mountTodayGrace` call in `js/app.js`). If the workflow goes red, check the `if:` lines first (the radar job must still run on the 06:17 schedule and on pushes). Reverting is safe: phones that subscribed just stop getting pushes. `sw.js` only gained two listeners, so `CACHE_VERSION` stays v1.
- **Needs Ejak:** add the repo secret `VAPID_PRIVATE_KEY` (value given in chat, never in the repo). Until then the job prints "secret not set" and sends nothing.

### 2026-12-05 · Installable app: works offline, opens full screen (v2.15)
- **Who:** Reza (via Claude)
- **Asked for:** Ejak wanted Cornelieur to be a full PWA while staying on GitHub Pages (no move to Cloudflare), as the first step towards phone notifications.
- **What changed:** Cornelieur can now be installed: a web app manifest (name, colours, home-screen icons from the stall logo) and a service worker. The service worker keeps a copy of every app file she opens, so pages she has visited open without internet. Online it always fetches the newest files first (network first, 4 s timeout), so updates still arrive on the next open; pinned libraries and fonts from jsDelivr / Google Fonts are kept once (their URLs carry versions). The Drive server, Europe PMC, OpenAlex, GitHub and POST requests are not touched. Settings has a new small card, "Use it like an app", with an Install button (Chrome/Edge/Android) or the iPhone steps (Safari → Share → Add to Home Screen). Version v2.15.
- **Files:** `manifest.webmanifest` (new), `sw.js` (new), `assets/logo/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (new), `index.html` (manifest + iOS meta tags), `js/app.js` (registers the service worker, Settings card, version), `CLAUDE.md` and `README.md` (map)
- **Revert to:** 9a099ca
- **If it breaks:** if pages look stuck on an old version, check `sw.js` first. To undo, revert this commit **and** keep a tiny `sw.js` that unregisters itself (`self.addEventListener('install',()=>self.skipWaiting()); self.addEventListener('activate',e=>e.waitUntil(self.registration.unregister()));`), because a phone that already installed the worker keeps it until a new `sw.js` replaces it. Deleting `sw.js` alone is not enough.
- **Needs Ejak:** nothing to deploy. On an iPhone the installed app has its own storage, separate from Safari: she signs in once inside the app (the GitHub hand-over with a pair code, server v4) and her progress comes back from Drive. If the live Drive script is older than v4, sign-in inside the installed app can't finish; she can keep using Safari until it's updated.

### 2026-12-05 · Who made v2.12: Ejak, not Ocha
- **Who:** Reza (via Claude)
- **Asked for:** Ejak said the v2.12 change (commit 07ddd05, authored "Ocha (via Claude)") was his own edit, made in her Claude on her laptop.
- **What changed:** the v2.12 entry now names Ejak. CLAUDE.md section 1 notes that an "Ocha (via Claude)" commit can be Ejak on her laptop, and that she is still finding her way around the app, so explain features gently and one at a time. Git history is left as it is (no rewriting). No visible app change.
- **Files:** `docs/CHANGELOG.md`, `CLAUDE.md`
- **Revert to:** 4ce5ce4
- **If it breaks:** nothing in the app changed.
- **Needs Ejak:** nothing.

### 2026-12-04 · Learn: health economics track from her UCL modules (v2.14)
- **Who:** Reza (via Claude)
- **Asked for:** Ejak asked for a health economics track in Learn, closer to her specialty, with a curriculum based on her UCL MSc.
- **What changed:** Three new units, 13 lessons, placed right after "Thinking in data" so they come up early on Today's "next lesson":
  - ⚖️ **Health economics: the essentials** (from Pharmacoeconomics, GBSH0024): four kinds of evaluation; counting costs (NHS & PSS perspective, unit costs); QALYs and EQ-5D (incl. NICE adopting the UK EQ-5D-5L value set, Aug 2026); ICERs, the cost-effectiveness plane, NMB and the £25,000–£35,000 threshold (from April 2026); discounting at 3.5% (1.5% in special cases).
  - 🧮 **Building HE models**: decision trees, a 3-state Markov cohort trace, sensitivity analysis and PSA/CEAC, evidence synthesis (PICO, PRISMA, NMA, MAIC, CHEERS 2022; links to the UCL Research Project and her published review).
  - 🗝️ **Market access & pricing in the UK** (from Policy & Managerial Practices GBSH0023 and Commercialisation GBSH0026): MHRA → NICE/SMC → managed access; VPAG (14.5% in 2026), patient access schemes, value-based price, EU joint clinical assessments; budget impact (£20m test); HEOR roles, tools and an interview modelling task.
  - 8 small R exercises (cost totals, QALYs, ICER/NMB, discounting, decision tree, Markov trace, PSA share cost-effective, value-based price, budget impact). Learn heading and intro updated; a second "Keep going" row of health-economics links (NICE manual, YHEC glossary, ISPOR good practices, DARTH, Cochrane Handbook, CHEERS). Version v2.14.
- **Files:** `js/lessons-heor.js` (new), `js/lessons.js`, `js/learn.js`, `js/app.js`, `CLAUDE.md`, `README.md`, `docs/CHANGELOG.md`
- **Revert to:** cdf67e3
- **If it breaks:** new lesson ids u8l1–u10l4 only add to saved progress; existing lessons keep their ids, so reverting loses nothing but progress on the new lessons. Tested in headless Chromium at 390 px and desktop: Learn path and a new lesson render, no new console errors. The R checks were worked by hand (no R in the test box): if one says "not quite" on a correct answer, loosen that step's `check` in `js/lessons-heor.js`. UK facts (threshold, EQ-5D-5L, VPAG rate) were checked on 4 Dec 2026; refresh the "learn" cards yearly.
- **Needs Ejak:** nothing. (The v3 scout prompt with the private email step F is now in the Thursday scheduled task.)

### 2026-12-04 · Matched to her strongest lane; gentler counts and words (v2.13)
- **Who:** Reza (via Claude)
- **Asked for:** Ejak asked to apply a review of the app: match the radar to her specialty (health economics, market access) and make the app kinder under uncertainty; update the weekly scout.
- **What changed:**
  - **Honest fit labels.** Every advert now shows 🌱 Good bet / 🪜 Reach / 🎯 Long shot, from her strongest lane against hands-on lab demands. "Strong match" is gone; "🌟 Start here" only goes to good bets. Score: +12–20 for her strongest lane, +6 for a link to her published review, −6 per lab demand (max −24). Good bets lead Today, the digest and the auto-draft picker. The radar's top-3 heading says honestly when there are no good bets yet. The scout's `fit` field overrides the app's guess. Older cached advert reads are redone once (`AN_VERSION` 2).
  - Fixed: a job whose title mentions "PhD" no longer shows a 🎓 PhD chip.
  - **Searches, templates, routes.** One-tap presets now start with health economics, HEOR, market access, HTA, RWE, systematic review, consulting, pricing. The supervisor email names her real MSc (Biotech and Pharmaceutical Management, UCL); the cover-letter example no longer invents an HPLC method; the PhD route no longer says "lab techniques at the top".
  - **Profile words.** One-time additive top-up of strongest-lane keywords; paper-of-the-day interests move to health economics and topical drug delivery, only if she never edited them.
  - **Gentler counts.** The day streak (which fell to 0 after one missed day) is replaced by "days you showed up this month"; XP is not shown on Today. New "💌 things you sent". Sending an application (+20), an interview (+20), an offer (+30), a follow-up (+10), and a "not this time" (+5) now earn XP, so those days count as showing up.
  - **Progress.** "Likely ghosted" → "No reply yet: fine to let go" (neutral colour); "Gone quiet" → "Quiet for a while"; the waiting-room clock and the reply-rate % are gone; the top figure is "Things you sent". "Call it ghosted" → "Let it go". After "Not this time", a gentle screen offers a "what to reuse" note (saved to her timeline) and a link to the radar.
  - **Very lieur** now shows only the stall and its one pot, then "That's all for today".
  - **Honest copy.** Settings and the sidebar no longer say data never leaves the browser (it syncs to Drive); the Drive card says the folder sits in Ejak's Google Drive and offers to move it.
  - **Robot and scout.** Removed the three jobs.ac.uk feeds (always 404). More strongest-lane relevance words. `config/ocha-profile.md` gains fit rules, a list of HEOR / market-access sponsor employers, and the visa-salary check. `docs/weekly-scout-prompt.md` v3: strongest lane first (at least half the items, at least 5 jobs), every employer on the list checked, `fit` / `fit_why` / `salary` / `visa_pay` fields, good bets first. Version v2.13.
- **Files:** `js/analyze.js`, `js/radar.js`, `js/app.js`, `js/util.js`, `js/progress.js`, `js/autodraft.js`, `css/style.css`, `config/sources.json`, `config/ocha-profile.md`, `docs/weekly-scout-prompt.md`, `README.md`, `docs/CHANGELOG.md`
- **Revert to:** 07ddd05
- **If it breaks:** tested in headless Chrome at 390 px, light and night, with a stand-in tracker: radar ranks and labels, Progress figures, the after-a-no screen, Very lieur and the new counts all work with no console errors (only blocked CDN/Drive calls in the test box). Saved state only gains `kwTopUp202612b` and XP; reverting is safe. The `streak` field is still saved, just not shown.
- **Needs Ejak:** paste the v3 scout prompt (section 2 of `docs/weekly-scout-prompt.md`) into the Thursday scheduled task in the other Claude account before Thu 10 Dec 12:00, then add the private email step F back at the end, picking a good bet.

### 2026-12-04 · Library key work spotlight; Progress status editing, "Not this time", change log; tidier Library list
- **Who:** Ejak, working in Ocha's Claude on her laptop (the commit says "Ocha (via Claude)"; corrected 5 Dec 2026)
- **Asked for:** Ejak wanted her published paper and MSc dissertation highlighted in the Library; a gentler word than "rejected"; a way to correct any application's status in the app; every in-app change recorded so Claude sees it next visit; a tidier document list in the Library.
- **What changed:**
  - "Declined" now reads "Not this time" everywhere in Progress (the saved value is still `rejected`).
  - Each application's sheet has **Change the status** (stage + result + Save). It adds a timeline note and sets `statusByMe`; Claude's snapshots no longer override stage/result once she has set it herself.
  - New saved field `changeLog` (last 300 of her edits: status changes, the submitted/reply/interview buttons, ticked to-dos, tracker stage changes and removals). Shown under Overall progress as "Your changes"; synced to Drive with the rest of her state.
  - Library: a "⭐ Your key work" spotlight at the top of Overview and Documents, read from the index's new `featured` list (her Pharmaceuticals 2025 paper and MSc dissertation), with a ⭐ chip on those entries.
  - Library → Documents: groups ordered newest first, only the first three open, older versions of the same kind folded under "N older versions"; Text and Backup buttons; lessons shown; search also matches organisation, role and keywords. Version v2.12.
- **Files:** `js/progress.js`, `js/library.js`, `js/radar.js`, `js/util.js`, `css/style.css`, `js/app.js`, `docs/CHANGELOG.md`
- **Revert to:** 5f90b8f
- **If it breaks:** tested in headless Chrome at 390 px and desktop with a stand-in Drive (17 applications merged, a status change saved and kept after a re-merge, log shown, 175 Library groups render). New fields are additive with defaults; reverting leaves `changeLog`/`statusByMe` in her state, harmless.
- **Needs Ejak:** nothing.

### 2026-12-04 · Auto-draft with my Claude (one click, then paste back)
- **Who:** Reza (via Claude)
- **Asked for:** a one-click auto-draft in Progress that opens Ocha's Claude with a ready prompt, and brings Claude's drafts back into Progress (route B).
- **What changed:**
  - New "✨ Draft with my Claude" button on every radar advert, and "✨ Auto-draft an application" + "Paste a pack" on Progress → Ongoing (picker shows the 4 highest-rated adverts she hasn't started).
  - The prompt = `docs/auto-draft-rules.md` + the advert + her voice, experience facts and story headings (fetched from Drive at runtime). It opens `claude.ai/new?q=…` already typed in, and is also copied.
  - Claude replies with a "CORNELIEUR PACK v1" block. "Paste pack" saves the files to Drive `04 Library/3 Documents/Applications/`, writes a new library-index snapshot, and fills the tracker entry (pack, to-do list, timeline). While waiting, the card says "Next: send the prompt in Claude, then paste its pack here".
  - New tracker field `autodraft` (`waiting`/`done`); additive, old entries unaffected. Version v2.10.
- **Files:** `js/autodraft.js` (new), `docs/auto-draft-rules.md` (new), `js/progress.js`, `js/radar.js`, `css/style.css`, `js/app.js`, `CLAUDE.md` (map), `README.md` (6a), `docs/CHANGELOG.md`
- **Revert to:** 91ee209
- **If it breaks:** tested in headless Chrome with a mock Drive (prompt ~11,900 chars; pack filed; drafts open in the reader; bad paste gives a clear message). If claude.ai stops accepting `?q=`, the prompt is still on her clipboard: paste it. If Paste pack fails, her paste stays in the box; nothing is half-saved in the tracker until all files are in Drive. Undo with `git revert` of this commit; files already filed in Drive stay and are harmless.
- **Needs Ejak:** nothing.

### 2026-12-04 · Installed app: sign-in hands over from the browser
- **Who:** Reza (via Claude)
- **Asked for:** in the installed web app, "Sign in with GitHub" finished in the browser and the browser version got signed in, while the app stayed on the sign-in screen.
- **What changed:** when Cornelieur runs as an installed app, the GitHub button opens the browser with a one-time pair code and shows "Almost there · Waiting for GitHub…". When she finishes in the browser, the server keeps the session for 10 minutes under that code (not signing the browser in) and the app collects it once (`claim`). If the phone closes the app meanwhile, it resumes waiting on reopen. Normal browser tabs sign in exactly as before. Drive server version 4 (`docs/drive-server-v3/Code.gs`). App v2.9.
- **Files:** `js/app.js`, `js/drive.js`, `css/style.css`, `docs/drive-server-v3/Code.gs`, `docs/drive-server-v3/README.md`, `README.md`, `docs/CHANGELOG.md`
- **Revert to:** 9842cd5
- **If it breaks:** with the old server (v3) the app behaves as before (no hand-over). To undo the app part, revert this commit; to undo the server, pick the previous version in Manage deployments.
- **Needs Ejak:** paste the new `docs/drive-server-v3/Code.gs` into Apps Script (keep ROOT_ID, PASSCODE, ALLOW_PASSCODE = false), deploy a new version.

### 2026-12-04 · Start-up GitHub sign-in switched on
- **Who:** Reza (via Claude)
- **Asked for:** Ejak switched the passcode off and asked to publish the script address so every device opens on "Sign in with GitHub".
- **What changed:** `config/drive.json` now holds the Drive script's `/exec` URL. Checked first: the live server answers `hello` with GitHub sign-in only (passcode off). Devices that used the passcode will see the sign-in screen once.
- **Files:** `config/drive.json`, `docs/CHANGELOG.md`
- **Revert to:** 13f8283
- **If it breaks:** empty the `url` in `config/drive.json` to go back to Settings-only sign-in. If the passcode is ever switched back on, empty it first.
- **Needs Ejak:** nothing.

### 2026-12-04 · Sign in with GitHub at start-up; Drive loads by itself
- **Who:** Reza (via Claude)
- **Asked for:** Ejak wanted GitHub sign-in on opening the app, with Drive loading automatically, instead of connecting in Settings.
- **What changed:** a calm start-up screen ("Sign in with GitHub", "Not now") appears when the device isn't signed in with GitHub and `config/drive.json` has the script URL. After GitHub, the app lands on Today and Drive sync starts. If the server later rejects the device (session expired, signed out, or passcode switched off), the screen returns. New `config/drive.json` (URL empty for now, so nothing changes until Ejak fills it). CLAUDE.md hard limit 1 now allows that one URL, only after the passcode is off. Version v2.8.
- **Files:** `js/app.js`, `js/drive.js`, `css/style.css`, `config/drive.json`, `CLAUDE.md`, `README.md`, `docs/CHANGELOG.md`
- **Revert to:** 595e028
- **If it breaks:** empty the `url` in `config/drive.json` and the app goes back to Settings-only sign-in; or revert this commit. Her Drive data and progress are untouched either way.
- **Needs Ejak:** (1) live script: `ALLOW_PASSCODE = false`, deploy a new version; (2) put the `/exec` URL (same as `WEB_APP_URL`) into `config/drive.json`.

### 2026-12-03 · Progress opens on a calm "Ongoing" index
- **Who:** Ocha (via Claude)
- **Asked for:** the full Progress page felt overwhelming; open on just the applications in progress, with the overall picture one tap away.
- **What changed:**
  - Progress now has two tabs: **Ongoing** (default, `#/progress`) and **Overall progress** (`#/progress/all`, the previous page, unchanged).
  - Ongoing shows one index card per live application: title, organisation, deadline with days left, which files are ready (e.g. "5 of 8"), a soft progress bar, and an encouraging line ("Come on, you can do it: 9 steps left. Next: …"). Tapping opens the same detail with files and to-do list.
  - Finished, ghosted, closed and past-deadline applications only appear under Overall progress.
  - Version v2.7.
- **Files:** `js/progress.js`, `js/app.js`, `css/style.css`, `docs/CHANGELOG.md`
- **Revert to:** f1c5c03
- **If it breaks:** open Progress; if the Ongoing tab is blank or errors, revert this commit. Nothing about saved progress changed.
- **Needs Ejak:** nothing

### 2026-12-03 · Her profile corrected; the robot looks wider and smarter
- **Who:** Ocha (via Claude)
- **Asked for:** fix anything wrong about her profile, and improve the robot so it finds better, more suitable opportunities.
- **What changed:**
  - `config/ocha-profile.md`: her MSc is Biotech and Pharmaceutical Management (UCL, Distinction), not "Biotechnology and Pharmaceutics". Added her BSc, her 2025 published review, a second direction (health economics, HTA, market access, health policy), matching job types, health-economics centres to search, and rules for writing about her (never claim lab training she doesn't have).
  - `docs/weekly-scout-prompt.md`: the scout's "angle" lines must use only profile facts; it now also searches health economics / market access PhDs and jobs (about a third of picks when open ones exist).
  - `data/agent-radar.json`: 8 "angle" lines and 3 "why" lines that said her MSc trained her in formulation/nanoparticles were rewritten honestly. **The scout rewrites this file on Thursday** (now with the corrected prompt).
  - Robot (`scripts/update_radar.py`, `config/sources.json`): new field words (health economics, HTA, market access, outcomes research, topical/transdermal, nanocarrier…); `protect_titles` so health-economics posts survive the exclude list; discovery pages now pick the most relevant 25 feeds by name (Bath used to give the first 25 alphabetically: Advancement Office, Chaplaincy…); PhD type only when the title says PhD/studentship ("PhD required" in a research-associate advert was being shown as a PhD); 3 jobs.ac.uk subject feeds and York + Reading discovery added.
  - App: the in-app field words get a one-time, additive top-up with the new words (nothing she typed is removed; flag `profile.kwTopUp202612`); two radar texts no longer describe her as "MSc biotech". Version v2.6.
- **Files:** `config/ocha-profile.md`, `docs/weekly-scout-prompt.md`, `data/agent-radar.json`, `config/sources.json`, `scripts/update_radar.py`, `js/util.js`, `js/radar.js`, `js/app.js`, `docs/CHANGELOG.md`
- **Revert to:** 549ba53
- **If it breaks:** the new jobs.ac.uk, York and Reading sources are unverified from Claude's sandbox; if they fail they only show as errors in `data/opportunities.json` → `report` (other feeds carry on). If the radar fills with noise, remove "skin" or "topical" from `relevance`. If the robot run is red, revert this commit.
- **Needs Ejak:** nothing (the scheduled scout picks up the new prompt text automatically if it reads the file; if its stored prompt is a copy, paste the updated block from section 2).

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
