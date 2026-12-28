// js/sample-data.js — Contoh Dokumen Rasmi & Aset Demo Terbina untuk Pengujian Aliran Kerja Penuh

export const SAMPLE_DOCUMENTS = {
  stem_partial: {
    label: 'Contoh 1: Bengkel STEM & Robotik (Ada 1 Medan Kosong untuk Uji [DATA DIPERLUKAN])',
    fileName: 'Kertas_Kerja_Bengkel_STEM_Robotik_2026.txt',
    content: `KERTAS KERJA PELAKSANAAN PROGRAM PENDIDIKAN

Tajuk Program: Bengkel Pemantapan STEM dan Robotik Sekolah Rendah Daerah

Tarikh: 18 November 2026
Masa: 8.00 pagi hingga 4.30 petang
Tempat: Dewan Seri Bestari, SK Taman Harmoni
Penganjur: Panitia Sains dan Unit Kokurikulum SK Taman Harmoni
Kumpulan Sasaran: Murid Tahun 5 dan Tahun 6 serta Guru Pembimbing
Bilangan Peserta: 120 orang peserta (108 murid, 12 guru)

Penyelaras: Cikgu Nurul Huda binti Razak
Penceramah: Ts. Ahmad Firdaus bin Karim (Pegawai Teknologi Pendidikan PPD)

Ringkasan:
Bengkel Pemantapan STEM dan Robotik Sekolah Rendah Daerah dilaksanakan bagi memperkukuh kemahiran penyelesaian masalah, pengaturcaraan asas mikropengawal dan reka bentuk kejuruteraan murid. Program anjuran Panitia Sains bersama Unit Kokurikulum SK Taman Harmoni ini menggabungkan taklimat teknikal, latihan amali berkumpulan dan pertandingan mini inovasi secara kolaboratif dalam suasana pembelajaran aktif.

Objektif:
1. Meningkatkan kefahaman murid terhadap asas pengaturcaraan blok dan litar sensor robotik.
2. Melatih kemahiran berfikir aras tinggi serta kerjasama berpasukan melalui cabaran prototaip mini.
3. Memperkasa keupayaan guru pembimbing mengendalikan kelab STEM dan robotik di sekolah.

Aktiviti Utama:
1. Sesi taklimat keselamatan makmal dan pengenalan komponen mikropengawal serta sensor ultrasonik.
2. Bengkel pemasangan kit robot pengesan garisan secara berkumpulan mengikut modul berpandu.
3. Latihan pengaturcaraan blok dan pengujian litar automatik di litar simulasi dewan.
4. Pertandingan mini cabaran laluan pintar serta sesi pembentangan prototaip setiap kumpulan.

Data Utama:
- 120 | Peserta Terlibat
- 4 | Sekolah Menyertai
- 18 | Kumpulan Inovasi
- 4 | Sesi Amali & Cabaran

Rumusan & Tindakan Susulan:
Program berjalan lancar dengan penyertaan aktif semua sekolah. Kelab STEM akan mengadakan sesi bimbingan lanjutan bulanan sebagai persediaan ke karnival inovasi negeri.

Disediakan oleh: Panitia Sains & Unit Kokurikulum, SK Taman Harmoni`
  },
  spm_complete: {
    label: 'Contoh 2: Kem Kecemerlangan Akademik SPM (Lengkap Semua Medan)',
    fileName: 'Laporan_Kem_Kecemerlangan_SPM_2026.txt',
    content: `LAPORAN PELAKSANAAN PROGRAM AKADEMIK

Tajuk Program: Kem Kecemerlangan Akademik dan Teknik Menjawab SPM

Tarikh: 10 Oktober 2026
Masa: 7.45 pagi hingga 5.00 petang
Tempat: Dewan Ilmu, SMK Seri Mutiara
Penganjur: Unit Kurikulum dan Bimbingan Kaunseling SMK Seri Mutiara
Kumpulan Sasaran: Murid Tingkatan 5 Calon SPM 2026
Bilangan Peserta: 185 orang calon SPM

Penyelaras: Puan Siti Aisyah binti Mansor
Penceramah: Encik Hafizuddin bin Omar (Guru Cemerlang Matematik Tambahan)
Fasilitator: Barisan Ketua Panitia Mata Pelajaran Teras SMK Seri Mutiara

Ringkasan:
Kem Kecemerlangan Akademik dan Teknik Menjawab SPM dianjurkan oleh Unit Kurikulum bersama Unit Bimbingan Kaunseling SMK Seri Mutiara bagi memantapkan persediaan akhir calon SPM 2026. Program sehari ini menumpukan penguasaan format pemarkahan terkini, teknik menjawab soalan berfokus KBAT serta bimbingan kumpulan kecil bersama guru mata pelajaran teras.

Objektif:
1. Mendedahkan calon SPM kepada skema pemarkahan sebenar dan kesilapan lazim peperiksaan.
2. Meningkatkan keyakinan diri murid menjawab soalan kemahiran berfikir aras tinggi secara sistematik.
3. Membantu murid menyusun jadual ulang kaji berfokus menjelang peperiksaan percubaan dan SPM.

Aktiviti Utama:
1. Ceramah motivasi hala tuju kerjaya dan pengurusan tekanan menghadapi peperiksaan.
2. Bengkel teknik menjawab kertas Matematik, Sains dan Bahasa Melayu mengikut skema terkini.
3. Klinik bimbingan kumpulan kecil bersama fasilitator panitia untuk analisis soalan lepas.
4. Sesi penetapan sasaran pencapaian individu dan ikrar kecemerlangan calon SPM.

Data Utama:
- 185 | Calon SPM Terlibat
- 12 | Fasilitator Panitia
- 4 | Slot Bengkel Berfokus
- 98% | Kadar Kehadiran Calon

Impak:
Calon SPM menunjukkan peningkatan kefahaman terhadap teknik pemarkahan kertas peperiksaan serta berjaya menyiapkan pelan ulang kaji kendiri secara terancang.

Rumusan & Tindakan Susulan:
Program mencapai objektif yang ditetapkan. Pemantauan prestasi berkala dan kelas bimbingan berfokus akan diteruskan setiap minggu sehingga peperiksaan SPM bermula.

Disediakan oleh: Unit Kurikulum, SMK Seri Mutiara`
  }
};

