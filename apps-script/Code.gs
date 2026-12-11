/* =====================================================================
   Code.gs  -  Formulaire STAGIAIRES AAMB  (v2.0)
   ---------------------------------------------------------------------
   Remplace entièrement l'ancien Code.gs du Google Sheet des stagiaires.
   Fonctionnement :
     1. le service de formation inscrit ses stagiaires (index.html)
        -> feuille « Inscriptions » (1 ligne par établissement)
        -> feuille « Stagiaires »   (1 ligne par stagiaire)
        -> email récapitulatif + convention PDF au référent
        -> email à chaque stagiaire avec son lien personnel
     2. le stagiaire complète son n° d'adhérent et son régime
        (complement.html?s=...) -> sa ligne de « Stagiaires » est
        complétée, il reçoit un email de validation.
   Les feuilles sont créées automatiquement au premier envoi.
   ===================================================================== */

const SHEET_INSCRIPTIONS = "Inscriptions";
const SHEET_STAGIAIRES = "Stagiaires";
const SHEET_HISTORIQUE = "Historique";
const EMAIL_CONTACT_DEFAUT = "jtb.partenaire@aamb.asso.fr";   // utilisé si le formulaire n'en envoie pas
const EMAIL_COPIE = "jtb.partenaire@aamb.asso.fr";            // en copie de l'email au référent ("" pour aucune)
const FORM_URL_DEFAUT = "https://aamb-accescontrole.github.io/Inscription_stagiaires/";
const REGIMES_DEFAUT = ["Aucun", "Plat végétalien"];
const FUSEAU = "Europe/Paris";

// Données du formulaire qui ne vont PAS dans la feuille « Inscriptions »
const NON_STOCKE = ['pdfBase64', 'pdfFileName', 'action', 'mode', 'recap', 'recapStagiaires', 'stagiaires',
  'corrections', 'montantPrecedent', 'params'];
// Colonnes de la feuille « Stagiaires » (l'ordre peut être changé à la main : lecture par titre)
const COLS_STAG = ['sid', 'token', 'companyName', 'nom', 'prenom', 'grade', 'etab', 'tel', 'email',
  'adherent', 'regime', 'statut', 'invitationEnvoyee', 'completeLe', 'majLe', 'correctionsStagiaire'];
const IDENT_STAG = ['nom', 'prenom', 'grade', 'etab', 'tel', 'email'];
const LIBELLES_STAG = { nom: 'Nom', prenom: 'Prénom', grade: 'Grade / Fonction', etab: 'Établissement', tel: 'Téléphone', email: 'Email' };
const STATUT_ATTENTE = 'En attente', STATUT_COMPLET = 'Complété', STATUT_SUPPRIME = 'Supprimé';

/* ---------------------------------------------------------------------
   Menu du Google Sheet
   --------------------------------------------------------------------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('AAMB Stagiaires')
    .addItem('Relancer les stagiaires « En attente »', 'relancerStagiairesEnAttente')
    .addItem("Tester l'autorisation email", 'testEnvoiMail')
    .addToUi();
}

/* ---------------------------------------------------------------------
   Réception des formulaires
   --------------------------------------------------------------------- */
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.action === 'complement') return jsonOut_(completer_(data));
    return jsonOut_(inscrire_(data));
  } catch (err) {
    Logger.log("❌ ERREUR doPost : " + err + (err && err.stack ? "\n" + err.stack : ""));
    return jsonOut_({ success: false, error: String(err && err.message || err) });
  }
}

