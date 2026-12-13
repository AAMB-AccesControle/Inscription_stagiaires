/* =====================================================================
   Code.gs  -  Formulaire STAGIAIRES AAMB  (v2.6)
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
const COLS_STAG = ['suivi', 'suiviLe', 'token', 'companyName', 'nom', 'prenom', 'grade', 'etab', 'tel', 'email', 'prix',
  'statut', 'adherent', 'regime', 'invitationEnvoyee', 'completeLe', 'majLe', 'historique', 'correctionsStagiaire', 'sid'];
const COLS_INTERNES = ['token', 'invitationEnvoyee', 'majLe', 'correctionsStagiaire', 'completeLe', 'historique', 'suiviLe'];
const STATUT_ATTENTE = 'En attente', STATUT_COMPLET = 'Complété', STATUT_SUPPRIME = 'Supprimé';
/* Suivi de chaque stagiaire (feuille Stagiaires, liste déroulante) :
   Pré-inscrit = posé automatiquement à l'inscription ou à la réintégration ;
   Validé      = à choisir par l'AAMB à réception du bon de commande signé ;
   Annulé      = posé automatiquement quand le service retire le stagiaire. */
const SUIVI_PREINSCRIT = 'Pré-inscrit', SUIVI_VALIDE = 'Validé', SUIVI_ANNULE = 'Annulé';
const SUIVI_VALEURS = [[SUIVI_PREINSCRIT, '#fff2cc'], [SUIVI_VALIDE, '#d9ead3'], [SUIVI_ANNULE, '#f4cccc']];
/* Titres lisibles des colonnes de la feuille Stagiaires (le script lit le titre OU l'identifiant).
   Une nouvelle question de la feuille Configuration crée une colonne titrée par son identifiant. */
const TITRES_STAG = {
  suivi: 'Suivi', suiviLe: 'Suivi - date', token: 'ID inscription', companyName: 'Établissement (service de formation)',
  nom: 'Nom', prenom: 'Prénom', grade: 'Grade / Fonction', etab: 'Établissement (si GHT)', tel: 'Téléphone', email: 'Email',
  prix: 'Tarif (€ TTC)', statut: 'Infos du stagiaire', adherent: "N° d'adhérent", regime: 'Régime alimentaire',
  referentHandicap: 'Référent handicap', invitationEnvoyee: 'Email au stagiaire envoyé le', completeLe: 'Complété par le stagiaire le',
  majLe: 'Dernière modification', historique: 'Historique', correctionsStagiaire: 'Corrections faites par le stagiaire', sid: 'ID stagiaire'
};
const ID_DE_TITRE = Object.keys(TITRES_STAG).reduce((o, k) => { o[TITRES_STAG[k]] = k; return o; }, {});
const titreCol_ = id => TITRES_STAG[id] || id;
const estAnnule_ = r => r.suivi === SUIVI_ANNULE || r.statut === STATUT_SUPPRIME;
function histo_(row, texte) {
  const ligne = maintenant_() + ' : ' + texte;
  row.historique = row.historique ? row.historique + '\n' + ligne : ligne;
}

/* ---------------------------------------------------------------------
   Menu et publication automatique des modifications de configuration
   --------------------------------------------------------------------- */
