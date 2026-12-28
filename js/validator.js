// js/validator.js — Modul 2: Pengesah Peraturan OPR, Senarai [DATA DIPERLUKAN] & Audit Kualiti
import { MISSING_TOKEN } from './parser.js';

export function isMissing(val) {
  if (val === null || val === undefined) return true;
  const s = String(val).trim();
  return !s || s === MISSING_TOKEN || s.toUpperCase() === '[DATA DIPERLUKAN]';
}

export function countWords(text) {
  if (isMissing(text)) return 0;
  return String(text)
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function collectMissingFields(data) {
  const missing = [];
  if (isMissing(data.tajuk)) missing.push('1. Tajuk Program');

  const maklumatMap = [
    ['tarikh', '2. Maklumat — Tarikh'],
    ['masa', '2. Maklumat — Masa'],
    ['tempat', '2. Maklumat — Tempat'],
    ['penganjur', '2. Maklumat — Penganjur'],
    ['kumpulan_sasaran', '2. Maklumat — Kumpulan Sasaran'],
    ['bilangan_peserta', '2. Maklumat — Bilangan Peserta']
  ];
  for (const [k, label] of maklumatMap) {
    if (isMissing(data.maklumat?.[k])) missing.push(label);
  }

  const perananMap = [
    ['penyelaras', '3. Peranan — Penyelaras'],
    ['penceramah', '3. Peranan — Penceramah'],
    ['fasilitator', '3. Peranan — Fasilitator']
  ];
  for (const [k, label] of perananMap) {
    if (isMissing(data.peranan?.[k])) missing.push(label);
  }

  if (isMissing(data.ringkasan)) missing.push('4. Ringkasan Program');

  const validObj = (data.objektif || []).filter((x) => !isMissing(x));
  if (!validObj.length) missing.push('5. Objektif');

  const validAct = (data.aktiviti_utama || []).filter((x) => !isMissing(x));
  if (!validAct.length) missing.push('6. Aktiviti Utama');

  const validData = (data.data_utama || []).filter((d) => d && !isMissing(d.angka) && !isMissing(d.label));
  if (!validData.length) missing.push('7. Data Utama (angka | label)');

  if (isMissing(data.impak)) missing.push('8. Impak Program');
  if (isMissing(data.rumusan)) missing.push('9. Rumusan & Tindakan Susulan');

  if (isMissing(data.cadangan_gambar?.utama)) missing.push('10. Cadangan Gambar Utama');
  if (isMissing(data.disediakan_oleh)) missing.push('Pengaki — Disediakan oleh ([NAMA / UNIT / SEKOLAH])');

  return missing;
}

const FORBIDDEN_PATTERNS = [
  { re: /lorem\s+ipsum/i, label: 'Teks "lorem ipsum" dikesan' },
  { re: /\b(tbd|todo|sample\s+text|watermark|placeholder)\b/i, label: 'Teks pemegang tempat / tanda air dikesan' },
  {
    re: /\b(the|and|with|program\s+was|participants\s+were|summary|objective|conclusion|event\s+highlights)\b/i,
    label: 'Ayat bahasa Inggeris bercampur dikesan'
  }
];

export function auditOprData(data, mediaState) {
  const checks = [];

  // 1. Tajuk <= 10 patah perkataan
  const titleWords = countWords(data.tajuk);
  if (isMissing(data.tajuk)) {
    checks.push({ status: 'fail', title: 'Tajuk Program', detail: 'Tajuk masih [DATA DIPERLUKAN].' });
  } else if (titleWords > 10) {
    checks.push({
      status: 'warn',
      title: 'Had Tajuk Program',
      detail: `Tajuk mempunyai ${titleWords} patah perkataan (had maksimum: 10 patah perkataan).`
    });
  } else {
    checks.push({ status: 'pass', title: 'Tajuk Program', detail: `Mematuhi had (${titleWords}/10 patah perkataan).` });
  }

  // 2. Ringkasan 40-60 patah perkataan
  const sumWords = countWords(data.ringkasan);
  if (isMissing(data.ringkasan)) {
    checks.push({ status: 'warn', title: 'Ringkasan Program', detail: 'Tiada ringkasan (akan dilangkau dalam Fasa 2).' });
  } else if (sumWords < 40 || sumWords > 60) {
    checks.push({
      status: 'warn',
      title: 'Panjang Ringkasan',
      detail: `Ringkasan ialah ${sumWords} patah perkataan (sasaran optimum: 40–60 patah perkataan).`
    });
  } else {
    checks.push({ status: 'pass', title: 'Ringkasan Program', detail: `Tepat dalam julat (${sumWords} patah perkataan).` });
  }

  // 3. Objektif (2-4)
  const objCount = (data.objektif || []).filter((x) => !isMissing(x)).length;
  checks.push({
    status: objCount >= 2 && objCount <= 4 ? 'pass' : 'warn',
    title: 'Objektif Program',
    detail: objCount ? `${objCount} objektif direkodkan (sasaran: 2–4 ayat ringkas).` : 'Tiada objektif direkodkan.'
  });

  // 4. Aktiviti Utama (3-5)
  const actCount = (data.aktiviti_utama || []).filter((x) => !isMissing(x)).length;
  checks.push({
    status: actCount >= 3 && actCount <= 5 ? 'pass' : 'warn',
    title: 'Aktiviti Utama',
    detail: actCount ? `${actCount} aktiviti direkodkan (sasaran: 3–5 aktiviti sebenar).` : 'Tiada aktiviti direkodkan.'
  });

  // 5. Data Utama (3-5 angka | label)
  const metricCount = (data.data_utama || []).filter((d) => d && !isMissing(d.angka) && !isMissing(d.label)).length;
  checks.push({
    status: metricCount >= 3 && metricCount <= 5 ? 'pass' : 'warn',
    title: 'Data Utama',
    detail: metricCount ? `${metricCount} angka tepat direkodkan (sasaran: 3–5 angka | label).` : 'Tiada data angka direkodkan.'
  });

  // 6. Rumusan <= 30 patah perkataan
  const concWords = countWords(data.rumusan);
  if (isMissing(data.rumusan)) {
    checks.push({ status: 'warn', title: 'Rumusan & Tindakan Susulan', detail: 'Bertanda [DATA DIPERLUKAN] (akan dilangkau).' });
  } else if (concWords > 30) {
    checks.push({
      status: 'warn',
      title: 'Had Rumusan',
      detail: `Rumusan ialah ${concWords} patah perkataan (had maksimum: 30 patah perkataan).`
    });
  } else {
    checks.push({ status: 'pass', title: 'Rumusan & Tindakan Susulan', detail: `Mematuhi had (${concWords}/30 patah perkataan).` });
  }

  // 7. Polisi Logo (WAJIB DIPATUHI)
  if (mediaState.logo && !mediaState.forceBlankLogo) {
    checks.push({
      status: 'pass',
      title: 'Polisi Logo Asal',
      detail: `Logo asal "${mediaState.logo.name}" dikunci pada nisbah tepat tanpa lukisan semula.`
    });
  } else {
    checks.push({
      status: 'pass',
      title: 'Polisi Logo (Ruang Kosong)',
      detail: 'Ruang kosong segi empat bersih di kiri atas disediakan untuk tampalan logo manual.'
    });
  }

  // 8. Integriti Gambar Asal
  const hero = mediaState.photos.find((p) => p.role === 'utama');
  const gallery = mediaState.photos.filter((p) => p.role === 'sokongan').slice(0, 3);
  checks.push({
    status: hero ? 'pass' : 'warn',
    title: 'Gambar Asal Program',
    detail: hero
      ? `1 gambar utama & ${gallery.length} gambar sokongan asal (tiada pengubahsuaian wajah/identiti).`
      : 'Belum ada gambar utama dimuat naik.'
  });

  // 9. Semakan Larangan (Lorem ipsum, watermark, bahasa Inggeris bercampur)
  const allText = [
    data.tajuk,
    data.ringkasan,
    ...(data.objektif || []),
    ...(data.aktiviti_utama || []),
    data.impak,
    data.rumusan
  ]
    .filter((t) => !isMissing(t))
    .join(' ');

  const violations = FORBIDDEN_PATTERNS.filter((p) => p.re.test(allText)).map((p) => p.label);
  checks.push({
    status: violations.length === 0 ? 'pass' : 'fail',
    title: 'Semakan Bahasa & Larangan',
    detail: violations.length === 0 ? 'Tiada "lorem ipsum", tanda air atau bahasa bercampur dikesan.' : violations.join('; ')
  });

  // 10. Senarai [DATA DIPERLUKAN]
  const missing = collectMissingFields(data);
  checks.push({
    status: missing.length === 0 ? 'pass' : 'warn',
    title: 'Kelengkapan Medan Data',
    detail:
      missing.length === 0
        ? 'Semua medan lengkap.'
        : `${missing.length} medan bertanda [DATA DIPERLUKAN] — akan dilangkau secara bersih dalam Fasa 2.`
  });

  return { checks, missing };
}

export function formatRangkaText(data, mediaState) {
  const safe = (v) => (isMissing(v) ? MISSING_TOKEN : String(v).trim());
  const objList = (data.objektif || []).filter((x) => String(x || '').trim());
  const actList = (data.aktiviti_utama || []).filter((x) => String(x || '').trim());
  const metricList = (data.data_utama || []).filter((d) => d && (d.angka || d.label));

  const hero = mediaState?.photos?.find((p) => p.role === 'utama');
  const gallery = (mediaState?.photos || []).filter((p) => p.role === 'sokongan').slice(0, 3);

  const cadanganUtama = hero
    ? `${hero.name} (Gambar Utama)`
    : safe(data.cadangan_gambar?.utama);
  const cadanganSokongan = gallery.length
    ? gallery.map((g) => g.name).join(' | ')
    : data.cadangan_gambar?.sokongan?.length
      ? data.cadangan_gambar.sokongan.join(' | ')
      : MISSING_TOKEN;

  const missing = collectMissingFields(data);

  const lines = [
    '====================================================',
    'FASA 1 – RANGKA OPR PREMIUM (BAHASA MELAYU STANDARD)',
    '====================================================',
    '',
    `1. TAJUK PROGRAM (${countWords(data.tajuk)}/10 patah perkataan)`,
    `   ${safe(data.tajuk)}`,
    '',
    '2. MAKLUMAT PROGRAM',
    `   Tarikh           : ${safe(data.maklumat?.tarikh)}`,
    `   Masa             : ${safe(data.maklumat?.masa)}`,
    `   Tempat           : ${safe(data.maklumat?.tempat)}`,
    `   Penganjur        : ${safe(data.maklumat?.penganjur)}`,
    `   Kumpulan Sasaran : ${safe(data.maklumat?.kumpulan_sasaran)}`,
    `   Bilangan Peserta : ${safe(data.maklumat?.bilangan_peserta)}`,
    '',
    '3. PERANAN',
    `   Penyelaras  : ${safe(data.peranan?.penyelaras)}`,
    `   Penceramah  : ${safe(data.peranan?.penceramah)}`,
    `   Fasilitator : ${safe(data.peranan?.fasilitator)}`,
    '',
    `4. RINGKASAN (${countWords(data.ringkasan)} patah perkataan; sasaran 40–60)`,
    `   ${safe(data.ringkasan)}`,
    '',
    '5. OBJEKTIF',
    ...(objList.length ? objList.map((o, i) => `   ${i + 1}. ${safe(o)}`) : [`   ${MISSING_TOKEN}`]),
    '',
    '6. AKTIVITI UTAMA',
    ...(actList.length ? actList.map((a, i) => `   ${i + 1}. ${safe(a)}`) : [`   ${MISSING_TOKEN}`]),
    '',
    '7. DATA UTAMA (angka | label)',
    ...(metricList.length
      ? metricList.map((d) => `   - ${safe(d.angka)} | ${safe(d.label)}`)
      : [`   - ${MISSING_TOKEN}`]),
    '',
    '8. IMPAK',
    `   ${safe(data.impak)}`,
    '',
    `9. RUMUSAN & TINDAKAN SUSULAN (${countWords(data.rumusan)}/30 patah perkataan)`,
    `   ${safe(data.rumusan)}`,
    '',
    '10. CADANGAN GAMBAR UTAMA & GAMBAR SOKONGAN',
    `    Gambar Utama    : ${cadanganUtama}`,
    `    Gambar Sokongan : ${cadanganSokongan}`,
    '',
    `DISEDIAKAN OLEH: ${safe(data.disediakan_oleh)}`,
    '',
    '----------------------------------------------------',
    'SENARAI [DATA DIPERLUKAN]',
    '----------------------------------------------------',
    ...(missing.length ? missing.map((m) => `- ${m}`) : ['- Tiada. Semua medan lengkap.']),
    '',
    'Semak rangka di atas. Taip BUAT OPR untuk jana.'
  ];

  return lines.join('\n');
}
