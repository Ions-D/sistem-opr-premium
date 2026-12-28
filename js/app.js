// js/app.js — Pengawal Utama Aliran Kerja 2 Fasa Sistem OPR Premium
import {
  MASTER_SYSTEM_PROMPT,
  PHASE1_JSON_PROMPT,
  PHASE2_AUDIT_PROMPT,
  buildRuntimePrompt
} from './prompts.js';
import {
  MISSING_TOKEN,
  createEmptyOprData,
  readUploadedDocument,
  extractOprFromText,
  extractOprWithGemini
} from './parser.js';
import { countWords, isMissing, auditOprData, formatRangkaText } from './validator.js';
import {
  createInitialMediaState,
  getActivePalette,
  readImageFile,
  extractPaletteFromReferenceImage
} from './media.js';
import { renderOprSheet } from './opr-renderer.js';
import { exportOprToPngDataUrl } from './canvas-export.js';
import { SAMPLE_DOCUMENTS, generateDemoMediaAssets } from './sample-data.js';
import {
  GOOGLE_SHEET_HEADERS_TSV,
  loadCloudSettings,
  saveCloudSettings,
  isCloudConnected,
  testCloudConnection,
  fetchDashboardFromSheet,
  submitRecordToGoogleSheet,
  uploadPdfReportToGoogleDrive,
  buildIndividualOprPdfHtml,
  buildDashboardOverallPdfHtml
} from './google-sync.js';

const state = {
  activeTab: 'input',
  uploadedDocs: [], // [{ name, ext, text, base64, mimeType, warning }]
  rawText: '',
  oprData: createEmptyOprData(),
  currentRecordId: '',
  media: createInitialMediaState(),
  phase1Generated: false,
  phase2Unlocked: false,
  cloud: {
    ...loadCloudSettings(),
    mode: 'local',
    records: [],
    driveReports: [],
    summary: { jumlahRekod: 0, jumlahPeserta: 0, jumlahUnitPenganjur: 0, jumlahLaporanDrive: 0 },
    syncedAt: ''
  }
};

let autoSyncTimer = null;

const $ = (id) => document.getElementById(id);

let toastTimer = null;
function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
}

// ============================================================================
// INISIALISASI
// ============================================================================
function init() {
  // Isi Prompt Sistem statik
  $('prompt-master-box').value = MASTER_SYSTEM_PROMPT;
  $('prompt-json-box').value = PHASE1_JSON_PROMPT;
  $('prompt-audit-box').value = PHASE2_AUDIT_PROMPT;

  bindNavigation();
  bindInputModule();
  bindMediaModule();
  bindPhase1Editor();
  bindPhase2Controls();
  bindCloudDashboard();
  bindProjectSaveLoad();
  bindCopyButtons();

  syncAllViews();
  syncDashboardNow(false);
  restartAutoSyncTimer();
}

// ============================================================================
// NAVIGASI TAB & PENGUNCIAN FASA 2
// ============================================================================
function bindNavigation() {
  document.querySelectorAll('.step-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      switchTab(target);
    });
  });

  $('btn-back-input').addEventListener('click', () => switchTab('input'));
  $('btn-back-phase1').addEventListener('click', () => switchTab('phase1'));
}

function switchTab(tab) {
  if (tab === 'phase2' && !state.phase2Unlocked) {
    showToast('Fasa 2 terkunci. Sila semak Rangka Fasa 1 dan taip "BUAT OPR" terlebih dahulu.');
    switchTab('phase1');
    setTimeout(() => $('input-confirm-gate').focus(), 80);
    return;
  }

  state.activeTab = tab;
  document.querySelectorAll('.step-tab').forEach((btn) => {
    const isActive = btn.dataset.tab === tab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `panel-${tab}`);
  });

  if (tab === 'phase2') {
    renderPhase2();
  }
  if (tab === 'dashboard') {
    syncDashboardNow(false);
  }
  if (tab === 'prompts') {
    updateRuntimePromptView();
  }
}

function updatePhase2LockUi() {
  const tabBtn = $('tab-btn-phase2');
  const pill = $('phase2-lock-pill');
  const gateMsg = $('gate-status-msg');
  if (state.phase2Unlocked) {
    tabBtn.classList.remove('locked');
    tabBtn.classList.add('unlocked');
    pill.textContent = 'Dibuka';
    gateMsg.textContent = 'Disahkan (BUAT OPR). Fasa 2 telah dibuka dan sedia untuk eksport.';
    gateMsg.classList.add('unlocked');
  } else {
    tabBtn.classList.add('locked');
    tabBtn.classList.remove('unlocked');
    pill.textContent = 'Terkunci';
    gateMsg.innerHTML = 'Fasa 2 dikunci sehingga arahan <strong>BUAT OPR</strong> disahkan.';
    gateMsg.classList.remove('unlocked');
  }
}