function onOpen() { cfg_ajouterMenu(); }
function onEdit(e) { cfg_surModification(e); stag_surModification_(e); }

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

    // Stagiaires : fusion avec l'existant (réponses du stagiaire conservées).
    // Suivi : nouveau = Pré-inscrit ; retiré = Annulé ; réintégré = Pré-inscrit.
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
        const revenu = estAnnule_(row);
        const modifs = ficheIds.filter(k => String(row[k] == null ? '' : row[k]).trim() !== ident[k])
          .map(k => labelFiche_(parts, k) + ' : ' + (row[k] || '-') + ' → ' + (ident[k] || '-'));
        Object.assign(row, ident, { majLe: now });
        if (row.statut === STATUT_SUPPRIME || !row.statut) row.statut = row.completeLe ? STATUT_COMPLET : STATUT_ATTENTE;
        if (revenu) { row.suivi = SUIVI_PREINSCRIT; row.suiviLe = now; histo_(row, 'réintégré par le service de formation'); }
        else if (!row.suivi) { row.suivi = SUIVI_PREINSCRIT; row.suiviLe = now; }
        if (modifs.length) histo_(row, 'modifié par le service de formation (' + modifs.join(' ; ') + ')');
        if (row.prix === '' || row.prix === undefined || row.prix === null) row.prix = Number(s.prix) || '';
        if (emailChange || revenu || !row.invitationEnvoyee) aInviter.push(row);
        row._dirty = true;
      } else {
        row = Object.assign({ sid: s.sid, token: data.token, statut: STATUT_ATTENTE, invitationEnvoyee: '', completeLe: '', majLe: now, prix: Number(s.prix) || '',
          suivi: SUIVI_PREINSCRIT, suiviLe: now, historique: '' }, ident);
        histo_(row, (isUpdate ? 'ajouté' : 'pré-inscrit') + ' par le service de formation' + (s.prix ? ' (' + s.prix + ' € TTC)' : ''));
        row._new = true;
        t.rows.push(row);
        aInviter.push(row);
      }
    });
    t.rows.forEach(r => {
      if (String(r.token) === String(data.token) && !recus[r.sid] && !estAnnule_(r)) {
        histo_(r, 'retiré par le service de formation' + (r.suivi === SUIVI_VALIDE ? ' (était Validé)' : ''));
        r.suivi = SUIVI_ANNULE; r.suiviLe = now; r.majLe = now; r._dirty = true;
      }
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
    if (estAnnule_(row)) return { success: false, error: "Cette inscription a été annulée par votre service de formation." };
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
    histo_(row, (row.statut === STATUT_COMPLET ? 'informations modifiées' : 'informations complétées') + ' par le stagiaire' +
      (corrections.length ? ' (' + corrections.map(c => c.l + ' : ' + (c.a || '-') + ' → ' + (c.v || '-')).join(' ; ') + ')' : ''));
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
    if (estAnnule_(r)) return jsonOut_({ error: "Cette inscription a été annulée par votre service de formation." });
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
    .filter(x => String(x.token) === String(p.token) && !estAnnule_(x))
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
  let sh = ss.getSheetByName(SHEET_STAGIAIRES);
  if (!sh) {
    sh = ss.insertSheet(SHEET_STAGIAIRES);
    sh.getRange(1, 1, 1, COLS_STAG.length).setValues([COLS_STAG.map(titreCol_)]);
    stag_formater_(sh);
  }
  const t = { headers: sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(h => ID_DE_TITRE[String(h).trim()] || String(h)) };
  assurerColonnes_(sh, t, COLS_STAG);
  return sh;
}
function labelFiche_(parts, id) { const r = parts.fiche.find(x => x.id === id); return r ? (r.short || r.q) : id; }
/* Ajoute en fin de ligne 1 les colonnes absentes (nouvelle question = nouvelle colonne) */
function assurerColonnes_(sh, t, cles) {
  const h = t.headers.filter(String);
  const manque = cles.filter((c, i) => c && h.indexOf(c) < 0 && cles.indexOf(c) === i);
  if (!manque.length) return;
  if (sh.getMaxColumns() < h.length + manque.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length + manque.length - sh.getMaxColumns());
  sh.getRange(1, h.length + 1, 1, manque.length).setValues([manque.map(titreCol_)]).setFontWeight('bold').setBackground('#0a4c6a').setFontColor('#ffffff');
  t.headers = h.concat(manque);
}
function lireTable_(sh) {
  const lastCol = Math.max(sh.getLastColumn(), 1), lastRow = sh.getLastRow();
  const headers = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(h => ID_DE_TITRE[String(h).trim()] || String(h));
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
  t.rows.filter(r => r.statut === STATUT_ATTENTE && !estAnnule_(r)).forEach(r => {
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

/* ---------------------------------------------------------------------
   Feuille Stagiaires : mise en forme, suivi manuel, validation groupée
   --------------------------------------------------------------------- */
function stag_formater_(sh) {
  const t = lireTable_(sh), n = Math.max(sh.getMaxRows() - 1, 1);
  const col = id => t.headers.indexOf(id) + 1;
  sh.getRange(1, 1, 1, t.headers.length).setFontWeight('bold').setBackground('#0a4c6a').setFontColor('#ffffff').setWrap(true).setVerticalAlignment('middle');
  sh.setFrozenRows(1);
  if (col('suivi')) {
    const r = sh.getRange(2, col('suivi'), n, 1);
    r.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(SUIVI_VALEURS.map(v => v[0]), true).setAllowInvalid(false).build());
    r.setFontWeight('bold').setHorizontalAlignment('center');
    const autres = sh.getConditionalFormatRules().filter(x => !x.getRanges().some(g => g.getColumn() === col('suivi')));
    sh.setConditionalFormatRules(autres.concat(SUIVI_VALEURS.map(v => SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo(v[0]).setBackground(v[1]).setRanges([r]).build())));
    sh.setColumnWidth(col('suivi'), 110);
  }
  if (col('historique')) { sh.setColumnWidth(col('historique'), 420); sh.getRange(2, col('historique'), n, 1).setWrap(true).setFontSize(9); }
  if (col('correctionsStagiaire')) sh.getRange(2, col('correctionsStagiaire'), n, 1).setWrap(true).setFontSize(9);
  ['token', 'sid'].forEach(k => { if (col(k)) sh.getRange(2, col(k), n, 1).setFontColor('#7f8c8d').setFontSize(8); });
  sh.getRange(2, 1, n, t.headers.length).setVerticalAlignment('top');
}

/* Menu : remet la feuille Stagiaires dans l'ordre lisible (Suivi en tête, titres en français),
   reprend les anciennes lignes « Supprimé » en « Annulé » et pose « Pré-inscrit » ailleurs. */
function stag_miseEnForme() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = feuilleStagiaires_(ss);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Serveur occupé, réessayez.');
  try {
    const t = lireTable_(sh);
    const ordre = COLS_STAG.concat(t.headers.filter(h => h && COLS_STAG.indexOf(h) < 0));
    const rows = t.rows.filter(r => ordre.some(k => r[k] !== '' && r[k] !== undefined && r[k] !== null)).map(r => {
      if (r.statut === STATUT_SUPPRIME) { r.statut = r.completeLe ? STATUT_COMPLET : STATUT_ATTENTE; r.suivi = SUIVI_ANNULE; r.suiviLe = r.suiviLe || r.majLe || ''; }
      if (!r.suivi) { r.suivi = SUIVI_PREINSCRIT; r.suiviLe = r.suiviLe || r.majLe || ''; }
      if (!r.historique) r.historique = (r.majLe || '') + ' : ' + (r.suivi === SUIVI_ANNULE ? 'annulé (avant la mise en place du suivi)' : 'pré-inscrit (avant la mise en place du suivi)');
      return ordre.map(k => valeurTexte_(r[k]));
    });
    sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), Math.max(sh.getLastColumn(), ordre.length)).clearContent().clearDataValidations();
    if (sh.getMaxColumns() < ordre.length) sh.insertColumnsAfter(sh.getMaxColumns(), ordre.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, ordre.length).setValues([ordre.map(titreCol_)]);
    if (rows.length) sh.getRange(2, 1, rows.length, ordre.length).setNumberFormat('@').setValues(rows);
    stag_formater_(sh);
  } finally { lock.releaseLock(); }
  try { SpreadsheetApp.getUi().alert('✅ Feuille Stagiaires mise en forme : colonne « Suivi » (Pré-inscrit / Validé / Annulé), date et historique de chaque stagiaire.'); } catch (e) { /* lancé depuis l'éditeur */ }
}

