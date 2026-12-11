/* =====================================================================
   AAMB - Page « Compléter mon inscription » (stagiaire)  v2.0
   Ouverte depuis le lien personnel reçu par email : ?s=<identifiant>
   ===================================================================== */
'use strict';

const C = { sid: null, data: null };

const IDENT = ['nom', 'prenom', 'grade', 'etab', 'tel', 'email'];

/* La page ne reçoit QUE la fiche du stagiaire dont le lien est ouvert
   (identifiant personnel aléatoire) : aucune donnée des collègues. */
function renderIdentity(d) {
  $('#inscritPar').innerHTML = `<div class="recap-item"><span class="recap-label">Inscrit(e) par</span><span class="recap-value">${esc(d.companyName || '-')}</span></div>`;
  IDENT.forEach(k => { $('#f_' + k).value = d[k] || ''; });
}
function renderRegimes(current) {
  const list = window.CONFIG.regimes || ['Aucun', 'Plat végétalien'];
  $('#regimes').innerHTML = list.map((r, i) => `<label class="choice-item"><input type="radio" name="regime" value="${esc(r)}" id="f_regime_${i}"${r === current ? ' checked' : ''}><span>${esc(r)}</span></label>`).join('');
}

async function load() {
  const err = $('#loadingError');
  try {
    if (!C.sid) throw new Error('Lien incomplet : merci d\'utiliser le bouton reçu par email.');
    const res = await fetchWithTimeout(SCRIPT_URL + '?s=' + encodeURIComponent(C.sid), 20000);
    const d = await res.json();
    if (d.error) throw new Error(d.error);
    C.data = d;
    renderIdentity(d);
    renderRegimes(d.regime || '');
    $('#f_adherent').value = d.adherent || '';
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
  const errors = [];
  $$('[data-req], [data-email]', sec).forEach(el => {
    const g = el.closest('.form-group'), v = el.value.trim();
    if (el.dataset.req && !v) { setError(g, 'Ce champ est obligatoire.'); errors.push(g); }
    else if (el.dataset.email && !isEmail(v)) { setError(g, 'Adresse email invalide.'); errors.push(g); }
  });
  const regime = $('input[name="regime"]:checked');
  if (!regime) { const g = $('[data-q="regime"]'); setError(g, 'Merci d\'indiquer votre régime alimentaire.'); errors.push(g); }
  if (errors.length) { toast(errors.length === 1 ? 'Un champ est à compléter.' : errors.length + ' champs sont à compléter.'); errors[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  const ident = {}; IDENT.forEach(k => { ident[k] = $('#f_' + k).value.trim(); });
  ident.nom = ident.nom.toUpperCase();
  const btn = $('#submitBtn'), label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Envoi en cours...';
  try {
    await sendToScript({
      action: 'complement', sid: C.sid,
      nom: ident.nom, prenom: ident.prenom, grade: ident.grade, etab: ident.etab, tel: ident.tel, email: ident.email,
      adherent: $('#f_adherent').value.trim(), regime: regime.value,
      timestamp: new Date().toISOString(), formUrl: siteBaseUrl(), params: emailParams(), appVersion: APP_VERSION
    });
    sec.hidden = true;
    $('#successMessage').hidden = false;
    $('#progressBar').style.width = '100%';
    window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    alert('L\'envoi n\'a pas abouti. Vérifiez votre connexion puis réessayez.\nSi le problème persiste, écrivez à ' + window.CONFIG.emailContact + '.');
    btn.textContent = label; btn.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  fillHeader('Compléter mon inscription');
  document.title = 'Compléter mon inscription - ' + window.CONFIG.titre;
  C.sid = new URLSearchParams(location.search).get('s');
  load();
});
document.addEventListener('click', e => { if (e.target.id === 'submitBtn') submit(); });
document.addEventListener('change', e => { if (e.target.name === 'regime') clearErrors($('[data-q="regime"]')); });