// ============================================================================
// MODUL 1: INPUT DOKUMEN & EKSTRAKSI FASA 1
// ============================================================================
function bindInputModule() {
  const dropzone = $('doc-dropzone');
  const fileInput = $('input-docs');
  const textarea = $('textarea-source');

  $('btn-browse-docs').addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('click', (e) => {
    if (e.target.tagName !== 'BUTTON') fileInput.click();
  });

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer?.files?.length) handleDocumentFiles(e.dataTransfer.files);
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files?.length) handleDocumentFiles(fileInput.files);
    fileInput.value = '';
  });

  textarea.addEventListener('input', () => {
    state.rawText = textarea.value;
    updateSourceWordCount();
  });

  // Muat Data & Media Demo 1-Klik
  $('btn-load-demo').addEventListener('click', () => {
    const key = $('select-demo-doc').value;
    const sample = SAMPLE_DOCUMENTS[key] || SAMPLE_DOCUMENTS.stem_partial;
    state.uploadedDocs = [{ name: sample.fileName, ext: 'txt', text: sample.content, warning: null }];
    state.rawText = sample.content;
    $('textarea-source').value = sample.content;

    const demoMedia = generateDemoMediaAssets();
    state.media.logo = demoMedia.logo;
    state.media.forceBlankLogo = false;
    state.media.photos = demoMedia.photos;
    $('chk-blank-logo').checked = false;
    $('chk-blank-logo-p2').checked = false;

    renderDocChips();
    renderLogoPreview();
    renderPhotoManager();
    updateSourceWordCount();
    showToast(`Data demo "${sample.fileName}" bersama logo & 4 gambar berjaya dimuatkan.`);
  });

  // Jalankan Fasa 1 (Enjin Luar Talian)
  $('btn-run-phase1').addEventListener('click', () => {
    const sourceText = $('textarea-source').value.trim();
    if (!sourceText) {
      showToast('Sila muat naik fail dokumen, tampal teks, atau klik "Muat Data & Media Demo".');
      return;
    }
    state.rawText = sourceText;
    state.oprData = extractOprFromText(sourceText, state.media.photos);
    state.currentRecordId = '';
    state.phase1Generated = true;
    state.phase2Unlocked = false;
    $('input-confirm-gate').value = '';

    populatePhase1Editor();
    syncAllViews();
    switchTab('phase1');
    showToast('Rangka Fasa 1 dijana! Sila semak dan taip BUAT OPR untuk jana OPR A4.');
  });

  // Jalankan Fasa 1 (Mod AI Gemini Pilihan)
  $('btn-run-phase1-ai').addEventListener('click', async () => {
    const apiKey = $('input-gemini-key').value.trim();
    const model = $('select-gemini-model').value;
    const sourceText = $('textarea-source').value.trim();

    if (!apiKey) {
      showToast('Masukkan Kunci API Gemini dalam bahagian "Tetapan Enjin Pengekstrak" terlebih dahulu.');
      return;
    }
    if (!sourceText && !state.uploadedDocs.length) {
      showToast('Tiada teks atau fail dokumen untuk dianalisis.');
      return;
    }

    const btn = $('btn-run-phase1-ai');
    const prevLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Menganalisis dengan Gemini...';

    try {
      state.oprData = await extractOprWithGemini({
        apiKey,
        model,
        rawText: sourceText,
        rawFiles: state.uploadedDocs,
        uploadedPhotos: state.media.photos
      });
      state.phase1Generated = true;
      state.phase2Unlocked = false;
      $('input-confirm-gate').value = '';
      populatePhase1Editor();
      syncAllViews();
      switchTab('phase1');
      showToast('Rangka Fasa 1 dijana melalui Gemini API! Sila semak dan taip BUAT OPR.');
    } catch (err) {
      showToast(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = prevLabel;
    }
  });
}

async function handleDocumentFiles(fileList) {
  for (const file of Array.from(fileList)) {
    const res = await readUploadedDocument(file);
    let base64 = null;
    if (file.type === 'application/pdf' || file.type.startsWith('image/')) {
      base64 = await fileToBase64(file).catch(() => null);
    }
    state.uploadedDocs.push({
      name: res.name,
      ext: res.ext,
      text: res.text,
      base64,
      mimeType: file.type || '',
      warning: res.warning
    });
    if (res.warning) showToast(res.warning);
  }
  rebuildCombinedSourceText();
  renderDocChips();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.readAsDataURL(file);
  });
}

function rebuildCombinedSourceText() {
  const combined = state.uploadedDocs
    .map((d) => (d.text ? `--- SUMBER: ${d.name} ---\n${d.text}` : ''))
    .filter(Boolean)
    .join('\n\n');
  if (combined) {
    state.rawText = combined;
    $('textarea-source').value = combined;
  }
  updateSourceWordCount();
}

function renderDocChips() {
  const wrap = $('doc-file-list');
  wrap.innerHTML = '';
  state.uploadedDocs.forEach((doc, idx) => {
    const chip = document.createElement('span');
    chip.className = 'file-chip';
    chip.innerHTML = `<span>${escapeHtml(doc.name)}</span>`;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.textContent = '×';
    rm.title = 'Buang fail';
    rm.addEventListener('click', () => {
      state.uploadedDocs.splice(idx, 1);
      renderDocChips();
      rebuildCombinedSourceText();
    });
    chip.appendChild(rm);
    wrap.appendChild(chip);
  });
}

function updateSourceWordCount() {
  const wc = countWords($('textarea-source').value);
  $('source-word-count').textContent = `${wc} patah perkataan`;
}

