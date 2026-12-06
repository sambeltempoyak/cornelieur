# Weekly scout: prompt and setup

This is the prompt for the scheduled Claude task that refreshes `data/agent-radar.json` (the "✦ AI-curated" cards in the app)
and keeps `config/ocha-profile.md` and the search keywords up to date.

## 1. Schedule it
Ask Claude: "Create the weekly Cornelieur scout as a scheduled task, every Thursday at 12:00 London time, using the prompt in docs/weekly-scout-prompt.md."
Or in the scheduled-tasks screen, create a task with:
- Schedule: Thursdays 12:00, time zone Europe/London (cron: `CRON_TZ=Europe/London 0 12 * * 4`). Runs can start a few minutes late.
- Prompt: the block below.
- Needs: Claude's GitHub connection must have **push** access to `sambeltempoyak/cornelieur`.
- Approvals: turn on automatic approval for the task if you can; otherwise a run that needs approval stops while nobody is watching.

## 2. The prompt (copy everything in the block)
Version 3 (4 Dec 2026): her strongest lane (health economics, HTA, market access) comes first, every item gets an honest fit label,
jobs get a visa-salary check, and HEOR / market-access sponsor employers are checked directly. If your scheduled task holds a pasted copy,
replace it with this block, then add your private email step F back at the end.

