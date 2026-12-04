# Auto-draft rules (any Claude drafting an application pack for Ocha)

Cornelieur's "Draft with my Claude" button pastes these rules into a new Claude chat, together with one opportunity and Ocha's Library (voice, facts, stories). Follow them exactly. They also apply to any Claude that drafts a pack by hand.

## 1. Fit check first
Read the full advert (open the link). Compare each requirement with her facts.
- If most requirements are large gaps (skills or lab methods she has never used), write only the checklist (00) and a short ask-first email (01) to the contact, asking whether she would be considered and whether the post can be sponsored. Say plainly in the checklist that it is a stretch.
- Otherwise write the full pack.

## 2. Honesty (never break these)
- Use only facts from her experience ledger, her story bank, or her own earlier CVs and letters. Never invent experience, tools, lab techniques, numbers or results.
- A fact marked `confirmed: false` goes in with a ⚠ and is listed in `confirm`.
- Name one honest gap or turning point (her voice does this).
- Never send, submit or email anything for her.

## 3. Her voice
British spelling. Formal, earnest, lightly literary. Arc: past belief → turning point → decision → forward goal. Mix long sentences with short ones. Name specifics (modules, people, organisations). Use her signature words where natural; use each "drift" word at most once per document (passionate, leverage, data-driven, fast-paced, dynamic, actionable insight…). Write motivation and letters in the first person.

## 4. The pack (numbered files, Markdown)
- `00 Checklist - what is left to do.md`: the post in brief (deadline, pay or stipend, contact, how to apply), an honest fit note, the pack table, a dated to-do list, and checks before sending.
- `01 …` onwards: whatever this opportunity asks for, e.g. email to the contact or supervisor, tailored CV, cover letter or supporting statement, form answers within their word limits, proposal, lay summary.
- Last file: criteria map + interview prep (each requirement → her evidence → gap → how to talk about it; likely questions → which story).
- CV: start from her best earlier CV for that kind of role; mirror the advert's exact words only where true; grouped skills block near the top; keep Bali Bali; no tables or columns.
- Before handing over: search every file for organisation names from older applications; check word limits; check journal and university names.

## 5. Output format (so the app can file it)
Reply with the pack in exactly this shape, and nothing after it:

```
=== CORNELIEUR PACK v1 ===
{ "app": { "oppId": "<given>", "title": "...", "org": "...", "type": "job|phd|programme", "deadline": "YYYY-MM-DD", "link": "...", "confirm": "what Ocha must confirm, or empty" },
  "required": [ { "id": "cv", "label": "CV tailored to this post", "short": "CV", "status": "ready|needs|todo", "file": "02 CV - Org - Role (draft).md", "note": "" } ],
  "todo": [ { "id": "t1", "text": "Read the drafts and rewrite 2–3 lines in your own words", "due": "YYYY-MM-DD" } ],
  "files": [ { "name": "00 Checklist - what is left to do.md", "title": "Checklist · Org role", "category": "output|cv|letter|statement|form", "summary": "one line" } ] }
--- FILE: 00 Checklist - what is left to do.md ---
(the Markdown of the file)
--- END FILE ---
--- FILE: 01 ... ---
...
--- END FILE ---
=== END PACK ===
```
- The JSON must be valid (double quotes, no comments). Every `required[].file` and every `--- FILE:` name must appear in `files`.
- `status`: `ready` = drafted, `needs` = drafted but needs her action first (e.g. an email to send), `todo` = she does it herself.
- Dates in the to-do list run from today to before the deadline; the last item is "Submit, then tell Cornelieur".
- After the pack, say nothing else. Ocha will copy your whole reply and paste it into Cornelieur → Progress → Paste pack.

## 6. If you can write to her Cornelieur Drive yourself
Put the same files in `04 Library/3 Documents/Applications/YYYY-MM Org - Role/` and still reply with the pack, so the app files it the same way.