// ============================================================================
// MODUL 3: PENGURUS LOGO, GAMBAR PROGRAM & OPR CONTOH
// ============================================================================
function bindMediaModule() {
  // Logo
  $('btn-browse-logo').addEventListener('click', () => $('input-logo').click());
  $('input-logo').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imgData = await readImageFile(file);
      state.media.logo = imgData;
      state.media.forceBlankLogo = false;
      $('chk-blank-logo').checked = false;
      $('chk-blank-logo-p2').checked = false;
      renderLogoPreview();
      syncAllViews();
      showToast(`Logo asal "${imgData.name}" dimuat naik tanpa ubah suai.`);
    } catch (err) {
      showToast(err.message);
    }
    e.target.value = '';
  });

  $('btn-clear-logo').addEventListener('click', () => {
    state.media.logo = null;
    renderLogoPreview();
    syncAllViews();
    showToast('Logo dikosongkan. Ruang kosong segi empat akan digunakan.');
  });

  const syncBlankToggle = (checked) => {
    state.media.forceBlankLogo = checked;
    $('chk-blank-logo').checked = checked;
    $('chk-blank-logo-p2').checked = checked;
    renderLogoPreview();
    syncAllViews();
  };
  $('chk-blank-logo').addEventListener('change', (e) => syncBlankToggle(e.target.checked));
  $('chk-blank-logo-p2').addEventListener('change', (e) => syncBlankToggle(e.target.checked));

  // Gambar Program
  $('btn-browse-photos').addEventListener('click', () => $('input-photos').click());
  $('input-photos').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      try {
        const img = await readImageFile(file);
        const hasHero = state.media.photos.some((p) => p.role === 'utama');
        const galleryCount = state.media.photos.filter((p) => p.role === 'sokongan').length;
        const role = !hasHero ? 'utama' : galleryCount < 3 ? 'sokongan' : 'simpan';
        state.media.photos.push({
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          ...img,
          role,
          focal: 'center',
          caption: ''
        });
      } catch (err) {
        showToast(err.message);
      }
    }
    renderPhotoManager();
    syncAllViews();
    e.target.value = '';
  });

  $('btn-clear-photos').addEventListener('click', () => {
    state.media.photos = [];
    renderPhotoManager();
    syncAllViews();
  });

  // OPR Contoh (Rujukan Gaya Sahaja)
  $('btn-browse-ref').addEventListener('click', () => $('input-ref-opr').click());
  $('input-ref-opr').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const img = await readImageFile(file);
      const palette = await extractPaletteFromReferenceImage(img.dataUrl, img.name);
      state.media.referenceOpr = { ...img, extractedPalette: palette };
      state.media.customPalette = palette;
      state.media.activePaletteId = 'reference';
      ensureReferencePaletteOption(palette.name);
      $('select-palette').value = 'reference';
      renderReferenceStatus();
      syncAllViews();
      showToast('Palet gaya OPR contoh diadaptasi (tiada teks program lama disalin).');
    } catch (err) {
      showToast(err.message);
    }
    e.target.value = '';
  });

  $('btn-clear-ref').addEventListener('click', () => {
    state.media.referenceOpr = null;
    state.media.customPalette = null;
    state.media.activePaletteId = 'editorial_default';
    $('select-palette').value = 'editorial_default';
    renderReferenceStatus();
    syncAllViews();
    showToast('Dikembalikan ke palet lalai Editorial Premium.');
  });
}

function ensureReferencePaletteOption(label) {
  const select = $('select-palette');
  let opt = select.querySelector('option[value="reference"]');
  if (!opt) {
    opt = document.createElement('option');
    opt.value = 'reference';
    select.prepend(opt);
  }
  opt.textContent = label;
}

function renderLogoPreview() {
  const box = $('logo-preview-box');
  const meta = $('logo-meta-info');
  if (state.media.logo && !state.media.forceBlankLogo) {
    box.innerHTML = `<img src="${state.media.logo.dataUrl}" alt="Pratonton Logo Asal" />`;
    meta.textContent = `Logo asal aktif: ${state.media.logo.name} (${state.media.logo.width}×${state.media.logo.height}px — nisbah dikunci)`;
  } else {
    box.innerHTML = `<span class="muted-mini">Ruang Kosong</span>`;
    meta.textContent = 'Status: Ruang kosong segi empat bersih disediakan di kiri atas';
  }
}

function renderPhotoManager() {
  const grid = $('photo-manager-list');
  $('photo-count-badge').textContent = `${state.media.photos.length} gambar`;
  grid.innerHTML = '';

  state.media.photos.forEach((photo, idx) => {
    const card = document.createElement('div');
    card.className = 'photo-admin-card';
    card.innerHTML = `
      <img src="${photo.dataUrl}" alt="${escapeHtml(photo.name)}" />
      <div class="photo-admin-body">
        <div class="photo-admin-name" title="${escapeHtml(photo.name)}">${escapeHtml(photo.name)}</div>
        <select class="photo-role-sel">
          <option value="utama" ${photo.role === 'utama' ? 'selected' : ''}>Gambar Utama (Hero)</option>
          <option value="sokongan" ${photo.role === 'sokongan' ? 'selected' : ''}>Gambar Sokongan (Galeri)</option>
          <option value="simpan" ${photo.role === 'simpan' ? 'selected' : ''}>Tidak Dipaparkan</option>
        </select>
        <select class="photo-focal-sel">
          <option value="center" ${photo.focal === 'center' ? 'selected' : ''}>Fokus: Tengah</option>
          <option value="top" ${photo.focal === 'top' ? 'selected' : ''}>Fokus: Atas (Elak Potong Wajah)</option>
          <option value="bottom" ${photo.focal === 'bottom' ? 'selected' : ''}>Fokus: Bawah</option>
        </select>
        <input type="text" class="photo-cap-inp" placeholder="Kapsyen ringkas (pilihan)" value="${escapeHtml(photo.caption || '')}" />
        <button type="button" class="btn btn-ghost btn-sm photo-del-btn">Padam</button>
      </div>
    `;

    card.querySelector('.photo-role-sel').addEventListener('change', (e) => {
      const nextRole = e.target.value;
      if (nextRole === 'utama') {
        state.media.photos.forEach((p) => {
          if (p.id !== photo.id && p.role === 'utama') p.role = 'sokongan';
        });
      }
      photo.role = nextRole;
      renderPhotoManager();
      syncAllViews();
    });

    card.querySelector('.photo-focal-sel').addEventListener('change', (e) => {
      photo.focal = e.target.value;
      syncAllViews();
    });

    card.querySelector('.photo-cap-inp').addEventListener('input', (e) => {
      photo.caption = e.target.value;
      syncAllViews();
    });

    card.querySelector('.photo-del-btn').addEventListener('click', () => {
      state.media.photos.splice(idx, 1);
      renderPhotoManager();
      syncAllViews();
    });

    grid.appendChild(card);
  });
}

