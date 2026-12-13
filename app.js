/* =====================================================================
   AAMB - Inscription des stagiaires par le service de formation  (v2.3)
   Les étapes et les questions viennent de la feuille « Configuration »
   (tout sauf la partie H, réservée à la page du stagiaire).
   ===================================================================== */
'use strict';

const DRAFT_KEY = 'aamb_stagiaires_brouillon_v2';
const S = { cfg: null, parts: null, current: 0, editToken: null, original: null, inscriptionDate: null };
const P = () => S.cfg.params;
const nbSteps = () => S.parts.steps.length + 1;          // + récapitulatif
const recapIndex = () => S.parts.steps.length;
const stagiaireStep = () => S.parts.steps.findIndex(s => s.blocks.some(b => b.kind === 'G'));

/* ---------- tarif ---------- */
/* Tarif à une date donnée (réduit avant la date limite). Chaque stagiaire garde
   le tarif du jour où il a été inscrit ; un stagiaire ajouté plus tard paie le
   tarif en vigueur le jour de son ajout. */
function priceAt(d) {
  const limite = parseDate(P().dateLimite);
  return limite && (d || new Date()) >= limite ? parseAmount(P().prixApres) : parseAmount(P().prixAvant);
}
const unitPrice = () => priceAt(new Date());
const sumPrix = list => list.reduce((t, s) => t + (Number(s.prix) || 0), 0);
function priceInfoHtml() {
  const p = P(), limite = parseDate(p.dateLimite);
  const sans = v => formatPrice(parseAmount(v)).replace(' TTC', '');
  const tarif = limite && parseAmount(p.prixAvant) !== parseAmount(p.prixApres)
    ? ` (tarif ${sans(p.prixAvant)} jusqu'au ${formatDateFr(new Date(limite.getTime() - 864e5))}, ${sans(p.prixApres)} ensuite)` : '';
  return `<strong>Tarif :</strong> ${esc(formatPrice(unitPrice()))} par stagiaire${esc(tarif)}.${p.inclus ? '<br><small>' + esc(p.inclus) + '</small>' : ''}`;
}

/* ---------- rendu ---------- */
function render() {
  const p = P();
  fillHeader(p, p.sousTitre);
  document.title = 'Formulaire Stagiaires - ' + p.titre;
  const titles = S.parts.steps.map(s => s.title).concat(['📊 Récapitulatif']);
  $('#stepper').innerHTML = titles.map((t, i) => `<li data-goto="${i}"><span class="dot">${i + 1}</span><span class="name">${esc(stripEmoji(t))}</span></li>`).join('');

  const host = $('#steps'); host.innerHTML = '';
  S.parts.steps.forEach((step, si) => {
    const sec = document.createElement('section');
    sec.className = 'section'; sec.dataset.step = si;
    sec.innerHTML = `<h2 class="section-title">${esc(step.title)}${F.helpButton(step.info)}</h2>`;
    step.blocks.forEach(block => {
      if (block.kind === 'G') {
        const pi = document.createElement('div'); pi.className = 'price-info'; pi.id = 'priceInfo'; pi.innerHTML = priceInfoHtml();
        sec.appendChild(pi);
        const box = document.createElement('div'); box.className = 'sub-section';
        box.innerHTML = `<div class="sub-section-title">${esc(block.title)}s inscrits${F.helpButton(block.info)}</div>`;
        F.renderItems(block.items.filter(r => !r.id), box);     // textes d'information de la fiche
        box.insertAdjacentHTML('beforeend', '<div id="stagiaires"></div><button type="button" class="btn-add-person" id="addStagiaire">+ Ajouter un ' + esc(block.title.toLowerCase()) + '</button>');
        sec.appendChild(box);
        return;
      }
      const box = document.createElement('div'); box.className = 'sub-section';
      if (block.title || block.info) box.innerHTML = `<div class="sub-section-title">${esc(block.title)}${F.helpButton(block.info)}</div>`;
      F.renderItems(block.items, box);
      if (!block.title && !block.info && box.children.length && block.items.every(r => !r.id)) {   // textes seuls : sans encadré
        Array.from(box.children).forEach(c => sec.appendChild(c)); return;
      }
      sec.appendChild(box);
    });
    const prev = si > 0 ? `<button type="button" class="btn-secondary" data-nav="prev">← ${esc(stripEmoji(S.parts.steps[si - 1].title))}</button>` : '<span></span>';
    const next = si + 1 < S.parts.steps.length ? stripEmoji(S.parts.steps[si + 1].title) : 'Récapitulatif';
    sec.insertAdjacentHTML('beforeend', `<div class="buttons">${prev}<button type="button" class="btn-primary" data-nav="next">Continuer : ${esc(next)} →</button></div>`);
    host.appendChild(sec);
  });

  const recap = document.createElement('section');
  recap.className = 'section'; recap.dataset.step = recapIndex(); recap.id = 'recapSection';
  recap.innerHTML = `<h2 class="section-title">📊 Récapitulatif &amp; Engagements</h2>
    <div id="editBanner" class="edit-banner" hidden></div>
    <div id="recapBody"></div>
    <div class="recap-total"><span>MONTANT TOTAL TTC</span><span id="recapTotal">0,00 € TTC</span></div>
    <div id="recapDelta" class="recap-delta" hidden></div>
    <div class="sub-section" style="margin-top:18px"><div class="sub-section-title">Engagements</div>
      <div class="form-group" data-q="acceptConvention"><label class="check-item"><input type="checkbox" id="acceptConvention"><span><strong>${esc(p.texteConvention)}</strong><br><small>${esc(p.detailConvention)}</small></span></label></div>
    </div>
    <div class="buttons"><button type="button" class="btn-secondary" data-nav="prev">← Retour pour modifier</button><button type="button" class="btn-primary" id="submitBtn">✓ Valider la pré-inscription</button></div>`;
  host.appendChild(recap);
}
function stripEmoji(s) { return String(s).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2139}\u{FE0F}\u{200D}]/gu, '').trim(); }

