/* =====================================================================
   Bon de commande en PDF VECTORIEL (même présentation que les bons de
   commande partenaires) : texte sélectionnable, fichier léger.
   ===================================================================== */
(function (root) {
  'use strict';
  const BRAND = [10, 76, 106], RED = [192, 57, 43], DARK = [40, 40, 40],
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

  /* Tableau Désignation / Détail / Montant (même présentation que les partenaires) */
  function table(doc, ctx, y, cols, rows, logo, title) {
    const pad = 1.8, lh = 3.7;
    const drawHead = () => {
      color(doc, BRAND, 'fill'); doc.rect(M, y, W - 2 * M, 7, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(255, 255, 255);
      let x = M; cols.forEach(c => { doc.text(c.title, c.align === 'right' ? x + c.w - pad : x + pad, y + 4.8, { align: c.align || 'left' }); x += c.w; });
      y += 7;
    };
    drawHead();
    rows.forEach((r, ri) => {
      doc.setFontSize(8.5);
      const cells = cols.map((c, i) => { doc.setFont('helvetica', c.bold ? 'bold' : 'normal'); return doc.splitTextToSize(clean(r[i]), c.w - 2 * pad); });
      const h = Math.max.apply(null, cells.map(c => c.length)) * lh + 2 * pad;
      if (y + h > BOTTOM) { doc.addPage(); y = header(doc, ctx, title, logo); drawHead(); }
      if (ri % 2) { color(doc, [250, 251, 252], 'fill'); doc.rect(M, y, W - 2 * M, h, 'F'); }
      let x = M;
      cols.forEach((c, i) => {
        doc.setFont('helvetica', c.bold ? 'bold' : 'normal');
        color(doc, c.price ? RED : DARK);
        doc.text(cells[i], c.align === 'right' ? x + c.w - pad : x + pad, y + pad + 2.7, { align: c.align || 'left' });
        x += c.w;
      });
      color(doc, LINE, 'draw'); doc.setLineWidth(0.15); doc.line(M, y + h, W - M, y + h);
      y += h;
    });
    return y;
  }
  /* Encadré rouge : pré-inscription à finaliser */
  function mention(doc, y, txt, ctx, logo, title) {
    txt = clean(txt); if (!txt) return y;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(txt, W - 2 * M - 8);
    const h = lines.length * 4.2 + 5;
    if (y + h > BOTTOM) { doc.addPage(); y = header(doc, ctx, title, logo); }
    color(doc, [253, 236, 234], 'fill'); color(doc, RED, 'draw'); doc.setLineWidth(0.5);
    doc.roundedRect(M, y, W - 2 * M, h, 1.5, 1.5, 'FD');
    color(doc, RED); doc.text(lines, M + 4, y + 5.4);
    return y + h + 3;
  }

  async function generer(ctx) {
    const logo = await loadLogo();
    const J = (root.jspdf && root.jspdf.jsPDF) || root.jsPDF;
    const doc = new J({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const title = 'BON DE COMMANDE';
    const p = ctx.params;
    let y = header(doc, ctx, title, logo);

    // Bandeau « pré-inscription »
    color(doc, RED); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
    doc.text('PRÉ-INSCRIPTION - INSCRIPTION DE STAGIAIRES PAR LE SERVICE DE FORMATION', M, y); y += 6;

    y = sectionTitle(doc, y, 'Établissement');
    y = infoBox(doc, y, ctx.etabItems && ctx.etabItems.length ? ctx.etabItems : [['Établissement', '-']]);

    // Une ligne par stagiaire : désignation = nom, détail = autres colonnes « Sur le bon de commande »
    const cols = [{ title: 'Désignation', w: 58, bold: true }, { title: 'Détail', w: W - 2 * M - 58 - 32 }, { title: 'Montant TTC', w: 32, align: 'right', price: true, bold: true }];
    const nomCols = ctx.colonnes.filter(c => c.k === 'nom' || c.k === 'prenom');
    const autres = ctx.colonnes.filter(c => c.k !== 'nom' && c.k !== 'prenom');
    const rows = ctx.stagiaires.map(s => [
      'Inscription stagiaire : ' + (nomCols.map(c => s[c.k]).filter(Boolean).join(' ') || '-'),
      autres.filter(c => s[c.k]).map(c => c.t + ' : ' + s[c.k]).join('\n'),
      money(Number(s.prix) || ctx.unitPrice)
    ]);
    y = sectionTitle(doc, y, 'Commande (' + ctx.stagiaires.length + ' stagiaire' + (ctx.stagiaires.length > 1 ? 's' : '') + ')');
    y = table(doc, ctx, y, cols, rows, logo, title);

    if (y + 16 > BOTTOM) { doc.addPage(); y = header(doc, ctx, title, logo); }
    color(doc, BRAND, 'fill'); doc.roundedRect(M, y + 2, W - 2 * M, 10, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
    doc.text(clean('MONTANT TOTAL TTC  (' + ctx.stagiaires.length + ' stagiaire' + (ctx.stagiaires.length > 1 ? 's' : '') + ')'), M + 4, y + 8.5);
    doc.setFontSize(13); doc.text(clean(money(ctx.total)), W - M - 4, y + 8.6, { align: 'right' });
    y += 16;

    if (p.inclus) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); color(doc, GREY);
      const inc = doc.splitTextToSize(clean(p.inclus), W - 2 * M);
      doc.text(inc, M, y); y += inc.length * 3.8 + 3;
    }
    y = mention(doc, y, p.mentionPreinscription, ctx, logo, title);
    if (p.texteConvention || p.detailConvention) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); color(doc, DARK);
      const eng = doc.splitTextToSize(clean('Engagements acceptés lors de la pré-inscription : ' + (p.texteConvention || '') + ' ' + (p.detailConvention || '')), W - 2 * M);
      if (y + eng.length * 3.5 + 38 > BOTTOM) { doc.addPage(); y = header(doc, ctx, title, logo); }
      doc.text(eng, M, y); y += eng.length * 3.5 + 3;
    }
    cachet(doc, y, ctx, logo, title);
    footers(doc, ctx);
    return doc.output('datauristring');
  }

  function cachet(doc, y, ctx, logo, title) {
    if (y + 34 > BOTTOM) { doc.addPage(); y = header(doc, ctx, title, logo); }
    doc.setLineDashPattern([1.5, 1.2], 0); color(doc, [150, 150, 150], 'draw'); doc.setLineWidth(0.35);
    doc.rect(M, y + 2, 85, 28); doc.rect(W - M - 85, y + 2, 85, 28);
    doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); color(doc, GREY);
    doc.text('Bon pour accord - date et signature', M + 42.5, y + 7, { align: 'center' });
    doc.text(clean(ctx.params.texteCachet || "Cachet de l'établissement"), W - M - 42.5, y + 7, { align: 'center' });
    return y + 34;
  }

  /* Bon de commande RECTIFICATIF : uniquement les modifications de la dernière
     correction ; l'écart est ce qui reste à facturer (ou à déduire). */
  async function rectificatif(ctx) {
    const logo = await loadLogo();
    const J = (root.jspdf && root.jspdf.jsPDF) || root.jsPDF;
    const doc = new J({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const title = 'BON DE COMMANDE RECTIFICATIF';
    let y = header(doc, ctx, title, logo);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); color(doc, DARK);
    const intro = doc.splitTextToSize(clean('Ce document liste uniquement les modifications apportées le ' + dateFr(ctx.date) +
      ' à votre inscription. Seul l\'écart ci-dessous est à facturer en plus (ou à déduire). Le bon de commande complet, à jour de ces modifications, est joint séparément.'), W - 2 * M);
    doc.text(intro, M, y); y += intro.length * 4 + 3;
    y = sectionTitle(doc, y, 'Établissement');
    y = infoBox(doc, y, ctx.etabItems && ctx.etabItems.length ? ctx.etabItems.slice(0, 4) : [['Établissement', '-']]);

    const nom = s => [s.nom, s.prenom].filter(Boolean).join(' ') || '-';
    const fiche = s => ctx.colonnes.filter(c => c.k !== 'nom' && c.k !== 'prenom' && s[c.k]).map(c => c.t + ' : ' + s[c.k]).join('\n');
    const rows = [];
    (ctx.ajoutes || []).forEach(s => rows.push(['Stagiaire ajouté', '-', nom(s) + (fiche(s) ? '\n' + fiche(s) : ''), '+ ' + money(Number(s.prix) || 0)]));
    (ctx.retires || []).forEach(s => rows.push(['Stagiaire retiré', nom(s), '(retiré)', '- ' + money(Number(s.prix) || 0)]));
    (ctx.modifies || []).forEach(m => {
      const a = m.avant || {}, chg = ctx.colonnes.concat([{ t: 'Téléphone', k: 'tel' }]).filter((c, i, l) => l.findIndex(x => x.k === c.k) === i && String(a[c.k] || '') !== String(m.s[c.k] || ''));
      rows.push(['Stagiaire modifié : ' + nom(m.s), chg.map(c => c.t + ' : ' + (a[c.k] || '-')).join('\n') || '-', chg.map(c => c.t + ' : ' + (m.s[c.k] || '-')).join('\n') || '-', '']);
    });
    (ctx.etabChanges || []).forEach(c => rows.push([c.l, c.a || '-', c.v || '-', '']));
    if (!rows.length) rows.push(['Aucune modification', '', '', '']);
    const cols = [{ title: 'Désignation', w: 44, bold: true }, { title: 'Avant', w: 52 }, { title: 'Après', w: 52, bold: true }, { title: 'Écart TTC', w: W - 2 * M - 148, align: 'right', price: true, bold: true }];
    y = sectionTitle(doc, y, 'Modifications');
    y = table(doc, ctx, y, cols, rows, logo, title);

    if (y + 30 > BOTTOM) { doc.addPage(); y = header(doc, ctx, title, logo); }
    const d = Math.round((ctx.total - ctx.oldTotal) * 100) / 100;
    y += 7; doc.setFontSize(9.5);
    [['Montant total précédent', money(ctx.oldTotal)], ['Nouveau montant total', money(ctx.total)]].forEach(([a, b]) => {
      doc.setFont('helvetica', 'normal'); color(doc, DARK); doc.text(clean(a), W - M - 40, y, { align: 'right' });
      doc.setFont('helvetica', 'bold'); doc.text(clean(b), W - M - 2, y, { align: 'right' }); y += 5.5;
    });
    color(doc, BRAND, 'fill'); doc.roundedRect(M, y, W - 2 * M, 10, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
    doc.text(d > 0 ? 'SUPPLÉMENT À RÉGLER TTC' : d < 0 ? 'MONTANT À DÉDUIRE TTC' : 'ÉCART TTC (aucun montant en plus)', M + 4, y + 6.5);
    doc.setFontSize(13); doc.text(clean((d > 0 ? '+ ' : '') + money(d)), W - M - 4, y + 6.6, { align: 'right' });
    y += 15;
    y = mention(doc, y, ctx.params.mentionPreinscription, ctx, logo, title);
    cachet(doc, y, ctx, logo, title);
    footers(doc, ctx);
    return doc.output('datauristring');
  }

  root.BonCommande = { generer, rectificatif, _clean: clean };
})(typeof window !== 'undefined' ? window : globalThis);
