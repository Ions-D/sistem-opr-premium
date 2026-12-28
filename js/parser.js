// js/parser.js — Modul 1: Pembaca Dokumen (.txt/.md/.docx/.pdf) & Pengekstrak Rangka OPR Fasa 1
import { PHASE1_JSON_PROMPT } from './prompts.js';

export const MISSING_TOKEN = '[DATA DIPERLUKAN]';

export function createEmptyOprData() {
  return {
    tajuk: MISSING_TOKEN,
    maklumat: {
      tarikh: MISSING_TOKEN,
      masa: MISSING_TOKEN,
      tempat: MISSING_TOKEN,
      penganjur: MISSING_TOKEN,
      kumpulan_sasaran: MISSING_TOKEN,
      bilangan_peserta: MISSING_TOKEN
    },
    peranan: {
      penyelaras: MISSING_TOKEN,
      penceramah: MISSING_TOKEN,
      fasilitator: MISSING_TOKEN
    },
    ringkasan: MISSING_TOKEN,
    objektif: [MISSING_TOKEN],
    aktiviti_utama: [MISSING_TOKEN],
    data_utama: [{ angka: MISSING_TOKEN, label: MISSING_TOKEN }],
    impak: MISSING_TOKEN,
    rumusan: MISSING_TOKEN,
    cadangan_gambar: {
      utama: MISSING_TOKEN,
      sokongan: []
    },
    disediakan_oleh: MISSING_TOKEN
  };
}

// ============================================================================
// PEMBACA FAIL DOKUMEN TANPA KEBERGANTUNGAN LUAR (.txt, .md, .csv, .docx, .pdf)
// ============================================================================

export async function readUploadedDocument(file) {
  const name = file.name || 'dokumen';
  const ext = name.split('.').pop().toLowerCase();

  if (['txt', 'md', 'csv', 'json'].includes(ext) || file.type.startsWith('text/')) {
    const text = await file.text();
    return { name, ext, text: text.trim(), method: 'teks', warning: null };
  }

  if (ext === 'docx') {
    try {
      const buf = await file.arrayBuffer();
      const text = await extractDocxText(buf);
      if (!text.trim()) {
        return {
          name,
          ext,
          text: '',
          method: 'docx',
          warning: 'Fail DOCX dibaca tetapi tiada teks dikesan.'
        };
      }
      return { name, ext, text: text.trim(), method: 'docx', warning: null };
    } catch (err) {
      return {
        name,
        ext,
        text: '',
        method: 'docx',
        warning: `Gagal membaca DOCX secara automatik (${err.message}). Sila tampal teks dokumen atau gunakan Mod AI Gemini.`
      };
    }
  }

  if (ext === 'pdf') {
    try {
      const buf = await file.arrayBuffer();
      const text = await extractPdfText(buf);
      if (text.trim().length < 30) {
        return {
          name,
          ext,
          text: text.trim(),
          method: 'pdf',
          warning:
            'PDF mungkin berbentuk imbasan gambar (scanned) atau menggunakan fon termampat. Sila semak teks diekstrak, tampal teks kertas kerja, atau aktifkan Mod AI Gemini untuk bacaan multimodal.'
        };
      }
      return { name, ext, text: text.trim(), method: 'pdf', warning: null };
    } catch (err) {
      return {
        name,
        ext,
        text: '',
        method: 'pdf',
        warning: `Gagal mengekstrak teks PDF secara terus (${err.message}). Gunakan Mod AI Gemini atau tampal teks dokumen.`
      };
    }
  }

  return {
    name,
    ext,
    text: '',
    method: 'tidak_disokong',
    warning: `Format .${ext} tidak dapat diekstrak terus secara luar talian. Muat naik fail .txt / .docx / .pdf atau tampal teks dokumen.`
  };
}

