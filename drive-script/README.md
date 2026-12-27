# Cloud saves: setup and updating
Saves are kept by a small Google Apps Script (`Code.gs`) in a Drive folder (ID at the top of the file), one file per player. Keep that folder private, don't share it with friends. They only need the game link.

## Updating the script (after a new Code.gs)
1. script.google.com > open the Cosy Pond project > replace everything with the new `Code.gs` > Save.
2. Project Settings (cog) > Script Properties > Add script property: name `INVITE`, value = your invite word (a word only your friends know). Do not put it in GitHub.
3. First time only after this version: in the editor pick `tidyBackups` in the function dropdown > Run (allow access if asked). It moves the old `.bak` files into `backups`. Your `.json` saves are not touched.
4. Deploy > Manage deployments > pencil (Edit) > Version: New version > Deploy. The web address stays the same, so the game needs no change.

## Getting a save back
The `backups` subfolder holds `<name>.day0.bak` to `day6.bak` (0 = Sunday, UTC): the save as it was before that day's first change.
1. Ask the player to close the game on every phone they use.
2. Rename `<name>.json` to `<name>.old` (don't delete it; a name ending `.json` would show on the leaderboard). Make a copy of the backup you want (from `backups`) and name the copy `<name>.json`.
3. They open one phone only and tap Load from cloud straight away, before auto-save runs (about 15 seconds).
4. Check in Drive that `<name>.json` is still the restored copy. A phone that has caught more fish will overwrite it.

## Day to day
- Give friends the game link, the invite word, and tell them to pick their own name and secret code in Merchant > Cloud save.
- To change the invite word, edit `INVITE` in Script Properties (no redeploy needed). Players enter the new word next time.
- Limits: 10 new players per day, saves up to 100 KB. Change `MAX_NEW_PER_DAY` in `Code.gs` if needed.
- Codes are stored scrambled (hashed) in the save files, never as plain text.

## Safety limits (v30 script)
- 8 wrong codes for one name pauses that name for 15 minutes (the counter clears itself).
- Saves are checked before they are stored: only real fish numbers, sensible counts, and no fish total that jumps faster than anyone could play. A normal save is never affected.
- After updating `Code.gs` you must redeploy it (Deploy > Manage deployments > Edit > New version) for these to take effect.
