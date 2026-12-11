/* =====================================================================
   AAMB - Inscription des stagiaires par le service de formation  (v2.0)
   3 étapes : Établissement & Facturation / Stagiaires / Récapitulatif.
   Le numéro d'adhérent et le régime alimentaire sont complétés ensuite
   par chaque stagiaire (page complement.html, lien reçu par email).
   ===================================================================== */
'use strict';

const DRAFT_KEY = 'aamb_stagiaires_brouillon_v2';
const FIELDS = [
  { id: 'companyName', label: "Nom de l'établissement" },
  { id: 'billingAddress', label: 'Adresse postale' },
  { id: 'billingZip', label: 'Code postal' },
  { id: 'billingCity', label: 'Ville' },
  { id: 'billingSiret', label: 'N° SIRET' },
  { id: 'billingOrderNum', label: 'N° de commande (Chorus Pro)' },
  { id: 'billingServiceCode', label: 'Code service' },
  { id: 'billingContactName', label: 'Nom du référent' },
  { id: 'billingContactEmail', label: 'Email du référent' },
  { id: 'billingContactPhone', label: 'Téléphone du référent' }
];
const STAG_FIELDS = [
  { k: 'nom', label: 'Nom', req: true, type: 'text' },
  { k: 'prenom', label: 'Prénom', req: true, type: 'text' },
  { k: 'grade', label: 'Grade / Fonction', req: true, type: 'text' },
  { k: 'etab', label: 'Établissement (si GHT)', req: false, type: 'text' },
  { k: 'tel', label: 'Téléphone', req: true, type: 'tel' },
  { k: 'email', label: 'Email', req: true, type: 'email' }
];
const NB_STEPS = 3;

const S = { current: 0, editToken: null, original: null, inscriptionDate: null };

/* ---------- tarif ---------- */
function unitPrice() {
  const p = window.CONFIG, limite = parseDate(p.dateLimite);
  const ref = S.inscriptionDate || new Date();
  return limite && ref >= limite ? Number(p.prixApres) : Number(p.prixAvant);
}

/* ---------- stagiaires ---------- */
function addStagiaire(data) {
  const box = $('#stagiaires');
  const d = data || {};
  const g = document.createElement('div');
  g.className = 'person-group';
  g.dataset.sid = d.sid || generateToken();
  ['statut', 'adherent', 'regime'].forEach(k => { if (d[k]) g.dataset[k] = d[k]; });
  const pill = d.statut ? (/compl/i.test(d.statut)
    ? '<span class="status-pill ok" title="Le stagiaire a complété ses informations">✓ Infos complétées</span>'
    : '<span class="status-pill wait" title="Le stagiaire n\'a pas encore complété ses informations">En attente du stagiaire</span>') : '';
  g.innerHTML = `<div class="person-title"><span><span class="person-number"></span>${pill}</span><button type="button" class="btn-remove-person" title="Retirer ce stagiaire" aria-label="Retirer">✕</button></div>
    <div class="inline-fields">${STAG_FIELDS.map(f => `<div class="form-group" data-k="${f.k}"><label class="${f.req ? 'required' : ''}">${esc(f.label)}</label><input type="${f.type}" class="s-${f.k}" autocomplete="off" value="${esc(d[f.k] || '')}"></div>`).join('')}</div>`;
  box.appendChild(g);
  renumber();
  return g;
}
function renumber() { $$('#stagiaires .person-group').forEach((g, i) => { $('.person-number', g).textContent = 'Stagiaire ' + (i + 1); }); }
function removeStagiaire(btn) {
  const groups = $$('#stagiaires .person-group');
  const g = btn.closest('.person-group');
  const filled = STAG_FIELDS.some(f => $('.s-' + f.k, g).value.trim());
  if (filled && !confirm('Retirer ce stagiaire de l\'inscription ?')) return;
  if (groups.length <= 1) { $$('input', g).forEach(i => { i.value = ''; }); }
  else g.remove();
  renumber(); refresh(); saveDraft();
}
function readStagiaires() {
  return $$('#stagiaires .person-group').map(g => {
    const s = { sid: g.dataset.sid };
    STAG_FIELDS.forEach(f => { s[f.k] = $('.s-' + f.k, g).value.trim(); });
    if (f2(s)) { s.nom = s.nom.toUpperCase(); }
    s.statut = g.dataset.statut || ''; s.adherent = g.dataset.adherent || ''; s.regime = g.dataset.regime || '';
    return s;
  }).filter(f2);
  function f2(s) { return STAG_FIELDS.some(f => s[f.k]); }
}

