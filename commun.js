/* =====================================================================
   AAMB - Formulaire stagiaires : fonctions communes aux deux pages
   (inscription par le service de formation / complément par le stagiaire)
   ===================================================================== */
'use strict';

// Adresse du Google Apps Script (Déployer > Gérer les déploiements).
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbymvNEeud6Htq753M5ytDfBq57TnuScB3eecRYTsoyvhmQ4VFQAzmPiklXiQxp3BNhK/exec';
const APP_VERSION = '2.0';

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());

function formatPrice(n) {
  const neg = n < 0; n = Math.abs(Math.round(n * 100) / 100);
  const p = n.toFixed(2).split('.');
  p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (neg ? '- ' : '') + p[0] + ',' + p[1] + ' € TTC';
}
function parseDate(v) {
  if (!v) return null;
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) { const d = new Date(s); if (!isNaN(d)) return d; }
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  const d = new Date(s); return isNaN(d) ? null : d;
}
const formatDateFr = d => ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();

function generateToken() {
  if (window.crypto && crypto.randomUUID) { try { return crypto.randomUUID(); } catch (e) { /* ignore */ } }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}
function storageGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
function storageSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
function storageDel(k) { try { window.localStorage.removeItem(k); } catch (e) { /* ignore */ } }

/* Adresse du site (dossier), quel que soit le dépôt GitHub qui l'héberge :
   sert à construire les liens envoyés par email. */
function siteBaseUrl() { return location.origin + location.pathname.replace(/[^/]*$/, ''); }

function fillHeader(subtitle) {
  const p = window.CONFIG;
  $('#evtTitle').textContent = p.titre;
  $('#evtSubtitle').textContent = subtitle || p.sousTitre;
  $('#evtPlace').textContent = p.lieuDates;
  $('#footerContact').innerHTML = 'Une question ? <a href="mailto:' + esc(p.emailContact) + '">' + esc(p.emailContact) + '</a>';
}
function emailParams() {
  const p = window.CONFIG;
  return { titre: p.titre, nomEvenement: p.nomEvenement, lieuDates: p.lieuDates, emailContact: p.emailContact, regimes: p.regimes };
}

let toastTimer = null;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
}

function fetchWithTimeout(url, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(url, { cache: 'no-store' }).then(r => { clearTimeout(t); resolve(r); }, e => { clearTimeout(t); reject(e); });
  });
}

/* Envoi « text/plain » (pas de requête CORS préalable). On essaie de lire la
   réponse du script ; si le navigateur l'interdit, on renvoie en « no-cors ». */
async function sendToScript(data) {
  const body = JSON.stringify(data);
  let res;
  try {
    res = await fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, redirect: 'follow' });
  } catch (e) {
    await fetch(SCRIPT_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body });
    return null;
  }
  const txt = await res.text();
  let json = null; try { json = JSON.parse(txt); } catch (e) { /* réponse non JSON */ }
  if (json && json.success === false) throw new Error(json.error || 'Refusé par le serveur');
  return json;
}

/* Erreurs affichées sous les champs */
function clearErrors(root) {
  $$('.has-error', root).forEach(e => e.classList.remove('has-error'));
  $$('.error-msg', root).forEach(e => e.remove());
}
function setError(group, msg) {
  if (!group) return;
  group.classList.add('has-error');
  const m = document.createElement('div'); m.className = 'error-msg'; m.textContent = msg; group.appendChild(m);
}
document.addEventListener('input', e => {
  const g = e.target.closest('.has-error');
  if (g) { g.classList.remove('has-error'); const m = $('.error-msg', g); if (m) m.remove(); }
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
