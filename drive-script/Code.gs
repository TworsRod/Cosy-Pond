// Cosy Pond cloud saves. Paste into script.google.com, then Deploy > Manage deployments > edit > New version.
// Before first use set two Script Properties (Project Settings > Script Properties):
//   INVITE = the invite word you give your friends (keep it out of GitHub)
// Saves go in the Drive folder with the ID below, one file per player.
const FOLDER_ID = '18hqMsu_7fegxGyUCbu-ipKJ-9QdnVKNk';
const MAX_BYTES = 400000;   // biggest save accepted (a full 3000-fish basket is about 110 KB)
const MAX_NEW_PER_DAY = 10; // new players allowed per day, so nobody can flood the folder
const SALT = 'cosy-pond-v1';

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sha(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)); }
function oldHash(code) { return sha(SALT + code); }                    // first version: same salt for everyone
function hash(name, code) { return sha(SALT + ':' + name + ':' + code); } // now also tied to the player's name
function folder() { return DriveApp.getFolderById(FOLDER_ID); }

// Total fish ever caught: it and the prestige level only go up, so a save where either drops is an older game.
function caught(save) { const log = (save && save.log) || {}; return Object.keys(log).reduce((a, i) => a + (Number(log[i] && log[i].n) || 0), 0); }
function older(a, b) { return caught(a) < caught(b) || (Number(a.pr) || 0) < (Number(b && b.pr) || 0); }

// Before the first write of a day, keep the save as it was in <name>.day<0-6>.bak (one per weekday, reused after a week).
function backup(dir, name, file, rec) {
  const now = new Date();
  if (rec.updated && new Date(rec.updated).toISOString().slice(0, 10) === now.toISOString().slice(0, 10)) return;
  const bak = name + '.day' + now.getUTCDay() + '.bak', old = dir.getFilesByName(bak), body = file.getBlob().getDataAsString();
  if (old.hasNext()) old.next().setContent(body); else dir.createFile(bak, body, 'application/json');
}

// Leaderboard: needs only the invite word. Ranked by fish found, then fish caught. Cached for a minute.
function board() {
  const cache = CacheService.getScriptCache(), hit = cache.get('board');
  if (hit) return JSON.parse(hit);
  const rows = [], it = folder().getFiles();
  while (it.hasNext()) {
    const f = it.next(), nm = f.getName();
    if (!/\.json$/.test(nm)) continue;
    try {
      const rec = JSON.parse(f.getBlob().getDataAsString()), log = (rec.save && rec.save.log) || {};
      const ids = Object.keys(log);
      rows.push({ k: nm.replace(/\.json$/, ''), n: rec.disp || nm.replace(/\.json$/, ''), f: ids.length, c: caught(rec.save) });
    } catch (err) { /* skip a broken file */ }
  }
  rows.sort((a, b) => b.f - a.f || b.c - a.c);
  const top = rows.slice(0, 20);
  cache.put('board', JSON.stringify(top), 60);
  return top;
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
      if (rec && rec.h !== hash(name, code) && rec.h !== oldHash(code)) return out({ ok: false, error: 'Wrong code for that name' });
      if (r.action === 'get') return rec ? out({ ok: true, updated: rec.updated, save: rec.save }) : out({ ok: false, error: 'No save found for that name' });
      if (r.action === 'put') {
        if (!r.save || typeof r.save.log !== 'object' || !r.save.log) return out({ ok: false, error: 'That save looks broken, so it was not stored' });
        if (rec && rec.save && older(r.save, rec.save)) return out({ ok: false, stale: true, error: 'The cloud has a newer game. Tap Load from cloud.' });
        if (!rec) { // a new player: check today's limit
          const day = new Date().toISOString().slice(0, 10);
          const n = props.getProperty('NEW_DAY') === day ? Number(props.getProperty('NEW_COUNT')) : 0;
          if (n >= MAX_NEW_PER_DAY) return out({ ok: false, error: 'Too many new players today, try tomorrow' });
          props.setProperties({ NEW_DAY: day, NEW_COUNT: String(n + 1) });
        }
        const body = JSON.stringify({ h: hash(name, code), updated: Date.now(), disp: dispName(r, name), save: r.save }); // also upgrades old-style hashes
        if (rec) try { backup(dir, name, file, rec); } catch (e) {} // a missing backup must never block the save
        if (file) file.setContent(body); else dir.createFile(name + '.json', body, 'application/json');
        return out({ ok: true });
      }
      return out({ ok: false, error: 'Unknown action' });
    } finally { lock.releaseLock(); }
  } catch (err) { return out({ ok: false, error: 'Something went wrong' }); }
}