// Pure-JS DOCX (ZIP + word/document.xml) extractor using Web DecompressionStream
async function extractDocxText(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  // Locate End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Struktur ZIP DOCX tidak sah');

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');

  for (let i = 0; i < cdEntries; i++) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);

    const entryName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (entryName === 'word/document.xml') {
      const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const compressed = bytes.subarray(dataStart, dataStart + compSize);

      let xmlBytes;
      if (method === 0) {
        xmlBytes = compressed;
      } else if (method === 8) {
        xmlBytes = await inflateBytes(compressed, 'deflate-raw');
      } else {
        throw new Error(`Kaedah mampatan ZIP ${method} tidak disokong`);
      }

      const xml = decoder.decode(xmlBytes);
      return parseWordXmlToText(xml);
    }
  }

  throw new Error('word/document.xml tidak ditemui dalam fail DOCX');
}

function parseWordXmlToText(xml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');
  const paragraphs = Array.from(doc.getElementsByTagNameNS('*', 'p'));
  const lines = [];

  for (const p of paragraphs) {
    const texts = Array.from(p.getElementsByTagNameNS('*', 't'));
    const line = texts.map((t) => t.textContent || '').join('');
    if (line.trim()) lines.push(line.trim());
  }
  return lines.join('\n');
}

async function inflateBytes(compressed, format) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Pelayar tidak menyokong DecompressionStream');
  }
  const ds = new DecompressionStream(format);
  const writer = ds.writable.getWriter();
  writer.write(compressed);
  writer.close();
  const out = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(out);
}

// Lightweight pure-JS PDF text extractor (supports uncompressed & FlateDecode text streams)
async function extractPdfText(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const latin1 = new TextDecoder('latin1').decode(bytes);
  const extractedChunks = [];

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  while ((match = streamRegex.exec(latin1)) !== null) {
    const headerStart = Math.max(0, match.index - 220);
    const dictSlice = latin1.slice(headerStart, match.index);
    const rawStreamStr = match[1];
    const startOffset = match.index + match[0].indexOf(rawStreamStr);
    const streamBytes = bytes.subarray(startOffset, startOffset + rawStreamStr.length);

    let contentStr = '';
    if (/\/FlateDecode/.test(dictSlice)) {
      try {
        const inflated = await inflateBytes(streamBytes, 'deflate');
        contentStr = new TextDecoder('latin1').decode(inflated);
      } catch {
        continue;
      }
    } else if (!/\/DCTDecode|\/JPXDecode|\/CCITTFaxDecode/.test(dictSlice)) {
      contentStr = rawStreamStr;
    }

    if (contentStr && (contentStr.includes('Tj') || contentStr.includes('TJ'))) {
      const text = extractTextOperatorsFromPdfStream(contentStr);
      if (text.trim()) extractedChunks.push(text.trim());
    }
  }

  return extractedChunks.join('\n');
}

function extractTextOperatorsFromPdfStream(stream) {
  const pieces = [];
  // Match (text) Tj or [(text) -20 (text2)] TJ
  const opRegex = /\(((?:\\.|[^\\()])*)\)\s*Tj|\[((?:[\s\S]*?))\]\s*TJ/g;
  let m;
  while ((m = opRegex.exec(stream)) !== null) {
    if (m[1] !== undefined) {
      pieces.push(unescapePdfString(m[1]));
    } else if (m[2] !== undefined) {
      const inner = [];
      const strRe = /\(((?:\\.|[^\\()])*)\)/g;
      let sm;
      while ((sm = strRe.exec(m[2])) !== null) {
        inner.push(unescapePdfString(sm[1]));
      }
      if (inner.length) pieces.push(inner.join(''));
    }
  }
  return pieces.join(' ').replace(/\s{2,}/g, ' ');
}

function unescapePdfString(s) {
  return s
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, ' ')
    .replace(/\\t/g, ' ')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

// ============================================================================
// PENGEKSTRAK DETERMINISTIK BAHASA MELAYU (SIFAR HALUSINASI, LUAR TALIAN)
// ============================================================================

