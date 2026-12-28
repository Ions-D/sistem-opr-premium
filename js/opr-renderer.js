// js/opr-renderer.js — Modul 4: Enjin Paparan OPR A4 Potret (Fasa 2)
import { isMissing } from './validator.js';
import { getActivePalette } from './media.js';

const ICONS = {
  tarikh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  masa: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>`,
  tempat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-5.7-7-11a7 7 0 1 1 14 0c0 5.3-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>`,
  penganjur: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/></svg>`,
  kumpulan_sasaran: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  bilangan_peserta: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>`
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function focalToObjectPosition(focal) {
  if (focal === 'top') return 'center 20%';
  if (focal === 'bottom') return 'center 80%';
  return 'center center';
}

export function renderOprSheet(container, data, mediaState) {
  const palette = getActivePalette(mediaState);
  const hero = mediaState.photos.find((p) => p.role === 'utama');
  const gallery = mediaState.photos.filter((p) => p.role === 'sokongan').slice(0, 3);

  const infoEntries = [
    ['tarikh', 'Tarikh', data.maklumat?.tarikh],
    ['masa', 'Masa', data.maklumat?.masa],
    ['tempat', 'Tempat', data.maklumat?.tempat],
    ['penganjur', 'Penganjur', data.maklumat?.penganjur],
    ['kumpulan_sasaran', 'Kumpulan Sasaran', data.maklumat?.kumpulan_sasaran],
    ['bilangan_peserta', 'Bilangan Peserta', data.maklumat?.bilangan_peserta]
  ].filter(([, , val]) => !isMissing(val));

  const roleEntries = [
    ['Penyelaras', data.peranan?.penyelaras],
    ['Penceramah', data.peranan?.penceramah],
    ['Fasilitator', data.peranan?.fasilitator]
  ].filter(([, val]) => !isMissing(val));

  const validObj = (data.objektif || []).filter((x) => !isMissing(x)).slice(0, 4);
  const validAct = (data.aktiviti_utama || []).filter((x) => !isMissing(x)).slice(0, 5);
  const validMetrics = (data.data_utama || [])
    .filter((d) => d && !isMissing(d.angka) && !isMissing(d.label))
    .slice(0, 5);

  const showLogoImage = Boolean(mediaState.logo && !mediaState.forceBlankLogo);
  const logoHtml = showLogoImage
    ? `<div class="opr-logo-box opr-logo-box--filled">
         <img src="${mediaState.logo.dataUrl}" alt="Logo Rasmi" class="opr-logo-img" />
       </div>`
    : `<div class="opr-logo-box opr-logo-box--blank" title="Ruang kosong segi empat untuk tampalan logo asal">
         <span class="opr-logo-blank-hint">RUANG LOGO</span>
       </div>`;

  const titleHtml = !isMissing(data.tajuk)
    ? `<h1 class="opr-title">${esc(data.tajuk)}</h1>`
    : '';

  const heroHtml = hero
    ? `<section class="opr-hero">
         <img src="${hero.dataUrl}" alt="${esc(hero.caption || hero.name)}" style="object-position:${focalToObjectPosition(hero.focal)}" />
         ${hero.caption ? `<div class="opr-hero-caption">${esc(hero.caption)}</div>` : ''}
       </section>`
    : '';

  const infoHtml =
    infoEntries.length || roleEntries.length
      ? `<section class="opr-meta-section">
           ${
             infoEntries.length
               ? `<div class="opr-info-grid">
                    ${infoEntries
                      .map(
                        ([key, label, val]) => `
                      <div class="opr-info-card">
                        <div class="opr-info-icon">${ICONS[key]}</div>
                        <div class="opr-info-text">
                          <div class="opr-info-label">${esc(label)}</div>
                          <div class="opr-info-value">${esc(val)}</div>
                        </div>
                      </div>`
                      )
                      .join('')}
                  </div>`
               : ''
           }
           ${
             roleEntries.length
               ? `<div class="opr-roles-strip">
                    ${roleEntries
                      .map(
                        ([role, name]) => `
                      <div class="opr-role-pill">
                        <span class="opr-role-key">${esc(role)}:</span>
                        <span class="opr-role-val">${esc(name)}</span>
                      </div>`
                      )
                      .join('')}
                  </div>`
               : ''
           }
         </section>`
      : '';

  const summaryHtml = !isMissing(data.ringkasan)
    ? `<section class="opr-summary">
         <div class="opr-summary-label">RINGKASAN PROGRAM</div>
         <p>${esc(data.ringkasan)}</p>
       </section>`
    : '';

  const twoColHtml =
    validObj.length || validAct.length
      ? `<section class="opr-two-col ${validObj.length && validAct.length ? '' : 'opr-two-col--single'}">
           ${
             validObj.length
               ? `<div class="opr-panel">
                    <div class="opr-section-head">
                      <span class="opr-section-bar"></span>
                      <h2>OBJEKTIF</h2>
                    </div>
                    <ul class="opr-list opr-list--obj">
                      ${validObj.map((o, i) => `<li><span class="opr-bullet">${i + 1}</span><span>${esc(o)}</span></li>`).join('')}
                    </ul>
                  </div>`
               : ''
           }
           ${
             validAct.length
               ? `<div class="opr-panel">
                    <div class="opr-section-head">
                      <span class="opr-section-bar opr-section-bar--accent"></span>
                      <h2>AKTIVITI UTAMA</h2>
                    </div>
                    <ul class="opr-list opr-list--act">
                      ${validAct.map((a) => `<li><span class="opr-dot"></span><span>${esc(a)}</span></li>`).join('')}
                    </ul>
                  </div>`
               : ''
           }
         </section>`
      : '';

  const metricsHtml = validMetrics.length
    ? `<section class="opr-metrics" style="--metric-cols:${validMetrics.length}">
         ${validMetrics
           .map(
             (m) => `
           <div class="opr-metric-card">
             <div class="opr-metric-num">${esc(m.angka)}</div>
             <div class="opr-metric-label">${esc(m.label)}</div>
           </div>`
           )
           .join('')}
       </section>`
    : '';

  const impactHtml = !isMissing(data.impak)
    ? `<section class="opr-impact">
         <div class="opr-impact-tag">IMPAK PROGRAM</div>
         <p>${esc(data.impak)}</p>
       </section>`
    : '';

  const galleryHtml = gallery.length
    ? `<section class="opr-gallery" style="--gal-cols:${Math.min(3, Math.max(2, gallery.length))}">
         ${gallery
           .map(
             (g) => `
           <figure class="opr-gal-item">
             <img src="${g.dataUrl}" alt="${esc(g.caption || g.name)}" style="object-position:${focalToObjectPosition(g.focal)}" />
             ${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ''}
           </figure>`
           )
           .join('')}
       </section>`
    : '';

  const conclusionHtml = !isMissing(data.rumusan)
    ? `<section class="opr-conclusion">
         <div class="opr-conclusion-tag">RUMUSAN &amp; TINDAKAN SUSULAN</div>
         <p>${esc(data.rumusan)}</p>
       </section>`
    : '';

  const footerHtml = !isMissing(data.disediakan_oleh)
    ? `<footer class="opr-footer">
         <span>Disediakan oleh: <strong>${esc(data.disediakan_oleh)}</strong></span>
         <span class="opr-footer-accent"></span>
       </footer>`
    : `<footer class="opr-footer opr-footer--minimal"><span class="opr-footer-accent"></span></footer>`;

  container.innerHTML = `
    <article
      class="opr-sheet"
      id="opr-a4-sheet"
      style="
        --opr-primary:${palette.primary};
        --opr-primary-light:${palette.primaryLight};
        --opr-accent:${palette.accent};
        --opr-gold:${palette.gold};
        --opr-paper:${palette.paper};
        --opr-tint:${palette.tint};
        --opr-ink:${palette.ink};
        --opr-muted:${palette.muted};
      "
    >
      <div class="opr-top-trim"></div>
      <header class="opr-header">
        ${logoHtml}
        <div class="opr-header-content">
          <div class="opr-eyebrow">
            <span class="opr-eyebrow-pill">ONE PAGE REPORT</span>
            <span class="opr-eyebrow-line"></span>
          </div>
          ${titleHtml}
        </div>
      </header>

      <div class="opr-body">
        ${heroHtml}
        ${infoHtml}
        ${summaryHtml}
        ${twoColHtml}
        ${metricsHtml}
        ${impactHtml}
        ${galleryHtml}
      </div>

      <div class="opr-bottom-stack">
        ${conclusionHtml}
        ${footerHtml}
      </div>
    </article>
  `;
}
