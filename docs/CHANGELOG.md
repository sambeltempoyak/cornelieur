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

### 2026-12-03 · Ocha's Claude may push anything; shared change log starts
- **Who:** Reza (via Claude)
- **Asked for:** Ejak trusts Ocha's Claude to make any change, with every change logged for both accounts.
- **What changed:** `CLAUDE.md` now pre-approves every change once Ocha says yes, including `data/`, the workflow, `Code.gs`, the stall model and saved-state changes (each with care notes). Only three hard limits remain: no secrets or personal details in this public repo, no force-push or history rewriting, never lose her saved progress. Logging every push here is now required (step 12). README points to this log. No visible app change.
- **Files:** `CLAUDE.md`, `README.md`, `docs/CHANGELOG.md`
- **Revert to:** e75b823
- **If it breaks:** nothing in the app changed. If Ejak wants the old stricter "never" list back, revert this commit.
- **Needs Ejak:** nothing. Optional: "Watch" the repo on GitHub to get a notification for each change.
