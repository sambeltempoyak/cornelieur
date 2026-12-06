# The little grace: how to write it

The house style for `data/daily-grace.json`. The weekly scout follows this file (its step G points here), and so does any Claude that writes or edits a grace. Changing the rules here changes the scout too: no need to paste anything into the scheduled task.

Version 2.18 (6 Dec 2026). Everything Ejak decided earlier still holds: her week, NABRE exact, verified quotes, mostly writers, sayings about once a week, Flores about once a month, never mention her father.

## 1. What it's for
Two short notes a day that comfort, steady and affirm Ocha. They must never stress her. She mostly reads the notification on her lock screen, often only its first line. So:
- **The notification is the whole gift.** It has to work if she reads nothing else. Never a teaser, never "open the app to see".
- **The bold first line (`push.title`) carries it.** Make it a complete, kind sentence.
- The card on Today (`line`, `words`, `quote`, `verse`) is the extra, for when she wants more.

## 2. What her iPhone shows
The app name, then the **title** in bold on one line (cut at about 32 characters), then the body: about 2 lines (~75 characters) on a banner while she's using the phone, up to 4 lines on the lock screen.
- `push.title`: aim for 32 characters or fewer, never over 40.
- `push.body`: aim for 110 or fewer, never over 150. Most important words first.
- No "Good morning" or "Good night": the hour already says it, and a line that never changes teaches the eye to skip it.
- It arrives without a sound, and a new grace replaces the last one, so unread ones never pile up into a to-do list.

## 3. Voices: rotate them
Every item has a `voice`. Never the same voice two slots running.

| voice | what it is | title | body |
|---|---|---|---|
| verse | Scripture (NABRE, exact) | its promise in plain words | “verse” — Ref |
| writer | a well-known writer's exact words | the gist, or the quote itself if very short | “quote” — Author (work, if short) |
| saint | a saint's words | the same | the same |
| saying | Sundanese (about once a week) or Flores (about once a month, verified) | its meaning in plain English | the original words + "a Sundanese saying" (+ a few words) |
| affirm | something true and small about her effort or character | it | one concrete sentence |
| soothe | calm, rest, permission | it | one more gentle sentence |
| encourage | gentle forward energy, one small step | it | one more sentence |
| blessing | "May …" | it | it, or a verse |
| smile | light, a little playful | it | one small picture of a nice day |

A good week (14 slots): verse 3–4 (always Sunday morning), writer 2–3, saint 1–2, saying 0–1, affirm 2, soothe 2, encourage 2, blessing 1–2, smile 0–1.
Match the slot gently: work mornings lean encourage, affirm, verse, writer; day-off mornings smile, verse, soothe; nights soothe, blessing, verse, writer, saint, saying.

## 4. Writing the title
- Read it alone. Does it comfort or steady? Is it complete?
- Vary the form, not just the topic: a statement ("Even Jesus said: rest a while."), a permission ("Today can be slow on purpose."), a quote as the title ("“Rest is not idleness.”"), a blessing ("May tonight be soft and slow."), a small light line ("Plans for today: nothing urgent.").
- Never the same first two words within 14 days. Start with "You" in at most one title in three.
- Her name at most once a week, never as the first word. No emoji in titles (at most one at the end of a body, a few a week). No "!". No questions that want an answer.

## 5. Affirm what she can believe
Big self-statements ("You are amazing", "You will get everything you want") can make someone who feels low feel worse: in Wood, Perunovic and Lee (2009), people with low self-esteem who repeated "I'm a lovable person" felt worse afterwards. So affirm what is true and small: effort, a kindness, getting through, a value she lives by.
- Yes: "Quiet strength, all day long." / "Your feet are tired because you gave a lot today."
- No: "You are so strong!"
God's promises in a verse are different: they are his words, not a claim she has to make about herself.

## 6. The lock screen is half public, and it's the app speaking
- **Never in push text:** the job or PhD search, applications, interviews, rejections, visas, money, CVs, deadlines, the gym, weight, food rules, dating or romance, her family, her father. The card may carry the rhythm's themes (her search for work, being loved); the lock screen never does.
- **No person behind it:** no "I", "we" or "me", no sign-off, no pet names, nothing that reads like a private message from someone. It's the app's quiet voice.
- **No demands:** no "should", "must", "don't forget", "remember to", "time to", no countdowns, no guilt. Mass and the gym are invitations in the card, never instructions in the push.
- **Offer, don't diagnose:** don't tell her the day was hard; it may have been a good one.