/* 1. Inscription (ou modification) par le service de formation */
function inscrire_(data) {
  if (!data.token) throw new Error("Référence d'inscription manquante");
  const isUpdate = data.mode === 'update';
  const now = maintenant_();
  const aInviter = [];
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { success: false, error: "Serveur occupé, merci de réessayer." };
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const ins = feuille_(ss, SHEET_INSCRIPTIONS, ['token', 'timestamp', 'dateInscription']);
    const rec = {};
    Object.keys(data).forEach(k => { if (NON_STOCKE.indexOf(k) < 0) rec[k] = data[k]; });
    rec.paramsJson = JSON.stringify(data.params || {});   // pour les relances depuis le menu
    ecrireLigne_(ins, 'token', rec, isUpdate);

    // Stagiaires : on fusionne avec ce qui existe (n° adhérent et régime saisis
    // par les stagiaires conservés), on marque « Supprimé » ceux retirés.
    const st = feuilleStagiaires_(ss);
    const t = lireTable_(st);
    const recus = {};
    (data.stagiaires || []).forEach(s => {
      if (!s || !s.sid) return;
      recus[s.sid] = true;
      let row = t.rows.find(r => String(r.sid) === String(s.sid) && String(r.token) === String(data.token));
      const ident = { companyName: data.companyName || '', nom: s.nom || '', prenom: s.prenom || '', grade: s.grade || '', etab: s.etab || '', tel: s.tel || '', email: String(s.email || '').trim() };
      if (row) {
        const emailChange = String(row.email || '').toLowerCase() !== ident.email.toLowerCase();
        const revenu = row.statut === STATUT_SUPPRIME;
        Object.assign(row, ident, { majLe: now });
        if (revenu) row.statut = row.completeLe ? STATUT_COMPLET : STATUT_ATTENTE;
        if (emailChange || revenu || !row.invitationEnvoyee) aInviter.push(row);
        row._dirty = true;
      } else {
        row = Object.assign({ sid: s.sid, token: data.token, adherent: '', regime: '', statut: STATUT_ATTENTE, invitationEnvoyee: '', completeLe: '', majLe: now }, ident);
        row._new = true;
        t.rows.push(row);
        aInviter.push(row);
      }
    });
    t.rows.forEach(r => {
      if (String(r.token) === String(data.token) && !recus[r.sid] && r.statut !== STATUT_SUPPRIME) { r.statut = STATUT_SUPPRIME; r.majLe = now; r._dirty = true; }
    });
    ecrireTable_(st, t);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  if (isUpdate) historiser_(data);
  emailReferent_(data);
  const envoyes = [];
  aInviter.forEach(r => { if (emailInvitation_(r, data)) envoyes.push(r.sid); });
  if (envoyes.length) marquerInvitations_(envoyes);
  return { success: true, token: data.token, invitations: envoyes.length };
}

/* 2. Complément par le stagiaire (n° d'adhérent + régime) */
function completer_(data) {
  if (!data.sid) throw new Error("Lien incomplet");
  const regimes = (data.params && data.params.regimes && data.params.regimes.length) ? data.params.regimes : REGIMES_DEFAUT;
  const regime = String(data.regime || '');
  if (regimes.indexOf(regime) < 0) return { success: false, error: "Régime alimentaire non reconnu" };
  // Coordonnées vérifiées / corrigées par le stagiaire
  const ident = {};
  IDENT_STAG.forEach(k => { ident[k] = String(data[k] === undefined || data[k] === null ? '' : data[k]).trim(); });
  if (!ident.nom || !ident.prenom || !ident.grade || !ident.tel) return { success: false, error: "Nom, prénom, grade et téléphone sont obligatoires" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ident.email)) return { success: false, error: "Adresse email invalide" };
  let row, corrections = [], ancienEmail = '';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { success: false, error: "Serveur occupé, merci de réessayer." };
  try {
    const st = feuilleStagiaires_(SpreadsheetApp.getActiveSpreadsheet());
    const t = lireTable_(st);
    row = t.rows.find(r => String(r.sid) === String(data.sid));
    if (!row) return { success: false, error: "Inscription introuvable" };
    if (row.statut === STATUT_SUPPRIME) return { success: false, error: "Cette inscription a été annulée par votre service de formation." };
    const now = maintenant_();
    ancienEmail = String(row.email || '');
    IDENT_STAG.forEach(k => {
      const avant = String(row[k] === undefined || row[k] === null ? '' : row[k]);
      if (avant.trim() !== ident[k]) corrections.push({ k: k, l: LIBELLES_STAG[k], a: avant, v: ident[k] });
      row[k] = ident[k];
    });
    if (corrections.length) {
      const trace = now + ' : ' + corrections.map(c => c.l + ' « ' + (c.a || '-') + ' » → « ' + (c.v || '-') + ' »').join(' ; ');
      row.correctionsStagiaire = row.correctionsStagiaire ? row.correctionsStagiaire + '\n' + trace : trace;
    }
    row.adherent = String(data.adherent || '').trim();
    row.regime = regime;
    row.statut = STATUT_COMPLET;
    row.completeLe = now;
    row.majLe = now;
    row._dirty = true;
    ecrireTable_(st, t);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  emailValidation_(row, data, corrections, ancienEmail);
  return { success: true, corrections: corrections.length };
}

