/**
 * ============================================================================
 * SISTEM OPR PREMIUM — GOOGLE APPS SCRIPT (INTEGRASI GOOGLE SHEETS & DRIVE)
 * ============================================================================
 * ID Google Sheet : 1eZifSByJVsCGqGdnPHiDXybbcIcbX5yjT9bx4tsti4c
 * ID Google Drive : 1fzojgdJxOK0XRbpPh8MTB95iIG872Eb4
 *
 * FUNGSI UTAMA:
 * 1. doGet(e)  : Auto-sync semua rekod & statistik dashboard dari Google Sheet
 *                serta senarai laporan PDF dari Google Drive.
 * 2. doPost(e) :
 *    - action = "saveRecord"    -> Hantar & simpan rekod borang ke Google Sheet
 *    - action = "updateRecord"  -> Kemas kini rekod sedia ada mengikut ID_Rekod
 *    - action = "deleteRecord"  -> Padam rekod mengikut ID_Rekod
 *    - action = "uploadReport"  -> Jana & simpan Laporan PDF (Dashboard Keseluruhan
 *                                  atau OPR Individu) terus ke folder Google Drive
 *                                  dan kemas kini pautan dalam Google Sheet.
 *
 * CARA DEPLOY:
 * 1. Buka https://script.google.com -> Projek Baharu -> Tampal kod ini dalam Code.gs
 * 2. Klik Run -> setupSistemOPR (sekali sahaja untuk cipta header Sheet & sahkan izin)
 * 3. Klik Deploy -> New deployment -> Type: Web app
 *    - Execute as: Me (akaun Google anda)
 *    - Who has access: Anyone
 * 4. Salin Web App URL (/exec) dan tampal ke dalam aplikasi Sistem OPR Premium.
 * ============================================================================
 */

const CONFIG = {
  SPREADSHEET_ID: '1eZifSByJVsCGqGdnPHiDXybbcIcbX5yjT9bx4tsti4c',
  DRIVE_FOLDER_ID: '1fzojgdJxOK0XRbpPh8MTB95iIG872Eb4',
  SHEET_NAME: 'Rekod_OPR',
  LOG_DRIVE_SHEET: 'Log_Laporan_Drive',
  TIMEZONE: 'Asia/Kuala_Lumpur'
};

// Header rasmi Google Sheet (baris 1) — sepadan dengan jadual Dashboard & Borang OPR
const SHEET_HEADERS = [
  'ID_Rekod',
  'Tarikh_Hantar',
  'Tajuk_Program',
  'Tarikh_Program',
  'Masa',
  'Tempat',
  'Penganjur',
  'Kumpulan_Sasaran',
  'Bilangan_Peserta',
  'Jumlah_Peserta_Angka',
  'Penyelaras',
  'Penceramah',
  'Fasilitator',
  'Ringkasan',
  'Objektif',
  'Aktiviti_Utama',
  'Data_Utama',
  'Impak',
  'Rumusan',
  'Disediakan_Oleh',
  'Status_OPR',
  'Pautan_Laporan_Drive',
  'Nama_Fail_Drive',
  'JSON_Penuh'
];

const DRIVE_LOG_HEADERS = [
  'ID_Laporan',
  'Tarikh_Jana',
  'Jenis_Laporan',
  'ID_Rekod_Berkaitan',
  'Tajuk_Laporan',
  'Nama_Fail',
  'ID_Fail_Drive',
  'Pautan_Drive'
];

/**
 * Jalankan fungsi ini SEKALI di editor Apps Script untuk membina helaian,
 * menetapkan header automatik, dan mengesahkan akses Google Drive & Sheet.
 */
