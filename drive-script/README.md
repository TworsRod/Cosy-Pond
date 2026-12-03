# Cloud saves: setup and updating
Saves are kept by a small Google Apps Script (`Code.gs`) in a Drive folder (ID at the top of the file), one file per player. Keep that folder private, don't share it with friends. They only need the game link.

## Updating the script (after a new Code.gs)
1. script.google.com > open the Cosy Pond project > replace everything with the new `Code.gs` > Save.
2. Project Settings (cog) > Script Properties > Add script property: name `INVITE`, value = your invite word (a word only your friends know). Do not put it in GitHub.
3. Deploy > Manage deployments > pencil (Edit) > Version: New version > Deploy. The web address stays the same, so the game needs no change.

## Day to day
- Give friends the game link, the invite word, and tell them to pick their own name and secret code in Merchant > Cloud save.
- To change the invite word, edit `INVITE` in Script Properties (no redeploy needed). Players enter the new word next time.
- Limits: 10 new players per day, saves up to 100 KB. Change `MAX_NEW_PER_DAY` in `Code.gs` if needed.
- Codes are stored scrambled (hashed) in the save files, never as plain text.
