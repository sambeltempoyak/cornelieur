# Cornelieur: maintenance guide

Cornelieur is a free personal web app for Ocha: find a funded UK PhD or a visa-sponsoring job (**Opportunity radar**), learn health economics, R, Python and statistics (**Learn**), read papers comfortably (**Read**), and keep every document organised (**My files**).
Live site: https://sambeltempoyak.github.io/cornelieur/ · Repo: https://github.com/sambeltempoyak/cornelieur (public)

This guide is written for Ejak, who maintains it. You do not need to code.
Any Claude editing this repo: read `CLAUDE.md` first.
What changed lately, and how to undo it: [`docs/CHANGELOG.md`](docs/CHANGELOG.md). Ocha's Claude may push anything straight live (see `CLAUDE.md` section 3); the log is how you keep up.

---

## 1. How the four pieces fit together

| Piece | What it does | Where it lives | Who runs it |
|---|---|---|---|
| **The website** | The app itself (pages, lessons, reader). Everything runs in Ocha's browser. | This GitHub repo, published by GitHub Pages | GitHub, automatically |
| **The robot** | Every morning collects PhD/job adverts from public feeds, every Monday refreshes the Home Office sponsor list. Saves them in `data/`. | `.github/workflows/…yml` + `scripts/` | GitHub Actions (free) |
| **The Drive server** | Saves Ocha's uploads, the Markdown copies, advert summaries and her progress in **one Google Drive folder**. | `apps-script/Code.gs`, running in your Google account | Google Apps Script (free) |
| **The weekly scout** (optional) | A Claude scheduled task that searches the web more cleverly and writes hand-picked items to `data/agent-radar.json`. | `docs/weekly-scout-prompt.md` | Your Claude account |

Ocha's login: her Google account, the same as in the game Cornelieur Rx, once per device (see 3.4). Her progress, flags and tracker live in the browser and are copied to Drive.

### What is in the repo
```
index.html            the page shell (menu, title)
manifest.webmanifest  makes it installable (name, colours, icons in assets/logo/icon-*.png)
sw.js                 service worker: the app opens from the phone, also offline, and fetches only the files that changed (see 3.6)
css/style.css         colours (macaron palette, gradients, night mode) and layout
js/                   the app: app.js (pages, settings), radar.js (adverts), analyze.js (reads an advert),
                      files.js + classify.js + pdf2md.js (My files), reader.js + md.js (phone reader), drive.js (Drive client),
                      learn.js + lessons.js + lessons-heor.js + coderunner.js (Learn), read.js (Read), jokes.js,
                      crx.js (sign-in and figure from the game), newer.js (new versions), ocha/ (Ocha the coach, see 3.7),
                      grace.js (the "little grace": Today card, Learn archive, notification sign-up),
                      stall.js (the flower stall on Today: 3D with three.js, or the flat painting)
assets/stall/         her watercolour stall: stall-lite.glb (low-poly 3D, ~7k triangles, 250 KB; pots and flowers on the front only),
                      stall-poster.webp (the same view as a picture, shown first and on slow phones), stall-pots.webp (pot thumbnails)
assets/logo/          the stall logo cut from her painting (sidebar, favicon, phone home-screen icon)
config/sources.json   the feeds the robot reads and its relevance keywords
config/ocha-profile.md  her situation, for the weekly scout
config/push-subscriptions.json  phones that get the graces (sealed: only the robot can open them)
data/daily-grace.json two graces a day: what her lock screen shows (push) + the Today card (written weekly by the scout)
data/                 written by the robot / scout (do not upload over it, see 4)
scripts/              the robot's Python code; send_grace.py sends the graces, check_grace.py checks the queue;
                      stamp_site.py fingerprints the files when the site is published
apps-script/Code.gs   the Drive server code (paste into Google Apps Script)
docs/                 weekly scout prompt; grace-guide.md = how the graces are written; CHANGELOG.md = every Claude change, newest first, with how to undo it
```

---

## 2. The Drive folder (what gets filed where)

The root is your folder "Cornelieur server" (the folder id is in the Apps Script file). Ocha never has to organise anything: the app decides.

