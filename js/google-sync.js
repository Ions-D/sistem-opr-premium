// js/google-sync.js — Modul 6: Integrasi Google Sheets (Auto-Sync Dashboard) & Google Drive (Simpan PDF)
import { isMissing } from './validator.js';

export const GOOGLE_CONFIG_DEFAULTS = {
  webAppUrl: 'https://script.google.com/macros/s/AKfycbyQpBSlnWqFRGy26IHcTvhI0Jz5urcpWLSt6ommB5fTHbYPY43bina8U7c-jh-f5Tlw/exec',
  spreadsheetId: '1eZifSByJVsCGqGdnPHiDXybbcIcbX5yjT9bx4tsti4c',
  driveFolderId: '1fzojgdJxOK0XRbpPh8MTB95iIG872Eb4',
  sheetName: 'Rekod_OPR',
  logSheetName: 'Log_Laporan_Drive'
};

export const SHEET_HEADERS = [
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

export const DRIVE_LOG_HEADERS = [
  'ID_Laporan',
  'Tarikh_Jana',
  'Jenis_Laporan',
  'ID_Rekod_Berkaitan',
  'Tajuk_Laporan',
  'Nama_Fail',
  'ID_Fail_Drive',
  'Pautan_Drive'
];

export const GOOGLE_SHEET_HEADERS_TSV = SHEET_HEADERS.join('\t');
export const DRIVE_LOG_HEADERS_TSV = DRIVE_LOG_HEADERS.join('\t');

const STORAGE_KEYS = {
  webAppUrl: 'opr_premium_gas_url',
  autoSync: 'opr_premium_auto_sync',
  localRecords: 'opr_premium_local_sheet_records',
  localDriveLogs: 'opr_premium_local_drive_logs'
};

export function loadCloudSettings() {
  const saved = localStorage.getItem(STORAGE_KEYS.webAppUrl);
  return {
    webAppUrl: (saved === null ? GOOGLE_CONFIG_DEFAULTS.webAppUrl : saved).trim(),
    autoSync: localStorage.getItem(STORAGE_KEYS.autoSync) !== 'false'
  };
}

export function saveCloudSettings({ webAppUrl, autoSync }) {
  if (webAppUrl !== undefined) {
    localStorage.setItem(STORAGE_KEYS.webAppUrl, String(webAppUrl).trim());
  }
  if (autoSync !== undefined) {
    localStorage.setItem(STORAGE_KEYS.autoSync, String(Boolean(autoSync)));
  }
}

export function isCloudConnected(url) {
  return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test((url || '').trim());
}

function parseFirstNumber(val) {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  const m = String(val || '').replace(/,/g, '').match(/\d+/);
  return m ? Number(m[0]) : 0;
}

function nowFormatted() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function oprDataToSheetRecord(oprData, existingId = '', statusOpr = 'Disahkan') {
  const safe = (v) => (isMissing(v) ? '' : String(v).trim());
  const pesertaTeks = safe(oprData.maklumat?.bilangan_peserta);
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);

  return {
    ID_Rekod: existingId || `OPR-${stamp}`,
    Tarikh_Hantar: nowFormatted(),
    Tajuk_Program: safe(oprData.tajuk) || 'Program Tanpa Tajuk',
    Tarikh_Program: safe(oprData.maklumat?.tarikh),
    Masa: safe(oprData.maklumat?.masa),
    Tempat: safe(oprData.maklumat?.tempat),
    Penganjur: safe(oprData.maklumat?.penganjur),
    Kumpulan_Sasaran: safe(oprData.maklumat?.kumpulan_sasaran),
    Bilangan_Peserta: pesertaTeks,
    Jumlah_Peserta_Angka: parseFirstNumber(pesertaTeks),
    Penyelaras: safe(oprData.peranan?.penyelaras),
    Penceramah: safe(oprData.peranan?.penceramah),
    Fasilitator: safe(oprData.peranan?.fasilitator),
    Ringkasan: safe(oprData.ringkasan),
    Objektif: (oprData.objektif || []).filter((x) => !isMissing(x)).join(' | '),
    Aktiviti_Utama: (oprData.aktiviti_utama || []).filter((x) => !isMissing(x)).join(' | '),
    Data_Utama: (oprData.data_utama || [])
      .filter((m) => m && !isMissing(m.angka) && !isMissing(m.label))
      .map((m) => `${m.angka} | ${m.label}`)
      .join(' ; '),
    Impak: safe(oprData.impak),
    Rumusan: safe(oprData.rumusan),
    Disediakan_Oleh: safe(oprData.disediakan_oleh),
    Status_OPR: statusOpr,
    Pautan_Laporan_Drive: '',
    Nama_Fail_Drive: '',
    JSON_Penuh: JSON.stringify(oprData)
  };
}