function setupSistemOPR() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = getOrCreateSheet_(ss, CONFIG.SHEET_NAME, SHEET_HEADERS);
  const logSheet = getOrCreateSheet_(ss, CONFIG.LOG_DRIVE_SHEET, DRIVE_LOG_HEADERS);
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);

  Logger.log('Berjaya disambungkan!');
  Logger.log('Sheet Utama: ' + sheet.getName());
  Logger.log('Sheet Log Drive: ' + logSheet.getName());
  Logger.log('Folder Google Drive: ' + folder.getName() + ' (' + folder.getUrl() + ')');
}

/**
 * ============================================================================
 * doGet(e) — AMBIL DATA GOOGLE SHEET UNTUK AUTO-SYNC DASHBOARD & SENARAI DRIVE
 * ============================================================================
 * Contoh panggilan:
 *   GET <WEB_APP_URL>?action=getDashboard
 *   GET <WEB_APP_URL>?action=getRecord&id=OPR-20261229-001
 *   GET <WEB_APP_URL>?action=listDriveFiles
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || 'getDashboard';

    if (action === 'ping') {
      const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
      const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
      return jsonResponse_({
        ok: true,
        message: 'Sambungan Google Sheet & Google Drive aktif.',
        spreadsheetName: ss.getName(),
        driveFolderName: folder.getName(),
        timestamp: nowIso_()
      });
    }

    if (action === 'listDriveFiles') {
      return jsonResponse_({
        ok: true,
        files: listDriveReports_(),
        timestamp: nowIso_()
      });
    }

    const records = readAllRecords_();

    if (action === 'getRecord' && params.id) {
      const found = records.find(function (r) {
        return String(r.ID_Rekod) === String(params.id);
      });
      return jsonResponse_({
        ok: Boolean(found),
        record: found || null,
        message: found ? 'Rekod ditemui.' : 'Rekod tidak ditemui.'
      });
    }

    // Default: getDashboard (semua rekod + statistik ringkas + log fail Drive)
    const summary = computeDashboardSummary_(records);
    const driveReports = readDriveLog_();

    return jsonResponse_({
      ok: true,
      spreadsheetId: CONFIG.SPREADSHEET_ID,
      driveFolderId: CONFIG.DRIVE_FOLDER_ID,
      syncedAt: nowIso_(),
      summary: summary,
      records: records,
      driveReports: driveReports
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

/**
 * ============================================================================
 * doPost(e) — HANTAR REKOD KE GOOGLE SHEET & JANA/SIMPAN LAPORAN KE GOOGLE DRIVE
 * ============================================================================
 * Nota CORS: Hantar dengan Content-Type: text/plain;charset=utf-8 daripada pelayar
 * menggunakan JSON.stringify(payload) supaya tiada CORS preflight OPTIONS disekat.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);

    const payload = parsePostPayload_(e);
    const action = payload.action || 'saveRecord';

    if (action === 'saveRecord') {
      const saved = saveRecordToSheet_(payload.record || payload);
      return jsonResponse_({
        ok: true,
        action: 'saveRecord',
        message: 'Rekod berjaya dihantar dan disimpan ke Google Sheet.',
        record: saved,
        syncedAt: nowIso_()
      });
    }

    if (action === 'updateRecord') {
      const updated = updateRecordInSheet_(payload.record || payload);
      return jsonResponse_({
        ok: true,
        action: 'updateRecord',
        message: 'Rekod berjaya dikemas kini dalam Google Sheet.',
        record: updated,
        syncedAt: nowIso_()
      });
    }

    if (action === 'deleteRecord') {
      const deleted = deleteRecordFromSheet_(payload.id || payload.ID_Rekod);
      return jsonResponse_({
        ok: deleted,
        action: 'deleteRecord',
        message: deleted ? 'Rekod berjaya dipadam.' : 'ID Rekod tidak ditemui.',
        syncedAt: nowIso_()
      });
    }

    if (action === 'uploadReport') {
      const uploadRes = createAndSaveDriveReport_(payload);
      return jsonResponse_({
        ok: true,
        action: 'uploadReport',
        message: 'Laporan berjaya dijana dan disimpan ke Google Drive.',
        file: uploadRes,
        syncedAt: nowIso_()
      });
    }

    return jsonResponse_({
      ok: false,
      error: 'Tindakan tidak dikenali: ' + action
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {}
  }
}

/* ============================================================================
 * FUNGSI DALAMAN: GOOGLE SHEETS
 * ============================================================================ */

function getOrCreateSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#0F2544')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readAllRecords_() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = getOrCreateSheet_(ss, CONFIG.SHEET_NAME, SHEET_HEADERS);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  const values = sheet.getRange(1, 1, lastRow, SHEET_HEADERS.length).getValues();
  const headers = values[0];
  const records = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const isEmpty = row.every(function (cell) {
      return cell === '' || cell === null || cell === undefined;
    });
    if (isEmpty) continue;

    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      const key = String(headers[c] || SHEET_HEADERS[c]).trim();
      let val = row[c];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
      }
      obj[key] = val;
    }
    records.push(obj);
  }

  // Susun rekod terbaru di atas
  return records.reverse();
}

function saveRecordToSheet_(input) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = getOrCreateSheet_(ss, CONFIG.SHEET_NAME, SHEET_HEADERS);

  const now = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  const idRekod = input.ID_Rekod || ('OPR-' + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyyMMdd-HHmmss'));

  const pesertaTeks = String(input.Bilangan_Peserta || input.bilangan_peserta || '');
  const pesertaNum = parseFirstNumber_(input.Jumlah_Peserta_Angka || pesertaTeks);

  const rowObj = {
    ID_Rekod: idRekod,
    Tarikh_Hantar: now,
    Tajuk_Program: safeStr_(input.Tajuk_Program || input.tajuk),
    Tarikh_Program: safeStr_(input.Tarikh_Program || input.tarikh),
    Masa: safeStr_(input.Masa || input.masa),
    Tempat: safeStr_(input.Tempat || input.tempat),
    Penganjur: safeStr_(input.Penganjur || input.penganjur),
    Kumpulan_Sasaran: safeStr_(input.Kumpulan_Sasaran || input.kumpulan_sasaran),
    Bilangan_Peserta: pesertaTeks,
    Jumlah_Peserta_Angka: pesertaNum,
    Penyelaras: safeStr_(input.Penyelaras || input.penyelaras),
    Penceramah: safeStr_(input.Penceramah || input.penceramah),
    Fasilitator: safeStr_(input.Fasilitator || input.fasilitator),
    Ringkasan: safeStr_(input.Ringkasan || input.ringkasan),
    Objektif: flattenList_(input.Objektif || input.objektif),
    Aktiviti_Utama: flattenList_(input.Aktiviti_Utama || input.aktiviti_utama),
    Data_Utama: flattenMetrics_(input.Data_Utama || input.data_utama),
    Impak: safeStr_(input.Impak || input.impak),
    Rumusan: safeStr_(input.Rumusan || input.rumusan),
    Disediakan_Oleh: safeStr_(input.Disediakan_Oleh || input.disediakan_oleh),
    Status_OPR: safeStr_(input.Status_OPR || 'Disahkan'),
    Pautan_Laporan_Drive: safeStr_(input.Pautan_Laporan_Drive || ''),
    Nama_Fail_Drive: safeStr_(input.Nama_Fail_Drive || ''),
    JSON_Penuh: typeof input.JSON_Penuh === 'string'
      ? input.JSON_Penuh
      : JSON.stringify(input.oprData || input)
  };

  // Jika ID_Rekod sudah wujud, kemas kini baris tersebut; jika belum, tambah baris baharu
  const existingRowIdx = findRowIndexById_(sheet, idRekod);
  const rowArray = SHEET_HEADERS.map(function (h) {
    return rowObj[h] !== undefined ? rowObj[h] : '';
  });

  if (existingRowIdx > 1) {
    sheet.getRange(existingRowIdx, 1, 1, SHEET_HEADERS.length).setValues([rowArray]);
  } else {
    sheet.appendRow(rowArray);
  }

  return rowObj;
}