function renderReferenceStatus() {
  const el = $('ref-opr-status');
  if (!state.media.referenceOpr || !state.media.customPalette) {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  const p = state.media.customPalette;
  el.classList.remove('hidden');
  el.innerHTML = `
    <div><strong>Rujukan Gaya Aktif:</strong> ${escapeHtml(state.media.referenceOpr.name)}</div>
    <div>Hanya palet warna diadaptasi — tiada maklumat program lama disalin.</div>
    <div class="swatch-row">
      <span class="swatch" style="background:${p.primary}" title="Utama: ${p.primary}"></span>
      <span class="swatch" style="background:${p.accent}" title="Aksen: ${p.accent}"></span>
      <span class="swatch" style="background:${p.gold}" title="Emas: ${p.gold}"></span>
      <span class="muted-mini">${p.primary} • ${p.accent} • ${p.gold}</span>
    </div>
  `;
}

// ============================================================================
// MODUL 2: PENYUNTING RANGKA FASA 1 & GERBANG PENGESAHAN BUAT OPR
// ============================================================================
function bindPhase1Editor() {
  const simpleFields = [
    ['ed-tajuk', (v) => (state.oprData.tajuk = v)],
    ['ed-tarikh', (v) => (state.oprData.maklumat.tarikh = v)],
    ['ed-masa', (v) => (state.oprData.maklumat.masa = v)],
    ['ed-tempat', (v) => (state.oprData.maklumat.tempat = v)],
    ['ed-penganjur', (v) => (state.oprData.maklumat.penganjur = v)],
    ['ed-sasaran', (v) => (state.oprData.maklumat.kumpulan_sasaran = v)],
    ['ed-peserta', (v) => (state.oprData.maklumat.bilangan_peserta = v)],
    ['ed-penyelaras', (v) => (state.oprData.peranan.penyelaras = v)],
    ['ed-penceramah', (v) => (state.oprData.peranan.penceramah = v)],
    ['ed-fasilitator', (v) => (state.oprData.peranan.fasilitator = v)],
    ['ed-ringkasan', (v) => (state.oprData.ringkasan = v)],
    ['ed-impak', (v) => (state.oprData.impak = v)],
    ['ed-rumusan', (v) => (state.oprData.rumusan = v)],
    ['ed-disediakan', (v) => (state.oprData.disediakan_oleh = v)]
  ];

  simpleFields.forEach(([id, setter]) => {
    $(id).addEventListener('input', (e) => {
      setter(e.target.value.trim() || MISSING_TOKEN);
      syncAllViews();
    });
  });

  $('ed-objektif').addEventListener('input', (e) => {
    const lines = e.target.value.split('\n').map((l) => l.trim()).filter(Boolean);
    state.oprData.objektif = lines.length ? lines : [MISSING_TOKEN];
    syncAllViews();
  });

  $('ed-aktiviti').addEventListener('input', (e) => {
    const lines = e.target.value.split('\n').map((l) => l.trim()).filter(Boolean);
    state.oprData.aktiviti_utama = lines.length ? lines : [MISSING_TOKEN];
    syncAllViews();
  });

  $('ed-data-utama').addEventListener('input', (e) => {
    const lines = e.target.value.split('\n').map((l) => l.trim()).filter(Boolean);
    const parsed = lines.map((line) => {
      if (line.includes('|')) {
        const [angka, ...rest] = line.split('|');
        return { angka: angka.trim() || MISSING_TOKEN, label: rest.join('|').trim() || MISSING_TOKEN };
      }
      return { angka: line, label: MISSING_TOKEN };
    });
    state.oprData.data_utama = parsed.length ? parsed : [{ angka: MISSING_TOKEN, label: MISSING_TOKEN }];
    syncAllViews();
  });

  // Salin Rangka Teks
  $('btn-copy-rangka').addEventListener('click', () => {
    copyText($('rangka-text-output').textContent, 'Teks Rangka Fasa 1 disalin.');
  });

  // Gerbang Pengesahan "BUAT OPR"
  const triggerConfirm = () => {
    const typed = $('input-confirm-gate').value.trim().toUpperCase();
    if (typed !== 'BUAT OPR') {
      showToast('Sila taip tepat "BUAT OPR" (tanpa tanda petik) untuk membuka Fasa 2.');
      $('input-confirm-gate').focus();
      return;
    }
    state.phase2Unlocked = true;
    updatePhase2LockUi();
    switchTab('phase2');
    showToast('OPR A4 Potret berjaya dijana berdasarkan rangka yang disahkan!');
  };

  $('btn-confirm-opr').addEventListener('click', triggerConfirm);
  $('input-confirm-gate').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      triggerConfirm();
    }
  });
}

