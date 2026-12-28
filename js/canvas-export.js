// js/canvas-export.js — Penjana Imej PNG Resolusi Tinggi A4 Potret (100% Luar Talian, Sifar Herotan Logo & Gambar)
import { isMissing } from './validator.js';
import { getActivePalette } from './media.js';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawCoverImage(ctx, img, x, y, w, h, r, focal = 'center') {
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    if (focal === 'top') sy = (img.naturalHeight - sh) * 0.15;
    else if (focal === 'bottom') sy = (img.naturalHeight - sh) * 0.85;
    else sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

// Logo WAJIB dikekalkan tepat pada nisbah asal (object-fit: contain, sifar herotan)
function drawContainImage(ctx, img, x, y, w, h) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let dw = w;
  let dh = h;
  let dx = x;
  let dy = y;
  if (imgRatio > boxRatio) {
    dh = w / imgRatio;
    dy = y + (h - dh) / 2;
  } else {
    dw = h * imgRatio;
    dx = x + (w - dw) / 2;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
}

function wrapLines(ctx, text, maxW, maxLines = 10) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxW && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

export async function exportOprToPngDataUrl(data, mediaState, dpiScale = 2) {
  // Asas 794 x 1123 (A4 @ 96 DPI). Pada dpiScale=3 -> 2382 x 3369 (~300 DPI siap cetak)
  const W = 794;
  const H = 1123;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * dpiScale);
  canvas.height = Math.round(H * dpiScale);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpiScale, dpiScale);

  const palette = getActivePalette(mediaState);
  const hero = mediaState.photos.find((p) => p.role === 'utama');
  const gallery = mediaState.photos.filter((p) => p.role === 'sokongan').slice(0, 3);

  // Pra-muat semua imej asal
  const [logoImg, heroImg, ...galImgs] = await Promise.all([
    mediaState.logo && !mediaState.forceBlankLogo ? loadImage(mediaState.logo.dataUrl).catch(() => null) : null,
    hero ? loadImage(hero.dataUrl).catch(() => null) : null,
    ...gallery.map((g) => loadImage(g.dataUrl).catch(() => null))
  ]);

  // Latar kertas putih bersih
  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, W, H);

  // Jalur hiasan atas (Biru Tua + Oren + Emas)
  ctx.fillStyle = palette.primary;
  ctx.fillRect(0, 0, W * 0.68, 8);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(W * 0.68, 0, W * 0.2, 8);
  ctx.fillStyle = palette.gold;
  ctx.fillRect(W * 0.88, 0, W * 0.12, 8);

  const padX = 34;
  const contentW = W - padX * 2;
  let y = 20;

  // =========================================================================
  // 1. PENGEPALA (LOGO KIRI + LABEL ONE PAGE REPORT + TAJUK PROGRAM)
  // =========================================================================
  const headerH = 104;
  ctx.fillStyle = palette.primary;
  roundRect(ctx, padX, y, contentW, headerH, 10);
  ctx.fill();

  // Garis emas halus bawah pengepala
  ctx.fillStyle = palette.gold;
  ctx.fillRect(padX + 14, y + headerH - 4, contentW - 28, 3);

  // Kotak Logo (Kiri)
  const logoBoxX = padX + 16;
  const logoBoxY = y + 14;
  const logoBoxW = 74;
  const logoBoxH = 74;
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, logoBoxX, logoBoxY, logoBoxW, logoBoxH, 8);
  ctx.fill();

  if (logoImg) {
    drawContainImage(ctx, logoImg, logoBoxX + 5, logoBoxY + 5, logoBoxW - 10, logoBoxH - 10);
  } else {
    // Ruang kosong segi empat bersih (tiada logo rekaan)
    ctx.strokeStyle = 'rgba(15, 37, 68, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(logoBoxX + 4, logoBoxY + 4, logoBoxW - 8, logoBoxH - 8);
  }

  // Label ONE PAGE REPORT & Tajuk
  const tx = logoBoxX + logoBoxW + 18;
  const titleMaxW = contentW - (tx - padX) - 18;

  ctx.fillStyle = palette.accent;
  roundRect(ctx, tx, y + 15, 134, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 10px "Segoe UI", Arial, sans-serif';
  ctx.fillText('ONE PAGE REPORT', tx + 11, y + 28.5);

  ctx.fillStyle = palette.gold;
  ctx.fillRect(tx + 144, y + 24.5, Math.max(40, titleMaxW - 144), 1.5);

  if (!isMissing(data.tajuk)) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 20px "Segoe UI", Arial, sans-serif';
    const titleLines = wrapLines(ctx, data.tajuk, titleMaxW, 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, tx, y + 60 + idx * 24);
    });
  }

  y += headerH + 12;

  // =========================================================================
  // 2. GAMBAR UTAMA BESAR
  // =========================================================================
  const hasGallery = galImgs.some(Boolean);
  const heroH = hasGallery ? 178 : 225;
  if (heroImg) {
    drawCoverImage(ctx, heroImg, padX, y, contentW, heroH, 10, hero.focal || 'center');
    ctx.strokeStyle = 'rgba(15,37,68,0.12)';
    ctx.lineWidth = 1;
    roundRect(ctx, padX, y, contentW, heroH, 10);
    ctx.stroke();

    if (hero.caption) {
      const capH = 26;
      ctx.fillStyle = 'rgba(15, 37, 68, 0.78)';
      roundRect(ctx, padX, y + heroH - capH, contentW, capH, 0);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '500 10.5px "Segoe UI", Arial, sans-serif';
      const capLine = wrapLines(ctx, hero.caption, contentW - 24, 1)[0] || '';
      ctx.fillText(capLine, padX + 12, y + heroH - 9);
    }
    y += heroH + 12;
  }

  // =========================================================================
  // 3. KAD MAKLUMAT BESERTA IKON & PERANAN
  // =========================================================================
  const infoEntries = [
    ['TARIKH', data.maklumat?.tarikh],
    ['MASA', data.maklumat?.masa],
    ['TEMPAT', data.maklumat?.tempat],
    ['PENGANJUR', data.maklumat?.penganjur],
    ['KUMPULAN SASARAN', data.maklumat?.kumpulan_sasaran],
    ['BILANGAN PESERTA', data.maklumat?.bilangan_peserta]
  ].filter(([, v]) => !isMissing(v));

  if (infoEntries.length) {
    const cols = 3;
    const gap = 8;
    const cardW = (contentW - gap * (cols - 1)) / cols;
    const cardH = 48;
    const rows = Math.ceil(infoEntries.length / cols);

    infoEntries.forEach(([label, val], idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = padX + col * (cardW + gap);
      const cy = y + row * (cardH + gap);

      ctx.fillStyle = palette.tint;
      roundRect(ctx, cx, cy, cardW, cardH, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,37,68,0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Accent dot icon
      ctx.fillStyle = palette.accent;
      roundRect(ctx, cx + 8, cy + 11, 4, 26, 2);
      ctx.fill();

      ctx.fillStyle = palette.muted;
      ctx.font = '700 8.5px "Segoe UI", Arial, sans-serif';
      ctx.fillText(label, cx + 18, cy + 17);

      ctx.fillStyle = palette.ink;
      ctx.font = '600 10.2px "Segoe UI", Arial, sans-serif';
      const vLines = wrapLines(ctx, val, cardW - 26, 2);
      vLines.forEach((vl, vi) => ctx.fillText(vl, cx + 18, cy + 31 + vi * 12));
    });
    y += rows * (cardH + gap) + 2;
  }

  const roleEntries = [
    ['Penyelaras', data.peranan?.penyelaras],
    ['Penceramah', data.peranan?.penceramah],
    ['Fasilitator', data.peranan?.fasilitator]
  ].filter(([, v]) => !isMissing(v));

  if (roleEntries.length) {
    const stripH = 28;
    ctx.fillStyle = '#FDF8EE';
    roundRect(ctx, padX, y, contentW, stripH, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,162,77,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const roleText = roleEntries.map(([r, v]) => `${r}: ${v}`).join('   |   ');
    ctx.fillStyle = palette.primary;
    ctx.font = '600 9.8px "Segoe UI", Arial, sans-serif';
    const rLine = wrapLines(ctx, roleText, contentW - 20, 1)[0] || '';
    ctx.fillText(rLine, padX + 10, y + 17.5);
    y += stripH + 10;
  } else {
    y += 6;
  }

  // =========================================================================
  // 4. RINGKASAN PROGRAM
  // =========================================================================
  if (!isMissing(data.ringkasan)) {
    ctx.font = '400 10.6px "Segoe UI", Arial, sans-serif';
    const sumLines = wrapLines(ctx, data.ringkasan, contentW - 26, 4);
    const sumH = 24 + sumLines.length * 14.5 + 8;

    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, padX, y, contentW, sumH, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,37,68,0.12)';
    ctx.stroke();

    ctx.fillStyle = palette.gold;
    roundRect(ctx, padX, y, 4, sumH, 2);
    ctx.fill();

    ctx.fillStyle = palette.primary;
    ctx.font = '700 9.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText('RINGKASAN PROGRAM', padX + 14, y + 16);

    ctx.fillStyle = palette.ink;
    ctx.font = '400 10.6px "Segoe UI", Arial, sans-serif';
    sumLines.forEach((sl, si) => ctx.fillText(sl, padX + 14, y + 32 + si * 14.5));

    y += sumH + 10;
  }

  // =========================================================================
  // 5. DUA LAJUR: OBJEKTIF | AKTIVITI UTAMA
  // =========================================================================
  const validObj = (data.objektif || []).filter((x) => !isMissing(x)).slice(0, 4);
  const validAct = (data.aktiviti_utama || []).filter((x) => !isMissing(x)).slice(0, 5);

  if (validObj.length || validAct.length) {
    const both = validObj.length && validAct.length;
    const gap = 12;
    const colW1 = both ? Math.round((contentW - gap) * 0.47) : contentW;
    const colW2 = both ? contentW - gap - colW1 : contentW;

    ctx.font = '400 10.2px "Segoe UI", Arial, sans-serif';
    const objWrapped = validObj.map((o) => wrapLines(ctx, o, colW1 - 36, 3));
    const actWrapped = validAct.map((a) => wrapLines(ctx, a, colW2 - 32, 3));

    const calcHeight = (groups) =>
      groups.reduce((acc, g) => acc + g.length * 13.5 + 7, 36);
    const panelH = Math.min(205, Math.max(calcHeight(objWrapped), calcHeight(actWrapped)));

    if (validObj.length) {
      drawListPanel(ctx, {
        x: padX,
        y,
        w: colW1,
        h: panelH,
        title: 'OBJEKTIF',
        barColor: palette.primary,
        items: objWrapped,
        numbered: true,
        palette
      });
    }
    if (validAct.length) {
      drawListPanel(ctx, {
        x: both ? padX + colW1 + gap : padX,
        y,
        w: colW2,
        h: panelH,
        title: 'AKTIVITI UTAMA',
        barColor: palette.accent,
        items: actWrapped,
        numbered: false,
        palette
      });
    }

    y += panelH + 10;
  }

  // =========================================================================
  // 6. KAD ANGKA BESAR (DATA UTAMA)
  // =========================================================================
  const validMetrics = (data.data_utama || [])
    .filter((d) => d && !isMissing(d.angka) && !isMissing(d.label))
    .slice(0, 5);

  if (validMetrics.length) {
    const gap = 8;
    const mW = (contentW - gap * (validMetrics.length - 1)) / validMetrics.length;
    const mH = 66;

    validMetrics.forEach((m, i) => {
      const mx = padX + i * (mW + gap);
      ctx.fillStyle = palette.primary;
      roundRect(ctx, mx, y, mW, mH, 8);
      ctx.fill();

      // Top gold trim
      ctx.fillStyle = i % 2 === 0 ? palette.accent : palette.gold;
      roundRect(ctx, mx + 12, y, mW - 24, 3.5, 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(m.angka), mx + mW / 2, y + 34);

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '600 9.5px "Segoe UI", Arial, sans-serif';
      const lblLines = wrapLines(ctx, m.label, mW - 14, 2);
      lblLines.forEach((ll, li) => ctx.fillText(ll, mx + mW / 2, y + 49 + li * 11));
      ctx.textAlign = 'left';
    });
    y += mH + 10;
  }

  // =========================================================================
  // 7. IMPAK PROGRAM
  // =========================================================================
  if (!isMissing(data.impak)) {
    ctx.font = '400 10.4px "Segoe UI", Arial, sans-serif';
    const impLines = wrapLines(ctx, data.impak, contentW - 28, 3);
    const impH = 24 + impLines.length * 14 + 8;

    ctx.fillStyle = '#FFF8F2';
    roundRect(ctx, padX, y, contentW, impH, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 106, 23, 0.30)';
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    roundRect(ctx, padX, y, 4, impH, 2);
    ctx.fill();

    ctx.fillStyle = palette.accent;
    ctx.font = '700 9.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText('IMPAK PROGRAM', padX + 14, y + 16);

    ctx.fillStyle = palette.ink;
    ctx.font = '400 10.4px "Segoe UI", Arial, sans-serif';
    impLines.forEach((il, ii) => ctx.fillText(il, padX + 14, y + 31 + ii * 14));

    y += impH + 10;
  }

  // =========================================================================
  // 8. GALERI 2–3 GAMBAR SOKONGAN (MENGISI RUANG SEBELUM RUMUSAN)
  // =========================================================================
  const footerReserve = (!isMissing(data.rumusan) ? 62 : 0) + 36;
  const maxGalleryBottom = H - footerReserve - 10;
  const loadedGallery = gallery
    .map((g, i) => ({ meta: g, img: galImgs[i] }))
    .filter((item) => item.img);

  if (loadedGallery.length && maxGalleryBottom - y >= 68) {
    const galH = Math.min(132, Math.max(78, maxGalleryBottom - y));
    const gap = 10;
    const gW = (contentW - gap * (loadedGallery.length - 1)) / loadedGallery.length;

    loadedGallery.forEach(({ meta, img }, i) => {
      const gx = padX + i * (gW + gap);
      drawCoverImage(ctx, img, gx, y, gW, galH, 8, meta.focal || 'center');
      ctx.strokeStyle = 'rgba(15,37,68,0.12)';
      ctx.lineWidth = 1;
      roundRect(ctx, gx, y, gW, galH, 8);
      ctx.stroke();

      if (meta.caption) {
        const capH = 20;
        ctx.fillStyle = 'rgba(15, 37, 68, 0.78)';
        ctx.fillRect(gx, y + galH - capH, gW, capH);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '500 8.8px "Segoe UI", Arial, sans-serif';
        const cl = wrapLines(ctx, meta.caption, gW - 12, 1)[0] || '';
        ctx.fillText(cl, gx + 6, y + galH - 7);
      }
    });
  }

  // =========================================================================
  // 9. BAR RUMUSAN & TINDAKAN SUSULAN + PENGAKI
  // =========================================================================
  let bottomY = H - 24;

  // Footer
  ctx.strokeStyle = 'rgba(15,37,68,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, bottomY - 14);
  ctx.lineTo(W - padX, bottomY - 14);
  ctx.stroke();

  if (!isMissing(data.disediakan_oleh)) {
    ctx.fillStyle = palette.muted;
    ctx.font = '500 10px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Disediakan oleh: ${data.disediakan_oleh}`, padX, bottomY + 1);
  }
  ctx.fillStyle = palette.gold;
  ctx.fillRect(W - padX - 60, bottomY - 5, 60, 4);

  // Bar Rumusan
  if (!isMissing(data.rumusan)) {
    ctx.font = '400 10.4px "Segoe UI", Arial, sans-serif';
    const concLines = wrapLines(ctx, data.rumusan, contentW - 28, 2);
    const concH = 24 + concLines.length * 14 + 8;
    const concY = bottomY - 22 - concH;

    ctx.fillStyle = palette.primary;
    roundRect(ctx, padX, concY, contentW, concH, 8);
    ctx.fill();

    ctx.fillStyle = palette.accent;
    roundRect(ctx, padX + 12, concY + 8, 178, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 8.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText('RUMUSAN & TINDAKAN SUSULAN', padX + 20, concY + 19);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '400 10.4px "Segoe UI", Arial, sans-serif';
    concLines.forEach((cl, ci) => ctx.fillText(cl, padX + 14, concY + 37 + ci * 14));
  }

  return canvas.toDataURL('image/png');
}

function drawListPanel(ctx, { x, y, w, h, title, barColor, items, numbered, palette }) {
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,37,68,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = barColor;
  roundRect(ctx, x + 12, y + 11, 4, 14, 2);
  ctx.fill();

  ctx.fillStyle = palette.primary;
  ctx.font = '700 10.5px "Segoe UI", Arial, sans-serif';
  ctx.fillText(title, x + 22, y + 22);

  let cy = y + 38;
  ctx.font = '400 10.1px "Segoe UI", Arial, sans-serif';

  items.forEach((lines, idx) => {
    if (cy > y + h - 10) return;
    if (numbered) {
      ctx.fillStyle = palette.primary;
      ctx.beginPath();
      ctx.arc(x + 17, cy - 3.5, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 8.5px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(idx + 1), x + 17, cy - 0.5);
      ctx.textAlign = 'left';
      ctx.font = '400 10.1px "Segoe UI", Arial, sans-serif';
    } else {
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(x + 16, cy - 3.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = palette.ink;
    lines.forEach((line, li) => {
      if (cy + li * 13.5 <= y + h - 6) {
        ctx.fillText(line, x + (numbered ? 30 : 26), cy + li * 13.5);
      }
    });
    cy += lines.length * 13.5 + 7;
  });
}
