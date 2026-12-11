/**
 * Penulis balik Dashboard Commercial VexaGame ke Google Sheets.
 * Dipasang di spreadsheet: Extensions > Apps Script. Lihat README.md.
 */
const PIPELINE = 'Pipeline';
const LOGSHEET = 'Update Harian';
// nomor kolom di tab Pipeline (A=1), sesuai urutan kolom sheet
const COL = {name: 1, prioritas: 2, tipe: 3, kategori: 4, sumber: 5, worker: 6, picPartner: 7, kontak: 8,
             stage: 9, enteredAt: 10, nextAction: 11, nextFollow: 12, estimasi: 13, alasan: 14, notes: 15};
const NCOL = 15;
const DATE_KEYS = ['enteredAt', 'nextFollow'];

// Kode akses edit (bagikan hanya ke tim). Ganti kalau bocor, lalu deploy versi baru.
const TOKEN = '3-zx3DjvKvLI1sHNqTDMO_8aBis7_ff4';

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function norm_(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
function ok_(t) { return !!TOKEN && t === TOKEN; }

function logSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(LOGSHEET);
  if (!sh) {
    sh = ss.insertSheet(LOGSHEET);
    sh.getRange('B:B').setNumberFormat('@');
    sh.getRange('G:G').setNumberFormat('@');
    sh.appendRow(['ts', 'tanggal', 'partner', 'pekerja', 'apa yang terjadi', 'follow up', 'tanggal follow up', 'tahap']);
    sh.setFrozenRows(1);
  }
  return sh;
}

// Dashboard membaca riwayat update harian dari sini
function doGet(e) {
  try {
    if (!ok_(e.parameter.token)) return out_({ok: false, error: 'Kode akses salah'});
    if (e.parameter.action === 'updates') {
      const v = logSheet_().getDataRange().getValues().slice(1).slice(-500);
      return out_({ok: true, updates: v.map(r => ({
        id: 'u' + r[0], ts: Number(r[0]), date: String(r[1]), partnerName: String(r[2]), worker: String(r[3]),
        happened: String(r[4]), todo: String(r[5]), nextDate: String(r[6]), stage: String(r[7])
      }))});
    }
    return out_({ok: true});
  } catch (err) { return out_({ok: false, error: String(err)}); }
}

function val_(k, v, tz) {
  if (DATE_KEYS.indexOf(k) >= 0) return v ? Utilities.parseDate(v, tz, 'yyyy-MM-dd') : '';
  if (k === 'estimasi') { const n = Number(String(v).replace(/[^0-9.]/g, '')); return v === '' || isNaN(n) ? '' : n; }
  return v;
}
function apply_(sh, row, f, tz) {
  for (const k in f) {
    const c = COL[k]; if (!c) continue;
    sh.getRange(row, c).setValue(val_(k, f[k], tz));
  }
}
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const b = JSON.parse(e.postData.contents);
    if (!ok_(b.token)) return out_({ok: false, error: 'Kode akses salah'});
    const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone();
    const sh = ss.getSheetByName(PIPELINE);
    if (!sh) throw new Error('Tab Pipeline tidak ditemukan');
    const data = sh.getDataRange().getValues();
    const hdr = data.findIndex(r => String(r[0]).trim() === 'Nama partner');
    if (hdr < 0) throw new Error('Header "Nama partner" tidak ditemukan');
    const find = n => { const k = norm_(n); for (let i = hdr + 1; i < data.length; i++) if (norm_(data[i][0]) === k) return i + 1; return -1; };

    if (b.action === 'add') {
      const r = b.row || {};
      if (!String(r.name || '').trim()) throw new Error('Nama partner kosong');
      if (find(r.name) > 0) throw new Error('Nama partner sudah ada di sheet');
      // pakai baris kosong pertama di bawah header; kalau tidak ada, tambah baris baru di akhir
      let target = -1;
      for (let i = hdr + 1; i < data.length; i++) {
        if (data[i].slice(0, NCOL).every(v => String(v).trim() === '')) { target = i + 1; break; }
      }
      if (target < 0) target = data.length + 1;
      if (target > sh.getMaxRows()) sh.insertRowAfter(sh.getMaxRows());
      // salin format dan dropdown dari baris di atasnya supaya tampilan sama dengan baris lain
      const srcRow = target - 1 > hdr + 1 ? target - 1 : hdr + 2;
      const dst = sh.getRange(target, 1, 1, NCOL);
      if (srcRow !== target) {
        const src = sh.getRange(srcRow, 1, 1, NCOL);
        src.copyTo(dst, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
        src.copyTo(dst, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
      }
      const row = new Array(NCOL).fill('');
      for (const k in COL) if (r[k] !== undefined) row[COL[k] - 1] = val_(k, r[k], tz);
      if (!r.sumber) row[COL.sumber - 1] = 'Dashboard';
      dst.setValues([row]);
    } else if (b.action === 'update' || b.action === 'logUpdate') {
      const row = find(b.name);
      if (row > 0) apply_(sh, row, b.fields || {}, tz);
      else if (b.action === 'update') throw new Error('Partner tidak ditemukan di sheet: ' + b.name);
      if (b.action === 'logUpdate' && b.log) {
        const l = b.log;
        logSheet_().appendRow([Date.now(), l.date || '', l.partnerName || '', l.worker || '', l.happened || '', l.todo || '', l.nextDate || '', l.stage || '']);
      }
    } else if (b.action === 'delete') {
      const row = find(b.name);
      if (row < 0) throw new Error('Partner tidak ditemukan di sheet: ' + b.name);
      sh.deleteRow(row);
    } else {
      throw new Error('Aksi tidak dikenal');
    }
    return out_({ok: true});
  } catch (err) {
    return out_({ok: false, error: String(err && err.message || err)});
  } finally {
    lock.releaseLock();
  }
}
