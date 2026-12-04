# Drive server v3: "Sign in with GitHub" (for Ejak)

**Update 4 Dec 2026 (server version 4):** adds the hand-over for the installed app (home-screen or desktop app). There, GitHub sign-in opens in the browser, so the app sends a one-time pair code and collects the session with it (`claim`). To update: paste the new `Code.gs` over the old one, keep your `ROOT_ID` and `PASSCODE` lines (and `ALLOW_PASSCODE = false`), then Deploy → Manage deployments → ✏ → New version. Script properties stay as they are.

**Status:** the app side is live (v2.3, 3 Dec 2026). The new server code is in this folder. It goes live once you install it.
**Why:** Ocha asked for a safer login than the shared passcode. With v3, only the GitHub accounts you list can open her Drive folder. Each device gets its own private session key (90 days, revocable with Sign out), and the passcode can then be switched off.

**Ejak's Claude:** read this file, then guide Ejak through the steps one at a time. You can't do these steps yourself: they happen in his GitHub settings and his Google Apps Script. Never put the Client secret, the passcode or the `/exec` URL in the repo or in chat logs.

## What changes, and what doesn't
- Every file action (list, put, get, del, move, fetch) is **unchanged** from v2.
- New: `hello` (tells the app which logins exist; no secrets), `login` + the GitHub callback, `logout`, and session checks.
- The passcode keeps working while `ALLOW_PASSCODE = true`, so no device breaks during the switch.
- Sessions are stored only as SHA-256 hashes in Script properties. Expired ones are cleaned up at each login.

## Steps (about 10 minutes)
1. **Note your current values.** Open the live Apps Script project and copy your `ROOT_ID` and `PASSCODE` lines somewhere safe.
2. **Create a GitHub OAuth App.** GitHub → Settings → Developer settings → OAuth Apps → **New OAuth App**:
   - Application name: `Cornelieur`
   - Homepage URL: `https://sambeltempoyak.github.io/cornelieur/`
   - Authorization callback URL: **your Apps Script Web app URL** (the one ending in `/exec`)
   - Register, then copy the **Client ID**, press **Generate a new client secret** and copy it.
3. **Add the two keys to the script.** In Apps Script: ⚙ **Project Settings → Script properties → Add script property**:
   - `GITHUB_CLIENT_ID` = the Client ID
   - `GITHUB_CLIENT_SECRET` = the secret
   - `WEB_APP_URL` = the exact `/exec` URL that Cornelieur → Settings → Google Drive already uses (copy it from there). The OAuth App's callback URL must be this same URL, character for character.
4. **Replace the code.** Open `Code.gs` in the script, select all, and paste the whole of `docs/drive-server-v3/Code.gs` from this repo. Put your `ROOT_ID` and `PASSCODE` lines back. Check `GITHUB_ALLOWED` (`cornelieur` is Ocha, `sambeltempoyak` is you). Save.
5. **Authorise.** Choose `authorizeOnce` in the toolbar → **Run** → allow. It may ask for the new "external requests" permission.
6. **Deploy a new version.** Deploy → **Manage deployments** → ✏ → Version: **New version** → Deploy. The URL stays the same.
7. **Test.** In Cornelieur → Settings → Google Drive, a **Sign in with GitHub** button appears. Press it → Continue with GitHub → Authorize. You should come back to Settings showing "Signed in with GitHub as @…". Do the same on Ocha's phone and laptop.
8. **Switch off the passcode (later).** Once every device shows "Signed in with GitHub", set `ALLOW_PASSCODE = false` and deploy a new version again. Old connect links and the passcode then stop working.

## If something goes wrong
| What you see | Fix |
|---|---|
| No GitHub button | The script properties are missing or misspelt, or the new version wasn't deployed. |
| GitHub says "redirect_uri mismatch" | The OAuth App's callback URL must be exactly the same as `WEB_APP_URL`. |
| Google says "Sorry, unable to open the file at this time" ("Maaf, saat ini tidak dapat membuka file") after GitHub | `WEB_APP_URL` is missing or wrong. Set it to the URL from Cornelieur Settings, make the OAuth callback the same, deploy a new version. |
| "This GitHub account is not allowed" | Add the username to `GITHUB_ALLOWED` and deploy a new version. |
| "Signed out" on a device | Its session expired or was signed out: press Sign in with GitHub again. |
| Anything else | Paste the previous code back and deploy a new version. The passcode still works throughout. |