/* ---------- stagiaires (fiche répétée) ---------- */
function addStagiaire(data) {
  const box = $('#stagiaires'); if (!box) return null;
  const max = parseInt(P().maxStagiaires, 10) || 30;
  if ($$('.person-group', box).length >= max) { toast('Maximum ' + max + ' stagiaires par inscription.'); return null; }
  const d = data || {};
  const g = document.createElement('div');
  g.className = 'person-group';
  g.dataset.sid = d.sid || generateToken();
  if (d.prix !== undefined && d.prix !== '') g.dataset.prix = String(parseAmount(d.prix));
  g._extra = { statut: d.statut || '' };
  S.parts.complement.forEach(r => { g._extra[r.id] = d[r.id] || ''; });
  const valide = d.suivi === 'Validé' ? '<span class="status-pill ok" title="Inscription validée par l\'AAMB">✓ Validé par l\'AAMB</span>' : '';
  const pill = valide + (d.statut ? (/compl/i.test(d.statut)
    ? '<span class="status-pill ok" title="Le stagiaire a complété ses informations">✓ Infos complétées</span>'
    : '<span class="status-pill wait" title="Le stagiaire n\'a pas encore complété ses informations">En attente du stagiaire</span>') : '');
  g.innerHTML = `<div class="person-title"><span><span class="person-number"></span>${pill}</span><button type="button" class="btn-remove-person" title="Retirer" aria-label="Retirer">✕</button></div><div class="person-body"></div>`;
  F.renderItems(S.parts.fiche, $('.person-body', g));
  box.appendChild(g);
  F.write(g, S.parts.fiche, d);
  renumber(); visibility();
  return g;
}
function renumber() { const t = S.parts.ficheBlock ? S.parts.ficheBlock.title : 'Stagiaire'; $$('#stagiaires .person-group').forEach((g, i) => { $('.person-number', g).textContent = t + ' ' + (i + 1); }); }
function groupFilled(g) { return S.parts.fiche.some(r => F.get(g, r)); }
function removeStagiaire(btn) {
  const g = btn.closest('.person-group');
  if (groupFilled(g) && !confirm('Retirer ce stagiaire de l\'inscription ?')) return;
  if ($$('#stagiaires .person-group').length <= 1) { F.write(g, S.parts.fiche, Object.fromEntries(S.parts.fiche.map(r => [r.id, '']))); }
  else g.remove();
  renumber(); refresh(); saveDraft();
}
function readStagiaires() {
  return $$('#stagiaires .person-group').filter(groupFilled).map(g => {
    const s = Object.assign({ sid: g.dataset.sid, prix: g.dataset.prix ? Number(g.dataset.prix) : unitPrice() }, F.read(g, S.parts.fiche));
    if (s.nom) s.nom = s.nom.toUpperCase();
    return Object.assign(s, { _extra: g._extra || {} });
  });
}

