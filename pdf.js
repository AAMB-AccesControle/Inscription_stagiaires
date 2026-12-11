/* =====================================================================
   Convention de formation en PDF VECTORIEL (même présentation que les
   bons de commande partenaires) : texte sélectionnable, fichier léger.
   ===================================================================== */
(function (root) {
  'use strict';
  const BRAND = [10, 76, 106], DARK = [40, 40, 40],
    GREY = [110, 110, 110], LIGHT = [244, 248, 250], LINE = [215, 222, 227];
  const W = 210, H = 297, M = 14, BOTTOM = H - 20;

  const WINANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
  function clean(s) {
    return String(s == null ? '' : s)
      .replace(/[   ]/g, ' ').replace(/→/g, '->').replace(/✓|✔/g, '')
      .split('').filter(c => c.charCodeAt(0) <= 0xff || WINANSI_EXTRA.indexOf(c) >= 0).join('')
      .replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();
  }
  function money(n) {
    const p = Math.abs(Math.round(n * 100) / 100).toFixed(2).split('.');
    return (n < 0 ? '- ' : '') + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + p[1] + ' €';
  }
  const dateFr = d => ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
  const color = (doc, c, what) => { if (what === 'fill') doc.setFillColor(c[0], c[1], c[2]); else if (what === 'draw') doc.setDrawColor(c[0], c[1], c[2]); else doc.setTextColor(c[0], c[1], c[2]); };

  let logoPromise = null;
  function loadLogo() {
    if (logoPromise) return logoPromise;
    logoPromise = new Promise(resolve => {
      if (typeof Image === 'undefined') return resolve(null);
      const img = new Image();
      img.onload = () => {
        try {
          const w = 420, h = Math.round(img.naturalHeight * w / img.naturalWidth);
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
          resolve({ data: c.toDataURL('image/jpeg', 0.9), ratio: h / w });
        } catch (e) { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = 'logo-aamb.png';
    });
    return logoPromise;
  }

  function header(doc, ctx, title, logo) {
    const p = ctx.params;
    if (logo) { try { doc.addImage(logo.data, 'JPEG', M, 10, 36, 36 * logo.ratio); } catch (e) { /* facultatif */ } }
    color(doc, BRAND); doc.setFont('helvetica', 'bold'); doc.setFontSize(17);
    doc.text(clean(title), W - M, 17, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); color(doc, GREY);
    doc.text(clean(p.nomEvenement), W - M, 23, { align: 'right' });
    doc.text(clean(p.lieuDates), W - M, 27.5, { align: 'right' });
    color(doc, DARK); doc.setFontSize(8.5);
    doc.text(clean('Date : ' + dateFr(ctx.date) + '   |   Référence : ' + (ctx.ref || '-')), W - M, 33, { align: 'right' });
    color(doc, BRAND, 'draw'); doc.setLineWidth(0.6); doc.line(M, 38, W - M, 38);
    return 44;
  }
  function footers(doc, ctx) {
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      color(doc, LINE, 'draw'); doc.setLineWidth(0.2); doc.line(M, H - 13, W - M, H - 13);
      doc.setFontSize(7.5); color(doc, GREY); doc.setFont('helvetica', 'normal');
      doc.text(clean(ctx.params.association), W / 2, H - 9, { align: 'center' });
      doc.text(clean(ctx.params.lieuDates + '  |  ' + ctx.params.emailContact), W / 2, H - 5.5, { align: 'center' });
      doc.text('Page ' + i + ' / ' + n, W - M, H - 5.5, { align: 'right' });
    }
  }
  function infoBox(doc, y, items) {
    const colW = (W - 2 * M - 8) / 2, half = Math.ceil(items.length / 2);
    const cols = [items.slice(0, half), items.slice(half)];
    doc.setFontSize(9);
    const heights = cols.map(col => col.reduce((h, it) => h + 4 + doc.splitTextToSize(clean(it[1]), colW - 4).length * 3.8 + 1.5, 0));
    const boxH = Math.max(heights[0], heights[1]) + 8;
    color(doc, LIGHT, 'fill'); color(doc, LINE, 'draw'); doc.setLineWidth(0.3);
    doc.roundedRect(M, y, W - 2 * M, boxH, 2, 2, 'FD');
    color(doc, BRAND, 'draw'); doc.setLineWidth(1.2); doc.line(M + 0.6, y + 1, M + 0.6, y + boxH - 1);
    cols.forEach((col, ci) => {
      let cy = y + 6; const x = M + 5 + ci * (colW + 8);
      col.forEach(it => {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); color(doc, GREY);
        doc.text(clean(it[0]).toUpperCase(), x, cy); cy += 4;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9); color(doc, DARK);
        const lines = doc.splitTextToSize(clean(it[1]), colW - 4);
        doc.text(lines, x, cy); cy += lines.length * 3.8 + 1.5;
      });
    });
    return y + boxH + 6;
  }
  function sectionTitle(doc, y, t) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); color(doc, BRAND);
    doc.text(clean(t), M, y); return y + 4;
  }

  async function generer(ctx) {
    const logo = await loadLogo();
    const J = (root.jspdf && root.jspdf.jsPDF) || root.jsPDF;
    const doc = new J({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const title = 'CONVENTION DE FORMATION';
    const v = ctx.values, p = ctx.params;
    let y = header(doc, ctx, title, logo);

    y = sectionTitle(doc, y, 'Établissement employeur');
    const items = [
      ['Établissement', v.companyName],
      ['Adresse', [v.billingAddress, [v.billingZip, v.billingCity].filter(Boolean).join(' ')].filter(Boolean).join('\n')],
      ['N° SIRET', v.billingSiret],
      ['N° de commande (Chorus Pro)', v.billingOrderNum || 'N/A'],
      ['Code service', v.billingServiceCode || '-'],
      ['Contact (service de formation)', [v.billingContactName, v.billingContactEmail, v.billingContactPhone].filter(Boolean).join('\n')]
    ];
    y = infoBox(doc, y, items);

    y = sectionTitle(doc, y, 'Liste des ' + ctx.stagiaires.length + ' stagiaire(s)');
    const cols = [{ t: '#', w: 8 }, { t: 'Nom / Prénom', w: 50, bold: true }, { t: 'Grade / Fonction', w: 45 }, { t: 'Établissement', w: 36 }, { t: 'Email', w: W - 2 * M - 139 }];
    const pad = 1.8, lh = 3.7;
    const head = () => {
      color(doc, BRAND, 'fill'); doc.rect(M, y, W - 2 * M, 7, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(255, 255, 255);
      let x = M; cols.forEach(c => { doc.text(c.t, x + pad, y + 4.8); x += c.w; }); y += 7;
    };
    head();
    ctx.stagiaires.forEach((s, i) => {
      const vals = [String(i + 1), s.nom + ' ' + s.prenom, s.grade, s.etab || '-', s.email];
      doc.setFontSize(8.5);
      const cells = cols.map((c, k) => { doc.setFont('helvetica', c.bold ? 'bold' : 'normal'); return doc.splitTextToSize(clean(vals[k]), c.w - 2 * pad); });
      const h = Math.max.apply(null, cells.map(c => c.length)) * lh + 2 * pad;
      if (y + h > BOTTOM) { doc.addPage(); y = header(doc, ctx, title, logo); head(); }
      if (i % 2) { color(doc, [250, 251, 252], 'fill'); doc.rect(M, y, W - 2 * M, h, 'F'); }
      let x = M;
      cols.forEach((c, k) => { doc.setFont('helvetica', c.bold ? 'bold' : 'normal'); color(doc, DARK); doc.text(cells[k], x + pad, y + pad + 2.7); x += c.w; });
      color(doc, LINE, 'draw'); doc.setLineWidth(0.15); doc.line(M, y + h, W - M, y + h);
      y += h;
    });

    if (y + 30 > BOTTOM) { doc.addPage(); y = header(doc, ctx, title, logo); }
    y += 6; doc.setFontSize(9.5);
    [['Tarif unitaire', money(ctx.unitPrice) + ' TTC'], ['Nombre de stagiaires', String(ctx.stagiaires.length)]].forEach(([a, b]) => {
      doc.setFont('helvetica', 'normal'); color(doc, DARK); doc.text(clean(a), W - M - 40, y, { align: 'right' });
      doc.setFont('helvetica', 'bold'); doc.text(clean(b), W - M - 2, y, { align: 'right' }); y += 5.5;
    });
    color(doc, BRAND, 'fill'); doc.roundedRect(M, y, W - 2 * M, 10, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
    doc.text('MONTANT TOTAL À PAYER TTC', M + 4, y + 6.5);
    doc.setFontSize(13); doc.text(clean(money(ctx.total)), W - M - 4, y + 6.6, { align: 'right' });
    y += 15;

    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); color(doc, GREY);
    const inc = doc.splitTextToSize(clean(p.inclus || ''), W - 2 * M);
    doc.text(inc, M, y); y += inc.length * 3.8 + 3;
    doc.setFont('helvetica', 'bold'); color(doc, DARK);
    const eng = doc.splitTextToSize(clean(p.texteConvention + ' ' + p.detailConvention), W - 2 * M);
    if (y + eng.length * 3.8 + 40 > BOTTOM) { doc.addPage(); y = header(doc, ctx, title, logo); }
    doc.text(eng, M, y); y += eng.length * 3.8 + 4;

    doc.setLineDashPattern([1.5, 1.2], 0); color(doc, [150, 150, 150], 'draw'); doc.setLineWidth(0.35);
    doc.rect(M, y + 2, 85, 28); doc.rect(W - M - 85, y + 2, 85, 28);
    doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); color(doc, GREY);
    doc.text("Pour l'établissement (cachet et signature)", M + 42.5, y + 7, { align: 'center' });
    doc.text(clean(p.signataireAAMB), W - M - 42.5, y + 7, { align: 'center' });
    footers(doc, ctx);
    return doc.output('datauristring');
  }

  root.Convention = { generer, _clean: clean };
})(typeof window !== 'undefined' ? window : globalThis);