```
(root)
├── 00 Inbox/                         (unused spare)
├── 01 Opportunities/
│   └── Analysis cache/               one .md summary per advert she opened; AUTO-DELETED when the advert leaves the feed
│                                     or its deadline has passed (checked once a day when she opens the radar)
├── 02 My documents/
│   ├── CV & application letters/
│   ├── Transcripts & certificates/   transcripts/TOR, degree certificates, IELTS…
│   ├── Drafts & proposals/
│   ├── References & letters/
│   └── Other/
├── 03 Papers/
│   └── <topic>/                      e.g. "Drug delivery & formulation", "Antimicrobial & microbiology", "General"
├── 04 Library/                       written by Claude, read by the Library and Progress pages:
│   ├── library-index <stamp>.json    catalogue of her documents (newest file wins)
│   ├── 1 Voice/  2 Experience/       her writing-voice profile, experience ledger, story bank
│   ├── 3 Documents/                  application material, one folder per application
│   └── 4 Progress/                   progress <stamp>.json: applications + events (CV made, submitted, reply…)
└── 99 System/
    ├── files-index.json              the list of everything filed (what the My files tab shows)
    └── progress.json                 her progress, so phone and laptop agree
```
Each uploaded file is saved as `YYYY-MM-DD name.ext` plus a readable `YYYY-MM-DD name.md` next to it. The app guesses the category from the file name and its text; Ocha can fix it with ⋯ → Move.
PDFs that are only pictures (scans) cannot be read: the app says so. Files over 12 MB keep only the Markdown copy.

---

## 3. One-time setup (already done unless marked)

### 3.1 Website on GitHub Pages ✅
Settings → Pages → Source: **GitHub Actions**. Every upload to `main` republishes the site in about 3 minutes.

### 3.2 The robot ✅
The workflow file is in `.github/workflows/`. Actions tab → "Update radar and publish" → **Run workflow** runs it by hand.