/* ---------- valeurs ---------- */
const readValues = () => F.read($('#steps'), S.parts.etab);
function visibility() {
  const v = readValues();
  F.applyVisibility($('#steps'), S.parts.etab, v, F.byId(S.parts.etab));
  $$('#stagiaires .person-group').forEach(g => F.applyVisibility(g, S.parts.fiche, F.read(g, S.parts.fiche), F.byId(S.parts.fiche)));
}
function refresh() {
  visibility();
  const st = readStagiaires(), n = st.length, total = sumPrix(st);
  $('#liveTotalValue').textContent = n + ' stagiaire' + (n > 1 ? 's' : '') + ' — ' + formatPrice(total);
  $('#liveTotal').hidden = n === 0;
}

/* ---------- navigation ---------- */
function showStep(i, silent) {
  S.current = i;
  $$('#steps .section').forEach(s => s.classList.toggle('active', +s.dataset.step === i));
  $$('#stepper li').forEach((li, k) => { li.classList.toggle('done', k < i); li.classList.toggle('active', k === i); });
  $('#progressBar').style.width = ((i + 1) / nbSteps() * 100) + '%';
  if (i === recapIndex()) fillRecap();
  if (!silent) window.scrollTo({ top: 0, behavior: 'smooth' });
}
function validateStep(i) {
  const sec = $(`#steps .section[data-step="${i}"]`);
  clearErrors(sec);
  const step = S.parts.steps[i]; if (!step) return true;
  const rows = []; step.blocks.forEach(b => { if (b.kind === 'B') b.items.forEach(r => { if (r.id) rows.push(r); }); });
  const errors = F.validate(sec, rows, readValues(), F.byId(S.parts.etab));
  if (i === stagiaireStep()) {
    const groups = $$('#stagiaires .person-group');
    let filled = groups.filter(groupFilled);
    if (!filled.length && groups.length) filled = [groups[0]];
    const seen = {};
    filled.forEach(g => {
      const v = F.read(g, S.parts.fiche);
      F.validate(g, S.parts.fiche, v, F.byId(S.parts.fiche)).forEach(e => errors.push(e));
      const m = String(v.email || '').toLowerCase();
      if (m && isEmail(m)) {
        if (seen[m]) { const fg = F.group(g, 'email'); setError(fg, 'Cette adresse est déjà utilisée par un autre stagiaire.'); errors.push(fg); }
        seen[m] = true;
      }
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
const identite = s => S.parts.fiche.map(r => norm(s[r.id])).join(' | ');

function computeDiff(values, stags) {
  const o = S.original, byId = F.byId(S.parts.etab);
  const fields = S.parts.etab.filter(r => F.visible(r, values, byId) || (o && o.values[r.id])).map(r => ({
    id: r.id, label: labelOf(r), bc: r.bc, value: values[r.id] || '', before: o ? o.values[r.id] || '' : '',
    changed: !!o && norm(o.values[r.id]) !== norm(values[r.id]) }));
  const before = {}; (o ? o.stagiaires : []).forEach(s => { before[s.sid] = s; });
  const list = stags.map(s => {
    const b = before[s.sid];
    return Object.assign({}, s, { etat: !o ? '' : !b ? 'ajouté' : identite(b) !== identite(s) ? 'modifié' : '' });
  });
  const removed = o ? o.stagiaires.filter(b => !stags.some(s => s.sid === b.sid)) : [];
  return { fields, list, removed };
}
function ficheCols() { return S.parts.fiche; }
function complementSummary(x) {
  if (!/compl/i.test(x.statut || '')) return '';
  return S.parts.complement.filter(r => x[r.id]).map(r => esc(labelOf(r)) + ' : ' + esc(x[r.id])).join('<br>') || '✓';
}

function fillRecap() {
  const values = readValues(), stags = readStagiaires();
  const pu = unitPrice(), total = sumPrix(stags);
  const d = computeDiff(values, stags), cols = ficheCols(), edit = !!S.original;
  let html = '<div class="recap-section"><h3>' + esc(stripEmoji(S.parts.steps[0] ? S.parts.steps[0].title : 'Établissement')) + '</h3>';
  d.fields.forEach(f => {
    if (!f.value && !f.changed) return;
    html += `<div class="recap-item${f.changed ? ' changed' : ''}"><span class="recap-label">${esc(f.label)}</span><span class="recap-value">${esc(f.value || '-')}${f.changed ? `<span class="recap-before">Avant : ${esc(f.before || '-')}</span>` : ''}</span><span></span></div>`;
  });
  html += `</div><div class="recap-section"><h3>Stagiaires (${stags.length})</h3><div class="table-scroll"><table class="recap-table"><thead><tr><th>#</th>${cols.map(r => `<th>${esc(labelOf(r))}</th>`).join('')}${edit ? '<th>Complété par le stagiaire</th>' : ''}<th>Montant</th></tr></thead><tbody>`;
  d.list.forEach((s, i) => {
    const etat = s.etat ? `<div class="muted">${s.etat === 'ajouté' ? '➕ nouveau' : '✏️ modifié'}</div>` : '';
    const extra = edit ? `<td>${complementSummary(s._extra) || '<span class="muted">' + (s.etat === 'ajouté' ? 'email envoyé à la validation' : 'en attente') + '</span>'}</td>` : '';
    html += `<tr class="${s.etat ? 'changed' : ''}"><td>${i + 1}${etat}</td>${cols.map(r => `<td>${esc(s[r.id] || '-')}</td>`).join('')}${extra}<td class="amount">${esc(formatPrice(s.prix))}</td></tr>`;
  });
  d.removed.forEach(s => {
    html += `<tr class="changed"><td>➖<div class="muted">retiré</div></td>${cols.map(r => `<td><s>${esc(s[r.id] || '')}</s></td>`).join('')}${edit ? '<td></td>' : ''}<td class="amount"><s>${esc(formatPrice(s.prix))}</s></td></tr>`;
  });
  html += '</tbody></table></div>';
  html += `<div class="recap-item"><span class="recap-label">Frais de formation</span><span class="recap-value">${stags.length} stagiaire${stags.length > 1 ? 's' : ''}</span><span class="recap-amount">${esc(formatPrice(total))}</span></div>`;
  if (P().inclus) html += `<p class="help">${esc(P().inclus)}</p>`;
  html += '</div>';
  $('#recapBody').innerHTML = html;
  $('#recapTotal').textContent = formatPrice(total);

  const nbChanges = d.fields.filter(f => f.changed).length + d.list.filter(s => s.etat).length + d.removed.length;
  if (edit) {
    const banner = $('#editBanner'), delta = $('#recapDelta');
    banner.hidden = false;
    banner.innerHTML = nbChanges
      ? `✏️ <strong>Mode modification</strong> : ${nbChanges} correction${nbChanges > 1 ? 's' : ''} surlignée${nbChanges > 1 ? 's' : ''} en jaune. À la validation, vous recevrez <strong>deux bons de commande</strong> : le rectificatif (modifications seules, à facturer en plus ou à déduire) et le complet mis à jour. Les nouveaux stagiaires (ou ceux dont l'email change) recevront leur email d'inscription ; les informations déjà complétées par les stagiaires sont conservées.`
      : '✏️ <strong>Mode modification</strong> : aucune correction pour l\'instant.';
    const avant = sumPrix(S.original.stagiaires), ecart = total - avant;
    delta.hidden = !ecart;
    delta.textContent = ecart ? `Montant précédent : ${formatPrice(avant)}  •  Écart : ${ecart > 0 ? '+ ' : ''}${formatPrice(ecart)}` : '';
  }
  return { values, stags, pu, total, d, nbChanges };
}

/* ---------- envoi ---------- */
async function submitForm() {
  const btn = $('#submitBtn'), label = btn.textContent;
  const cg = $('[data-q="acceptConvention"]'); clearErrors(cg);
  if (!$('#acceptConvention').checked) { setError(cg, 'Merci de cocher la case d\'acceptation.'); toast('Merci d\'accepter les engagements.'); return; }
  for (let i = 0; i < S.parts.steps.length; i++) if (!validateStep(i)) { showStep(i); validateStep(i); return; }
  const r = fillRecap();
  if (!r.stags.length) { toast('Ajoutez au moins un stagiaire.'); showStep(Math.max(0, stagiaireStep())); return; }
  if (S.original && !r.nbChanges && !confirm('Aucune correction n\'a été détectée. Voulez-vous quand même renvoyer le formulaire ?')) return;
  btn.disabled = true;
  try {
    btn.textContent = 'Génération du bon de commande...';
    const token = S.editToken || generateToken(), now = new Date(), cols = ficheCols();
    const data = Object.assign({}, r.values, {
      action: 'inscription', mode: S.editToken ? 'update' : 'create', token,
      timestamp: now.toISOString(), dateInscription: (S.inscriptionDate || now).toISOString(),
      nbStagiaires: r.stags.length, unitPrice: r.pu, totalAmount: r.total, appVersion: APP_VERSION,
      formUrl: siteBaseUrl(), configVersion: S.cfg.version, params: emailParams(P()),
      stagiaires: r.stags.map(s => { const o = { sid: s.sid, prix: s.prix }; cols.forEach(c => { o[c.id] = s[c.id] || ''; }); return o; })
    });
    data.recap = r.d.fields.filter(f => f.value || f.changed).map(f => ({ l: f.label, v: f.value, c: f.changed, a: f.before }));
    const champs = s => cols.filter(c => s[c.id]).map(c => ({ l: labelOf(c), v: s[c.id] }));
    data.recapStagiaires = r.d.list.map(s => ({ etat: s.etat, prix: s.prix, champs: champs(s) })).concat(r.d.removed.map(s => ({ etat: 'retiré', prix: s.prix, champs: champs(s) })));
    if (S.original) {
      data.montantPrecedent = sumPrix(S.original.stagiaires);
      const nomDe = s => [s.nom, s.prenom].filter(Boolean).join(' ');
      data.corrections = r.d.fields.filter(f => f.changed).map(f => f.label + ' : ' + (f.before || '-') + ' → ' + (f.value || '-'))
        .concat(r.d.list.filter(s => s.etat).map(s => 'Stagiaire ' + s.etat + ' : ' + nomDe(s)))
        .concat(r.d.removed.map(s => 'Stagiaire retiré : ' + nomDe(s))).join('\n');
    }
    const pdfParams = Object.assign({}, P(), { mentionPreinscription: String(P().mentionPreinscription || '').replace(/\{adresse\}/g, P().adresseRetourConvention || P().emailContact) });
    const pdfCtx = {
      params: pdfParams, ref: token, date: now, unitPrice: r.pu, total: r.total,
      etabItems: r.d.fields.filter(f => f.bc && f.value).map(f => [f.label, f.value]),
      colonnes: cols.filter(c => c.bc).map(c => ({ t: labelOf(c), k: c.id, type: c.type })),
      stagiaires: r.stags
    };
    try {
      data.pdfBase64 = await window.BonCommande.generer(pdfCtx);
      data.pdfFileName = 'Bon_de_commande_stagiaires_' + fileSafe(r.values.companyName) + '.pdf';
    } catch (e) { console.error('PDF', e); }
    if (S.original && r.nbChanges) {
      try {
        data.pdfCorrectionBase64 = await window.BonCommande.rectificatif(Object.assign({}, pdfCtx, {
          oldTotal: sumPrix(S.original.stagiaires),
          etabChanges: r.d.fields.filter(f => f.changed).map(f => ({ l: f.label, a: f.before, v: f.value })),
          ajoutes: r.d.list.filter(s => s.etat === 'ajouté'),
          modifies: r.d.list.filter(s => s.etat === 'modifié').map(s => ({ s, avant: S.original.stagiaires.find(o => o.sid === s.sid) })),
          retires: r.d.removed
        }));
        data.pdfCorrectionFileName = 'Bon_de_commande_rectificatif_' + fileSafe(r.values.companyName) + '.pdf';
      } catch (e) { console.error('PDF rectificatif', e); }
    }
    btn.textContent = 'Envoi en cours...';
    await sendToScript(data);
    storageDel(DRAFT_KEY);
    $$('#steps .section').forEach(s => s.classList.remove('active'));
    $('#stepper').hidden = true; $('.progress-bar').hidden = true; $('#liveTotal').hidden = true;
    $('#successMessage').hidden = false;
    $('#successMessage p.detail').textContent = (S.original
      ? 'Vos modifications ont été enregistrées. Vous allez recevoir par email le bon de commande rectificatif (modifications seules) et le bon de commande complet mis à jour.'
      : 'Votre PRÉ-INSCRIPTION a été enregistrée. Vous allez recevoir par email le récapitulatif et le bon de commande : pour finaliser l\'inscription, retournez-le daté, signé et cacheté.')
      + ' Chaque stagiaire concerné reçoit un email pour vérifier ses coordonnées et compléter ses informations.';
    window.scrollTo(0, 0);
  } catch (err) {
    console.error(err);
    alert('L\'envoi n\'a pas abouti. Vérifiez votre connexion puis réessayez.\nSi le problème persiste, écrivez à ' + P().emailContact + '.');
    btn.textContent = label; btn.disabled = false;
  }
}
const fileSafe = s => (String(s || 'etablissement').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'etablissement').slice(0, 60);

/* ---------- lien « Modifier mon inscription » ---------- */
async function loadRecord(token) {
  $('#loadingText').textContent = 'Chargement de votre inscription...';
  const res = await fetchWithTimeout(SCRIPT_URL + '?token=' + encodeURIComponent(token), 20000);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  const ins = data.inscription || {};
  Object.keys(ins).forEach(k => { if (typeof ins[k] === 'number') ins[k] = String(ins[k]); });
  S.editToken = token;
  S.inscriptionDate = parseDate(ins.dateInscription) || parseDate(ins.timestamp) || null;
  F.write($('#steps'), S.parts.etab, ins);
  $('#stagiaires').innerHTML = '';
  (data.stagiaires || []).forEach(s => addStagiaire(Object.assign({}, s, { prix: s.prix !== undefined && s.prix !== '' ? s.prix : priceAt(S.inscriptionDate) })));
  if (!$('#stagiaires .person-group')) addStagiaire();
  S.original = { values: readValues(), stagiaires: readStagiaires() };
  $('#modeBadge').hidden = false;
  $('#submitBtn').textContent = '✓ Enregistrer les modifications';
  $('#acceptConvention').checked = true;
  $('#priceInfo') && ($('#priceInfo').innerHTML = priceInfoHtml());
  refresh();
}

/* ---------- brouillon local ---------- */
let draftTimer = null;
function saveDraft() {
  if (S.editToken) return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => storageSet(DRAFT_KEY, JSON.stringify({ values: readValues(), stagiaires: readStagiaires().map(s => { const o = Object.assign({}, s); delete o._extra; return o; }) })), 600);
}

/* ---------- démarrage ---------- */
async function start() {
  S.cfg = await loadConfig();
  S.parts = splitConfig(S.cfg);
  render();
  showStep(0, true);
  const token = new URLSearchParams(location.search).get('token');
  try {
    if (token) { addStagiaire(); await loadRecord(token); }
    else {
      let draft = null; try { draft = JSON.parse(storageGet(DRAFT_KEY) || 'null'); } catch (e) { draft = null; }
      if (draft && (Object.values(draft.values || {}).some(Boolean) || (draft.stagiaires || []).length)) {
        F.write($('#steps'), S.parts.etab, draft.values || {});
        (draft.stagiaires || []).forEach(s => addStagiaire(s));
        toast('Votre saisie précédente a été restaurée.');
      }
      if (!$('#stagiaires .person-group')) addStagiaire();
      refresh();
    }
    $('#loadingOverlay').classList.remove('active');
  } catch (e) {
    const err = $('#loadingError');
    err.textContent = '❌ ' + (e.message === 'timeout' ? 'Le serveur met trop de temps à répondre.' : e.message || 'Erreur lors du chargement des données.');
    err.hidden = false;
    setTimeout(() => $('#loadingOverlay').classList.remove('active'), 4000);
  }
}

document.addEventListener('click', e => {
  const t = e.target;
  const nav = t.closest('[data-nav]');
  if (nav) { if (nav.dataset.nav === 'next') { if (validateStep(S.current)) showStep(S.current + 1); } else showStep(S.current - 1); return; }
  const go = t.closest('#stepper li');
  if (go) { const i = +go.dataset.goto; if (i < S.current) showStep(i); else if (i === S.current + 1 && validateStep(S.current)) showStep(i); return; }
  if (t.id === 'addStagiaire') { const g = addStagiaire(); if (g) { const i = $('input, select, textarea', g); if (i) i.focus(); } refresh(); return; }
  const rm = t.closest('.btn-remove-person'); if (rm) { removeStagiaire(rm); return; }
  if (t.id === 'submitBtn') submitForm();
});
const onChange = e => { if (e.target.closest('#steps') && e.target.id !== 'acceptConvention') { refresh(); saveDraft(); } };
document.addEventListener('input', onChange);
document.addEventListener('change', onChange);
document.addEventListener('DOMContentLoaded', start);