/* ---------- valeurs ---------- */
function readValues() {
  const v = {};
  FIELDS.forEach(f => { v[f.id] = $(`[name="${f.id}"]`).value.trim(); });
  return v;
}
function writeValues(v) { FIELDS.forEach(f => { if (v[f.id] != null) $(`[name="${f.id}"]`).value = String(v[f.id]); }); }

function refresh() {
  const n = readStagiaires().length, total = n * unitPrice();
  $('#liveTotalValue').textContent = n + ' stagiaire' + (n > 1 ? 's' : '') + ' — ' + formatPrice(total);
  $('#liveTotal').hidden = n === 0;
  return { n, total };
}

/* ---------- navigation ---------- */
function showStep(i, silent) {
  S.current = i;
  $$('#stagForm .section').forEach(s => s.classList.toggle('active', +s.dataset.step === i));
  $$('#stepper li').forEach((li, k) => { li.classList.toggle('done', k < i); li.classList.toggle('active', k === i); });
  $('#progressBar').style.width = ((i + 1) / NB_STEPS * 100) + '%';
  if (i === 2) fillRecap();
  if (!silent) window.scrollTo({ top: 0, behavior: 'smooth' });
}

function validateStep(i) {
  const sec = $(`#stagForm .section[data-step="${i}"]`);
  clearErrors(sec);
  const errors = [];
  if (i === 0) {
    $$('[data-req], [data-email]', sec).forEach(el => {
      const g = el.closest('.form-group'), v = el.value.trim();
      if (el.dataset.req && !v) { setError(g, 'Ce champ est obligatoire.'); errors.push(g); }
      else if (el.dataset.email && v && !isEmail(v)) { setError(g, 'Adresse email invalide.'); errors.push(g); }
    });
  }
  if (i === 1) {
    const groups = $$('#stagiaires .person-group');
    const filled = groups.filter(g => STAG_FIELDS.some(f => $('.s-' + f.k, g).value.trim()));
    if (!filled.length) {
      const g = groups[0];
      STAG_FIELDS.filter(f => f.req).forEach(f => { const fg = $(`[data-k="${f.k}"]`, g); setError(fg, 'Obligatoire.'); errors.push(fg); });
    }
    const seen = {};
    filled.forEach(g => {
      STAG_FIELDS.forEach(f => {
        const fg = $(`[data-k="${f.k}"]`, g), v = $('.s-' + f.k, g).value.trim();
        if (f.req && !v) { setError(fg, 'Obligatoire.'); errors.push(fg); }
        else if (f.k === 'email' && v && !isEmail(v)) { setError(fg, 'Email invalide.'); errors.push(fg); }
        else if (f.k === 'email' && v) {
          const key = v.toLowerCase();
          if (seen[key]) { setError(fg, 'Cette adresse est déjà utilisée par un autre stagiaire.'); errors.push(fg); }
          seen[key] = true;
        }
      });
    });
  }
  if (errors.length) {
    toast(errors.length === 1 ? 'Un champ est à compléter.' : errors.length + ' champs sont à compléter.');
    errors[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false;
  }
  return true;
}

/* ---------- récapitulatif (+ différences en modification) ---------- */
const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
const identite = s => [s.nom + ' ' + s.prenom, s.grade, s.etab, s.tel, s.email].map(norm).join(' | ');

function computeDiff(values, stags) {
  const o = S.original;
  const fields = FIELDS.map(f => ({ id: f.id, label: f.label, value: values[f.id] || '',
    before: o ? o.values[f.id] || '' : '', changed: !!o && norm(o.values[f.id]) !== norm(values[f.id]) }));
  const before = {}; (o ? o.stagiaires : []).forEach(s => { before[s.sid] = s; });
  const list = stags.map(s => {
    const b = before[s.sid];
    return Object.assign({}, s, { etat: !o ? '' : !b ? 'ajouté' : identite(b) !== identite(s) ? 'modifié' : '', avant: b ? identite(b) : '' });
  });
  const removed = o ? o.stagiaires.filter(b => !stags.some(s => s.sid === b.sid)) : [];
  return { fields, list, removed };
}

function fillRecap() {
  const values = readValues(), stags = readStagiaires();
  const pu = unitPrice(), total = stags.length * pu;
  const d = computeDiff(values, stags);
  let html = '<div class="recap-section"><h3>Établissement &amp; Facturation</h3>';
  d.fields.forEach(f => {
    if (!f.value && !f.changed) return;
    html += `<div class="recap-item${f.changed ? ' changed' : ''}"><span class="recap-label">${esc(f.label)}</span><span class="recap-value">${esc(f.value || '-')}${f.changed ? `<span class="recap-before">Avant : ${esc(f.before || '-')}</span>` : ''}</span><span></span></div>`;
  });
  html += '</div><div class="recap-section"><h3>Stagiaires (' + stags.length + ')</h3><div class="table-scroll"><table class="recap-table"><thead><tr><th>#</th><th>Nom / Prénom</th><th>Grade / Fonction</th><th>Établissement</th><th>Contact</th>' + (S.original ? '<th>Infos stagiaire</th>' : '') + '</tr></thead><tbody>';
  d.list.forEach((s, i) => {
    const etat = s.etat ? `<div class="muted">${s.etat === 'ajouté' ? '➕ nouveau' : '✏️ modifié'}</div>` : '';
    const infos = S.original ? `<td>${/compl/i.test(s.statut) ? '✓ ' + esc(s.regime || '') + (s.adherent ? '<div class="muted">Adhérent n° ' + esc(s.adherent) + '</div>' : '') : '<span class="muted">' + (s.etat === 'ajouté' ? 'email envoyé à la validation' : 'en attente') + '</span>'}</td>` : '';
    html += `<tr class="${s.etat ? 'changed' : ''}"><td>${i + 1}</td><td><strong>${esc(s.nom)} ${esc(s.prenom)}</strong>${etat}</td><td>${esc(s.grade)}</td><td>${esc(s.etab || '-')}</td><td>${esc(s.email)}<div class="muted">${esc(s.tel)}</div></td>${infos}</tr>`;
  });
  d.removed.forEach(s => {
    html += `<tr class="changed"><td>-</td><td><s>${esc(s.nom)} ${esc(s.prenom)}</s><div class="muted">➖ retiré</div></td><td><s>${esc(s.grade)}</s></td><td>${esc(s.etab || '-')}</td><td>${esc(s.email)}</td>${S.original ? '<td></td>' : ''}</tr>`;
  });
  html += '</tbody></table></div>';
  html += `<div class="recap-item"><span class="recap-label">Tarif unitaire</span><span class="recap-value">${esc(formatPrice(pu))} par stagiaire</span><span class="recap-amount">${esc(formatPrice(total))}</span></div>`;
  html += `<p class="help">${esc(window.CONFIG.inclus)}</p></div>`;
  $('#recapBody').innerHTML = html;
  $('#recapTotal').textContent = formatPrice(total);

  const nbChanges = d.fields.filter(f => f.changed).length + d.list.filter(s => s.etat).length + d.removed.length;
  if (S.original) {
    const banner = $('#editBanner'), delta = $('#recapDelta');
    banner.hidden = false;
    banner.innerHTML = nbChanges
      ? `✏️ <strong>Mode modification</strong> : ${nbChanges} correction${nbChanges > 1 ? 's' : ''} surlignée${nbChanges > 1 ? 's' : ''} en jaune. Les nouveaux stagiaires (ou ceux dont l'email change) recevront leur email d'inscription ; les informations déjà complétées par les stagiaires sont conservées.`
      : '✏️ <strong>Mode modification</strong> : aucune correction pour l\'instant.';
    const oldTotal = S.original.stagiaires.length * pu, ecart = total - oldTotal;
    delta.hidden = !ecart;
    delta.textContent = ecart ? `Montant précédent : ${formatPrice(oldTotal)}  •  Écart : ${ecart > 0 ? '+ ' : ''}${formatPrice(ecart)}` : '';
  }
  return { values, stags, pu, total, d, nbChanges };
}

/* ---------- envoi ---------- */
async function submitForm() {
  const btn = $('#submitBtn'), label = btn.textContent;
  const cg = $('[data-q="acceptConvention"]'); clearErrors(cg);
  if (!$('#acceptConvention').checked) { setError(cg, 'Vous devez accepter les conditions de la convention.'); toast('Merci d\'accepter la convention.'); return; }
  const r = fillRecap();
  if (!r.stags.length) { toast('Ajoutez au moins un stagiaire.'); showStep(1); return; }
  if (S.original && !r.nbChanges && !confirm('Aucune correction n\'a été détectée. Voulez-vous quand même renvoyer le formulaire ?')) return;
  btn.disabled = true;
  try {
    btn.textContent = 'Génération de la convention...';
    const token = S.editToken || generateToken();
    const now = new Date();
    const data = Object.assign({}, r.values);
    data.action = 'inscription';
    data.mode = S.editToken ? 'update' : 'create';
    data.token = token;
    data.timestamp = now.toISOString();
    data.dateInscription = (S.inscriptionDate || now).toISOString();
    data.nbStagiaires = r.stags.length;
    data.unitPrice = r.pu;
    data.totalAmount = r.total;
    data.appVersion = APP_VERSION;
    data.formUrl = siteBaseUrl();
    data.params = emailParams();
    data.stagiaires = r.stags.map(s => ({ sid: s.sid, nom: s.nom, prenom: s.prenom, grade: s.grade, etab: s.etab, tel: s.tel, email: s.email }));
    // Récapitulatif prêt pour l'email du référent
    data.recap = r.d.fields.filter(f => f.value || f.changed).map(f => ({ l: f.label, v: f.value, c: f.changed, a: f.before }));
    data.recapStagiaires = r.d.list.map(s => ({ n: s.nom + ' ' + s.prenom, g: s.grade, e: s.etab, m: s.email, t: s.tel, etat: s.etat }))
      .concat(r.d.removed.map(s => ({ n: s.nom + ' ' + s.prenom, g: s.grade, e: s.etab, m: s.email, t: s.tel, etat: 'retiré' })));
    if (S.original) {
      data.montantPrecedent = S.original.stagiaires.length * r.pu;
      data.corrections = r.d.fields.filter(f => f.changed).map(f => f.label + ' : ' + (f.before || '-') + ' → ' + (f.value || '-'))
        .concat(r.d.list.filter(s => s.etat).map(s => 'Stagiaire ' + s.etat + ' : ' + s.nom + ' ' + s.prenom))
        .concat(r.d.removed.map(s => 'Stagiaire retiré : ' + s.nom + ' ' + s.prenom)).join('\n');
    }
    try {
      data.pdfBase64 = await window.Convention.generer({ params: window.CONFIG, values: r.values, stagiaires: r.stags, unitPrice: r.pu, total: r.total, ref: token, date: now });
      data.pdfFileName = 'Convention_formation_' + fileSafe(r.values.companyName) + '.pdf';
    } catch (e) { console.error('PDF', e); }
    btn.textContent = 'Envoi en cours...';
    await sendToScript(data);
    storageDel(DRAFT_KEY);
    $$('#stagForm .section').forEach(s => s.classList.remove('active'));
    $('#stepper').hidden = true; $('.progress-bar').hidden = true; $('#liveTotal').hidden = true;
    $('#successMessage').hidden = false;
    $('#successMessage p.detail').textContent = (S.original
      ? 'Vos modifications ont été enregistrées. Vous allez recevoir par email le récapitulatif et la convention mise à jour.'
      : 'Votre inscription a été enregistrée. Vous allez recevoir par email le récapitulatif et la convention de formation à retourner signée.')
      + ' Chaque stagiaire concerné reçoit un email pour compléter son numéro d\'adhérent et son régime alimentaire.';
    window.scrollTo(0, 0);
  } catch (err) {
    console.error(err);
    alert('L\'envoi n\'a pas abouti. Vérifiez votre connexion puis réessayez.\nSi le problème persiste, écrivez à ' + window.CONFIG.emailContact + '.');
    btn.textContent = label; btn.disabled = false;
  }
}
const fileSafe = s => (String(s || 'etablissement').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'etablissement').slice(0, 60);

/* ---------- lien « Modifier mon inscription » ---------- */
async function loadRecord(token) {
  const overlay = $('#loadingOverlay'), err = $('#loadingError');
  overlay.classList.add('active');
  try {
    const res = await fetchWithTimeout(SCRIPT_URL + '?token=' + encodeURIComponent(token), 20000);
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    const ins = data.inscription || {};
    Object.keys(ins).forEach(k => { if (typeof ins[k] === 'number') ins[k] = String(ins[k]); });
    S.editToken = token;
    S.inscriptionDate = parseDate(ins.dateInscription) || parseDate(ins.timestamp) || null;
    writeValues(ins);
    $('#stagiaires').innerHTML = '';
    (data.stagiaires || []).forEach(s => addStagiaire(s));
    if (!data.stagiaires || !data.stagiaires.length) addStagiaire();
    S.original = { values: readValues(), stagiaires: readStagiaires() };
    $('#modeBadge').hidden = false;
    $('#submitBtn').textContent = '✓ Enregistrer les modifications';
    $('#acceptConvention').checked = true;
    updatePriceInfo(); refresh();
    overlay.classList.remove('active');
  } catch (e) {
    err.textContent = '❌ ' + (e.message === 'timeout' ? 'Le serveur met trop de temps à répondre.' : e.message || 'Erreur lors du chargement des données.');
    err.hidden = false;
    setTimeout(() => overlay.classList.remove('active'), 4000);
  }
}

/* ---------- brouillon local ---------- */
let draftTimer = null;
function saveDraft() {
  if (S.editToken) return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => storageSet(DRAFT_KEY, JSON.stringify({ values: readValues(), stagiaires: readStagiaires() })), 600);
}