// Jana logo demo vektor bersih & gambar demo editorial pada Canvas (untuk ujian luar talian serta-merta)
export function generateDemoMediaAssets() {
  const logo = createDemoLogoPng();
  const photos = [
    createDemoPhotoPng({
      id: 'demo-hero',
      name: 'gambar_utama_bengkel_stem.png',
      role: 'utama',
      caption: 'Sesi pembentangan dan pengujian prototaip robotik murid di Dewan Seri Bestari',
      palette: ['#0F2544', '#1E4A7A', '#E86A17', '#C9A24D'],
      motif: 'hero'
    }),
    createDemoPhotoPng({
      id: 'demo-gal-1',
      name: 'aktiviti_pemasangan_robotik.png',
      role: 'sokongan',
      caption: 'Pemasangan kit robotik berkumpulan',
      palette: ['#13335A', '#245B8A', '#F28B30', '#E5C675'],
      motif: 'workshop'
    }),
    createDemoPhotoPng({
      id: 'demo-gal-2',
      name: 'taklimat_pengaturcaraan.png',
      role: 'sokongan',
      caption: 'Taklimat teknikal & pengaturcaraan blok',
      palette: ['#182E4F', '#2F657A', '#E86A17', '#D6B15A'],
      motif: 'briefing'
    }),
    createDemoPhotoPng({
      id: 'demo-gal-3',
      name: 'penyampaian_sijil_peserta.png',
      role: 'sokongan',
      caption: 'Sesi penyampaian sijil dan gambar kenangan',
      palette: ['#0E223D', '#324E78', '#DC7022', '#C9A24D'],
      motif: 'award'
    })
  ];
  return { logo, photos };
}