/* ---------------------------------------------------------------------
   Lecture : une inscription (?token=) ou un stagiaire (?s=)
   --------------------------------------------------------------------- */
function doGet(e) {
  const p = (e && e.parameter) || {};
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (p.s) {
    const t = lireTable_(feuilleStagiaires_(ss));
    const r = t.rows.find(x => String(x.sid) === String(p.s));
    if (!r) return jsonOut_({ error: "Inscription introuvable. Vérifiez le lien reçu par email." });
    if (r.statut === STATUT_SUPPRIME) return jsonOut_({ error: "Cette inscription a été annulée par votre service de formation." });
    return jsonOut_(publicStagiaire_(r));
  }
  if (!p.token) return jsonOut_({ error: "Lien incomplet" });
  const ins = ss.getSheetByName(SHEET_INSCRIPTIONS);
  if (!ins) return jsonOut_({ error: "Inscription introuvable" });
  const ti = lireTable_(ins);
  const r = ti.rows.find(x => String(x.token) === String(p.token));
  if (!r) return jsonOut_({ error: "Inscription introuvable" });
  const inscription = {};
  ti.headers.forEach(h => { if (h) inscription[h] = r[h]; });
  const stagiaires = lireTable_(feuilleStagiaires_(ss)).rows
    .filter(x => String(x.token) === String(p.token) && x.statut !== STATUT_SUPPRIME)
    .map(publicStagiaire_);
  return jsonOut_({ inscription: inscription, stagiaires: stagiaires });
}
function publicStagiaire_(r) {
  const o = {};
  ['sid', 'companyName', 'nom', 'prenom', 'grade', 'etab', 'tel', 'email', 'adherent', 'regime', 'statut'].forEach(k => { o[k] = r[k] === undefined || r[k] === null ? '' : String(r[k]); });
  return o;
}

/* ---------------------------------------------------------------------
   Feuilles : lecture / écriture par titre de colonne (ligne 1)
   --------------------------------------------------------------------- */
function feuille_(ss, nom, entetes) {
  let sh = ss.getSheetByName(nom);
  if (!sh) {
    sh = ss.insertSheet(nom);
    sh.getRange(1, 1, 1, entetes.length).setValues([entetes]).setFontWeight('bold').setBackground('#0a4c6a').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}
function feuilleStagiaires_(ss) {
  const sh = feuille_(ss, SHEET_STAGIAIRES, COLS_STAG);
  // colonnes ajoutées dans une version ultérieure : créées si absentes
  const h = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String);
  const manque = COLS_STAG.filter(c => h.indexOf(c) < 0);
  if (manque.length) sh.getRange(1, h.filter(String).length + 1, 1, manque.length).setValues([manque]).setFontWeight('bold');
  return sh;
}
function lireTable_(sh) {
  const lastCol = Math.max(sh.getLastColumn(), 1), lastRow = sh.getLastRow();
  const headers = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const vals = lastRow > 1 ? sh.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  const rows = vals.map((v, i) => {
    const o = { _row: i + 2 };
    headers.forEach((h, j) => { if (h) o[h] = v[j] instanceof Date ? Utilities.formatDate(v[j], FUSEAU, 'dd/MM/yyyy HH:mm') : v[j]; });
    return o;
  });
  return { headers: headers, rows: rows };
}
/* Réécrit les lignes modifiées / ajoutées (les autres colonnes, ajoutées à la main, sont conservées) */
function ecrireTable_(sh, t) {
  t.rows.forEach(r => {
    if (!r._dirty && !r._new) return;
    const rowIndex = r._new ? sh.getLastRow() + 1 : r._row;
    const line = t.headers.map(h => h ? valeurTexte_(r[h]) : '');
    const rg = sh.getRange(rowIndex, 1, 1, t.headers.length);
    rg.setNumberFormat('@');           // tout en texte : garde les 0 de tête (06…, n° adhérent)
    rg.setValues([line]);
    r._row = rowIndex; r._new = false; r._dirty = false;
  });
}
function valeurTexte_(v) {
  if (v === undefined || v === null) return '';
  return String(v);
}

