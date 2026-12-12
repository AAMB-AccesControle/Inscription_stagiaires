/* =====================================================================
   AAMB - Page « Compléter mon inscription » (stagiaire)  v2.1
   Ouverte depuis le lien personnel reçu par email : ?s=<identifiant>
   La page ne reçoit QUE la fiche de ce stagiaire (identifiant aléatoire
   et personnel) : aucune donnée des collègues.
   Questions : fiche (partie G, pré-remplie, modifiable) + partie H.
   ===================================================================== */
'use strict';

const C = { sid: null, data: null, cfg: null, parts: null };
const ficheEl = () => $('#ficheBox'), complEl = () => $('#complBox');

function render(d) {
  const h = C.parts.complBlock;
  $('#inscritPar').innerHTML = `<div class="recap-item"><span class="recap-label">Inscrit(e) par</span><span class="recap-value">${esc(d.companyName || '-')}</span></div>`;
  ficheEl().innerHTML = `<div class="sub-section-title">Mes coordonnées (saisies par votre service de formation)</div>`;
  F.renderItems(C.parts.fiche, ficheEl());
  ficheEl().insertAdjacentHTML('beforeend', '<p class="help">Si vous modifiez votre email, la confirmation sera envoyée à la nouvelle adresse (et l\'ancienne en sera informée).</p>');
  if (C.parts.complement.length) {
    complEl().innerHTML = `<div class="sub-section-title">${esc(h ? h.title : 'À compléter')}${F.helpButton(h && h.info)}</div>`;
    F.renderItems(h ? h.items : C.parts.complement, complEl());
  } else complEl().hidden = true;
  F.write(ficheEl(), C.parts.fiche, d);
  F.write(complEl(), C.parts.complement, d);
  visibility();
}
function visibility() {
  F.applyVisibility(ficheEl(), C.parts.fiche, F.read(ficheEl(), C.parts.fiche), F.byId(C.parts.fiche));
  F.applyVisibility(complEl(), C.parts.complement, F.read(complEl(), C.parts.complement), F.byId(C.parts.complement));
}

async function load() {
  const err = $('#loadingError');
  try {
    if (!C.sid) throw new Error('Lien incomplet : merci d\'utiliser le bouton reçu par email.');
    const [cfg, d] = await Promise.all([
      loadConfig(),
      fetchWithTimeout(SCRIPT_URL + '?s=' + encodeURIComponent(C.sid), 20000).then(r => r.json())
    ]);
    C.cfg = cfg; C.parts = splitConfig(cfg);
    fillHeader(cfg.params, cfg.params.sousTitreStagiaire || 'Compléter mon inscription');
    document.title = (cfg.params.sousTitreStagiaire || 'Compléter mon inscription') + ' - ' + cfg.params.titre;
    if (d.error) throw new Error(d.error);
    C.data = d;
    render(d);
    if (/compl/i.test(d.statut || '')) { $('#modeBadge').hidden = false; $('#submitBtn').textContent = '✓ Enregistrer les modifications'; }
    $('#complSection').hidden = false;
    $('#progressBar').style.width = '50%';
    $('#loadingOverlay').classList.remove('active');
  } catch (e) {
    err.textContent = '❌ ' + (e.message === 'timeout' ? 'Le serveur met trop de temps à répondre. Réessayez dans un instant.' : e.message || 'Erreur lors du chargement.');
    err.hidden = false;
  }
}

async function submit() {
  const sec = $('#complSection'); clearErrors(sec);
  const fiche = F.read(ficheEl(), C.parts.fiche), compl = F.read(complEl(), C.parts.complement);
  const errors = F.validate(ficheEl(), C.parts.fiche, fiche, F.byId(C.parts.fiche))
    .concat(F.validate(complEl(), C.parts.complement, compl, F.byId(C.parts.complement)));
  if (errors.length) { toast(errors.length === 1 ? 'Un champ est à compléter.' : errors.length + ' champs sont à compléter.'); errors[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (fiche.nom) fiche.nom = fiche.nom.toUpperCase();
  const btn = $('#submitBtn'), label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Envoi en cours...';
  try {
    await sendToScript({ action: 'complement', sid: C.sid, fiche, complement: compl,
      timestamp: new Date().toISOString(), formUrl: siteBaseUrl(), params: emailParams(C.cfg.params), appVersion: APP_VERSION });
    sec.hidden = true;
    $('#successMessage').hidden = false;
    $('#progressBar').style.width = '100%';
    window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    alert('L\'envoi n\'a pas abouti : ' + e.message + '\nSi le problème persiste, écrivez à ' + C.cfg.params.emailContact + '.');
    btn.textContent = label; btn.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => { C.sid = new URLSearchParams(location.search).get('s'); load(); });
document.addEventListener('click', e => { if (e.target.id === 'submitBtn') submit(); });
document.addEventListener('input', () => { if (C.parts) visibility(); });
document.addEventListener('change', () => { if (C.parts) visibility(); });