function createDemoLogoPng() {
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');

  // Transparent background with clean school shield emblem (strictly for demo testing)
  ctx.save();
  ctx.translate(120, 120);

  // Outer shield
  ctx.beginPath();
  ctx.moveTo(0, -104);
  ctx.lineTo(86, -68);
  ctx.lineTo(86, 14);
  ctx.quadraticCurveTo(86, 78, 0, 108);
  ctx.quadraticCurveTo(-86, 78, -86, 14);
  ctx.lineTo(-86, -68);
  ctx.closePath();
  ctx.fillStyle = '#0F2544';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#C9A24D';
  ctx.stroke();

  // Inner accent stripe
  ctx.beginPath();
  ctx.moveTo(-64, -46);
  ctx.lineTo(64, -46);
  ctx.lineTo(64, 8);
  ctx.quadraticCurveTo(64, 58, 0, 82);
  ctx.quadraticCurveTo(-64, 58, -64, 8);
  ctx.closePath();
  ctx.fillStyle = '#1B3A63';
  ctx.fill();

  // Gold open book motif
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(-24, -28, -46, -16);
  ctx.lineTo(-46, 20);
  ctx.quadraticCurveTo(-24, 10, 0, 22);
  ctx.quadraticCurveTo(24, 10, 46, 20);
  ctx.lineTo(46, -16);
  ctx.quadraticCurveTo(24, -28, 0, -16);
  ctx.fill();

  // Orange star accent
  ctx.fillStyle = '#E86A17';
  ctx.beginPath();
  ctx.arc(0, -40, 12, 0, Math.PI * 2);
  ctx.fill();

  // Crisp text on shield
  ctx.fillStyle = '#C9A24D';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('SKTH', 0, 56);
  ctx.restore();

  return {
    name: 'logo_sk_taman_harmoni_demo.png',
    dataUrl: canvas.toDataURL('image/png'),
    width: 240,
    height: 240
  };
}

function createDemoPhotoPng({ id, name, role, caption, palette, motif }) {
  const w = 1200;
  const h = 720;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Smooth editorial photographic-style backdrop gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, palette[0]);
  grad.addColorStop(0.55, palette[1]);
  grad.addColorStop(1, '#0A192E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural lighting circles
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.arc(w * 0.82, h * 0.2, 220, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(232,106,23,0.16)';
  ctx.beginPath();
  ctx.arc(w * 0.16, h * 0.84, 250, 0, Math.PI * 2);
  ctx.fill();

  // Clean geometric scene illustration (abstract STEM/education motif — no distorted human faces)
  ctx.strokeStyle = 'rgba(201,162,77,0.35)';
  ctx.lineWidth = 2;
  for (let gx = 80; gx < w; gx += 80) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 80; gy < h; gy += 80) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Central motif cards representing activity visuals
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRectPath(ctx, 110, 120, w - 220, h - 240, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Decorative accent bar
  ctx.fillStyle = palette[2];
  roundRectPath(ctx, 155, 175, 110, 12, 6);
  ctx.fill();

  // Motif badge
  const titles = {
    hero: ['GAMBAR UTAMA PROGRAM (DEMO)', 'Bengkel STEM & Robotik — Sesi Amali Dewan Seri Bestari'],
    workshop: ['GALERI AKTIVITI 1 (DEMO)', 'Pemasangan Kit Robotik & Sensor Ultrasonik'],
    briefing: ['GALERI AKTIVITI 2 (DEMO)', 'Taklimat Pengaturcaraan Blok & Ujian Litar'],
    award: ['GALERI AKTIVITI 3 (DEMO)', 'Pembentangan Prototaip & Penyampaian Sijil']
  };
  const [tag, subtitle] = titles[motif] || titles.hero;

  ctx.fillStyle = palette[3];
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(tag, 155, 240);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 46px "Segoe UI", Arial, sans-serif';
  wrapCanvasLine(ctx, subtitle, 155, 320, w - 340, 58);

  // Clean circuit/icon graphics on bottom right
  ctx.strokeStyle = palette[3];
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(w - 240, h - 210, 54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - 240, h - 210, 24, 0, Math.PI * 2);
  ctx.fillStyle = palette[2];
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '24px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Gantikan dengan foto sebenar program anda di Modul Muat Naik Media.', 155, h - 170);

  return {
    id,
    name,
    dataUrl: canvas.toDataURL('image/png'),
    width: w,
    height: h,
    role,
    focal: 'center',
    caption
  };
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCanvasLine(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = w;
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}