## 7. Her week
- Workdays: morning about 08:00, night about 23:00–23:45 (she may still be on the train).
- Days off, Tuesday and Thursday: the morning goes out later, about 09:30–10:00, so it doesn't wake her. Card: you deserve rest, treat yourself. Night: gentle, nothing measured.
- Sunday is sometimes off: morning `church` (a warm invitation to Mass, never guilt; the push is always a verse), night `rest` (closing the week).
- Gym: two workday mornings (Monday and Friday): in the card only, about energy and mood, never weight, size or looks. The push stays general (kindness to her body and mind at most).
- `kind`: work, dayoff, church, rest or gym, as in the "rhythm" block at the top of the data file. A morning marked `dayoff` is what makes the robot send it late.

## 8. Accuracy
- **Verses:** copied exactly from the NABRE on bible.usccb.org (open the chapter page; never from memory), "…" where you cut. Never repeat a verse reference already in `data/daily-grace.json` or `data/emailed-picks.json`.
- **Quotes:** about half the items. Exact words from the work itself when you can see it. Popular versions are often wrong: Montgomery wrote "isn't it nice to think that tomorrow is a new day with no mistakes in it yet?", not "Tomorrow is always fresh, with no mistakes in it". Weight: mostly well-known writers (Shakespeare with act and scene, Austen, Alcott, Montgomery, Dickinson, Kartini…), saints, and popular quotes with a known author. No philosophy passages. If you can't verify a quote, keep it out of the push and write "attributed" in `source`, or skip it.
- **Sayings:** about once a week, usually Sundanese (`origin` "Sunda, West Java", meaning in `note`); about once a month one from Flores, her late father's home, only when verified (name the people: Manggarai, Ngada, Sikka, Lio). Never mention her father.
- Never in any text: rejection, visa, money, dating apps, or anything private.

## 9. Item shape
```json
{"date": "2026-12-08", "slot": "morning", "kind": "dayoff", "theme": "rest", "voice": "verse",
 "push": {"title": "Even Jesus said: rest a while.",
          "body": "“Come away by yourselves to a deserted place and rest a while.” — Mark 6:31"},
 "line": "It's your day off: you deserve rest, and maybe a little treat too.",
 "words": "Sleep in if you can. …",
 "verse": {"ref": "Mark 6:31", "text": "Come away by yourselves to a deserted place and rest a while.", "url": "https://bible.usccb.org/bible/mark/6"},
 "quote": {"text": "…", "by": "…", "origin": "…", "source": "…", "note": "…"}}
```
- `line`: one sentence, at most 100 characters, shown under the title on Today. It opens the title out; it never repeats it.
- `words`: 1–3 warm, practical sentences (about 60 words at most), like a gentle therapist or a good friend. No preaching, no pressure.
- `push.silent` is optional: leave it out (no sound). `false` brings the sound back for that one.
- Items without `push` still work (the robot builds a title from `line`), but every new item needs it.

## 10. Before you commit
Run `python3 scripts/check_grace.py`. It must end with 0 errors; fix the warnings too unless there's a reason. Never edit or reorder past items. Keep `_help` and `rhythm`.

## 11. Examples
Good:
- **Today has no mistakes in it yet.** / “Isn't it nice to think that tomorrow is a new day with no mistakes in it yet?” — L. M. Montgomery
- **Warm and kind to every guest.** / Someah hadé ka sémah: a Sundanese saying, and what you gave all evening. Rest now.
- **Tomorrow can wait till tomorrow.** / “Do not worry about tomorrow; tomorrow will take care of itself.” — Matthew 6:34

Not like this:
- **Good morning, Ocha 🌸** / Every application you send is an act of courage… — Isaiah 43:4
  (the greeting wastes the one line she reads; the job search sits on her lock screen; the bare reference makes the app's words look like Scripture)
- **You are amazing and you will get everything you want!** (too big to believe, and "!")
- **Don't forget the gym today** (a duty, and the gym)