export function extractOprFromText(rawText, uploadedPhotos = []) {
  const data = createEmptyOprData();
  const text = (rawText || '').replace(/\r\n/g, '\n').trim();
  if (!text) return applyPhotoSuggestions(data, uploadedPhotos);

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

  // 1. Tajuk Program (maksimum 10 patah perkataan)
  const explicitTitle = matchKeyValue(text, [
    'Tajuk Program',
    'Nama Program',
    'Tajuk Aktiviti',
    'Tajuk Kertas Kerja',
    'Tajuk',
    'Program'
  ]);
  if (explicitTitle) {
    data.tajuk = trimToMaxWords(cleanValue(explicitTitle), 10);
  } else {
    // Cari baris pertama yang sesuai sebagai tajuk (bukan label umum kertas kerja sahaja)
    const candidate = lines.find(
      (l) =>
        l.length >= 8 &&
        l.length <= 120 &&
        !/^(kertas kerja|laporan aktiviti|surat rasmi|one page report|rujukan|tarikh)/i.test(l)
    );
    if (candidate) {
      data.tajuk = trimToMaxWords(candidate.replace(/^#+\s*/, '').replace(/^tajuk\s*:\s*/i, ''), 10);
    }
  }

  // 2. Maklumat Asas
  data.maklumat.tarikh =
    cleanOrMissing(matchKeyValue(text, ['Tarikh Pelaksanaan', 'Hari\\s*\\/\\s*Tarikh', 'Tarikh'])) || MISSING_TOKEN;
  data.maklumat.masa =
    cleanOrMissing(matchKeyValue(text, ['Masa Pelaksanaan', 'Masa', 'Waktu'])) || MISSING_TOKEN;
  data.maklumat.tempat =
    cleanOrMissing(matchKeyValue(text, ['Tempat Pelaksanaan', 'Tempat', 'Lokasi'])) || MISSING_TOKEN;
  data.maklumat.penganjur =
    cleanOrMissing(matchKeyValue(text, ['Penganjur', 'Anjuran', 'Unit Penganjur', 'Kelolaan'])) || MISSING_TOKEN;
  data.maklumat.kumpulan_sasaran =
    cleanOrMissing(matchKeyValue(text, ['Kumpulan Sasaran', 'Sasaran Peserta', 'Sasaran', 'Golongan Sasaran'])) ||
    MISSING_TOKEN;
  data.maklumat.bilangan_peserta =
    cleanOrMissing(matchKeyValue(text, ['Bilangan Peserta', 'Jumlah Peserta', 'Kehadiran', 'Penyertaan'])) ||
    MISSING_TOKEN;

  // 3. Peranan (DILARANG TERTUKAR PERANAN — padanan ketat setiap peranan)
  data.peranan.penyelaras =
    cleanOrMissing(matchKeyValue(text, ['Penyelaras Program', 'Penyelaras', 'Pengarah Program', 'Setiausaha Program'])) ||
    MISSING_TOKEN;
  data.peranan.penceramah =
    cleanOrMissing(matchKeyValue(text, ['Penceramah Jemputan', 'Penceramah Utama', 'Penceramah', 'Panel Penceramah'])) ||
    MISSING_TOKEN;
  data.peranan.fasilitator =
    cleanOrMissing(matchKeyValue(text, ['Ketua Fasilitator', 'Fasilitator', 'Pembimbing Bengkel'])) || MISSING_TOKEN;

  // 4. Objektif (2–4 ayat ringkas)
  const objBlock = extractSectionItems(text, ['Objektif Program', 'Objektif', 'Matlamat Program', 'Matlamat']);
  if (objBlock.length > 0) {
    data.objektif = objBlock.slice(0, 4);
  }

  // 5. Aktiviti Utama (3–5 aktiviti sebenar sahaja)
  const actBlock = extractSectionItems(text, [
    'Aktiviti Utama',
    'Pengisian Program',
    'Aktiviti',
    'Atur Cara Utama',
    'Tentatif Program',
    'Pelaksanaan Aktiviti'
  ]);
  if (actBlock.length > 0) {
    data.aktiviti_utama = actBlock.slice(0, 5);
  }

  // 6. Data Utama (3–5 angka tepat: angka | label)
  const dataItems = extractDataUtama(text, data);
  if (dataItems.length > 0) {
    data.data_utama = dataItems.slice(0, 5);
  }

  // 7. Ringkasan (40–60 patah perkataan — daripada teks eksplisit atau dibina 100% daripada fakta yang diekstrak)
  const explicitSummary = extractSectionParagraph(text, [
    'Ringkasan Program',
    'Ringkasan Eksekutif',
    'Ringkasan',
    'Sinopsis',
    'Pengenalan',
    'Latar Belakang'
  ]);
  if (explicitSummary) {
    data.ringkasan = fitWordRange(explicitSummary, 40, 60);
  } else {
    const builtSummary = buildFaithfulSummary(data);
    if (builtSummary) data.ringkasan = builtSummary;
  }

  // 8. Impak (jika tiada data rasmi, guna frasa berhemah "Peserta berpeluang...")
  const explicitImpact = extractSectionParagraph(text, [
    'Impak Program',
    'Impak',
    'Keberhasilan',
    'Kesan Program',
    'Hasil Program'
  ]);
  if (explicitImpact) {
    data.impak = explicitImpact;
  } else if (data.tajuk !== MISSING_TOKEN || data.aktiviti_utama[0] !== MISSING_TOKEN) {
    const fokus =
      data.objektif[0] && data.objektif[0] !== MISSING_TOKEN
        ? data.objektif[0].replace(/\.$/, '').replace(/^(untuk|bagi)\s+/i, '')
        : 'meningkatkan pengetahuan, kemahiran dan penglibatan aktif melalui sesi yang dilaksanakan';
    data.impak = `Peserta berpeluang ${fokus.charAt(0).toLowerCase() + fokus.slice(1)} sepanjang pelaksanaan program ini.`;
  }

  // 9. Rumusan & tindakan susulan (maksimum 30 patah perkataan)
  const explicitConclusion = extractSectionParagraph(text, [
    'Rumusan & Tindakan Susulan',
    'Rumusan dan Tindakan Susulan',
    'Rumusan',
    'Tindakan Susulan',
    'Penutup',
    'Cadangan Penambahbaikan'
  ]);
  if (explicitConclusion) {
    data.rumusan = trimToMaxWords(explicitConclusion, 30);
  }

  // 10. Disediakan oleh
  const preparedBy = matchKeyValue(text, ['Disediakan oleh', 'Disediakan Oleh', 'Pelapor']);
  if (preparedBy) {
    data.disediakan_oleh = cleanValue(preparedBy);
  } else if (data.maklumat.penganjur !== MISSING_TOKEN) {
    data.disediakan_oleh = data.maklumat.penganjur;
  }

  return applyPhotoSuggestions(data, uploadedPhotos);
}

function matchKeyValue(text, labels) {
  for (const label of labels) {
    const re = new RegExp(`(?:^|\\n)\\s*(?:\\d+\\.?\\s*|[-•*]\\s*)?${label}\\s*[:\\-–]\\s*(.+)`, 'i');
    const m = text.match(re);
    if (m && m[1] && m[1].trim()) {
      return m[1].trim();
    }
  }
  return null;
}

const ALL_SECTION_HEADERS = [
  'Tajuk Program',
  'Nama Program',
  'Maklumat Program',
  'Maklumat',
  'Peranan',
  'Ringkasan Program',
  'Ringkasan Eksekutif',
  'Ringkasan',
  'Sinopsis',
  'Pengenalan',
  'Latar Belakang',
  'Objektif Program',
  'Objektif',
  'Matlamat Program',
  'Matlamat',
  'Aktiviti Utama',
  'Pengisian Program',
  'Aktiviti',
  'Atur Cara Utama',
  'Tentatif Program',
  'Pelaksanaan Aktiviti',
  'Data Utama',
  'Statistik',
  'Perangkaan',
  'Pencapaian',
  'Impak Program',
  'Impak',
  'Keberhasilan',
  'Kesan Program',
  'Rumusan & Tindakan Susulan',
  'Rumusan dan Tindakan Susulan',
  'Rumusan',
  'Tindakan Susulan',
  'Penutup',
  'Cadangan Penambahbaikan',
  'Cadangan Gambar',
  'Disediakan oleh',
  'Disemak oleh',
  'Disahkan oleh'
];

function isSectionHeaderLine(line) {
  const cleaned = line.replace(/^[\d.)\-\s#*]+/, '').replace(/:.*$/, '').trim();
  return ALL_SECTION_HEADERS.some((h) => h.toLowerCase() === cleaned.toLowerCase());
}

function extractSectionLines(text, targetHeaders) {
  const lines = text.split('\n');
  let capturing = false;
  const collected = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (capturing && collected.length > 0) {
        // Allow single blank line only if next line is bullet, otherwise keep scanning
      }
      continue;
    }

    const stripped = line.replace(/^[\d.)\-\s#*]+/, '');
    const matchedTarget = targetHeaders.find((h) => {
      const re = new RegExp(`^${escapeRegExp(h)}\\s*(?::|$|\\s*-)`, 'i');
      return re.test(stripped);
    });

    if (matchedTarget) {
      capturing = true;
      const inlineContent = stripped.replace(new RegExp(`^${escapeRegExp(matchedTarget)}\\s*[:\\-–]?\\s*`, 'i'), '').trim();
      if (inlineContent) collected.push(inlineContent);
      continue;
    }

    if (capturing) {
      if (isSectionHeaderLine(line)) break;
      // Stop if line looks like another Key: Value metadata field when collecting non-data sections
      if (/^(Tarikh|Masa|Tempat|Penganjur|Kumpulan Sasaran|Bilangan Peserta|Penyelaras|Penceramah|Fasilitator|Disediakan oleh)\s*:/i.test(line)) {
        break;
      }
      collected.push(line);
    }
  }

  return collected;
}

function extractSectionItems(text, targetHeaders) {
  const lines = extractSectionLines(text, targetHeaders);
  if (!lines.length) return [];

  const items = [];
  for (const line of lines) {
    const cleaned = line
      .replace(/^(\d+[.)]|[a-zA-Z][.)]|[-•*▪▫])\s+/, '')
      .trim();
    if (cleaned.length >= 4) items.push(cleaned);
  }
  return items;
}