export function computeLocalSummary(records) {
  let jumlahPeserta = 0;
  let jumlahLaporanDrive = 0;
  const units = new Set();

  for (const r of records) {
    jumlahPeserta += parseFirstNumber(r.Jumlah_Peserta_Angka || r.Bilangan_Peserta);
    if (r.Pautan_Laporan_Drive) jumlahLaporanDrive++;
    const p = String(r.Penganjur || '').trim();
    if (p) units.add(p);
  }

  return {
    jumlahRekod: records.length,
    jumlahPeserta,
    jumlahLaporanDrive,
    jumlahUnitPenganjur: units.size
  };
}

function readLocalStore(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalStore(key, arr) {
  localStorage.setItem(key, JSON.stringify(arr));
}

// ============================================================================
// OPERASI API: doGet & doPost (MOD LANGSUNG GOOGLE CLOUD + SIMULASI TEMPATAN)
// ============================================================================

export async function testCloudConnection(webAppUrl) {
  if (!isCloudConnected(webAppUrl)) {
    throw new Error('URL Web App Apps Script tidak sah. Pastikan ia bermula dengan https://script.google.com/macros/s/ dan berakhir dengan /exec');
  }
  const res = await fetch(`${webAppUrl.trim()}?action=ping`, { method: 'GET' });
  if (!res.ok) throw new Error(`HTTP ${res.status} semasa menyambung ke Apps Script.`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Sambungan gagal.');
  return data;
}

export async function fetchDashboardFromSheet(webAppUrl) {
  if (isCloudConnected(webAppUrl)) {
    const res = await fetch(`${webAppUrl.trim()}?action=getDashboard&t=${Date.now()}`, { method: 'GET' });
    if (!res.ok) throw new Error(`Gagal menyegerak Google Sheet (HTTP ${res.status}).`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Ralat membaca Google Sheet.');
    return {
      mode: 'cloud',
      syncedAt: data.syncedAt || nowFormatted(),
      summary: data.summary || computeLocalSummary(data.records || []),
      records: data.records || [],
      driveReports: data.driveReports || []
    };
  }

  // Mod Simulasi Tempatan (sebelum URL Apps Script ditampal)
  const records = readLocalStore(STORAGE_KEYS.localRecords);
  const driveReports = readLocalStore(STORAGE_KEYS.localDriveLogs);
  return {
    mode: 'local',
    syncedAt: nowFormatted(),
    summary: computeLocalSummary(records),
    records,
    driveReports
  };
}

export async function submitRecordToGoogleSheet(webAppUrl, oprData, existingId = '', statusOpr = 'Disahkan') {
  const record = oprDataToSheetRecord(oprData, existingId, statusOpr);

  if (isCloudConnected(webAppUrl)) {
    // Guna text/plain supaya pelayar tidak menghantar preflight OPTIONS ke Google Apps Script
    const res = await fetch(webAppUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'saveRecord', record })
    });
    if (!res.ok) throw new Error(`Gagal menghantar rekod ke Google Sheet (HTTP ${res.status}).`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Ralat menyimpan rekod ke Google Sheet.');
    return { mode: 'cloud', record: data.record || record, message: data.message };
  }

  // Mod Simulasi Tempatan
  const list = readLocalStore(STORAGE_KEYS.localRecords);
  const idx = list.findIndex((r) => r.ID_Rekod === record.ID_Rekod);
  if (idx >= 0) {
    record.Pautan_Laporan_Drive = list[idx].Pautan_Laporan_Drive || '';
    record.Nama_Fail_Drive = list[idx].Nama_Fail_Drive || '';
    list[idx] = record;
  } else {
    list.unshift(record);
  }
  writeLocalStore(STORAGE_KEYS.localRecords, list);
  return {
    mode: 'local',
    record,
    message: 'Rekod disimpan dalam Mod Simulasi Tempatan (tampal URL Web App Apps Script untuk hantar terus ke Google Sheet anda).'
  };
}

export async function uploadPdfReportToGoogleDrive(webAppUrl, { reportType, recordId = '', title, htmlContent }) {
  const cleanTitle = (title || 'OPR').replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_').slice(0, 48) || 'OPR';
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 12);
  const fileName = `Laporan_${reportType.toUpperCase()}_${cleanTitle}_${stamp}.pdf`;

  if (isCloudConnected(webAppUrl)) {
    const res = await fetch(webAppUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'uploadReport',
        reportType,
        recordId,
        title,
        fileName,
        htmlContent
      })
    });
    if (!res.ok) throw new Error(`Gagal memuat naik laporan ke Google Drive (HTTP ${res.status}).`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Ralat menjana PDF di Google Drive.');
    return { mode: 'cloud', file: data.file, message: data.message };
  }

  // Mod Simulasi Tempatan: rekod log tempatan & sediakan pautan folder Drive pengguna
  const logs = readLocalStore(STORAGE_KEYS.localDriveLogs);
  const fakeId = `LOCAL-${stamp}`;
  const folderUrl = `https://drive.google.com/drive/folders/${GOOGLE_CONFIG_DEFAULTS.driveFolderId}`;
  const entry = {
    ID_Laporan: `PDF-${stamp}`,
    Tarikh_Jana: nowFormatted(),
    Jenis_Laporan: reportType === 'keseluruhan' ? 'Dashboard Keseluruhan' : 'OPR Individu',
    ID_Rekod_Berkaitan: recordId || '-',
    Tajuk_Laporan: title,
    Nama_Fail: fileName,
    ID_Fail_Drive: fakeId,
    Pautan_Drive: folderUrl
  };
  logs.unshift(entry);
  writeLocalStore(STORAGE_KEYS.localDriveLogs, logs);

  if (recordId) {
    const recs = readLocalStore(STORAGE_KEYS.localRecords);
    const target = recs.find((r) => r.ID_Rekod === recordId);
    if (target) {
      target.Pautan_Laporan_Drive = folderUrl;
      target.Nama_Fail_Drive = fileName;
      writeLocalStore(STORAGE_KEYS.localRecords, recs);
    }
  }

  return {
    mode: 'local',
    file: { id: fakeId, name: fileName, url: folderUrl, reportType, createdAt: entry.Tarikh_Jana },
    message: `Laporan "${fileName}" direkodkan dalam Mod Simulasi (tampal URL Web App Apps Script untuk simpan fail PDF automatik ke folder Google Drive anda).`
  };
}

