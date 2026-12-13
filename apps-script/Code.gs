/* =====================================================================
   Code.gs  -  Formulaire STAGIAIRES AAMB  (v2.3)
   ---------------------------------------------------------------------
   À utiliser avec Configuration.gs (même projet Apps Script).
   Fonctionnement :
     1. le service de formation inscrit ses stagiaires (index.html)
        -> feuille « Inscriptions » (1 ligne par établissement)
        -> feuille « Stagiaires »   (1 ligne par stagiaire)
        -> email récapitulatif + bon de commande PDF au référent (AAMB en copie)
        -> email à chaque stagiaire avec son lien personnel
     2. le stagiaire vérifie sa fiche et répond aux questions de la
        partie H (complement.html?s=...) -> sa ligne de « Stagiaires »
        est complétée, il reçoit un email de validation.
   Les questions, adresses et tarifs sont dans les feuilles
   « Configuration » et « Paramètres » (menu AAMB Stagiaires).
   ===================================================================== */

const SHEET_INSCRIPTIONS = "Inscriptions";
const SHEET_STAGIAIRES = "Stagiaires";
const SHEET_HISTORIQUE = "Historique";
const FORM_URL_DEFAUT = "https://aamb-accescontrole.github.io/Inscription_stagiaires/";
const FUSEAU = "Europe/Paris";

// Données du formulaire qui ne vont PAS dans la feuille « Inscriptions »
const NON_STOCKE = ['pdfBase64', 'pdfFileName', 'pdfCorrectionBase64', 'pdfCorrectionFileName', 'action', 'mode', 'recap', 'recapStagiaires', 'stagiaires',
  'corrections', 'montantPrecedent', 'params'];
// Colonnes techniques de la feuille « Stagiaires » (les questions s'ajoutent après)
const COLS_STAG = ['sid', 'token', 'companyName', 'nom', 'prenom', 'grade', 'etab', 'tel', 'email',
  'adherent', 'regime', 'statut', 'invitationEnvoyee', 'completeLe', 'majLe', 'correctionsStagiaire', 'prix'];
const COLS_INTERNES = ['token', 'invitationEnvoyee', 'majLe', 'correctionsStagiaire', 'completeLe'];
const STATUT_ATTENTE = 'En attente', STATUT_COMPLET = 'Complété', STATUT_SUPPRIME = 'Supprimé';

/* ---------------------------------------------------------------------
   Menu et publication automatique des modifications de configuration
   --------------------------------------------------------------------- */