function populatePhase1Editor() {
  const d = state.oprData;
  $('ed-tajuk').value = d.tajuk;
  $('ed-tarikh').value = d.maklumat.tarikh;
  $('ed-masa').value = d.maklumat.masa;
  $('ed-tempat').value = d.maklumat.tempat;
  $('ed-penganjur').value = d.maklumat.penganjur;
  $('ed-sasaran').value = d.maklumat.kumpulan_sasaran;
  $('ed-peserta').value = d.maklumat.bilangan_peserta;
  $('ed-penyelaras').value = d.peranan.penyelaras;
  $('ed-penceramah').value = d.peranan.penceramah;
  $('ed-fasilitator').value = d.peranan.fasilitator;
  $('ed-ringkasan').value = d.ringkasan;
  $('ed-objektif').value = (d.objektif || []).join('\n');
  $('ed-aktiviti').value = (d.aktiviti_utama || []).join('\n');
  $('ed-data-utama').value = (d.data_utama || []).map((m) => `${m.angka} | ${m.label}`).join('\n');
  $('ed-impak').value = d.impak;
  $('ed-rumusan').value = d.rumusan;
  $('ed-disediakan').value = d.disediakan_oleh;
}

function updateCountersAndAudit() {
  const d = state.oprData;

  const tWords = countWords(d.tajuk);
  setCounter('cnt-tajuk', `${tWords} / 10 patah`, tWords > 0 && tWords <= 10);

  const sWords = countWords(d.ringkasan);
  setCounter('cnt-ringkasan', `${sWords} patah (40–60)`, sWords >= 40 && sWords <= 60);

  const oCount = (d.objektif || []).filter((x) => !isMissing(x)).length;
  setCounter('cnt-objektif', `${oCount} ayat (2–4)`, oCount >= 2 && oCount <= 4);

  const aCount = (d.aktiviti_utama || []).filter((x) => !isMissing(x)).length;
  setCounter('cnt-aktiviti', `${aCount} aktiviti (3–5)`, aCount >= 3 && aCount <= 5);

  const mCount = (d.data_utama || []).filter((m) => m && !isMissing(m.angka) && !isMissing(m.label)).length;
  setCounter('cnt-data', `${mCount} metrik (3–5)`, mCount >= 3 && mCount <= 5);

  const rWords = countWords(d.rumusan);
  setCounter('cnt-rumusan', `${rWords} / 30 patah`, rWords > 0 && rWords <= 30);

  // Teks Rangka Rasmi
  const rangkaStr = formatRangkaText(d, state.media);
  $('rangka-text-output').textContent = rangkaStr;

  // Audit Kualiti
  const { checks } = auditOprData(d, state.media);
  const list = $('audit-checklist');
  list.innerHTML = '';
  let failCount = 0;
  let warnCount = 0;

  checks.forEach((c) => {
    if (c.status === 'fail') failCount++;
    if (c.status === 'warn') warnCount++;
    const li = document.createElement('li');
    li.className = `audit-item ${c.status}`;
    const tag = c.status === 'pass' ? 'LULUS' : c.status === 'warn' ? 'SEMAK' : 'PERLU BAIKI';
    li.innerHTML = `<span class="audit-tag">${tag}</span><div><strong>${escapeHtml(c.title)}:</strong> ${escapeHtml(c.detail)}</div>`;
    list.appendChild(li);
  });

  $('audit-summary-badge').textContent =
    failCount > 0 ? `${failCount} Ralat` : warnCount > 0 ? `${warnCount} Catatan` : 'Semua Lulus';

  const p2Badge = $('p2-compliance-badge');
  p2Badge.textContent = failCount > 0 ? `${failCount} Ralat Audit` : 'Lulus Audit Editorial';
}

function setCounter(id, text, isOk) {
  const el = $(id);
  el.textContent = text;
  el.classList.toggle('ok', isOk);
  el.classList.toggle('warn', !isOk);
}

// ============================================================================
// MODUL 4: FASA 2 RENDER & EKSPORT PNG 300 DPI / PDF A4
// ============================================================================
function bindPhase2Controls() {
  $('select-palette').addEventListener('change', (e) => {
    state.media.activePaletteId = e.target.value;
    if (state.phase2Unlocked) renderPhase2();
    updateRuntimePromptView();
  });

  $('btn-print-pdf').addEventListener('click', () => {
    if (!state.phase2Unlocked) return;
    renderPhase2();
    window.print();
  });

  $('btn-export-png-hd').addEventListener('click', async () => {
    if (!state.phase2Unlocked) return;
    const btn = $('btn-export-png-hd');
    const oldText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Menjana PNG A4...';
    try {
      const scale = Number($('select-export-dpi').value) || 3;
      const dataUrl = await exportOprToPngDataUrl(state.oprData, state.media, scale);
      const slug = (isMissing(state.oprData.tajuk) ? 'OPR_Premium' : state.oprData.tajuk)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 48);
      const link = document.createElement('a');
      link.download = `OPR_${slug || 'program'}_A4.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast('Fail PNG A4 Potret berjaya dimuat turun!');
    } catch (err) {
      showToast(`Gagal menjana PNG: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = oldText;
    }
  });
}

function renderPhase2() {
  renderOprSheet($('opr-preview-stage'), state.oprData, state.media);
}