/* Changement manuel du Suivi dans la feuille : date + ligne d'historique */
function stag_surModification_(e) {
  try {
    if (!e || !e.range) return;
    const sh = e.range.getSheet();
    if (sh.getName() !== SHEET_STAGIAIRES || e.range.getRow() < 2) return;
    const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => ID_DE_TITRE[String(x).trim()] || String(x));
    const cS = h.indexOf('suivi') + 1, cD = h.indexOf('suiviLe') + 1, cH = h.indexOf('historique') + 1;
    if (!cS || cS < e.range.getColumn() || cS > e.range.getLastColumn()) return;
    const now = maintenant_();
    for (let r = e.range.getRow(); r <= e.range.getLastRow(); r++) {
      const v = String(sh.getRange(r, cS).getValue()).trim(); if (!v) continue;
      if (cD) sh.getRange(r, cD).setNumberFormat('@').setValue(now);
      if (cH) { const old = String(sh.getRange(r, cH).getValue()); sh.getRange(r, cH).setValue((old ? old + '\n' : '') + now + ' : suivi passé à « ' + v + ' » (modification manuelle)'); }
    }
  } catch (err) { /* ne bloque jamais la saisie */ }
}

/* Menu : passe à « Validé » tous les stagiaires (non annulés) de l'inscription de la ligne sélectionnée
   (feuille Stagiaires ou Inscriptions), par ex. à réception du bon de commande signé. */
function stag_validerInscription() {
  const ui = SpreadsheetApp.getUi(), ss = SpreadsheetApp.getActiveSpreadsheet();
  const actif = ss.getActiveSheet(), ligne = ss.getActiveRange() ? ss.getActiveRange().getRow() : 0;
  if (ligne < 2 || [SHEET_STAGIAIRES, SHEET_INSCRIPTIONS].indexOf(actif.getName()) < 0) { ui.alert('Sélectionnez d\'abord une ligne de la feuille « Stagiaires » ou « Inscriptions ».'); return; }
  const ta = lireTable_(actif), r0 = ta.rows.find(x => x._row === ligne);
  const token = r0 && String(r0.token || '');
  if (!token) { ui.alert('Aucune inscription sur cette ligne.'); return; }
  const st = feuilleStagiaires_(ss), t = lireTable_(st), now = maintenant_();
  const cibles = t.rows.filter(x => String(x.token) === token && !estAnnule_(x) && x.suivi !== SUIVI_VALIDE);
  if (!cibles.length) { ui.alert('Tous les stagiaires de cette inscription sont déjà validés (ou annulés).'); return; }
  const rep = ui.alert('Valider ' + cibles.length + ' stagiaire(s) de « ' + (r0.companyName || '') + ' » ?', cibles.map(x => '• ' + x.nom + ' ' + x.prenom).join('\n'), ui.ButtonSet.YES_NO);
  if (rep !== ui.Button.YES) return;
  cibles.forEach(x => { x.suivi = SUIVI_VALIDE; x.suiviLe = now; histo_(x, 'validé (bon de commande signé reçu)'); x._dirty = true; });
  ecrireTable_(st, t);
  ui.alert('✅ ' + cibles.length + ' stagiaire(s) validé(s).');
}