/* Feuille « Inscriptions » : une colonne par champ (nouvelle clé = nouvelle colonne) */
function ecrireLigne_(sheet, cle, data, isUpdate) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  let headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  if (!headers[0]) headers = [];
  const lower = headers.map(h => h.toLowerCase());
  const missing = Object.keys(data).filter(k => lower.indexOf(k.toLowerCase()) < 0);
  if (missing.length) {
    if (sheet.getMaxColumns() < headers.length + missing.length) sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length + missing.length - sheet.getMaxColumns());
    sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
    headers = headers.concat(missing);
  }
  const kIdx = headers.map(h => h.toLowerCase()).indexOf(cle.toLowerCase());
  let rowIndex = -1;
  if (isUpdate && sheet.getLastRow() > 1) {
    const keys = sheet.getRange(2, kIdx + 1, sheet.getLastRow() - 1, 1).getValues().map(r => String(r[0]));
    const i = keys.indexOf(String(data[cle]));
    if (i >= 0) rowIndex = i + 2;
  }
  const isNew = rowIndex < 0;
  if (isNew) rowIndex = sheet.getLastRow() + 1;
  const existing = isNew ? [] : sheet.getRange(rowIndex, 1, 1, headers.length).getValues()[0];
  const byLower = {}; Object.keys(data).forEach(k => { byLower[k.toLowerCase()] = k; });
  const row = [], textCells = [];
  headers.forEach((h, i) => {
    const k = byLower[h.toLowerCase()];
    let v = k !== undefined ? valeurCellule_(k, data[k]) : (isNew ? '' : existing[i]);
    if (k === 'dateInscription' && !isNew && existing[i]) v = existing[i];   // date de 1re inscription conservée
    if (typeof v === 'string' && v !== '') textCells.push(colLetter_(i + 1) + rowIndex);
    row.push(v === undefined || v === null ? '' : v);
  });
  if (textCells.length) sheet.getRangeList(textCells).setNumberFormat('@');
  sheet.getRange(rowIndex, 1, 1, headers.length).setValues([row]);
  return rowIndex;
}
function valeurCellule_(key, v) {
  if (typeof v === 'number') return v;
  if (v === true) return 'Oui';
  if (v === false || v === undefined || v === null) return '';
  const s = String(v);
  if (key === 'timestamp' || key === 'dateInscription') { const d = new Date(s); return isNaN(d) ? s : d; }
  if (/^[=+\-@]/.test(s)) return "'" + s;
  return s;
}
function colLetter_(n) { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
function jsonOut_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function maintenant_() { return Utilities.formatDate(new Date(), FUSEAU, 'dd/MM/yyyy HH:mm'); }

function marquerInvitations_(sids) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    const st = feuilleStagiaires_(SpreadsheetApp.getActiveSpreadsheet());
    const t = lireTable_(st), now = maintenant_();
    t.rows.forEach(r => { if (sids.indexOf(String(r.sid)) >= 0) { r.invitationEnvoyee = now; r._dirty = true; } });
    ecrireTable_(st, t);
  } finally { lock.releaseLock(); }
}

function historiser_(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let h = ss.getSheetByName(SHEET_HISTORIQUE);
    if (!h) {
      h = ss.insertSheet(SHEET_HISTORIQUE);
      h.getRange(1, 1, 1, 6).setValues([['Date', 'Référence', 'Établissement', 'Corrections', 'Montant précédent', 'Nouveau montant']])
        .setBackground('#0a4c6a').setFontColor('#ffffff').setFontWeight('bold');
      h.setFrozenRows(1); h.setColumnWidth(4, 520);
    }
    h.appendRow([new Date(), data.token, data.companyName || '', data.corrections || '(aucune)', Number(data.montantPrecedent) || 0, Number(data.totalAmount) || 0]);
  } catch (err) { Logger.log('Historique : ' + err); }
}

/* ---------------------------------------------------------------------
   Emails
   --------------------------------------------------------------------- */
