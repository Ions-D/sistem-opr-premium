# Sistem OPR Premium (Bahasa Melayu)

Aplikasi web lengkap (tanpa kebergantungan luaran / sifar pemasangan pakej) untuk menjana **One Page Report (OPR) A4 Potret** yang kemas, tepat fakta dan mematuhi polisi logo serta gambar asal program pendidikan.

## Ciri & Modul Utama

1. **Modul 1 — Pembaca Dokumen & Pengekstrak Fasa 1 (`js/parser.js`)**
   - Membaca fail `.txt`, `.md`, `.csv`, `.docx` dan `.pdf` secara terus di pelayar atau daripada teks yang ditampal.
   - Mengekstrak hanya fakta bertulis ke dalam 10 komponen rangka rasmi tanpa mereka maklumat.
   - Menyokong **Mod AI Gemini Multimodal** (pilihan) jika pengguna membekalkan kunci API Gemini.
2. **Modul 2 — Pengesah Peraturan & Audit Kualiti (`js/validator.js`)**
   - Mengesan dan menyenaraikan semua medan `[DATA DIPERLUKAN]` di bahagian akhir rangka.
   - Mengira had patah perkataan (Tajuk ≤ 10, Ringkasan 40–60, Rumusan ≤ 30) serta mengaudit larangan teks *"lorem ipsum"*, tanda air atau bahasa Inggeris bercampur.
   - Mengunci Fasa 2 sehingga pengguna menaip pengesahan rasmi **`BUAT OPR`**.
3. **Modul 3 — Pengurus Logo, Gambar Asal & Gaya OPR Contoh (`js/media.js`)**
   - Mengekalkan logo asal 100% tanpa herotan atau lukisan semula; menyediakan **ruang kosong segi empat bersih** di kiri atas jika logo belum dimuat naik.
   - Mengurus 1 Gambar Utama dan 2–3 Gambar Sokongan dengan kawalan fokus bingkai (*Atas / Tengah / Bawah*) tanpa mengubah wajah atau identiti peserta.
   - Mengadaptasi palet warna sahaja daripada imej **OPR Contoh** tanpa menyalin teks program lama.
4. **Modul 4 — Enjin A4 Potret & Eksport 300 DPI (`js/opr-renderer.js`, `js/canvas-export.js`)**
   - Susun atur editorial premium (Biru Tua, Oren, Putih, Sentuhan Emas), melangkau medan `[DATA DIPERLUKAN]` secara automatik.
   - Eksport terus ke **PNG Resolusi Tinggi (200 / 300 DPI)** dan **PDF A4 Potret** (siap cetak).
5. **Modul 5 — Prompt Sistem Sedia Guna (`SYSTEM_PROMPT_OPR.md`, `js/prompts.js`)**
   - Menyediakan Prompt Induk Sistem, Prompt API JSON Fasa 1, Prompt Audit Fasa 2 dan Prompt Dinamik projek semasa untuk disalin dengan satu klik.

## Cara Menjalankan Aplikasi

Klik dua kali fail **`start-opr.bat`**, atau jalankan melalui PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "server.ps1" -Port 8765 -OpenBrowser
```

Kemudian buka `http://localhost:8765` di pelayar web anda.