function updatePriceInfo() {
  const p = window.CONFIG, limite = parseDate(p.dateLimite);
  const tarif = limite ? ` (tarif ${formatPrice(Number(p.prixAvant)).replace(' TTC', '')} jusqu'au ${formatDateFr(new Date(limite.getTime() - 864e5))}, ${formatPrice(Number(p.prixApres)).replace(' TTC', '')} ensuite)` : '';
  $('#priceInfo').innerHTML = `<strong>Tarif :</strong> ${esc(formatPrice(unitPrice()))} par stagiaire pour une inscription complète${esc(tarif)}.<br><small>${esc(p.inclus)}</small>`;
}

/* ---------- démarrage ---------- */
function start() {
  fillHeader();
  document.title = 'Formulaire Stagiaires - ' + window.CONFIG.titre;
  $('#txtConvention').textContent = window.CONFIG.texteConvention;
  $('#txtConventionDetail').textContent = window.CONFIG.detailConvention;
  updatePriceInfo();
  const token = new URLSearchParams(location.search).get('token');
  showStep(0, true);
  if (token) { addStagiaire(); loadRecord(token); return; }
  let draft = null; try { draft = JSON.parse(storageGet(DRAFT_KEY) || 'null'); } catch (e) { draft = null; }
  if (draft && (Object.values(draft.values || {}).some(Boolean) || (draft.stagiaires || []).length)) {
    writeValues(draft.values || {});
    (draft.stagiaires || []).forEach(s => addStagiaire(s));
    toast('Votre saisie précédente a été restaurée.');
  }
  if (!$('#stagiaires .person-group')) addStagiaire();
  refresh();
}

document.addEventListener('click', e => {
  const t = e.target;
  const nav = t.closest('[data-nav]');
  if (nav) { if (nav.dataset.nav === 'next') { if (validateStep(S.current)) showStep(S.current + 1); } else showStep(S.current - 1); return; }
  const go = t.closest('#stepper li');
  if (go) { const i = +go.dataset.goto; if (i < S.current) showStep(i); else if (i === S.current + 1 && validateStep(S.current)) showStep(i); return; }
  if (t.id === 'addStagiaire') { const g = addStagiaire(); $('input', g).focus(); refresh(); return; }
  const rm = t.closest('.btn-remove-person'); if (rm) { removeStagiaire(rm); return; }
  if (t.id === 'submitBtn') submitForm();
});
document.addEventListener('input', e => { if (e.target.closest('#stagForm')) { refresh(); saveDraft(); } });
document.addEventListener('DOMContentLoaded', start);
