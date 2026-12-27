// Cosy Pond cloud saves. Paste into script.google.com, then Deploy > Manage deployments > edit > New version.
// Before first use set two Script Properties (Project Settings > Script Properties):
//   INVITE = the invite word you give your friends (keep it out of GitHub)
// Saves go in the Drive folder with the ID below, one file per player.
const FOLDER_ID = '18hqMsu_7fegxGyUCbu-ipKJ-9QdnVKNk';
const MAX_BYTES = 400000;   // biggest save accepted (a full 3000-fish basket is about 110 KB)
const MAX_NEW_PER_DAY = 10; // new players allowed per day, so nobody can flood the folder
const SALT = 'cosy-pond-v1';
const MAX_BAD_CODES = 8;    // wrong codes for one player before that player is paused...
const PAUSE_SECS = 900;     // ...for this long (15 minutes), so nobody can guess a code by trying them all
const MAX_FISH_ID = 199;    // the game has 80 fish; raise this if it ever gets more than 200
const MAX_PER_FISH = 100000;
const JUMP_SLACK = 2000;    // fish a save may add beyond what the time since the last save allows (about 1 per second)

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sha(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)); }
function oldHash(code) { return sha(SALT + code); }                    // first version: same salt for everyone
function hash(name, code) { return sha(SALT + ':' + name + ':' + code); } // now also tied to the player's name
function folder() { return DriveApp.getFolderById(FOLDER_ID); }

// Total fish ever caught: it and the prestige level only go up, so a save where either drops is an older game.
// (The game says how many fish it tidied away with 'drop', so that tidy-up isn't mistaken for an older game.)
function caught(save) { const log = (save && save.log) || {}; return Object.keys(log).reduce((a, i) => a + (Number(log[i] && log[i].n) || 0), 0); }
function older(a, b, drop) { return caught(a) + Math.max(0, Math.min(Number(drop) || 0, MAX_PER_FISH)) < caught(b) || (Number(a.pr) || 0) < (Number(b && b.pr) || 0); }

// Wrong-code counter per player, kept in the script cache (it clears itself after PAUSE_SECS).
function badKey(name) { return 'bad:' + name; }
function paused(name) { return Number(CacheService.getScriptCache().get(badKey(name)) || 0) >= MAX_BAD_CODES; }
function noteBad(name) { const c = CacheService.getScriptCache(); c.put(badKey(name), String(Number(c.get(badKey(name)) || 0) + 1), PAUSE_SECS); }

// Is this a believable save? Blocks forged or broken ones (and fish counts that jump faster than anyone could play).
function sane(save, prev) {
  if (!save || typeof save !== 'object' || Array.isArray(save)) return false;
  const log = save.log;
  if (!log || typeof log !== 'object' || Array.isArray(log)) return false;
  const ids = Object.keys(log);
  if (ids.length > MAX_FISH_ID + 1) return false;
  let total = 0;
  for (const id of ids) {
    const e = log[id], n = e && Number(e.n);
    if (!/^\d{1,3}$/.test(id) || Number(id) > MAX_FISH_ID || !(n >= 0 && n <= MAX_PER_FISH)) return false;
    total += n;
  }
  const pr = Number(save.pr) || 0;
  if (pr < 0 || pr > 99) return false;
  if (prev && prev.save && prev.updated) {
    const secs = Math.max(0, (Date.now() - Number(prev.updated)) / 1000);
    if (total - caught(prev.save) > JUMP_SLACK + secs) return false;
  }
  return true;
}

// Backups live in a "backups" subfolder so the main folder only holds the live <name>.json saves.
function backupDir(dir) { const it = dir.getFoldersByName('backups'); return it.hasNext() ? it.next() : dir.createFolder('backups'); }

// Before the first write of a day, keep the save as it was in backups/<name>.day<0-6>.bak (one per weekday, reused after a week).
function backup(dir, name, file, rec) {
  const now = new Date();
  if (rec.updated && new Date(rec.updated).toISOString().slice(0, 10) === now.toISOString().slice(0, 10)) return;
  const bd = backupDir(dir), bak = name + '.day' + now.getUTCDay() + '.bak', old = bd.getFilesByName(bak), body = file.getBlob().getDataAsString();
  if (old.hasNext()) old.next().setContent(body); else bd.createFile(bak, body, 'application/json');
}

// One-off: run this once from the Apps Script editor (pick tidyBackups > Run) to move the existing .bak files into backups.
// Safe to run again. It never touches the .json saves.
function tidyBackups() {
  const dir = folder(), bd = backupDir(dir), it = dir.getFiles();
  while (it.hasNext()) {
    const f = it.next(), nm = f.getName();
    if (!/\.bak$/.test(nm)) continue;
    const dup = bd.getFilesByName(nm);
    if (dup.hasNext()) { dup.next().setContent(f.getBlob().getDataAsString()); f.setTrashed(true); } else f.moveTo(bd);
  }
}