function extractSectionParagraph(text, targetHeaders) {
  const lines = extractSectionLines(text, targetHeaders);
  if (!lines.length) return null;
  const joined = lines
    .map((l) => l.replace(/^(\d+[.)]|[-•*])\s+/, '').trim())
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return joined || null;
}

function extractDataUtama(text, data) {
  const results = [];
  const seen = new Set();

  const pushMetric = (angka, label) => {
    const a = (angka || '').trim();
    const l = (label || '').trim().replace(/^[-:–|]\s*/, '');
    if (!a || !l) return;
    const key = `${a.toLowerCase()}|${l.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push({ angka: a, label: l });
  };

  // 1. Explicit "Data Utama / Statistik" section with "angka | label" or "angka - label" or "label: angka"
  const sectionLines = extractSectionLines(text, ['Data Utama', 'Statistik Program', 'Statistik', 'Perangkaan', 'Angka Utama']);
  for (const raw of sectionLines) {
    const line = raw.replace(/^(\d+[.)]|[-•*])\s+/, '').trim();
    if (line.includes('|')) {
      const [left, right] = line.split('|').map((s) => s.trim());
      if (/\d/.test(left)) pushMetric(left, right);
      else if (/\d/.test(right)) pushMetric(right, left);
    } else if (/^(RM\s*[\d,.]+|\d[\d,.]*\s*%?)\s*[-–:]\s*(.+)$/i.test(line)) {
      const m = line.match(/^(RM\s*[\d,.]+|\d[\d,.]*\s*%?)\s*[-–:]\s*(.+)$/i);
      pushMetric(m[1], m[2]);
    } else if (/^(.+?)\s*[:–-]\s*(RM\s*[\d,.]+|\d[\d,.]*\s*(?:%|orang|buah|jam|hari|sesi|kumpulan|sekolah|peserta|murid|guru)?)$/i.test(line)) {
      const m = line.match(/^(.+?)\s*[:–-]\s*(RM\s*[\d,.]+|\d[\d,.]*\s*(?:%|orang|buah|jam|hari|sesi|kumpulan|sekolah|peserta|murid|guru)?)$/i);
      pushMetric(m[2], m[1]);
    }
  }

  // 2. Fallback strictly from written facts (never invent numbers!)
  if (results.length < 3) {
    if (data.maklumat.bilangan_peserta !== MISSING_TOKEN) {
      const m = data.maklumat.bilangan_peserta.match(/(\d[\d,.]*)/);
      if (m) pushMetric(m[1], 'Peserta Terlibat');
    }
    const patternMatches = [
      { re: /(\d[\d,.]*)\s*(?:buah\s+)?sekolah/i, label: 'Sekolah Terlibat' },
      { re: /(\d[\d,.]*)\s*(?:orang\s+)?guru/i, label: 'Guru Terlibat' },
      { re: /(\d[\d,.]*)\s*(?:orang\s+)?murid/i, label: 'Murid Terlibat' },
      { re: /(\d[\d,.]*)\s*(?:buah\s+)?kumpulan/i, label: 'Kumpulan Peserta' },
      { re: /(\d[\d,.]*)\s*(?:sesi|slot|bengkel)/i, label: 'Sesi / Slot Pengisian' },
      { re: /(\d[\d,.]*)\s*jam/i, label: 'Jam Pelaksanaan' },
      { re: /(RM\s*[\d,.]+)/i, label: 'Peruntukan / Kos' },
      { re: /(\d[\d,.]*\s*%)\s*(?:kehadiran|pencapaian|kepuasan)/i, label: 'Kadar Pencapaian' }
    ];
    for (const pm of patternMatches) {
      if (results.length >= 5) break;
      const m = text.match(pm.re);
      if (m) pushMetric(m[1], pm.label);
    }
  }

  return results;
}

function buildFaithfulSummary(data) {
  const parts = [];
  if (data.tajuk !== MISSING_TOKEN) {
    let sentence = `${data.tajuk} telah dilaksanakan`;
    if (data.maklumat.tarikh !== MISSING_TOKEN) sentence += ` pada ${data.maklumat.tarikh}`;
    if (data.maklumat.tempat !== MISSING_TOKEN) sentence += ` di ${data.maklumat.tempat}`;
    if (data.maklumat.penganjur !== MISSING_TOKEN) sentence += ` anjuran ${data.maklumat.penganjur}`;
    parts.push(`${sentence}.`);
  }

  if (data.maklumat.bilangan_peserta !== MISSING_TOKEN || data.maklumat.kumpulan_sasaran !== MISSING_TOKEN) {
    const peserta = data.maklumat.bilangan_peserta !== MISSING_TOKEN ? data.maklumat.bilangan_peserta : '';
    const sasaran = data.maklumat.kumpulan_sasaran !== MISSING_TOKEN ? data.maklumat.kumpulan_sasaran : '';
    const gabungan = [peserta, sasaran].filter(Boolean).join(' daripada ');
    parts.push(`Program ini melibatkan ${gabungan}.`);
  }

  const validActs = data.aktiviti_utama.filter((a) => a && a !== MISSING_TOKEN);
  if (validActs.length > 0) {
    parts.push(`Antara pengisian utama yang dijalankan termasuk ${validActs.slice(0, 3).join(', ')}.`);
  }

  const validObj = data.objektif.filter((o) => o && o !== MISSING_TOKEN);
  if (validObj.length > 0) {
    parts.push(`Pelaksanaan ini bertujuan ${validObj[0].replace(/^(untuk|bagi)\s+/i, '').replace(/\.$/, '')}.`);
  }

  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (!joined) return null;
  return trimToMaxWords(joined, 60);
}

function applyPhotoSuggestions(data, uploadedPhotos) {
  const hero = uploadedPhotos.find((p) => p.role === 'utama');
  const gallery = uploadedPhotos.filter((p) => p.role === 'sokongan').slice(0, 3);

  data.cadangan_gambar = {
    utama: hero
      ? `${hero.name} — gambar utama suasana rasmi / aktiviti teras program`
      : uploadedPhotos[0]
        ? `${uploadedPhotos[0].name} — dicadangkan sebagai gambar utama`
        : MISSING_TOKEN,
    sokongan: gallery.length
      ? gallery.map((g, i) => `${g.name} — gambar sokongan ${i + 1}`)
      : uploadedPhotos.slice(1, 4).map((g, i) => `${g.name} — gambar sokongan ${i + 1}`)
  };
  return data;
}

function cleanValue(val) {
  return val.replace(/\s+/g, ' ').trim();
}

function cleanOrMissing(val) {
  if (!val) return MISSING_TOKEN;
  const cleaned = cleanValue(val);
  return cleaned.length ? cleaned : MISSING_TOKEN;
}

function trimToMaxWords(str, maxWords) {
  const words = str.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return str.trim();
  return words.slice(0, maxWords).join(' ').replace(/[,;:\-]+$/, '');
}

function fitWordRange(str, _minWords, maxWords) {
  const clean = str.replace(/\s+/g, ' ').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return clean;
  // Potong pada ayat terdekat dalam lingkungan maxWords
  const sliced = words.slice(0, maxWords).join(' ');
  const lastPeriod = sliced.lastIndexOf('.');
  if (lastPeriod > sliced.length * 0.65) {
    return sliced.slice(0, lastPeriod + 1).trim();
  }
  return sliced.replace(/[,;:\-]+$/, '') + '.';
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ============================================================================
// MOD PILIHAN: PENGEKSTRAKAN MULTIMODAL GEMINI API (APABILA KUNCI API DIBEKALKAN)
// ============================================================================

export async function extractOprWithGemini({ apiKey, model = 'gemini-2.5-flash', rawText = '', rawFiles = [], uploadedPhotos = [] }) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('Kunci API Gemini diperlukan untuk Mod AI.');
  }

  const parts = [{ text: PHASE1_JSON_PROMPT }];

  if (rawText && rawText.trim()) {
    parts.push({ text: `\n--- TEKS DOKUMEN SUMBER ---\n${rawText.trim()}` });
  }

  for (const rf of rawFiles) {
    if (rf.base64 && rf.mimeType && (rf.mimeType === 'application/pdf' || rf.mimeType.startsWith('image/'))) {
      parts.push({
        inlineData: {
          mimeType: rf.mimeType,
          data: rf.base64
        }
      });
    }
  }

  if (uploadedPhotos.length) {
    parts.push({
      text: `\nSenarai fail gambar dimuat naik pengguna:\n${uploadedPhotos.map((p, i) => `${i + 1}. ${p.name} (peranan: ${p.role})`).join('\n')}`
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Ralat Gemini API (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = await res.json();
  const contentText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!contentText) throw new Error('Tiada respons teks daripada Gemini API.');

  const cleanedJson = contentText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleanedJson);
  return normalizeOprData(parsed, uploadedPhotos);
}

export function normalizeOprData(raw, uploadedPhotos = []) {
  const base = createEmptyOprData();
  const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : MISSING_TOKEN);

  base.tajuk = str(raw?.tajuk);
  base.maklumat = {
    tarikh: str(raw?.maklumat?.tarikh),
    masa: str(raw?.maklumat?.masa),
    tempat: str(raw?.maklumat?.tempat),
    penganjur: str(raw?.maklumat?.penganjur),
    kumpulan_sasaran: str(raw?.maklumat?.kumpulan_sasaran),
    bilangan_peserta: str(raw?.maklumat?.bilangan_peserta)
  };
  base.peranan = {
    penyelaras: str(raw?.peranan?.penyelaras),
    penceramah: str(raw?.peranan?.penceramah),
    fasilitator: str(raw?.peranan?.fasilitator)
  };
  base.ringkasan = str(raw?.ringkasan);
  base.objektif = Array.isArray(raw?.objektif) && raw.objektif.length ? raw.objektif.map(str) : [MISSING_TOKEN];
  base.aktiviti_utama =
    Array.isArray(raw?.aktiviti_utama) && raw.aktiviti_utama.length ? raw.aktiviti_utama.map(str) : [MISSING_TOKEN];
  base.data_utama =
    Array.isArray(raw?.data_utama) && raw.data_utama.length
      ? raw.data_utama.map((d) => ({ angka: str(d?.angka), label: str(d?.label) }))
      : [{ angka: MISSING_TOKEN, label: MISSING_TOKEN }];
  base.impak = str(raw?.impak);
  base.rumusan = str(raw?.rumusan);
  base.disediakan_oleh = str(raw?.disediakan_oleh);

  if (raw?.cadangan_gambar) {
    base.cadangan_gambar = {
      utama: str(raw.cadangan_gambar.utama),
      sokongan: Array.isArray(raw.cadangan_gambar.sokongan) ? raw.cadangan_gambar.sokongan.filter(Boolean) : []
    };
  } else {
    applyPhotoSuggestions(base, uploadedPhotos);
  }
  return base;
}
