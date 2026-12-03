# Setting up Drive saves (about 5 minutes, one time)
1. Go to script.google.com, sign in as Rodrigue, press New project.
2. Delete the sample code and paste in everything from `Code.gs`. Press Save.
3. Press Deploy > New deployment > the cog > Web app. Set "Execute as" to Me and "Who has access" to Anyone. Press Deploy and approve the Google permission prompts (it needs Drive access to make the saves folder).
4. Copy the Web app URL.
5. In `index.html`, paste it between the quotes in `const SYNC_URL=''`, commit and push.
6. In the game: Merchant > Backup tab shows the Drive section.
Saves appear in a Drive folder called "Cosy Pond Saves", one file per player. If you edit Code.gs later, use Deploy > Manage deployments > edit > New version.