// Leaderboard: needs only the invite word. Ranked by fish found, then fish caught.
// The full list is cached for 6 hours and each save updates its own row (see boardNote), so opening it is normally instant.
// Only after the cache empties does it read every player's file again.
function sortRows(rows) { return rows.sort((a, b) => b.f - a.f || b.c - a.c); }
function rowFor(key, disp, save) {
  const log = (save && save.log) || {};
  return { k: key, n: disp || key, f: Object.keys(log).filter(i => /^\d{1,3}$/.test(i) && Number(i) <= MAX_FISH_ID).length, c: caught(save) };
}
function board() {
  const cache = CacheService.getScriptCache(), hit = cache.get('boardall');
  if (hit) return JSON.parse(hit).slice(0, 20);
  const rows = [], it = folder().searchFiles('title contains ".json"');
  while (it.hasNext()) {
    const f = it.next(), nm = f.getName();
    if (!/\.json$/.test(nm)) continue;
    try {
      const rec = JSON.parse(f.getBlob().getDataAsString());
      rows.push(rowFor(nm.replace(/\.json$/, ''), rec.disp, rec.save));
    } catch (err) { /* skip a broken file */ }
  }
  sortRows(rows);
  try { cache.put('boardall', JSON.stringify(rows), 21600); } catch (err) { /* too big to cache: just slower next time */ }
  return rows.slice(0, 20);
}
// After a save, update that player's row in the cached list (if there is one) so the board stays fresh without a rebuild.
function boardNote(name, disp, save) {
  try {
    const cache = CacheService.getScriptCache(), hit = cache.get('boardall');
    if (!hit) return;
    const rows = JSON.parse(hit).filter(r => r.k !== name);
    rows.push(rowFor(name, disp, save));
    cache.put('boardall', JSON.stringify(sortRows(rows)), 21600);
  } catch (err) { CacheService.getScriptCache().remove('boardall'); }
}

// The ★ prestige mark comes from the save, never from the typed name, so nobody can fake a gold name.
function dispName(r, name) {
  const pr = Math.min(99, Math.max(0, Number(r.save && r.save.pr) | 0));
  const clean = String(r.disp || name).replace(/\s*★.*$/, '').replace(/[<>&"★]/g, '').trim().slice(0, 16) || name;
  return clean + (pr ? ' ★' + pr : '');
}

function doPost(e) {
  try {
    if (e.postData.contents.length > MAX_BYTES) return out({ ok: false, error: 'Save too big' });
    const r = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    const invite = props.getProperty('INVITE');
    if (!invite) return out({ ok: false, error: 'Cloud save is not set up yet' });
    if (String(r.invite || '').trim().toLowerCase() !== invite.trim().toLowerCase()) return out({ ok: false, error: 'Wrong invite word' });
    if (r.action === 'board') return out({ ok: true, rows: board() });
    const name = String(r.name || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
    const code = String(r.code || '');
    if (!name || code.length < 4) return out({ ok: false, error: 'Need a name and a code of 4+ characters' });
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      const dir = folder(), files = dir.getFilesByName(name + '.json');
      const file = files.hasNext() ? files.next() : null;
      const rec = file ? JSON.parse(file.getBlob().getDataAsString()) : null;
      if (rec && paused(name)) return out({ ok: false, error: 'Too many wrong codes. Try again in 15 minutes.' });
      if (rec && rec.h !== hash(name, code) && rec.h !== oldHash(code)) { noteBad(name); return out({ ok: false, error: 'Wrong code for that name' }); }
      if (rec) CacheService.getScriptCache().remove(badKey(name));
      // One-off tidy: Chris (fish 29) weighs 3-9 kg, so a lighter best weight is a stray count from another fish (game v29 drops it too).
      if (rec && rec.save && rec.save.log && rec.save.log[29] && Number(rec.save.log[29].best) < 3 - 0.011) { delete rec.save.log[29]; file.setContent(JSON.stringify(rec)); }
      if (r.action === 'get') return rec ? out({ ok: true, updated: rec.updated, save: rec.save }) : out({ ok: false, error: 'No save found for that name' });
      if (r.action === 'put') {
        if (!sane(r.save, rec)) return out({ ok: false, error: 'That save looks broken, so it was not stored' });
        if (rec && rec.save && older(r.save, rec.save, r.drop)) return out({ ok: false, stale: true, error: 'The cloud has a newer game. Tap Load from cloud.' });
        if (!rec) { // a new player: check today's limit
          const day = new Date().toISOString().slice(0, 10);
          const n = props.getProperty('NEW_DAY') === day ? Number(props.getProperty('NEW_COUNT')) : 0;
          if (n >= MAX_NEW_PER_DAY) return out({ ok: false, error: 'Too many new players today, try tomorrow' });
          props.setProperties({ NEW_DAY: day, NEW_COUNT: String(n + 1) });
        }
        const body = JSON.stringify({ h: hash(name, code), updated: Date.now(), disp: dispName(r, name), save: r.save }); // also upgrades old-style hashes
        if (rec) try { backup(dir, name, file, rec); } catch (e) {} // a missing backup must never block the save
        if (file) file.setContent(body); else dir.createFile(name + '.json', body, 'application/json');
        boardNote(name, dispName(r, name), r.save);
        return out({ ok: true });
      }
      return out({ ok: false, error: 'Unknown action' });
    } finally { lock.releaseLock(); }
  } catch (err) { return out({ ok: false, error: 'Something went wrong' }); }
}