function updateRecordInSheet_(input) {
  if (!input.ID_Rekod) {
    throw new Error('ID_Rekod diperlukan untuk mengemas kini rekod.');
  }
  return saveRecordToSheet_(input);
}

function deleteRecordFromSheet_(idRekod) {
  if (!idRekod) return false;
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = getOrCreateSheet_(ss, CONFIG.SHEET_NAME, SHEET_HEADERS);
  const rowIdx = findRowIndexById_(sheet, idRekod);
  if (rowIdx > 1) {
    sheet.deleteRow(rowIdx);
    return true;
  }
  return false;
}

function findRowIndexById_(sheet, idRekod) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return -1;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === String(idRekod).trim()) {
      return i + 2;
    }
  }
  return -1;
}

function updateDriveLinkOnRecord_(idRekod, fileUrl, fileName) {
  if (!idRekod) return;
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = getOrCreateSheet_(ss, CONFIG.SHEET_NAME, SHEET_HEADERS);
  const rowIdx = findRowIndexById_(sheet, idRekod);
  if (rowIdx > 1) {
    const urlCol = SHEET_HEADERS.indexOf('Pautan_Laporan_Drive') + 1;
    const nameCol = SHEET_HEADERS.indexOf('Nama_Fail_Drive') + 1;
    if (urlCol > 0) sheet.getRange(rowIdx, urlCol).setValue(fileUrl);
    if (nameCol > 0) sheet.getRange(rowIdx, nameCol).setValue(fileName);
  }
}

/* ============================================================================
 * FUNGSI DALAMAN: GOOGLE DRIVE (JANA & SIMPAN PDF KESELURUHAN / INDIVIDU)
 * ============================================================================ */

function createAndSaveDriveReport_(payload) {
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
  const reportType = payload.reportType || 'individu'; // 'individu' atau 'keseluruhan'
  const recordId = payload.recordId || '';
  const title = safeStr_(payload.title || 'Laporan_OPR');
  const stamp = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyyMMdd_HHmm');
  const cleanTitle = title.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_').slice(0, 50) || 'OPR';

  let blob;
  let finalFileName = payload.fileName || '';

  if (payload.htmlContent) {
    // Tukar HTML editorial/dashboard kepada fail PDF tulen terus dalam Google Apps Script
    finalFileName = finalFileName || ('Laporan_' + reportType.toUpperCase() + '_' + cleanTitle + '_' + stamp + '.pdf');
    if (!/\.pdf$/i.test(finalFileName)) finalFileName += '.pdf';
    const htmlBlob = Utilities.newBlob(payload.htmlContent, 'text/html', 'temp.html');
    blob = htmlBlob.getAs('application/pdf').setName(finalFileName);
  } else if (payload.base64Data) {
    // Sokongan muat naik terus fail PDF atau PNG resolusi tinggi dalam bentuk Base64
    const mimeType = payload.mimeType || 'application/pdf';
    const ext = mimeType === 'image/png' ? '.png' : '.pdf';
    finalFileName = finalFileName || ('Laporan_' + reportType.toUpperCase() + '_' + cleanTitle + '_' + stamp + ext);
    const bytes = Utilities.base64Decode(payload.base64Data);
    blob = Utilities.newBlob(bytes, mimeType, finalFileName);
  } else {
    throw new Error('Payload laporan memerlukan htmlContent atau base64Data.');
  }

  const file = folder.createFile(blob);
  const fileUrl = file.getUrl();
  const fileId = file.getId();

  // Rekodkan log ke helaian Log_Laporan_Drive
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const logSheet = getOrCreateSheet_(ss, CONFIG.LOG_DRIVE_SHEET, DRIVE_LOG_HEADERS);
  const logId = 'PDF-' + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyyMMdd-HHmmss');
  const nowStr = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');

  logSheet.appendRow([
    logId,
    nowStr,
    reportType === 'keseluruhan' ? 'Dashboard Keseluruhan' : 'OPR Individu',
    recordId || '-',
    title,
    finalFileName,
    fileId,
    fileUrl
  ]);

  // Jika laporan individu berkaitan dengan ID_Rekod, kemas kini pautan Drive pada baris Sheet
  if (recordId) {
    updateDriveLinkOnRecord_(recordId, fileUrl, finalFileName);
  }

  return {
    id: fileId,
    name: finalFileName,
    url: fileUrl,
    downloadUrl: 'https://drive.google.com/uc?export=download&id=' + fileId,
    reportType: reportType,
    createdAt: nowStr
  };
}

