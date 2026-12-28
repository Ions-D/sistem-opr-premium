// js/media.js — Modul 3: Pengurus Logo Asal, Gambar Program & Ekstrak Gaya Warna OPR Contoh

export const PALETTE_PRESETS = {
  editorial_default: {
    id: 'editorial_default',
    name: 'Editorial Premium (Lalai: Biru Tua, Oren, Putih, Emas)',
    primary: '#0F2544',
    primaryLight: '#1B3A63',
    accent: '#E86A17',
    gold: '#C9A24D',
    paper: '#FFFFFF',
    tint: '#F5F7FB',
    ink: '#1A2433',
    muted: '#55657B'
  },
  diraja_emas: {
    id: 'diraja_emas',
    name: 'Biru Diraja & Emas Rasmi',
    primary: '#0B1F3A',
    primaryLight: '#193761',
    accent: '#C9962B',
    gold: '#D8B256',
    paper: '#FFFFFF',
    tint: '#F6F8FC',
    ink: '#172030',
    muted: '#536278'
  },
  zamrud_pendidikan: {
    id: 'zamrud_pendidikan',
    name: 'Hijau Zamrud & Emas Pendidikan',
    primary: '#0E3B34',
    primaryLight: '#19574D',
    accent: '#D9721F',
    gold: '#C7A14A',
    paper: '#FFFFFF',
    tint: '#F3F8F6',
    ink: '#182825',
    muted: '#4E6762'
  },
  marun_korporat: {
    id: 'marun_korporat',
    name: 'Marun Akademik & Emas',
    primary: '#4A1525',
    primaryLight: '#6B2237',
    accent: '#D9761F',
    gold: '#C9A24D',
    paper: '#FFFFFF',
    tint: '#FAF6F7',
    ink: '#29171C',
    muted: '#6E555C'
  }
};

export function createInitialMediaState() {
  return {
    logo: null, // { name, dataUrl, width, height }
    forceBlankLogo: false,
    photos: [], // [{ id, name, dataUrl, width, height, role: 'utama'|'sokongan'|'simpan', focal: 'center'|'top'|'bottom', caption: '' }]
    referenceOpr: null, // { name, dataUrl, extractedPalette }
    activePaletteId: 'editorial_default',
    customPalette: null
  };
}

export function getActivePalette(mediaState) {
  if (mediaState.activePaletteId === 'reference' && mediaState.customPalette) {
    return mediaState.customPalette;
  }
  return PALETTE_PRESETS[mediaState.activePaletteId] || PALETTE_PRESETS.editorial_default;
}

export function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Gagal membaca fail imej ${file.name}`));
    reader.onload = () => {
      const dataUrl = reader.result;
      const img = new Image();
      img.onload = () => {
        resolve({
          name: file.name,
          dataUrl,
          width: img.naturalWidth,
          height: img.naturalHeight
        });
      };
      img.onerror = () => reject(new Error(`Fail ${file.name} bukan imej yang sah.`));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

// Ekstrak HANYA palet warna dominan daripada imej OPR contoh (tidak pernah menyalin teks program lama)
export function extractPaletteFromReferenceImage(dataUrl, fileName) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 64;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, size, size);
      const { data } = ctx.getImageData(0, 0, size, size);

      const darkBuckets = new Map();
      const accentBuckets = new Map();

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];
        if (a < 200) continue;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = max === 0 ? 0 : (max - min) / max;

        // Quantize to 16-step buckets
        const qr = Math.round(r / 16) * 16;
        const qg = Math.round(g / 16) * 16;
        const qb = Math.round(b / 16) * 16;
        const key = `${Math.min(255, qr)},${Math.min(255, qg)},${Math.min(255, qb)}`;

        if (lum >= 18 && lum <= 115 && sat >= 0.15) {
          darkBuckets.set(key, (darkBuckets.get(key) || 0) + 1);
        } else if (lum >= 70 && lum <= 215 && sat >= 0.35) {
          accentBuckets.set(key, (accentBuckets.get(key) || 0) + 1);
        }
      }

      const pickTop = (map, fallback) => {
        let best = null;
        let maxCount = 0;
        for (const [k, count] of map.entries()) {
          if (count > maxCount) {
            maxCount = count;
            best = k;
          }
        }
        if (!best) return fallback;
        const [r, g, b] = best.split(',').map(Number);
        return rgbToHex(r, g, b);
      };

      const primary = pickTop(darkBuckets, PALETTE_PRESETS.editorial_default.primary);
      const accent = pickTop(accentBuckets, PALETTE_PRESETS.editorial_default.accent);

      resolve({
        id: 'reference',
        name: `Adaptasi Gaya OPR Contoh (${fileName})`,
        primary,
        primaryLight: lightenHex(primary, 16),
        accent,
        gold: '#C9A24D',
        paper: '#FFFFFF',
        tint: '#F5F7FB',
        ink: '#1A2433',
        muted: '#55657B'
      });
    };
    img.onerror = () => resolve({ ...PALETTE_PRESETS.editorial_default });
    img.src = dataUrl;
  });
}

function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function lightenHex(hex, amount) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, ((num >> 16) & 255) + amount);
  const g = Math.min(255, ((num >> 8) & 255) + amount);
  const b = Math.min(255, (num & 255) + amount);
  return rgbToHex(r, g, b);
}
