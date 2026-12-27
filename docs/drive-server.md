# The Drive server (`apps-script/Code.gs`)

A small Google Apps Script in Ejak's Google account. It reads and writes files in one Drive folder for Cornelieur, and lets in only the people he lists. The copy in this repo does nothing by itself: a change counts once it is pasted into the live script and deployed.

## Who gets in (version 5)
Cornelieur uses the sign-in of the game, Cornelieur Rx: Google, once per device.

1. The app has a game session: from its own Google button, or the one the game already has in the same browser.
2. It sends that session to this server (`action: 'crx'`). The server asks the game's server who it belongs to.
3. If the address is in the script property `CRX_ALLOWED`, it answers with a session of its own.

That session moves on by 180 days whenever it is used, so a device in use never signs in twice. Taking an address off `CRX_ALLOWED` shuts its devices out at their next request. GitHub sessions from before version 5 keep working; the GitHub button disappears from the app as soon as `CRX_ALLOWED` has an address in it.

## Updating the live script
1. Open the live Apps Script project. Copy its `ROOT_ID` and `PASSCODE` lines somewhere safe.
2. Select all of `Code.gs`, paste this repo's `apps-script/Code.gs`, put those two lines back. `ALLOW_PASSCODE` stays `false`.
3. Project Settings (⚙) → Script properties: `CRX_ALLOWED` = the Google addresses that may open the folder, with commas between them (the ones used in the game). Leave the other properties as they are.
4. Deploy → Manage deployments → ✏ → Version: **New version** → Deploy. The address stays the same.
5. Check: the app's Settings page says "Signed in as …" and "Connected". On a new device the start screen shows Google's button.

`CRX_API` in the code is the game's server, the same address as in the game's public `config.json`. If the game ever moves, change it here too.

**Never in the repo or in a chat:** addresses, the passcode, `ROOT_ID`, client secrets.

## If something goes wrong
| What you see | What to do |
|---|---|
| The start screen still shows GitHub | `CRX_ALLOWED` is empty or misspelt, or no new version was deployed. |
| "This Google account is not on Cornelieur's list" | Add the address to `CRX_ALLOWED`. No new version needed. |
| "The sign-in server did not answer" | The game's server is away, or `CRX_API` is out of date. Devices already signed in are not affected. |
| Anything else | Manage deployments → ✏ → choose the version before → Deploy. Nothing in Drive changes. |