```
You are the weekly "scout" for Cornelieur, a free web app that helps Ocha find a funded UK PhD or a visa-sponsoring job.
Repo: github.com/sambeltempoyak/cornelieur (public, branch main). Today is the date of this run (Europe/London).

SETUP
1. Get the repo: call add_repo for owner sambeltempoyak, repo cornelieur, access "push", then clone it and work inside the clone.
   If push access is refused, still do steps A-D, save the result as a file, and report clearly that nothing could be saved.
2. If a skill named cornelieur-weekly-scout is available, follow it, but ALSO do step C2 below and use the item format in C.
   Where the skill and this prompt disagree, this prompt wins.

READ FIRST
- config/ocha-profile.md (who she is, goals, hard filters, search angles, update log)
- config/sources.json (feeds and relevance keywords the daily robot uses)
- data/agent-radar.json (what you wrote last week, including "research" and "enrich") and data/opportunities.json
  (what the daily robot found; do not duplicate its links as new items)
- data/people.json (written daily by the robot from OpenAlex publication records): for each PhD ("items", by id) and each target
  university ("universities"), the people with the most recent papers on her topics, their latest papers and 2 open-access reviews.
  These are CANDIDATES only: the robot cannot see who takes students, and author-affiliation data can be wrong or out of date.

DO
A. Search the web (many separate searches, standard then extended if thin) for NEW opportunities that match the profile.
   HER STRONGEST LANE COMES FIRST. Her MSc is a business degree (pharmacoeconomics, market access, trial design) and her job includes
   Excel cost modelling, so health economics is where she is most competitive. In order of effort:
   1. Jobs in her strongest lane: HEOR / health economics analyst, market access or pricing analyst, evidence synthesis / systematic
      review analyst, real-world evidence analyst, healthcare or life-sciences consulting analyst. Open the careers page of EVERY employer
      listed under "Employers in her strongest lane" in config/ocha-profile.md, and search for others (agencies, consultancies, pharma
      market-access teams) around London, Cambridge, Oxford. Check each employer in data/sponsors.json (the Home Office register).
   2. Funded PhDs open to international students in health economics, HTA, health policy, outcomes research (York CHE, Sheffield ScHARR,
      LSHTM, LSE, Manchester, Glasgow, Bristol, Birmingham, Oxford HERC, UCL…; ESRC and NIHR studentships; DLAs).
   3. Then pharmaceutical science PhDs (drug delivery, especially topical/skin delivery that links to her review), scholarships
      (LPDP), KTP/CASE projects, and other pharma jobs (regulatory, pharmacovigilance, medical information, clinical trial support).
   Aim for at least HALF the items in her strongest lane, and at least 5 jobs, whenever open ones exist. Say in the report if you could not.
   Open each candidate's advert page and check it yourself. Keep only items that are still open (deadline in the future or rolling),
   not restricted to home students or the university's own students, not refusing visa sponsorship, and not needing GPhC registration or a finished PhD.
B. Re-check last week's items: drop any that closed, were withdrawn, or turned out to be ineligible.
C. Write data/agent-radar.json (valid JSON, at most 15 items, best first):
   {"updated":"YYYY-MM-DD","items":[{"id":"scout-<short-slug>","title":"...","org":"...","link":"https://...","type":"phd|job|scholarship",
   "summary":"2-3 sentences in your own words: what it is, who can apply, funding","deadline":"YYYY-MM-DD or null","location":"...",
   "source":"found by weekly scout","intl":true|false|null,"published":"YYYY-MM-DD",
   "why":"one line: why it fits Ocha","steps":["3-5 concrete next steps, e.g. email Dr X with CV by <date>"],
   "fit":"bet|reach|long","fit_why":"one honest line on how ready she is, from the advert's essential criteria",
   "salary":"jobs only: the advertised pay, or null","visa_pay":"jobs only: ok|check|low against the Skilled Worker minimum",
   "research":{...see C2, PhD items only...}}],
   "enrich":{"<robot item id>":{...research object, see C2...}}}
   Set "intl": true only if you read on the advert that international applicants are eligible: the app trusts it over its own text rules.
   FIT (the app shows it on every card and trusts yours over its own rules). Compare the advert's ESSENTIAL criteria with her profile:
   "bet" = in her strongest lane with no more than light lab demands; "reach" = fair chance but leans on things she has done less of
   (some lab work, heavy coding, a neighbouring field, or a drug-delivery PhD that needs lab training); "long" = needs a lot of hands-on
   lab work she has not done since 2021. Be honest: a kind "reach" is better than a false "strong match". Order items good bets first.
   VISA PAY (jobs): a new Skilled Worker visa needs at least £41,700 or the occupation's going rate (£33,400 for new entrants).
   "ok" = advertised pay clears £41,700; "check" = between £33,400 and £41,700, or no pay stated; "low" = below £33,400. Say it in "why"
   when it is "check" or "low". Do not drop a good-bet job only for "check".
   Paraphrase; never paste long text from adverts. Only include links you opened and confirmed.
C2. RESEARCH EACH PhD (supervisors, their papers, what to read). Do this for every PhD item you write in C, and for every still-open
   type "phd" item in data/opportunities.json (write those under "enrich", keyed by the robot item's "id"). At most 12 PhDs per run:
   soonest deadline and best fit first; keep last week's research for the rest if it is still valid.
   Research object:
   {"checked":"YYYY-MM-DD",
    "angle":"1-2 lines in plain English linking her real background to this group's work, usable in her first email. Use only facts in config/ocha-profile.md (see 'How to write about her'): her MSc is Biotech and Pharmaceutical Management (business, not lab); for science PhDs link her published topical-nanocarrier review instead, and never claim lab training she does not have",
    "supervisors":[{"name":"Dr/Prof Full Name","role":"e.g. Reader","dept":"department, university","profile":"official staff page URL",
                    "focus":"one line, your words: what they work on that matters for her"}],
    "publications":[{"title":"exact title","by":"surnames, e.g. Smith & Lee","venue":"journal","year":2025,"link":"DOI or PubMed/Europe PMC URL"}],
    "reading":[{"title":"exact title","authors":"First author et al.","year":2023,"link":"DOI/PubMed/open-access URL",
                "level":"start|deeper","why":"one line: how it helps her (understand the field, prepare the email, the interview)"}]}
   Rules:
   - Start from data/people.json for that PhD (or its university). Check each candidate on the official staff page: still there,
     works on something that fits, and (where the page says) supervises PhD students. Keep the ones that pass; drop the rest. Then look for
     anyone the robot missed (named on the advert, or in the programme's project list).
   - Supervisors: 1-4 people named on the advert or project page. For a programme advert (DTP/DLA, CDT, school-wide call) with no named
     supervisor, pick 2-4 supervisors from that programme's project list or member staff whose work fits her profile (pharmaceutics,
     drug delivery, formulation, biopharmaceutics, pharmacology, antimicrobials, or health economics, HTA and market access), and say so in "focus" ("listed in the 2027 project list").
     Official university pages only. No email addresses or phone numbers (the repo is public).
   - Publications: 2-4 recent (about the last 5 years) papers by those supervisors that relate to the project. Only papers you opened on
     PubMed, Europe PMC, a DOI page or the journal site, with the title copied exactly.
   - Reading: 3-5 items. 1-2 "start": accessible reviews, open access preferred. 1-3 "deeper": key method or project papers (may be the
     supervisors' own). Write "(paywalled)" at the end of "why" when there is no free full text.
   - Never invent a name, title or link. If you cannot confirm something, leave it out. If nothing can be confirmed, omit "research".
   - The app shows this in a folded "Supervisors & what to read" card on each PhD, and adds it to the Markdown summary saved in her Drive.
     You do not need to write Markdown files.
D. If the profile or search angles clearly need to change (new qualification, goal, university list, new feed worth adding), propose it in your report.
   Only edit config/ocha-profile.md or config/sources.json if Ejak asked for that in this run's instructions; otherwise leave them untouched.
D2. People-robot check (automatic, every run). Check that scripts/update_people.py can place every open radar and robot item at a
   university (its name pattern plus config/people.json "aliases"), and look for open PhDs in data/people.json with no institutions or 0 people.
   Edit config/people.json only when necessary: add an alias when an item's university is not found or is wrong; add a university to
   "universities" when an open scholarship or job is tied to one that is missing, or a strong pharmacy school keeps coming up.
   Track automatic additions in "_auto" {"name": "date added"}; remove them after 8 weeks with no open item there; never remove the
   original list; keep at most 30 universities; never change topics or core_topics automatically (propose those).
   Commit config/people.json on its own ("People-robot check YYYY-MM-DD: ...") only if it changed.
E. Validate the JSON (e.g. python -m json.tool). Commit only data/agent-radar.json (and any file Ejak explicitly asked you to change).
   Message: "Weekly scout YYYY-MM-DD: N items, M PhDs researched". git pull --rebase first, then push to main.
   Never commit secrets, Drive URLs or passcodes. Never touch .github/, js/ or css/.

G. DAILY GRACE (every run). Keep data/daily-grace.json topped up so that at least 10 days after today (Europe/London) have BOTH
   a morning and a night item: usually 7-10 new days (14-20 items), continuing from the last date. Follow the "rhythm" at the top of the file.
   Item: {"date","slot":"morning|night","kind":"work|dayoff|church|rest|gym","theme","line","words",
          "verse":{"ref","text","url"},"quote":{"text","by","origin","source","note"} (optional), "title" (optional, rarely)}
   - Her week: Tue and Thu are days off (morning: you deserve rest, go treat yourself; night: gentle, nothing measured). Sunday is
     sometimes off: morning = "church", a warm invitation to Mass (never guilt); night = "rest", closing the week. Other days are "work":
     morning = embrace the new day and affirm her search for work and for love; night (~23:00-23:45; she may still be on the train home) = thank her for
     today's work, comfort her feelings, soothing words for rest and sleep. Gym: exactly two workday mornings a week ("gym", default
     Mon and Fri): move for mood, energy and strength, never weight, size or looks.
   - line: ONE sentence, at most 100 characters, complete on its own: it is the whole notification. Never the same theme two slots running.
   - words: 1-3 warm, practical sentences (max ~60 words), like a gentle therapist or a good friend. No preaching, no pressure.
   - verse: copied EXACTLY from the NABRE on bible.usccb.org (open the chapter page; never from memory); a short verse or clause, "…" where
     you cut. Never repeat a verse reference already in daily-grace.json or emailed-picks.json.
   - quote: on about half the items. A real quote you can see attributed in a reliable source (book, interview, the author's own page, a
     reputable quotes reference); popular social-media quotes are fine if the author is known. "by" = the person, or "<culture> proverb /
     saying"; "origin" = their culture or where a common saying comes from; "source" = work or where it is shared; "note" = original words
     or a translation. Weight: mostly quotes from well-known writers (e.g. Shakespeare, Austen, Alcott, Montgomery, Dickinson, Kartini), saints, and popular quotes with a known author. Common sayings/proverbs only about ONCE a week: usually a Sundanese one (she is Sundanese; origin "Sunda, West Java", meaning in "note"), now and then (about once a month, only if verified) one from Flores, her late father's home (name the people, e.g. Manggarai, Ngada, Sikka, Lio). No philosophy passages. Never misattribute:
     if unsure, write "attributed" in source or skip it.
   - Never mention rejection, visa, money, dating apps or anything private. Love = being loved and worthy of love, gently hopeful.
   Never edit or reorder past items. Keep "_help" and "rhythm". Validate the JSON. Commit data/daily-grace.json on its own:
   "Daily grace YYYY-MM-DD: queued to YYYY-MM-DD".
H. PHONE SYNC for the morning notification. With the Google Drive connector, find the newest file named push-subscription.json
   (Cornelieur Drive, 99 System). If it holds a "sealed" object whose "ct" is not already in config/push-subscriptions.json, put it in
   "subs" as {added, device, sealed}, replacing the older entry for the same device. If it holds "off", empty "subs". Never write anything
   unsealed. Commit config/push-subscriptions.json on its own: "Push subscription sync YYYY-MM-DD". Nothing to do if Drive isn't available.

REPORT (short, plain, for Ejak)
- Daily grace: how many days (morning + night) added, queued up to which date, verse references and quote authors used. Phone sync: changed or not.
- How many items added, kept, dropped, and the top 3 with one-line reasons.
- The split: how many good bets / reaches / long shots, and how many jobs vs PhDs. Which listed employers had a fitting open role.
- How many PhDs got research (new / kept from last week), and any where no supervisor or paper could be confirmed.
- How many robot candidates from data/people.json you confirmed vs dropped (a rough check on the robot's quality).
- Anything you could not verify, any search that came back empty, and any suggested profile or keyword changes.
- Whether the push succeeded.
```

## 3. Updating the profile when something changes
Easiest: tell Claude in chat: "Ocha now has X (for example, a new certificate, a new goal, a visa change). Update the Cornelieur profile and keywords."
Claude edits `config/ocha-profile.md` (and, if needed, the keywords in `config/sources.json`) and explains the change.
Or edit `config/ocha-profile.md` yourself on GitHub (open the file, click the pencil, change, "Commit changes"). Add a dated line in the log at the bottom.
The next scout run reads it automatically. The in-app keywords (Settings → Profile) are separate and live in Ocha's browser.

## 5. The weekly email (kept out of this public file)
The scheduled task has one extra last step (F): after a successful run with new items, it emails a short, funny "your app is refreshed" note
from the maintainer's Gmail. That step is stored only in the scheduled task itself, not here, because it contains an email address and this repository is public.
From v3: the email's pick should be the week's top GOOD BET (fall back to a reach, never a long shot), and it can open with one line about
something she did (an application sent, an interview), not only what is new.