function onOpen() { cfg_ajouterMenu(); }
function onEdit(e) { cfg_surModification(e); }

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
  const cfg = cfg_config_(), parts = cfg_parties_(cfg);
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
    ecrireLigne_(ins, 'token', rec, isUpdate);

    // Stagiaires : fusion avec l'existant (réponses du stagiaire conservées),
    // ceux retirés passent en « Supprimé ».
    const ficheIds = parts.fiche.map(r => r.id);
    const st = feuilleStagiaires_(ss);
    const t = lireTable_(st);
    assurerColonnes_(st, t, ficheIds.concat(parts.complement.map(r => r.id)));
    const recus = {};
    (data.stagiaires || []).forEach(s => {
      if (!s || !s.sid) return;
      recus[s.sid] = true;
      let row = t.rows.find(r => String(r.sid) === String(s.sid) && String(r.token) === String(data.token));
      const ident = { companyName: data.companyName || '' };
      ficheIds.forEach(k => { ident[k] = String(s[k] === undefined || s[k] === null ? '' : s[k]).trim(); });
      if (row) {
        const emailChange = String(row.email || '').toLowerCase() !== String(ident.email || '').toLowerCase();
        const revenu = row.statut === STATUT_SUPPRIME;
        Object.assign(row, ident, { majLe: now });
        if (revenu) row.statut = row.completeLe ? STATUT_COMPLET : STATUT_ATTENTE;
        if (row.prix === '' || row.prix === undefined || row.prix === null) row.prix = Number(s.prix) || '';
        if (emailChange || revenu || !row.invitationEnvoyee) aInviter.push(row);
        row._dirty = true;
      } else {
        row = Object.assign({ sid: s.sid, token: data.token, statut: STATUT_ATTENTE, invitationEnvoyee: '', completeLe: '', majLe: now, prix: Number(s.prix) || '' }, ident);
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
  emailReferent_(data, cfg);
  const envoyes = [];
  aInviter.forEach(r => { if (emailInvitation_(r, data, cfg)) envoyes.push(String(r.sid)); });
  if (envoyes.length) marquerInvitations_(envoyes);
  return { success: true, token: data.token, invitations: envoyes.length };
}

/* 2. Le stagiaire vérifie sa fiche (G) et répond aux questions (H) */
function completer_(data) {
  if (!data.sid) throw new Error("Lien incomplet");
  const cfg = cfg_config_(), parts = cfg_parties_(cfg);
  const fiche = data.fiche || {}, compl = data.complement || {};
  const val = (o, k) => String(o[k] === undefined || o[k] === null ? '' : o[k]).trim();
  const ficheV = {}, complV = {};
  parts.fiche.forEach(r => { ficheV[r.id] = val(fiche, r.id); });
  parts.complement.forEach(r => { complV[r.id] = val(compl, r.id); });
  const pb = controler_(parts.fiche, ficheV).concat(controler_(parts.complement, complV));
  if (pb.length) return { success: false, error: pb.join(' ; ') };

  let row, corrections = [], ancienEmail = '';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { success: false, error: "Serveur occupé, merci de réessayer." };
  try {
    const st = feuilleStagiaires_(SpreadsheetApp.getActiveSpreadsheet());
    const t = lireTable_(st);
    assurerColonnes_(st, t, Object.keys(ficheV).concat(Object.keys(complV)));
    row = t.rows.find(r => String(r.sid) === String(data.sid));
    if (!row) return { success: false, error: "Inscription introuvable" };
    if (row.statut === STATUT_SUPPRIME) return { success: false, error: "Cette inscription a été annulée par votre service de formation." };
    const now = maintenant_();
    ancienEmail = String(row.email || '');
    parts.fiche.forEach(r => {
      const avant = String(row[r.id] === undefined || row[r.id] === null ? '' : row[r.id]);
      if (avant.trim() !== ficheV[r.id]) corrections.push({ k: r.id, l: r.short || r.q, a: avant, v: ficheV[r.id] });
      row[r.id] = ficheV[r.id];
    });
    if (corrections.length) {
      const trace = now + ' : ' + corrections.map(c => c.l + ' « ' + (c.a || '-') + ' » → « ' + (c.v || '-') + ' »').join(' ; ');
      row.correctionsStagiaire = row.correctionsStagiaire ? row.correctionsStagiaire + '\n' + trace : trace;
    }
    Object.keys(complV).forEach(k => { row[k] = complV[k]; });
    row.statut = STATUT_COMPLET;
    row.completeLe = now;
    row.majLe = now;
    row._dirty = true;
    ecrireTable_(st, t);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  emailValidation_(row, data, cfg, corrections, ancienEmail);
  return { success: true, corrections: corrections.length };
}

/* Contrôle serveur des réponses (obligatoires visibles, email, propositions) */
function controler_(rows, v) {
  const byId = {}; rows.forEach(r => { byId[r.id] = r; });
  const visible = r => {
    if (!r.condId) return true;
    const cible = byId[r.condId];
    if (cible && !visible(cible)) return false;
    const att = String(r.condVal || '').trim().toLowerCase(), rep = String(v[r.condId] || '').toLowerCase();
    return cible && cible.type === '8' ? rep.split(',').map(s => s.trim()).indexOf(att) >= 0 : rep.trim() === att;
  };
  const pb = [];
  rows.forEach(r => {
    if (!visible(r)) { v[r.id] = ''; return; }
    const x = v[r.id], lab = r.short || r.q;
    if (r.req && !x) pb.push(lab + ' : réponse obligatoire');
    else if (r.type === '3' && x && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) pb.push(lab + ' : adresse email invalide');
    else if ((r.type === '6' || r.type === '7') && x && r.options && r.options.length && !r.options.some(o => o.label === x)) pb.push(lab + ' : réponse non reconnue');
  });
  return pb;
}

/* ---------------------------------------------------------------------
   Lecture : configuration (?action=config), inscription (?token=),
   fiche d'un stagiaire (?s=) - jamais celles de ses collègues.
   --------------------------------------------------------------------- */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'config') return cfg_reponseConfig();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (p.s) {
    const t = lireTable_(feuilleStagiaires_(ss));
    const r = t.rows.find(x => String(x.sid) === String(p.s));
    if (!r) return jsonOut_({ error: "Inscription introuvable. Vérifiez le lien reçu par email." });
    if (r.statut === STATUT_SUPPRIME) return jsonOut_({ error: "Cette inscription a été annulée par votre service de formation." });
    return jsonOut_(publicStagiaire_(r, t.headers));
  }
  if (!p.token) return jsonOut_({ error: "Lien incomplet" });
  const ins = ss.getSheetByName(SHEET_INSCRIPTIONS);
  if (!ins) return jsonOut_({ error: "Inscription introuvable" });
  const ti = lireTable_(ins);
  const r = ti.rows.find(x => String(x.token) === String(p.token));
  if (!r) return jsonOut_({ error: "Inscription introuvable" });
  const inscription = {};
  ti.headers.forEach(h => { if (h) inscription[h] = r[h]; });
  const ts = lireTable_(feuilleStagiaires_(ss));
  const stagiaires = ts.rows
    .filter(x => String(x.token) === String(p.token) && x.statut !== STATUT_SUPPRIME)
    .map(x => publicStagiaire_(x, ts.headers));
  return jsonOut_({ inscription: inscription, stagiaires: stagiaires });
}
function publicStagiaire_(r, headers) {
  const o = {};
  headers.forEach(k => { if (k && COLS_INTERNES.indexOf(k) < 0) o[k] = r[k] === undefined || r[k] === null ? '' : String(r[k]); });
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
  const t = { headers: sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String) };
  assurerColonnes_(sh, t, COLS_STAG);
  return sh;
}
/* Ajoute en fin de ligne 1 les colonnes absentes (nouvelle question = nouvelle colonne) */
function assurerColonnes_(sh, t, cles) {
  const h = t.headers.filter(String);
  const manque = cles.filter((c, i) => c && h.indexOf(c) < 0 && cles.indexOf(c) === i);
  if (!manque.length) return;
  if (sh.getMaxColumns() < h.length + manque.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length + manque.length - sh.getMaxColumns());
  sh.getRange(1, h.length + 1, 1, manque.length).setValues([manque]).setFontWeight('bold').setBackground('#0a4c6a').setFontColor('#ffffff');
  t.headers = h.concat(manque);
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
/* Réécrit les lignes modifiées / ajoutées */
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
function valeurTexte_(v) { return v === undefined || v === null ? '' : String(v); }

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
   Emails (adresses et textes : feuille Paramètres)
   --------------------------------------------------------------------- */
const esc_ = s => String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt_ = n => { const neg = n < 0; const p = Math.abs(Math.round(n * 100) / 100).toFixed(2).split('.'); return (neg ? '- ' : '') + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + p[1] + ' € TTC'; };
/* Paramètres de la feuille (prioritaires), complétés par ceux envoyés par le site */
function params_(cfg, data) { return Object.assign({}, (data && data.params) || {}, (cfg && cfg.params) || {}); }
function emailCopie_(P) {
  return String(P.emailCopie || '').split(/[,;\s]+/).map(s => s.trim()).filter(s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)).join(',');
}
function baseUrl_(data) {
  let u = String((data && data.formUrl) || FORM_URL_DEFAUT);
  if (!/^https:\/\//.test(u)) u = FORM_URL_DEFAUT;
  return u.replace(/[^/]*$/, '');
}

function gabarit_(data, P, titre, sousTitre, contenu) {
  const contact = P.emailContact;
  return '<div style="font-family:Arial,sans-serif;max-width:800px;margin:0 auto;background:#f2f5f7;padding:20px;">' +
    '<div style="text-align:center;margin-bottom:16px;"><img src="' + baseUrl_(data) + 'logo-aamb.png" alt="AAMB" style="max-width:150px;height:auto;"></div>' +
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

/* a) Récapitulatif + bon de commande PDF au référent du service de formation (AAMB en copie) */
function emailReferent_(data, cfg) {
  try {
    const to = String(data.billingContactEmail || '').trim();
    if (!to) return;
    const P = params_(cfg, data), isUpdate = data.mode === 'update';
    const retour = P.adresseRetourConvention || P.emailContact;
    const editLink = baseUrl_(data) + '?token=' + encodeURIComponent(data.token);
    const recap = Array.isArray(data.recap) ? data.recap : [];
    const stags = Array.isArray(data.recapStagiaires) ? data.recapStagiaires : [];
    const nbCorr = recap.filter(r => r.c).length + stags.filter(s => s.etat).length;
    const ecart = isUpdate ? Math.round(((Number(data.totalAmount) || 0) - (Number(data.montantPrecedent) || 0)) * 100) / 100 : 0;
    const etab = table_(recap.map(r => ligne_(r.l, r.v, r.c, r.a)).join(''));
    const cartes = stags.map((s, i) => {
      const bg = s.etat ? '#fff3b0' : '#ffffff';
      const barre = s.etat === 'retiré' ? 'text-decoration:line-through;color:#888;' : '';
      const etat = s.etat ? ' <span style="font-size:12px;color:#7a5b00;font-weight:normal;">' + (s.etat === 'ajouté' ? '➕ nouveau' : s.etat === 'retiré' ? '➖ retiré' : '✏️ modifié') + '</span>' : '';
      const champs = (s.champs || []).map(c => '<tr><td style="padding:3px 8px 3px 0;color:#666;font-size:13px;width:38%;' + barre + '">' + esc_(c.l) + '</td><td style="padding:3px 0;font-size:13px;color:#23313a;' + barre + '">' + esc_(c.v) + '</td></tr>').join('');
      const prix = s.prix ? '<span style="float:right;color:#c0392b;font-weight:bold;' + barre + '">' + fmt_(Number(s.prix)) + '</span>' : '';
      return '<div style="background:' + bg + ';border:1px solid #e2e8ec;border-left:4px solid #0a4c6a;border-radius:6px;padding:10px 12px;margin-bottom:8px;">' +
        '<div style="font-weight:bold;color:#0a4c6a;font-size:14px;margin-bottom:4px;">' + prix + (s.etat === 'retiré' ? '' : 'Stagiaire ' + (i + 1)) + etat + '</div>' + table_(champs) + '</div>';
    }).join('');
    const bandeau = isUpdate
      ? '<div style="background:#fff8d6;border:2px solid #f5c400;border-radius:10px;padding:18px;margin:0 0 22px 0;color:#5d4a00;font-size:15px;"><strong>✏️ Votre inscription a été modifiée.</strong><br>' +
        (nbCorr ? nbCorr + ' correction' + (nbCorr > 1 ? 's' : '') + ' (surlignée' + (nbCorr > 1 ? 's' : '') + ' en jaune ci-dessous).' : 'Aucune correction détectée.') +
        (data.pdfCorrectionBase64 ? '<br><br>Deux documents sont joints :<br>• le <strong>bon de commande rectificatif</strong> : uniquement les modifications, avec le montant à facturer en plus (ou à déduire) ;<br>• le <strong>bon de commande complet</strong> mis à jour.' : ' Le bon de commande joint est la version complète mise à jour.') +
        (ecart ? '<br><br>Écart par rapport au montant précédent : <strong>' + (ecart > 0 ? '+ ' : '') + fmt_(ecart) + '</strong>' : '') + '</div>'
      : '';
    const contenu = bandeau +
      '<div style="background:#fdecea;border:3px solid #c0392b;border-radius:10px;padding:18px;margin:0 0 22px 0;text-align:center;">' +
        '<p style="color:#c0392b;font-size:19px;font-weight:bold;margin:0 0 10px;">⚠️ PRÉ-INSCRIPTION - INSCRIPTION NON DÉFINITIVE</p>' +
        '<p style="color:#c0392b;font-size:16px;font-weight:bold;margin:0;line-height:1.5;">Pour finaliser votre inscription, retournez-nous le<br><strong>BON DE COMMANDE PDF CI-JOINT' + (isUpdate ? ' (VERSION COMPLÈTE MISE À JOUR)' : '') + ', DATÉ, SIGNÉ ET CACHETÉ</strong>, à l\'adresse :<br>' +
        '<a href="mailto:' + esc_(retour) + '" style="color:#c0392b;font-size:18px;">' + esc_(retour) + '</a></p></div>' +
      '<div style="background:#eaf5e6;border-left:4px solid #4a8b38;border-radius:8px;padding:14px 16px;margin:0 0 22px 0;color:#2c5520;font-size:14px;">📧 <strong>Chaque stagiaire reçoit un email</strong> confirmant son inscription par votre service, avec un lien personnel pour vérifier ses coordonnées et compléter ses informations. Vous n\'avez rien à faire de plus.</div>' +
      bouton_(editLink, '✏️ Rouvrir / modifier mon inscription', 'Besoin d\'ajouter, corriger ou retirer un stagiaire ? Ce bouton rouvre votre inscription.') +
      section_('Établissement &amp; Facturation', etab) +
      section_('Stagiaires (' + (Number(data.nbStagiaires) || 0) + ')', cartes) +
      '<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#0a4c6a;border-radius:8px;margin-top:22px;"><tr>' +
        '<td style="padding:18px 20px;color:#fff;font-size:17px;font-weight:600;">MONTANT TOTAL TTC<br><span style="font-size:13px;font-weight:normal;">' + (Number(data.nbStagiaires) || 0) + ' stagiaire' + ((Number(data.nbStagiaires) || 0) > 1 ? 's' : '') + '</span></td>' +
        '<td style="padding:18px 20px;color:#fff;font-size:24px;font-weight:bold;text-align:right;">' + fmt_(Number(data.totalAmount) || 0) + '</td></tr></table>' +
      '<p style="text-align:center;margin:22px 0 0;"><a href="' + editLink + '" style="color:#0a4c6a;font-weight:600;">✏️ Rouvrir mon inscription pour la corriger</a></p>';
    const html = gabarit_(data, P, isUpdate ? '✏️ Pré-inscription stagiaires modifiée' : '✓ Pré-inscription stagiaires enregistrée', esc_(P.titre) + ' — ' + esc_(data.companyName || ''), contenu);
    const attachments = [];
    // Le rectificatif en premier : c'est la nouveauté du message
    if (data.pdfCorrectionBase64 && data.pdfCorrectionBase64.length < 15000000) {
      try { attachments.push(base64ToBlob_(data.pdfCorrectionBase64, 'application/pdf', data.pdfCorrectionFileName || 'Bon_de_commande_rectificatif.pdf')); } catch (err) { Logger.log('PDF rectificatif : ' + err); }
    }
    if (data.pdfBase64 && data.pdfBase64.length < 15000000) {
      try { attachments.push(base64ToBlob_(data.pdfBase64, 'application/pdf', data.pdfFileName || 'Bon_de_commande_stagiaires.pdf')); } catch (err) { Logger.log('PDF : ' + err); }
    }
    const opts = { to: to, replyTo: P.emailContact, subject: (isUpdate ? 'AAMB - PRÉ-INSCRIPTION stagiaires modifiée - ' : 'AAMB - PRÉ-INSCRIPTION stagiaires - bon de commande à retourner signé - ') + (data.companyName || ''), htmlBody: html, attachments: attachments, name: P.titre || 'AAMB' };
    const cc = emailCopie_(P); if (cc) opts.cc = cc;
    MailApp.sendEmail(opts);
  } catch (err) {
    Logger.log('❌ Email référent : ' + err);
    alerte_('Email au référent non envoyé', data, cfg, err);
  }
}

/* Lignes « fiche » d'un stagiaire pour les emails */
function lignesFiche_(parts, row, corrections) {
  const corr = corrections || [];
  return parts.fiche.filter(r => row[r.id] || corr.some(c => c.k === r.id))
    .map(r => { const c = corr.find(x => x.k === r.id); return ligne_(r.short || r.q, row[r.id], !!c, c ? c.a : ''); }).join('');
}

/* b) Email au stagiaire : inscription confirmée + lien pour compléter */
function emailInvitation_(row, data, cfg) {
  try {
    const to = String(row.email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return false;
    const P = params_(cfg, data), parts = cfg_parties_(cfg);
    const lien = baseUrl_(data) + 'complement.html?s=' + encodeURIComponent(row.sid);
    const questions = parts.complement.map(r => '<strong>' + esc_(r.short || r.q) + '</strong>').join(', ');
    const contenu =
      '<p style="font-size:16px;color:#23313a;margin:0 0 14px;">Bonjour <strong>' + esc_(row.prenom) + ' ' + esc_(row.nom) + '</strong>,</p>' +
      '<p style="font-size:15px;color:#23313a;line-height:1.6;margin:0 0 18px;">Votre service de formation <strong>(' + esc_(data.companyName || row.companyName) + ')</strong> vous a inscrit(e) aux <strong>' + esc_(P.nomEvenement) + '</strong>' + (P.lieuDates ? ', ' + esc_(P.lieuDates) : '') + '.</p>' +
      '<div style="background:#fff8e1;border:1px solid #f5d76e;border-radius:8px;padding:14px 16px;margin:0 0 22px 0;color:#6d5200;font-size:15px;">📝 Merci de <strong>vérifier vos coordonnées</strong>' + (questions ? ' et de compléter : ' + questions : '') + '. Cela prend une minute.</div>' +
      bouton_(lien, '📝 Ouvrir mon inscription (compléter / corriger)', '') +
      section_('Votre inscription', table_(lignesFiche_(parts, row) + ligne_('Inscrit(e) par', data.companyName || row.companyName) + (data.billingContactName ? ligne_('Référent', data.billingContactName) : ''))) +
      '<p style="font-size:13px;color:#666;">Ce bouton vous est personnel et reste valable : vous seul(e) y voyez vos informations, et vous pouvez rouvrir votre inscription à tout moment pour la corriger.</p>';
    MailApp.sendEmail({ to: to, replyTo: P.emailContact, name: P.titre || 'AAMB', subject: 'AAMB - Votre inscription aux JTB : informations à compléter',
      htmlBody: gabarit_(data, P, '✓ Vous êtes inscrit(e) !', esc_(P.titre), contenu) });
    return true;
  } catch (err) {
    Logger.log('❌ Email invitation ' + row.email + ' : ' + err);
    alerte_('Email au stagiaire ' + (row.email || '') + ' non envoyé', data, cfg, err);
    return false;
  }
}

/* c) Email de validation après complément */
function emailValidation_(row, data, cfg, corrections, ancienEmail) {
  try {
    const to = String(row.email || '').trim();
    if (!to) return;
    const P = params_(cfg, data), parts = cfg_parties_(cfg), corr = corrections || [];
    const lien = baseUrl_(data) + 'complement.html?s=' + encodeURIComponent(row.sid);
    const reponses = parts.complement.map(r => ligne_(r.short || r.q, row[r.id] || (r.id === 'adherent' ? 'Non adhérent' : '-'))).join('');
    const contenu =
      '<p style="font-size:16px;color:#23313a;margin:0 0 14px;">Bonjour <strong>' + esc_(row.prenom) + ' ' + esc_(row.nom) + '</strong>,</p>' +
      '<p style="font-size:15px;color:#23313a;line-height:1.6;margin:0 0 18px;">Merci ! Vos informations ont bien été ajoutées à votre inscription aux <strong>' + esc_(P.nomEvenement) + '</strong>' + (P.lieuDates ? ', ' + esc_(P.lieuDates) : '') + '.</p>' +
      (corr.length ? '<div style="background:#fff8d6;border:1px solid #f5d76e;border-radius:8px;padding:12px 16px;margin:0 0 18px 0;color:#5d4a00;font-size:14px;">✏️ ' + corr.length + ' correction' + (corr.length > 1 ? 's' : '') + ' de vos coordonnées (surlignée' + (corr.length > 1 ? 's' : '') + ' en jaune).</div>' : '') +
      section_('Récapitulatif', table_(lignesFiche_(parts, row, corr) + ligne_('Inscrit(e) par', row.companyName) + reponses)) +
      bouton_(lien, '✏️ Rouvrir mon inscription', 'Une correction à apporter ? Ce bouton rouvre votre inscription.');
    const opts = { to: to, replyTo: P.emailContact, name: P.titre || 'AAMB', subject: 'AAMB - Inscription JTB : vos informations sont validées',
      htmlBody: gabarit_(data, P, '✓ Informations validées', esc_(P.titre), contenu) };
    const cc = [];
    // email changé : l'ancienne adresse est mise en copie pour information
    if (ancienEmail && ancienEmail.trim().toLowerCase() !== to.toLowerCase() && /@/.test(ancienEmail)) cc.push(ancienEmail.trim());
    if (/^oui$/i.test(String(P.copieValidationStagiaire || '').trim())) { const c = emailCopie_(P); if (c) cc.push(c); }
    if (cc.length) opts.cc = cc.join(',');
    MailApp.sendEmail(opts);
  } catch (err) {
    Logger.log('❌ Email validation : ' + err);
  }
}

function alerte_(quoi, data, cfg, err) {
  try {
    const cc = emailCopie_(params_(cfg, data));
    if (cc) MailApp.sendEmail(cc, '⚠️ AAMB stagiaires : ' + quoi, 'Inscription ' + ((data && data.companyName) || '') + ' (' + ((data && data.token) || '') + ') enregistrée, mais : ' + err);
  } catch (x) { /* ignore */ }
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
  const cfg = cfg_config_();
  const ins = ss.getSheetByName(SHEET_INSCRIPTIONS);
  const parToken = {};
  if (ins) lireTable_(ins).rows.forEach(r => { parToken[String(r.token)] = r; });
  const t = lireTable_(feuilleStagiaires_(ss));
  const sids = [];
  t.rows.filter(r => r.statut === STATUT_ATTENTE).forEach(r => {
    const i = parToken[String(r.token)] || {};
    const data = { companyName: i.companyName || r.companyName, billingContactName: i.billingContactName || '', formUrl: i.formUrl || FORM_URL_DEFAUT };
    if (emailInvitation_(r, data, cfg)) sids.push(String(r.sid));
  });
  if (sids.length) marquerInvitations_(sids);
  SpreadsheetApp.getUi().alert(sids.length + ' email(s) de relance envoyé(s).');
}

function testEnvoiMail() {
  const P = cfg_config_().params;
  const to = emailCopie_(P) || P.emailContact;
  MailApp.sendEmail(to, "Test autorisation AAMB stagiaires", "✅ L'envoi d'email fonctionne. Les copies des inscriptions arrivent à : " + to);
  SpreadsheetApp.getActiveSpreadsheet().toast('Email de test envoyé à ' + to, 'AAMB Stagiaires', 5);
}
