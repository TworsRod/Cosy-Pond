// Cosy Pond save keeper. Paste into script.google.com, then Deploy > New deployment > Web app
// (Execute as: Me, Who has access: Anyone). Saves go in a Drive folder called "Cosy Pond Saves".
const FOLDER_NAME = 'Cosy Pond Saves';
const MAX_BYTES = 100000;
const SALT = 'cosy-pond-v1';

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hash(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, SALT + s)); }
function folder() {
  const f = DriveApp.getFoldersByName(FOLDER_NAME);
  return f.hasNext() ? f.next() : DriveApp.createFolder(FOLDER_NAME);
}

function doPost(e) {
  try {
    if (e.postData.contents.length > MAX_BYTES) return out({ ok: false, error: 'Save too big' });
    const r = JSON.parse(e.postData.contents);
    const name = String(r.name || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
    const code = String(r.code || '');
    if (!name || code.length < 4) return out({ ok: false, error: 'Need a name and a code of 4+ characters' });
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      const dir = folder(), files = dir.getFilesByName(name + '.json');
      const file = files.hasNext() ? files.next() : null;
      const rec = file ? JSON.parse(file.getBlob().getDataAsString()) : null;
      if (rec && rec.h !== hash(code)) return out({ ok: false, error: 'Wrong code for that name' });
      if (r.action === 'get') return rec ? out({ ok: true, updated: rec.updated, save: rec.save }) : out({ ok: false, error: 'No save found for that name' });
      if (r.action === 'put') {
        const body = JSON.stringify({ h: hash(code), updated: Date.now(), save: r.save });
        if (file) file.setContent(body); else dir.createFile(name + '.json', body, 'application/json');
        return out({ ok: true });
      }
      return out({ ok: false, error: 'Unknown action' });
    } finally { lock.releaseLock(); }
  } catch (err) { return out({ ok: false, error: 'Something went wrong' }); }
}
