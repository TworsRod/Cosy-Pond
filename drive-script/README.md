# Setting up Drive saves (about 5 minutes, one time)
1. Go to script.google.com, sign in as Rodrigue, press New project.
2. Delete the sample code and paste in everything from `Code.gs`. Press Save.
3. Press Deploy > New deployment > the cog > Web app. Set "Execute as" to Me and "Who has access" to Anyone. Press Deploy and approve the Google permission prompts (it needs Drive access to write into the saves folder).
4. Copy the Web app URL.
5. In `index.html`, paste it between the quotes in `const SYNC_URL=''`, commit and push.
6. In the game: Merchant > Backup tab shows the Drive section. Each player enters a name and code and presses Save to Drive once (or Load from Drive on a new phone); after that it auto-saves within about 30 seconds of any change.
Saves go in Rodrigue's Cosy Pond Drive folder (the ID is at the top of Code.gs), one file per player. If you edit Code.gs later, use Deploy > Manage deployments > edit > New version.