### 3.3 The Drive server (Google Apps Script): about 10 minutes
1. Open https://script.google.com signed in as the Google account that owns the Drive folder → **New project**.
2. Delete the sample code, paste in the whole of `apps-script/Code.gs`.
3. At the top, set `ROOT_ID` to the id of your Drive folder (the long code at the end of the folder's link) and change `PASSCODE` to a long private phrase (16+ letters/numbers). Save.
4. In the toolbar pick the function **authorizeOnce** and press **Run**. Google asks for permission (Drive and "connect to an external service"). Allow it. (If you see "Google hasn't verified this app", click Advanced → Go to project: it is your own script.)
5. **Deploy → New deployment → ⚙ Select type → Web app.** Execute as: **Me**. Who has access: **Anyone**. Deploy, and copy the **Web app URL** (it ends in `/exec`).
6. Put that URL in `config/drive.json`, and the Google addresses that may open the folder in the script property `CRX_ALLOWED`. Everything about sign-in, updating and trouble: `docs/drive-server.md`.

### 3.4 Signing in (v3.0)
Cornelieur uses the sign-in of the game, Cornelieur Rx: Google, once per device. In a browser where the game is signed in, Cornelieur walks straight in. An app on an iPhone's home screen has storage of its own, so there she taps Google's button once. A device in use never has to sign in again; one left alone for 180 days does. The old GitHub button shows only while the live Drive script has no `CRX_ALLOWED`.

Never in the repo: the addresses, `ROOT_ID`, the passcode, client secrets.

### 3.6 New versions on her phone (v3.0)
Nothing is ever installed again. When the site is published, `scripts/stamp_site.py` gives every file a fingerprint. Her phone asks for news when she opens or returns to Cornelieur and every half hour, fetches only the files that changed, and opens the newer version when nothing is going on; if she is busy, a small "Open it" note waits for her. It is the game's own way (`js/newer.js`, `sw.js`). The first move from an older version may need the app closed and opened once.

### 3.7 Ocha the coach (v3.0)
She is the figure from the game: her face, hair, clothes and movements, drawn by the game's own code, which is read from the live game (`CornelieurRx/src/ui/ocha3d.js`, `src/content/outfits.js`, `config.json`). So she changes here when she changes there, and she wears what Ocha wears in the game. Only the words are Cornelieur's: `js/ocha/lines.js`. Her files are private and come from the game's server after sign-in; none of them is in this repo. If the game changes so much that she cannot be drawn, the rest of Cornelieur works without her.

### 3.5 Weekly scout (optional)
Follow `docs/weekly-scout-prompt.md`. It also explains how to update her profile when something changes.

---

## 4. How to update the app (the patch routine)

You never need to re-upload everything. A patch is just the changed files.

1. Get the patch zip from Claude (it contains only changed files, with their folders) and unzip it on your computer.
2. Open the repo on GitHub → **Add file → Upload files**.
3. Drag the **contents** of the unzipped folder into the page (the `js`, `css`, `config`… folders and loose files). GitHub keeps the folder structure and replaces files with the same path.
4. **Do not upload** the `data/` folder (the robot's and scout's results) or the `.github/` folder (the workflow; a second copy would run twice). The patch zips leave them out, but check.
5. Scroll down → **Commit changes** (to `main`).
6. Open the **Actions** tab; a new run "Update radar and publish" starts. Wait until it turns **green** (about 3 minutes).
7. Open the site and reload without cache: **Ctrl+Shift+R** (laptop), or on a phone close the tab and reopen. Settings → About shows the version number, so you can confirm the patch arrived.

Small edits (a joke, a keyword, a feed): open the file on GitHub, click the **pencil**, edit, **Commit changes**. Same wait.

**Undo a bad update:** on GitHub open the repo → Commits → click the bad commit → **⋯ → Revert** → create the revert. The site republishes the previous version.

**Never press "Re-run jobs" on an old run**: it redeploys the old files. Use "Run workflow" instead.

### Updating the Drive script
If a patch changes `apps-script/Code.gs`: open your script, replace everything with the new file (keep your `ROOT_ID` and `PASSCODE` lines), save, then **Deploy → Manage deployments → ✏ edit → Version: New version → Deploy**. The URL stays the same. (Just saving is not enough.)

---

## 5. Routine upkeep

**Every few weeks (5 minutes)**
- Actions tab: recent runs green? If red, open the run to see which step failed.
- Open `data/opportunities.json` on GitHub: the `report`/`sources` part lists how many items each feed gave. A feed with 0 for weeks has probably moved. Fix or remove it in `config/sources.json`.
- Settings → Google Drive shows a green dot when the server answers.

**When a feed stops working:** edit `config/sources.json` (add `{"name": "...", "url": "https://.../rss"}` under `feeds`, or a listing page under `discover`). Commit. Run the workflow once.

**When her situation changes:** update `config/ocha-profile.md` (see the scout doc) and, in the app, Settings → Profile keywords.

**Deprecation notices in Actions** (for example "Node.js 20 is deprecated"): harmless for now. Later, ask Claude to bump the action versions in the workflow.

**Storage:** Drive counts against your Google storage, not hers. Check the folder size now and then. The advert cache cleans itself; papers and documents stay until she deletes them (⋯ → Delete sends them to the Drive bin).

---

## 6. If something goes wrong

| What you see | Likely cause | Fix |
|---|---|---|
| Site shows 404 | Last deploy was an old/empty commit, or Pages source not set | Settings → Pages → Source = GitHub Actions; Actions → Run workflow |
| App looks old after a patch | The newer version is waiting for a quiet moment | Close the app fully and open it again; check Settings → About version |
| Actions run is red | One step failed | Open the run, read the red step; the robot steps are allowed to fail, the deploy step is not |
| "Could not reach your Drive script" | Wrong URL, offline, or access not "Anyone" | Re-check URL ends `/exec`; redeploy as Web app with access Anyone |
| Trouble signing in | See the table in `docs/drive-server.md` | |
| Changes to Code.gs have no effect | Forgot "New version" | Deploy → Manage deployments → edit → New version |
| "This PDF looks like a scan" | Picture-only PDF | OCR it first (Pindai app, or Drive → Open with Google Docs) |
| Advert says "quick read only" | Drive not connected, or the advert page needs JavaScript | Connect Drive; open the advert link to confirm details yourself |
| Lessons' R/Python will not start | Browser blocked the big download, or weak signal | Try Chrome/Edge on wi-fi; the first start takes a minute |

---

## 6a. Library and Progress (Dec 2026)
- **Library** also holds the old **My files** page as its "Upload & read" tab (Dec 2026); the menu item is gone and `#/files` opens that tab.
- **Library** shows what Claude keeps in Drive `04 Library`: every document she has written (with who wrote it: her, her + AI, AI, someone else), her writing voice, her experience facts and stories. Claude uses it to write applications in her own voice.
- **Progress** shows every application: what is prepared, what was sent, and who answered. Claude adds steps from her chats and from a daily email check. The page works out "quiet for a while" and "no reply yet: fine to let go" by itself, counts what she sent rather than reply rates, and after a "Not this time" offers a gentle "what to reuse" note and a good bet to look at next (v2.13).
- Both use the existing Drive actions (list/get). **No Apps Script change is needed.** Claude can only *add* files there, so each update is a new dated snapshot and the app reads the newest.
- Her own changes in Progress are saved in her tracker (`99 System/progress.json`), which Claude reads.
- **Auto-draft (Dec 2026, route B):** "✨ Draft with my Claude" (radar detail) or "✨ Auto-draft an application" (Progress) builds one prompt from `docs/auto-draft-rules.md`, the advert and her Library (read from Drive in her browser, never stored in the repo), and opens `claude.ai/new?q=…` with it typed in (claude.ai cuts `q` at about 14,000 characters; today's prompt is ~12,000; it is also copied). Claude answers with a `CORNELIEUR PACK v1` block; "Paste pack" saves each file to `04 Library/3 Documents/Applications/YYYY-MM Org - Role/`, writes a new `library-index <stamp>.json`, and fills her tracker entry (pack, to-do list, timeline). Change the drafting behaviour by editing the rules file only. The app now *writes* to `04 Library` too (new files only, never edits Claude's).

## 6c. Fit labels on the radar (v2.13)
- Every advert gets **How ready you are**: 🌱 Good bet (her strongest lane: health economics, HTA, market access, evidence synthesis, with light lab demands), 🪜 Reach, or 🎯 Long shot (a lot of hands-on lab work). Rules: `LANE` and `LAB` in `js/analyze.js`; the weekly scout can set `fit` itself, and the app trusts it.
- "🌟 Start here" is only given to good bets; good bets lead Today, the digest and the auto-draft picker. Cached advert reads carry `v` (`AN_VERSION`); bump it when the rules change so old reads are redone.

## 6d. Morning & night grace (v2.16; two a day since v2.17; redesigned notifications in v2.18)
- **What she sees:** a notification twice a day, and a small card at the top of Today: "🌸 A little grace for today" until 17:00, "🌙 A little grace for tonight" after (tonight's stays hidden until evening; a small link swaps to this morning's). The card leads with the notification's headline, then one longer line, a few warm words and sometimes a quote behind "Read a little more", and a short Bible verse (NABRE). Learn has a folded "Little graces" card with every past morning and night.
- **The notification is the whole gift (v2.18):** she mostly reads only the lock screen, often only its bold first line. So the title is the message itself (`push.title`, ≤32 characters, never "Good morning"), and the body holds the verse, quote or saying with its source, or one more warm sentence (`push.body`, ≤110). The **voice** rotates (verse, writer, saint, saying, affirm, soothe, encourage, blessing, smile; never the same twice running). Nothing about her job or PhD search, visas, money, the gym, weight or romance ever goes on the lock screen; that stays in the card. They arrive without a sound, and a new one replaces the last. The full house style: [`docs/grace-guide.md`](docs/grace-guide.md).
- **Her week (the scout writes to it):** workday mornings ≈08:00 = embrace the day (card: affirm her search for work and love); **days off, Tuesday and Thursday, the morning goes out later, ≈09:30–10:00**, so it never wakes her; night ≈23:00–23:45 (a random delay, since she is sometimes still on the train) = thanks for today's work, comfort, sleep. **Sunday** is sometimes off: the morning gently invites her to Mass. **Gym** twice a week on workday mornings (Mon, Fri), in the card only, about energy and mood, never weight or looks. The rhythm sits at the top of `data/daily-grace.json` ("rhythm").
- **Where it comes from:** `data/daily-grace.json`, two items per date (`slot`: morning | night; `kind`: work | dayoff | church | rest | gym; `voice`; `push` {title, body}; `line`, `words`, `verse`, `quote`). The weekly scout (Thursdays) writes them following `docs/grace-guide.md`, checks them with `python3 scripts/check_grace.py` (0 errors), and keeps at least 10 days queued. If it ever runs dry, the app and the robot both rotate earlier items of the same slot (`pickFor` in `js/grace.js`, `pick_for` in `scripts/send_grace.py`). Items without `push` still work: the robot makes a title from `line`.
- **The notifications:** six crons run only the `grace` job: `52 7` (morning), `32 9` (day-off morning) and `57 22` (night) UTC in winter, `52 6`, `32 8` and `57 21` in summer. `scripts/send_grace.py` sends only from the cron that matches London's season; the early morning run skips day-off mornings (a morning item with `kind` "dayoff", or Tue/Thu) and the late one sends them; the night run waits a random 0–45 min and the late-morning one 0–25 min (GitHub can also run a few minutes late). A night run that fires after midnight still sends that night's item. Payload: `{title, body, url, tag "grace", silent}`; `DEFAULT_SILENT` at the top of the script brings the sound back if wanted. The job also logs `check_grace.py`'s findings. Test any time: Actions → Update radar and publish → Run workflow → grace = morning or night (it really sends, so mind the hour), or `python3 scripts/send_grace.py --dry-run --no-wait --slot night --date YYYY-MM-DD` locally (sends nothing).
- **How a phone gets on the list:** she taps "🔔 Get these on your phone, morning and night" (under today's grace) or Settings → Morning & night grace. On iPhone only in the home-screen app (iOS 16.4+). The app seals the phone's push address to the robot's public key (`VAPID_PUBLIC` in `js/grace.js`) and saves it to her Drive, `99 System/push-subscription.json`; when she's signed in it re-saves by itself if the address changes. A Claude session or the weekly scout copies the sealed blob into `config/push-subscriptions.json`. Without Drive, Settings shows "Copy code for Ejak" (sealed, safe by chat); paste it to Claude.
- **The one secret:** `VAPID_PRIVATE_KEY` in the repo's Settings → Secrets and variables → Actions (added 6 Dec 2026). It signs the pushes and opens the sealed blobs. If lost or leaked: new key pair, new public key in `js/grace.js`, private one in the secret, empty `subs`, and she turns notifications off and on again.
- **If nothing arrives:** read the `grace` job's log ("secret not set", "no phones yet", "sent", "HTTP 410 = gone", "the other cron sends", "day off, the late-morning run sends"). On her iPhone: Settings → Notifications → Cornelieur must be allowed, no Focus mode hiding it. Apple may still stack older graces instead of replacing them (a known WebKit limit with `tag`); the service worker closes old ones as a best effort.

## 6b. The flower stall on Today
- Each pot is one part of the day: orange blossoms = fresh picks (radar), red tulips = applications (tracker), the succulent = Learn,
  pink spray = paper of the day, hydrangea = the joke; the awning = her month (days she showed up, things she sent; no streak that resets, since v2.13). The price tags on the crate say what is inside.
- 3D loads after the page shows (three.js 0.160 from jsDelivr, via the import map in index.html). Frames run only while something moves.
  If a phone is slow, or has data saver on, or has no WebGL2, the stall falls back to the painting by itself; the "Painting / 3D" chip switches by hand.
- The model is rebuilt from her painting outside this repo, from Ejak's own build files. Don't hand-edit the GLB; bump `?v=` in js/stall.js when replacing it.

## 7. Known limits (honest list)
- The advert reader is rule-based, not an AI. It finds deadlines and common eligibility phrases well, but can miss unusual wording. Every summary says "confirm on the advert".
- Some university pages need JavaScript and cannot be read; those fall back to the feed summary.
- LinkedIn cannot be connected (no official way). The app offers pre-filled search links that open in her own logged-in browser.
- Scanned PDFs are not OCR'd. Very large files (over about 12 MB) keep only the Markdown copy.
- Her files are stored in a Drive folder owned by Ejak's Google account, which he manages. If she prefers a private Drive of her own, the app can later switch to Google sign-in (OAuth), which needs a Google Cloud project.
- The robot's feed addresses were not all verified from GitHub's servers; check the report after the first runs.

---

## 8. Credits and licence
Built for Ocha by Ejak with Claude. Paper search by Europe PMC; sponsor data from the UK Home Office register; R in the browser via webR; Python via Pyodide; PDF reading via PDF.js; Word reading via mammoth.js. The macaron palette comes from the colour board Ejak chose.