function readDriveLog_() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = getOrCreateSheet_(ss, CONFIG.LOG_DRIVE_SHEET, DRIVE_LOG_HEADERS);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  const values = sheet.getRange(1, 1, lastRow, DRIVE_LOG_HEADERS.length).getValues();
  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const item = {};
    for (let c = 0; c < DRIVE_LOG_HEADERS.length; c++) {
      let v = row[c];
      if (v instanceof Date) {
        v = Utilities.formatDate(v, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
      }
      item[DRIVE_LOG_HEADERS[c]] = v;
    }
    list.push(item);
  }
  return list.reverse();
}

function listDriveReports_() {
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
  const files = folder.getFiles();
  const out = [];
  while (files.hasNext()) {
    const f = files.next();
    out.push({
      id: f.getId(),
      name: f.getName(),
      mimeType: f.getMimeType(),
      size: f.getSize(),
      url: f.getUrl(),
      createdAt: Utilities.formatDate(f.getDateCreated(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss')
    });
  }
  return out;
}

/* ============================================================================
 * UTILITI & STATISTIK DASHBOARD
 * ============================================================================ */

function computeDashboardSummary_(records) {
  let totalPeserta = 0;
  let totalLaporanDrive = 0;
  const penganjurSet = {};

  records.forEach(function (r) {
    totalPeserta += parseFirstNumber_(r.Jumlah_Peserta_Angka || r.Bilangan_Peserta);
    if (r.Pautan_Laporan_Drive && String(r.Pautan_Laporan_Drive).indexOf('http') === 0) {
      totalLaporanDrive++;
    }
    const p = String(r.Penganjur || '').trim();
    if (p && p !== '[DATA DIPERLUKAN]') {
      penganjurSet[p] = true;
    }
  });

  return {
    jumlahRekod: records.length,
    jumlahPeserta: totalPeserta,
    jumlahLaporanDrive: totalLaporanDrive,
    jumlahUnitPenganjur: Object.keys(penganjurSet).length
  };
}

function parsePostPayload_(e) {
  if (e && e.postData && e.postData.contents) {
    try {
      return JSON.parse(e.postData.contents);
    } catch (_) {
      // Fallback jika dihantar sebagai parameter borang
    }
  }
  if (e && e.parameter && e.parameter.payload) {
    return JSON.parse(e.parameter.payload);
  }
  return (e && e.parameter) ? e.parameter : {};
}

function parseFirstNumber_(val) {
  if (typeof val === 'number' && !isNaN(val)) return val;
  const m = String(val || '').replace(/,/g, '').match(/\d+/);
  return m ? Number(m[0]) : 0;
}

function flattenList_(val) {
  if (Array.isArray(val)) return val.join(' | ');
  return safeStr_(val);
}

function flattenMetrics_(val) {
  if (Array.isArray(val)) {
    return val
      .map(function (m) {
        if (m && typeof m === 'object') return (m.angka || '') + ' | ' + (m.label || '');
        return String(m || '');
      })
      .join(' ; ');
  }
  return safeStr_(val);
}

function safeStr_(val) {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function nowIso_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ssXXX");
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