// ============================================================================
// PENJANA DOKUMEN HTML -> PDF (UNTUK APPS SCRIPT getAs('application/pdf'))
// ============================================================================

export function buildIndividualOprPdfHtml(title, pngDataUrl) {
  return `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>${escapeXml(title || 'One Page Report')}</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    html, body { margin: 0; padding: 0; width: 210mm; height: 297mm; background: #ffffff; }
    img { display: block; width: 210mm; height: 297mm; object-fit: contain; }
  </style>
</head>
<body>
  <img src="${pngDataUrl}" alt="OPR A4 Potret" />
</body>
</html>`;
}

export function buildDashboardOverallPdfHtml(records, summary) {
  const generatedAt = nowFormatted();
  const rowsHtml = records.length
    ? records
        .map(
          (r, i) => `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td><strong>${escapeXml(r.Tajuk_Program || '-')}</strong><br/><span style="font-size:9px;color:#55657b;">${escapeXml(r.ID_Rekod || '')}</span></td>
        <td>${escapeXml(r.Tarikh_Program || '-')}</td>
        <td>${escapeXml(r.Tempat || '-')}</td>
        <td>${escapeXml(r.Penganjur || '-')}</td>
        <td style="text-align:center;">${escapeXml(r.Bilangan_Peserta || r.Jumlah_Peserta_Angka || '-')}</td>
        <td>${escapeXml(r.Penyelaras || '-')}</td>
        <td>${escapeXml(r.Status_OPR || 'Disahkan')}</td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="8" style="text-align:center;padding:18px;color:#55657b;">Tiada rekod program dalam Google Sheet setakat ini.</td></tr>`;

  return `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Keseluruhan Dashboard OPR</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #1a2433; margin: 0; font-size: 10.5px; }
    .header { background: #0F2544; color: #ffffff; padding: 14px 18px; border-radius: 8px; border-bottom: 4px solid #C9A24D; margin-bottom: 14px; }
    .pill { display: inline-block; background: #E86A17; color: #ffffff; font-size: 9px; font-weight: bold; padding: 3px 8px; border-radius: 4px; letter-spacing: 0.8px; }
    h1 { margin: 6px 0 3px; font-size: 18px; }
    .sub { font-size: 10px; color: #dce6f5; }
    .kpi-table { width: 100%; border-collapse: separate; border-spacing: 8px 0; margin: 0 -8px 14px; }
    .kpi-cell { width: 25%; background: #F5F7FB; border: 1px solid #d4dde9; border-top: 3px solid #E86A17; border-radius: 6px; padding: 10px; text-align: center; }
    .kpi-num { font-size: 20px; font-weight: bold; color: #0F2544; }
    .kpi-lbl { font-size: 9.5px; color: #55657b; margin-top: 2px; }
    table.data { width: 100%; border-collapse: collapse; }
    table.data th { background: #0F2544; color: #ffffff; text-align: left; padding: 7px 8px; font-size: 9.5px; border: 1px solid #0F2544; }
    table.data td { padding: 6px 8px; border: 1px solid #d4dde9; vertical-align: top; font-size: 9.5px; }
    table.data tr:nth-child(even) td { background: #f9fbfe; }
    .footer { margin-top: 14px; border-top: 1px solid #cbd6e5; padding-top: 8px; font-size: 9.5px; color: #55657b; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <span class="pill">LAPORAN DASHBOARD KESELURUHAN</span>
    <h1>Rumusan Rekod Program &amp; One Page Report (OPR)</h1>
    <div class="sub">Sumber Data: Google Sheet (${GOOGLE_CONFIG_DEFAULTS.spreadsheetId}) • Dijana pada: ${escapeXml(generatedAt)}</div>
  </div>

  <table class="kpi-table">
    <tr>
      <td class="kpi-cell"><div class="kpi-num">${summary.jumlahRekod}</div><div class="kpi-lbl">Jumlah Rekod Program</div></td>
      <td class="kpi-cell"><div class="kpi-num">${summary.jumlahPeserta}</div><div class="kpi-lbl">Jumlah Peserta Terlibat</div></td>
      <td class="kpi-cell"><div class="kpi-num">${summary.jumlahUnitPenganjur}</div><div class="kpi-lbl">Unit / Penganjur Aktif</div></td>
      <td class="kpi-cell"><div class="kpi-num">${summary.jumlahLaporanDrive}</div><div class="kpi-lbl">Laporan PDF di Google Drive</div></td>
    </tr>
  </table>

  <table class="data">
    <thead>
      <tr>
        <th style="width:32px;text-align:center;">Bil</th>
        <th style="width:24%;">Tajuk Program</th>
        <th style="width:12%;">Tarikh</th>
        <th style="width:14%;">Tempat</th>
        <th style="width:15%;">Penganjur</th>
        <th style="width:10%;text-align:center;">Peserta</th>
        <th style="width:13%;">Penyelaras</th>
        <th style="width:8%;">Status</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="footer">
    <span>Dijana secara automatik oleh Sistem OPR Premium (Integrasi Google Sheets &amp; Google Drive)</span>
    <span>Folder Drive ID: ${GOOGLE_CONFIG_DEFAULTS.driveFolderId}</span>
  </div>
</body>
</html>`;
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