const esc_ = s => String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt_ = n => { const neg = n < 0; const p = Math.abs(Math.round(n * 100) / 100).toFixed(2).split('.'); return (neg ? '- ' : '') + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + p[1] + ' € TTC'; };
function params_(data) {
  return Object.assign({ titre: 'AAMB', nomEvenement: 'AAMB - Journées Techniques Biomédicales', lieuDates: '', emailContact: EMAIL_CONTACT_DEFAUT }, (data && data.params) || {});
}
function baseUrl_(data) {
  let u = String((data && data.formUrl) || FORM_URL_DEFAUT);
  if (!/^https:\/\//.test(u)) u = FORM_URL_DEFAUT;
  return u.replace(/[^/]*$/, '');
}
function logoUrl_(data) { return baseUrl_(data) + 'logo-aamb.png'; }

/* Gabarit commun (même charte que les emails partenaires) */
function gabarit_(data, titre, sousTitre, contenu) {
  const P = params_(data), contact = P.emailContact;
  return '<div style="font-family:Arial,sans-serif;max-width:800px;margin:0 auto;background:#f2f5f7;padding:20px;">' +
    '<div style="text-align:center;margin-bottom:16px;"><img src="' + logoUrl_(data) + '" alt="AAMB" style="max-width:150px;height:auto;"></div>' +
    '<div style="background:#0a4c6a;padding:28px;border-radius:10px 10px 0 0;text-align:center;">' +
      '<h1 style="color:#fff;margin:0;font-size:24px;">' + titre + '</h1>' +
      '<p style="color:rgba(255,255,255,.9);margin:10px 0 0;font-size:15px;">' + sousTitre + '</p>' +
    '</div>' +
    '<div style="background:#fff;padding:28px;border-radius:0 0 10px 10px;">' + contenu +
      '<div style="margin-top:28px;padding-top:18px;border-top:2px solid #e0e0e0;text-align:center;color:#666;font-size:13px;">' +
        '<p style="margin:4px 0;"><strong>' + esc_(P.nomEvenement) + '</strong></p><p style="margin:4px 0;">' + esc_(P.lieuDates) + '</p>' +
        '<p style="margin:4px 0;">Email : <a href="mailto:' + esc_(contact) + '" style="color:#0a4c6a;">' + esc_(contact) + '</a></p>' +
      '</div>' +
    '</div></div>';
}
function bouton_(lien, texte, intro) {
  return '<div style="text-align:center;margin:0 0 26px;padding:22px;background:#eaf3f7;border-radius:8px;border:2px solid #0a4c6a;">' +
    (intro ? '<p style="margin:0 0 14px;color:#0a4c6a;font-size:16px;font-weight:600;">' + intro + '</p>' : '') +
    '<a href="' + lien + '" style="background:#0a4c6a;color:#fff;padding:13px 28px;text-decoration:none;border-radius:8px;font-weight:600;display:inline-block;font-size:16px;">' + texte + '</a></div>';
}
function section_(titre, contenu) {
  return '<div style="background:#f8fafb;padding:16px 18px;border-radius:8px;margin-bottom:16px;border:1px solid #e2e8ec;">' +
    '<h2 style="color:#0a4c6a;margin:0 0 8px;border-bottom:2px solid #4a8b38;padding-bottom:8px;font-size:17px;">' + titre + '</h2>' + contenu + '</div>';
}
function ligne_(label, valeur, change, avant) {
  const bg = change ? 'background:#fff3b0;' : '';
  const av = change ? '<br><span style="font-weight:normal;font-size:12px;color:#7a6a1f;text-decoration:line-through;">Avant : ' + esc_(avant || '-') + '</span>' : '';
  return '<tr><td style="padding:7px 8px;color:#555;font-size:14px;border-bottom:1px solid #eee;width:38%;' + bg + '">' + esc_(label) + '</td>' +
    '<td style="padding:7px 8px;font-size:14px;font-weight:600;color:#0a4c6a;border-bottom:1px solid #eee;' + bg + '">' + esc_(valeur || '-') + av + '</td></tr>';
}
const table_ = rows => '<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;">' + rows + '</table>';

/* a) Récapitulatif + convention PDF au référent du service de formation */
function emailReferent_(data) {
  try {
    const to = String(data.billingContactEmail || '').trim();
    if (!to) return;
    const P = params_(data), isUpdate = data.mode === 'update';
    const editLink = baseUrl_(data) + '?token=' + encodeURIComponent(data.token);
    const recap = Array.isArray(data.recap) ? data.recap : [];
    const stags = Array.isArray(data.recapStagiaires) ? data.recapStagiaires : [];
    const nbCorr = recap.filter(r => r.c).length + stags.filter(s => s.etat).length;

    const etab = table_(recap.map(r => ligne_(r.l, r.v, r.c, r.a)).join(''));
    const th = 'style="background:#0a4c6a;color:#fff;padding:8px;text-align:left;font-size:13px;"';
    const td = 'padding:8px;font-size:13px;border-bottom:1px solid #eee;vertical-align:top;';
    const lignes = stags.map((s, i) => {
      const bg = s.etat ? 'background:#fff3b0;' : '';
      const barre = s.etat === 'retiré' ? 'text-decoration:line-through;' : '';
      const etat = s.etat ? '<br><span style="font-size:12px;color:#7a5b00;">' + (s.etat === 'ajouté' ? '➕ nouveau' : s.etat === 'retiré' ? '➖ retiré' : '✏️ modifié') + '</span>' : '';
      return '<tr><td style="' + td + bg + '">' + (s.etat === 'retiré' ? '-' : i + 1) + '</td>' +
        '<td style="' + td + bg + barre + 'font-weight:600;color:#0a4c6a;">' + esc_(s.n) + etat + '</td>' +
        '<td style="' + td + bg + barre + '">' + esc_(s.g) + (s.e ? '<br><span style="color:#777;font-size:12px;">' + esc_(s.e) + '</span>' : '') + '</td>' +
        '<td style="' + td + bg + barre + '">' + esc_(s.m) + '<br><span style="color:#777;font-size:12px;">' + esc_(s.t) + '</span></td></tr>';
    }).join('');
    const tStag = '<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;"><tr><th ' + th + '>#</th><th ' + th + '>Nom / Prénom</th><th ' + th + '>Grade / Établissement</th><th ' + th + '>Contact</th></tr>' + lignes + '</table>';

    const bandeau = isUpdate
      ? '<div style="background:#fff8d6;border:2px solid #f5c400;border-radius:10px;padding:18px;margin:0 0 22px 0;color:#5d4a00;font-size:15px;"><strong>✏️ Votre inscription a été modifiée.</strong><br>' +
        (nbCorr ? nbCorr + ' correction' + (nbCorr > 1 ? 's' : '') + ' (surlignée' + (nbCorr > 1 ? 's' : '') + ' en jaune ci-dessous).' : 'Aucune correction détectée.') + ' La convention jointe est la version complète mise à jour.</div>'
      : '';
    const contenu = bandeau +
      '<div style="background:#fdecea;border:3px solid #c0392b;border-radius:10px;padding:18px;margin:0 0 22px 0;text-align:center;">' +
        '<p style="color:#c0392b;font-size:19px;font-weight:bold;margin:0 0 10px;">⚠️ INSCRIPTION NON DÉFINITIVE</p>' +
        '<p style="color:#c0392b;font-size:16px;font-weight:bold;margin:0;line-height:1.5;">Pour valider définitivement l\'inscription, retournez-nous la<br><strong>CONVENTION DE FORMATION PDF CI-JOINTE' + (isUpdate ? ' (VERSION MISE À JOUR)' : '') + ', SIGNÉE ET CACHETÉE</strong>, à l\'adresse :<br>' +
        '<a href="mailto:' + esc_(P.emailContact) + '" style="color:#c0392b;font-size:18px;">' + esc_(P.emailContact) + '</a></p></div>' +
      '<div style="background:#eaf5e6;border-left:4px solid #4a8b38;border-radius:8px;padding:14px 16px;margin:0 0 22px 0;color:#2c5520;font-size:14px;">📧 <strong>Chaque stagiaire reçoit un email</strong> confirmant son inscription par votre service, avec un lien pour compléter lui-même son <strong>numéro d\'adhérent</strong> et son <strong>régime alimentaire</strong>. Vous n\'avez rien à faire de plus.</div>' +
      bouton_(editLink, '✏️ Modifier mon inscription', 'Ajouter, modifier ou retirer un stagiaire ?') +
      section_('Établissement &amp; Facturation', etab) +
      section_('Stagiaires (' + (Number(data.nbStagiaires) || 0) + ')', tStag) +
      '<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#0a4c6a;border-radius:8px;margin-top:22px;"><tr>' +
        '<td style="padding:18px 20px;color:#fff;font-size:17px;font-weight:600;">MONTANT TOTAL TTC<br><span style="font-size:13px;font-weight:normal;">' + (Number(data.nbStagiaires) || 0) + ' × ' + fmt_(Number(data.unitPrice) || 0) + '</span></td>' +
        '<td style="padding:18px 20px;color:#fff;font-size:24px;font-weight:bold;text-align:right;">' + fmt_(Number(data.totalAmount) || 0) + '</td></tr></table>';
    const html = gabarit_(data, isUpdate ? '✏️ Inscription stagiaires modifiée' : '✓ Inscription stagiaires enregistrée', esc_(P.titre) + ' — ' + esc_(data.companyName || ''), contenu);

    const attachments = [];
    if (data.pdfBase64 && data.pdfBase64.length < 15000000) {
      try { attachments.push(base64ToBlob_(data.pdfBase64, 'application/pdf', data.pdfFileName || 'Convention_formation.pdf')); } catch (err) { Logger.log('PDF : ' + err); }
    }
    const opts = { to: to, replyTo: P.emailContact, subject: (isUpdate ? 'AAMB - Inscription STAGIAIRES modifiée - ' : 'AAMB - Inscription STAGIAIRES enregistrée - ') + (data.companyName || ''), htmlBody: html, attachments: attachments, name: P.titre || 'AAMB' };
    if (EMAIL_COPIE) opts.cc = EMAIL_COPIE;
    MailApp.sendEmail(opts);
  } catch (err) {
    Logger.log('❌ Email référent : ' + err);
    alerte_('Email au référent non envoyé', data, err);
  }
}

/* b) Email au stagiaire : inscription confirmée + lien pour compléter */
function emailInvitation_(row, data) {
  try {
    const to = String(row.email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return false;
    const P = params_(data);
    const lien = baseUrl_(data) + 'complement.html?s=' + encodeURIComponent(row.sid);
    const contenu =
      '<p style="font-size:16px;color:#23313a;margin:0 0 14px;">Bonjour <strong>' + esc_(row.prenom) + ' ' + esc_(row.nom) + '</strong>,</p>' +
      '<p style="font-size:15px;color:#23313a;line-height:1.6;margin:0 0 18px;">Votre service de formation <strong>(' + esc_(data.companyName || row.companyName) + ')</strong> vous a inscrit(e) aux <strong>' + esc_(P.nomEvenement) + '</strong>' + (P.lieuDates ? ', ' + esc_(P.lieuDates) : '') + '.</p>' +
      '<div style="background:#fff8e1;border:1px solid #f5d76e;border-radius:8px;padding:14px 16px;margin:0 0 22px 0;color:#6d5200;font-size:15px;">📝 Merci de <strong>compléter vos informations</strong> en 1 minute : votre <strong>numéro d\'adhérent</strong> AAMB (si vous êtes adhérent) et votre <strong>régime alimentaire</strong>.</div>' +
      bouton_(lien, '📝 Compléter mes informations', '') +
      section_('Votre inscription', table_(ligne_('Nom', row.nom) + ligne_('Prénom', row.prenom) + ligne_('Grade / Fonction', row.grade) +
        ligne_('Établissement', [data.companyName || row.companyName, row.etab].filter(String).join(' — ')) + ligne_('Inscrit(e) par', data.billingContactName || ''))) +
      '<p style="font-size:13px;color:#666;">Une information erronée ? Prévenez votre service de formation. Ce lien vous est personnel : vous pourrez l\'utiliser à nouveau pour modifier vos réponses.</p>';
    MailApp.sendEmail({ to: to, replyTo: P.emailContact, name: P.titre || 'AAMB', subject: 'AAMB - Votre inscription aux JTB : informations à compléter',
      htmlBody: gabarit_(data, '✓ Vous êtes inscrit(e) !', esc_(P.titre), contenu) });
    return true;
  } catch (err) {
    Logger.log('❌ Email invitation ' + row.email + ' : ' + err);
    alerte_('Email au stagiaire ' + (row.email || '') + ' non envoyé', data, err);
    return false;
  }
}

/* c) Email de validation après complément */
function emailValidation_(row, data, corrections, ancienEmail) {
  try {
    const to = String(row.email || '').trim();
    if (!to) return;
    const P = params_(data);
    const corr = corrections || [];
    const lien = baseUrl_(data) + 'complement.html?s=' + encodeURIComponent(row.sid);
    const contenu =
      '<p style="font-size:16px;color:#23313a;margin:0 0 14px;">Bonjour <strong>' + esc_(row.prenom) + ' ' + esc_(row.nom) + '</strong>,</p>' +
      '<p style="font-size:15px;color:#23313a;line-height:1.6;margin:0 0 18px;">Merci ! Vos informations ont bien été ajoutées à votre inscription aux <strong>' + esc_(P.nomEvenement) + '</strong>' + (P.lieuDates ? ', ' + esc_(P.lieuDates) : '') + '.</p>' +
      (corr.length ? '<div style="background:#fff8d6;border:1px solid #f5d76e;border-radius:8px;padding:12px 16px;margin:0 0 18px 0;color:#5d4a00;font-size:14px;">✏️ ' + corr.length + ' correction' + (corr.length > 1 ? 's' : '') + ' de vos coordonnées (surlignée' + (corr.length > 1 ? 's' : '') + ' en jaune).</div>' : '') +
      section_('Récapitulatif', table_(
        IDENT_STAG.map(k => { const c = corr.find(x => x.k === k); return ligne_(LIBELLES_STAG[k], row[k], !!c, c ? c.a : ''); }).join('') +
        ligne_('Inscrit(e) par', row.companyName) +
        ligne_("N° d'adhérent", row.adherent || 'Non adhérent') + ligne_('Régime alimentaire', row.regime))) +
      bouton_(lien, '✏️ Modifier mes informations', 'Une erreur ?');
    const opts = { to: to, replyTo: P.emailContact, name: P.titre || 'AAMB', subject: 'AAMB - Inscription JTB : vos informations sont validées',
      htmlBody: gabarit_(data, '✓ Informations validées', esc_(P.titre), contenu) };
    // email changé : l'ancienne adresse est mise en copie pour information
    if (ancienEmail && ancienEmail.trim().toLowerCase() !== to.toLowerCase() && /@/.test(ancienEmail)) opts.cc = ancienEmail.trim();
    MailApp.sendEmail(opts);
  } catch (err) {
    Logger.log('❌ Email validation : ' + err);
  }
}

function alerte_(quoi, data, err) {
  try { if (EMAIL_COPIE) MailApp.sendEmail(EMAIL_COPIE, '⚠️ AAMB stagiaires : ' + quoi, 'Inscription ' + ((data && data.companyName) || '') + ' (' + ((data && data.token) || '') + ') enregistrée, mais : ' + err); } catch (x) { /* ignore */ }
}
function base64ToBlob_(b64, type, name) {
  const s = b64.indexOf(',') >= 0 ? b64.split(',')[1] : b64;
  return Utilities.newBlob(Utilities.base64Decode(s), type, name);
}

/* ---------------------------------------------------------------------
   Menu : relance des stagiaires qui n'ont pas encore complété
   --------------------------------------------------------------------- */
function relancerStagiairesEnAttente() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ins = ss.getSheetByName(SHEET_INSCRIPTIONS);
  const parToken = {};
  if (ins) lireTable_(ins).rows.forEach(r => { parToken[String(r.token)] = r; });
  const t = lireTable_(feuilleStagiaires_(ss));
  const sids = [];
  t.rows.filter(r => r.statut === STATUT_ATTENTE).forEach(r => {
    const i = parToken[String(r.token)] || {};
    let params = {}; try { params = JSON.parse(i.paramsJson || '{}'); } catch (e) { params = {}; }
    const data = { companyName: i.companyName || r.companyName, billingContactName: i.billingContactName || '', formUrl: i.formUrl || FORM_URL_DEFAUT, params: params };
    if (emailInvitation_(r, data)) sids.push(String(r.sid));
  });
  if (sids.length) marquerInvitations_(sids);
  SpreadsheetApp.getUi().alert(sids.length + ' email(s) de relance envoyé(s).');
}

function testEnvoiMail() {
  MailApp.sendEmail(EMAIL_COPIE || Session.getActiveUser().getEmail(), "Test autorisation AAMB stagiaires", "✅ L'autorisation MailApp fonctionne.");
}