// ============================================================================
// MODUL 6: DASHBOARD AUTO-SYNC GOOGLE SHEET & SIMPAN PDF KE GOOGLE DRIVE
// ============================================================================
function bindCloudDashboard() {
  $('input-gas-url').value = state.cloud.webAppUrl;
  $('chk-auto-sync').checked = state.cloud.autoSync;
  $('box-sheet-headers').value = GOOGLE_SHEET_HEADERS_TSV;

  // Muat kod penuh google-apps-script/Code.gs untuk salinan 1-klik
  fetch('google-apps-script/Code.gs')
    .then((r) => (r.ok ? r.text() : ''))
    .then((txt) => {
      if (txt) $('box-gas-code').value = txt;
    })
    .catch(() => {});

  $('btn-copy-sheet-headers').addEventListener('click', () => {
    copyText(GOOGLE_SHEET_HEADERS_TSV, 'Header Google Sheet disalin — terus paste pada sel A1!');
  });

  $('btn-copy-gas-code').addEventListener('click', () => {
    copyText($('box-gas-code').value, 'Kod penuh Google Apps Script (Code.gs) disalin.');
  });

  $('btn-save-gas-url').addEventListener('click', async () => {
    const url = $('input-gas-url').value.trim();
    saveCloudSettings({ webAppUrl: url });
    state.cloud.webAppUrl = url;

    if (!url) {
      updateCloudModeBadges();
      await syncDashboardNow(true);
      showToast('URL dikosongkan. Sistem bertukar ke Mod Simulasi Tempatan.');
      return;
    }

    const btn = $('btn-save-gas-url');
    const old = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Menguji...';
    try {
      const ping = await testCloudConnection(url);
      updateCloudModeBadges();
      await syncDashboardNow(true);
      showToast(`Berjaya sambung ke Sheet "${ping.spreadsheetName}" & Drive "${ping.driveFolderName}"!`);
    } catch (err) {
      updateCloudModeBadges();
      showToast(`Sambungan gagal: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = old;
    }
  });

  $('chk-auto-sync').addEventListener('change', (e) => {
    state.cloud.autoSync = e.target.checked;
    saveCloudSettings({ autoSync: state.cloud.autoSync });
    restartAutoSyncTimer();
    showToast(state.cloud.autoSync ? 'Auto-Sync Dashboard (30 saat) diaktifkan.' : 'Auto-Sync berkala dimatikan.');
  });

  $('btn-sync-now').addEventListener('click', () => syncDashboardNow(true));
  $('input-dashboard-search').addEventListener('input', () => renderDashboardTable());

  // Hantar Rekod OPR ke Google Sheet (daripada Fasa 1 atau Fasa 2)
  const handleSubmitRecord = async (btnEl) => {
    if (isMissing(state.oprData.tajuk)) {
      showToast('Sila jana atau isi Tajuk Program dahulu sebelum menghantar rekod.');
      return;
    }
    const old = btnEl.textContent;
    btnEl.disabled = true;
    btnEl.textContent = 'Menghantar...';
    try {
      const statusOpr = state.phase2Unlocked ? 'Disahkan' : 'Draf Fasa 1';
      const res = await submitRecordToGoogleSheet(
        state.cloud.webAppUrl,
        state.oprData,
        state.currentRecordId,
        statusOpr
      );
      state.currentRecordId = res.record.ID_Rekod;
      await syncDashboardNow(false);
      showToast(res.message);
    } catch (err) {
      showToast(err.message);
    } finally {
      btnEl.disabled = false;
      btnEl.textContent = old;
    }
  };

  $('btn-submit-sheet-p1').addEventListener('click', (e) => handleSubmitRecord(e.currentTarget));
  $('btn-submit-sheet-p2').addEventListener('click', (e) => handleSubmitRecord(e.currentTarget));

  // Jana & Simpan Laporan PDF OPR Individu -> Google Drive (Fasa 2)
  $('btn-upload-drive-p2').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const old = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Menjana PDF ke Drive...';
    try {
      // Pastikan rekod sudah dihantar ke Sheet supaya pautan Drive dipautkan pada baris Sheet
      if (!state.currentRecordId) {
        const saved = await submitRecordToGoogleSheet(state.cloud.webAppUrl, state.oprData, '', 'Disahkan');
        state.currentRecordId = saved.record.ID_Rekod;
      }
      const pngDataUrl = await exportOprToPngDataUrl(state.oprData, state.media, 2);
      const htmlContent = buildIndividualOprPdfHtml(state.oprData.tajuk, pngDataUrl);
      const res = await uploadPdfReportToGoogleDrive(state.cloud.webAppUrl, {
        reportType: 'individu',
        recordId: state.currentRecordId,
        title: state.oprData.tajuk,
        htmlContent
      });
      await syncDashboardNow(false);
      showToast(res.message);
    } catch (err) {
      showToast(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = old;
    }
  });

  // Jana Laporan PDF Dashboard Keseluruhan -> Google Drive
  $('btn-gen-overall-pdf').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const old = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Menjana Laporan PDF...';
    try {
      await syncDashboardNow(false);
      const htmlContent = buildDashboardOverallPdfHtml(state.cloud.records, state.cloud.summary);
      const res = await uploadPdfReportToGoogleDrive(state.cloud.webAppUrl, {
        reportType: 'keseluruhan',
        recordId: '',
        title: 'Dashboard_Keseluruhan_OPR',
        htmlContent
      });
      await syncDashboardNow(false);
      showToast(res.message);
    } catch (err) {
      showToast(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = old;
    }
  });

  updateCloudModeBadges();
}

function restartAutoSyncTimer() {
  clearInterval(autoSyncTimer);
  if (state.cloud.autoSync) {
    autoSyncTimer = setInterval(() => {
      if (state.activeTab === 'dashboard') {
        syncDashboardNow(false);
      }
    }, 30000);
  }
}

function updateCloudModeBadges() {
  const connected = isCloudConnected(state.cloud.webAppUrl);
  const badge = $('cloud-mode-badge');
  const navDot = $('nav-sync-badge');

  if (connected) {
    badge.textContent = 'Mod Langsung Google Cloud';
    badge.className = 'badge badge-pass';
    navDot.textContent = 'Cloud';
    navDot.classList.add('online');
  } else {
    badge.textContent = 'Mod Simulasi Tempatan';
    badge.className = 'badge badge-orange';
    navDot.textContent = 'Simulasi';
    navDot.classList.remove('online');
  }
}

async function syncDashboardNow(showFeedback = false) {
  try {
    const data = await fetchDashboardFromSheet(state.cloud.webAppUrl);
    state.cloud.mode = data.mode;
    state.cloud.records = data.records || [];
    state.cloud.driveReports = data.driveReports || [];
    state.cloud.summary = data.summary;
    state.cloud.syncedAt = data.syncedAt;

    updateCloudModeBadges();
    renderDashboardSummary();
    renderDashboardTable();
    renderDriveLogs();

    $('sync-last-time').textContent = `Segerak terakhir (${data.mode === 'cloud' ? 'Google Sheet Langsung' : 'Simulasi Tempatan'}): ${data.syncedAt}`;
    if (showFeedback) showToast('Dashboard berjaya disegerakkan.');
  } catch (err) {
    $('sync-last-time').textContent = `Ralat segerak: ${err.message}`;
    if (showFeedback) showToast(err.message);
  }
}

function renderDashboardSummary() {
  const s = state.cloud.summary;
  $('kpi-total-records').textContent = String(s.jumlahRekod || 0);
  $('kpi-total-participants').textContent = String(s.jumlahPeserta || 0);
  $('kpi-total-units').textContent = String(s.jumlahUnitPenganjur || 0);
  $('kpi-total-drive').textContent = String(Math.max(s.jumlahLaporanDrive || 0, state.cloud.driveReports.length));
}

function renderDashboardTable() {
  const tbody = $('dashboard-records-tbody');
  const query = ($('input-dashboard-search').value || '').trim().toLowerCase();

  const filtered = state.cloud.records.filter((r) => {
    if (!query) return true;
    const hay = [r.ID_Rekod, r.Tajuk_Program, r.Tempat, r.Penganjur, r.Penyelaras, r.Tarikh_Program]
      .join(' ')
      .toLowerCase();
    return hay.includes(query);
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">Tiada rekod sepadan. Isi OPR dan klik "Hantar Rekod ke Google Sheet".</td></tr>`;
    return;
  }

  tbody.innerHTML = '';
  filtered.forEach((rec) => {
    const tr = document.createElement('tr');
    const driveBadge = rec.Pautan_Laporan_Drive
      ? `<a href="${escapeHtml(rec.Pautan_Laporan_Drive)}" target="_blank" rel="noopener" class="badge badge-pass" style="text-decoration:none;">PDF Drive &nearr;</a>`
      : `<span class="badge badge-navy">${escapeHtml(rec.Status_OPR || 'Disahkan')}</span>`;

    tr.innerHTML = `
      <td><strong>${escapeHtml(rec.ID_Rekod || '-')}</strong><div class="muted-mini">${escapeHtml(rec.Tarikh_Hantar || '')}</div></td>
      <td><strong>${escapeHtml(rec.Tajuk_Program || '-')}</strong></td>
      <td>${escapeHtml(rec.Tarikh_Program || '-')}<div class="muted-mini">${escapeHtml(rec.Tempat || '')}</div></td>
      <td>${escapeHtml(rec.Penganjur || '-')}<div class="muted-mini">${escapeHtml(rec.Penyelaras || '')}</div></td>
      <td><strong>${escapeHtml(rec.Bilangan_Peserta || rec.Jumlah_Peserta_Angka || '-')}</strong></td>
      <td>${driveBadge}</td>
      <td>
        <div class="btn-row" style="gap:6px;">
          <button type="button" class="btn btn-outline btn-sm btn-open-rec">Buka OPR</button>
          <button type="button" class="btn btn-gold btn-sm btn-pdf-rec">PDF &rarr; Drive</button>
        </div>
      </td>
    `;

    tr.querySelector('.btn-open-rec').addEventListener('click', () => loadRecordIntoEditor(rec));
    tr.querySelector('.btn-pdf-rec').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const old = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Menjana...';
      try {
        loadRecordIntoEditor(rec, false);
        const pngDataUrl = await exportOprToPngDataUrl(state.oprData, state.media, 2);
        const htmlContent = buildIndividualOprPdfHtml(state.oprData.tajuk, pngDataUrl);
        const res = await uploadPdfReportToGoogleDrive(state.cloud.webAppUrl, {
          reportType: 'individu',
          recordId: rec.ID_Rekod,
          title: rec.Tajuk_Program,
          htmlContent
        });
        await syncDashboardNow(false);
        showToast(res.message);
      } catch (err) {
        showToast(err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = old;
      }
    });

    tbody.appendChild(tr);
  });
}

function loadRecordIntoEditor(rec, goToPhase2 = true) {
  let loaded = null;
  if (rec.JSON_Penuh) {
    try {
      loaded = JSON.parse(rec.JSON_Penuh);
    } catch {}
  }
  if (!loaded || !loaded.maklumat) {
    loaded = createEmptyOprData();
    loaded.tajuk = rec.Tajuk_Program || MISSING_TOKEN;
    loaded.maklumat = {
      tarikh: rec.Tarikh_Program || MISSING_TOKEN,
      masa: rec.Masa || MISSING_TOKEN,
      tempat: rec.Tempat || MISSING_TOKEN,
      penganjur: rec.Penganjur || MISSING_TOKEN,
      kumpulan_sasaran: rec.Kumpulan_Sasaran || MISSING_TOKEN,
      bilangan_peserta: rec.Bilangan_Peserta || MISSING_TOKEN
    };
    loaded.peranan = {
      penyelaras: rec.Penyelaras || MISSING_TOKEN,
      penceramah: rec.Penceramah || MISSING_TOKEN,
      fasilitator: rec.Fasilitator || MISSING_TOKEN
    };
    loaded.ringkasan = rec.Ringkasan || MISSING_TOKEN;
    loaded.objektif = rec.Objektif ? String(rec.Objektif).split('|').map((s) => s.trim()).filter(Boolean) : [MISSING_TOKEN];
    loaded.aktiviti_utama = rec.Aktiviti_Utama
      ? String(rec.Aktiviti_Utama).split('|').map((s) => s.trim()).filter(Boolean)
      : [MISSING_TOKEN];
    loaded.impak = rec.Impak || MISSING_TOKEN;
    loaded.rumusan = rec.Rumusan || MISSING_TOKEN;
    loaded.disediakan_oleh = rec.Disediakan_Oleh || MISSING_TOKEN;
  }

  state.oprData = loaded;
  state.currentRecordId = rec.ID_Rekod || '';
  state.phase1Generated = true;
  state.phase2Unlocked = true;
  populatePhase1Editor();
  syncAllViews();
  if (goToPhase2) {
    switchTab('phase2');
    showToast(`Rekod "${rec.Tajuk_Program}" dibuka dalam OPR Studio.`);
  }
}

function renderDriveLogs() {
  const wrap = $('drive-log-list');
  const logs = state.cloud.driveReports || [];
  $('drive-log-count').textContent = `${logs.length} fail`;

  if (!logs.length) {
    wrap.innerHTML = `<div class="muted-mini">Belum ada laporan PDF dijana ke Google Drive.</div>`;
    return;
  }

  wrap.innerHTML = logs
    .map(
      (f) => `
      <div class="drive-log-item">
        <div>
          <strong>${escapeHtml(f.Nama_Fail || f.Tajuk_Laporan)}</strong>
          <div class="muted-mini">${escapeHtml(f.Jenis_Laporan || 'PDF')} • ${escapeHtml(f.Tarikh_Jana || '')}</div>
        </div>
        <a href="${escapeHtml(f.Pautan_Drive || '#')}" target="_blank" rel="noopener">Buka Drive &nearr;</a>
      </div>`
    )
    .join('');
}

// ============================================================================
// SIMPAN / MUAT PROJEK JSON & PROMPT DINAMIK
// ============================================================================
function bindProjectSaveLoad() {
  $('btn-save-project').addEventListener('click', () => {
    const payload = {
      version: '1.0',
      savedAt: new Date().toISOString(),
      rawText: state.rawText,
      oprData: state.oprData,
      media: state.media,
      phase2Unlocked: state.phase2Unlocked
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'projek_opr_premium.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Fail projek JSON berjaya disimpan.');
  });

  $('input-load-project').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed.oprData) throw new Error('Struktur fail projek tidak sah.');
      state.rawText = parsed.rawText || '';
      state.oprData = parsed.oprData;
      state.media = { ...createInitialMediaState(), ...(parsed.media || {}) };
      state.phase2Unlocked = Boolean(parsed.phase2Unlocked);
      $('textarea-source').value = state.rawText;
      $('chk-blank-logo').checked = Boolean(state.media.forceBlankLogo);
      $('chk-blank-logo-p2').checked = Boolean(state.media.forceBlankLogo);
      if (state.media.customPalette) {
        ensureReferencePaletteOption(state.media.customPalette.name);
      }
      $('select-palette').value = state.media.activePaletteId || 'editorial_default';
      populatePhase1Editor();
      renderLogoPreview();
      renderPhotoManager();
      renderReferenceStatus();
      updateSourceWordCount();
      syncAllViews();
      showToast('Projek OPR berjaya dimuatkan semula.');
    } catch (err) {
      showToast(`Gagal memuat projek: ${err.message}`);
    }
    e.target.value = '';
  });
}

function bindCopyButtons() {
  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = $(btn.dataset.copyTarget);
      if (target) copyText(target.value, 'Prompt disalin ke papan keratan.');
    });
  });
}

function copyText(text, successMsg) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast(successMsg),
      () => fallbackCopy(text, successMsg)
    );
  } else {
    fallbackCopy(text, successMsg);
  }
}

function fallbackCopy(text, successMsg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
  showToast(successMsg);
}

function updateRuntimePromptView() {
  const rangka = formatRangkaText(state.oprData, state.media);
  const palette = getActivePalette(state.media);
  $('prompt-runtime-box').value = buildRuntimePrompt(rangka, state.media, palette);
}

function syncAllViews() {
  updatePhase2LockUi();
  updateCountersAndAudit();
  updateRuntimePromptView();
  if (state.phase2Unlocked) {
    renderPhase2();
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

document.addEventListener('DOMContentLoaded', init);
