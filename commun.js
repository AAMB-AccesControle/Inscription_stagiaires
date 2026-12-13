/* =====================================================================
   AAMB - Formulaire stagiaires : fonctions communes aux deux pages
   (inscription par le service de formation / complément par le stagiaire)
   Les questions viennent du Google Sheet (feuilles Configuration et
   Paramètres) ; config-defaut.js sert de secours.
   ===================================================================== */
'use strict';

// Adresse du Google Apps Script (Déployer > Gérer les déploiements).
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbymvNEeud6Htq753M5ytDfBq57TnuScB3eecRYTsoyvhmQ4VFQAzmPiklXiQxp3BNhK/exec';
const APP_VERSION = '2.5';
const CONFIG_CACHE_KEY = 'aamb_stagiaires_config_v1';
const CONFIG_TIMEOUT_MS = 8000;

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());
const cssId = s => String(s).replace(/[^A-Za-z0-9_-]/g, '_');

function formatPrice(n) {
  const neg = n < 0; n = Math.abs(Math.round(n * 100) / 100);
  const p = n.toFixed(2).split('.');
  p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (neg ? '- ' : '') + p[0] + ',' + p[1] + ' € TTC';
}
function parseAmount(v) {
  if (typeof v === 'number') return v;
  const n = parseFloat(String(v == null ? '' : v).replace(/[\s €]/g, '').replace(',', '.'));
  return isFinite(n) ? n : 0;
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
function slugify(s) {
  const t = String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, ' ').trim().split(' ').slice(0, 5);
  return t.map((w, i) => i ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()).join('') || 'question';
}
function generateToken() {
  if (window.crypto && crypto.randomUUID) { try { return crypto.randomUUID(); } catch (e) { /* ignore */ } }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}
function storageGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
function storageSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
function storageDel(k) { try { window.localStorage.removeItem(k); } catch (e) { /* ignore */ } }

/* Adresse du site (dossier) : sert à construire les liens envoyés par email. */
function siteBaseUrl() { return location.origin + location.pathname.replace(/[^/]*$/, ''); }

function fetchWithTimeout(url, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(url, { cache: 'no-store' }).then(r => { clearTimeout(t); resolve(r); }, e => { clearTimeout(t); reject(e); });
  });
}

/* ---------------------------------------------------------------------
   Configuration : Google Sheet > dernière copie connue > config-defaut.js
   --------------------------------------------------------------------- */
function normalizeConfig(cfg) {
  const rows = (cfg.rows || []).map(r => Object.assign({}, r, String(r.type || '').trim().toUpperCase() === 'D' ? { style: 'titre' } : {}, {
    type: String(r.type || '').trim().toUpperCase() === 'D' ? 'C' : String(r.type || '').trim().toUpperCase(),
    options: (r.options || []).filter(o => o && String(o.label).trim() !== '').map(o => ({ label: String(o.label).trim() })),
    max: r.max === '' || r.max == null ? null : parseInt(r.max, 10),
    req: r.req === true || /^oui$/i.test(String(r.req || '')),
    bc: r.bc === true || /^oui$/i.test(String(r.bc || ''))
  }));
  const used = {};
  rows.forEach(r => {
    if (!/^[1-8]$/.test(r.type)) { delete r.id; return; }
    if (!r.id) r.id = slugify(r.q);
    let id = r.id, n = 2;
    while (used[id]) id = r.id + n++;
    r.id = id; used[id] = true;
  });
  return { version: cfg.version || '', params: Object.assign({}, window.CONFIG_DEFAUT.params, cfg.params || {}), rows };
}
async function loadConfig() {
  try {
    const res = await fetchWithTimeout(SCRIPT_URL + '?action=config', CONFIG_TIMEOUT_MS);
    const json = await res.json();
    if (!json || !Array.isArray(json.rows) || !json.rows.length) throw new Error(json && json.error ? json.error : 'configuration vide');
    storageSet(CONFIG_CACHE_KEY, JSON.stringify(json));
    return normalizeConfig(json);
  } catch (e) {
    console.warn('Configuration en ligne indisponible :', e.message);
    try { const c = JSON.parse(storageGet(CONFIG_CACHE_KEY) || 'null'); if (c && c.rows && c.rows.length) return normalizeConfig(c); } catch (x) { /* ignore */ }
    return normalizeConfig(window.CONFIG_DEFAUT);
  }
}
/* Découpe : étapes du service de formation, fiche stagiaire (G), complément (H) */
function splitConfig(cfg) {
  const steps = [], fiche = [], complement = [];
  let step = null, block = null, zone = 'etab', ficheBlock = null, complBlock = null;
  cfg.rows.forEach(r => {
    if (r.type === 'A') { step = { title: r.q, info: r.info || '', blocks: [] }; steps.push(step); block = null; zone = 'etab'; return; }
    if (!step) { step = { title: 'Informations', blocks: [] }; steps.push(step); }
    if (r.type === 'B') { block = { kind: 'B', title: r.q, info: r.info || '', items: [] }; step.blocks.push(block); zone = 'etab'; return; }
    if (r.type === 'G') { block = { kind: 'G', title: r.q || 'Stagiaire', info: r.info || '', items: [] }; step.blocks.push(block); ficheBlock = block; zone = 'fiche'; return; }
    if (r.type === 'H') { complBlock = { kind: 'H', title: r.q || 'À compléter', info: r.info || '', items: [] }; block = complBlock; zone = 'complement'; return; }
    if (!block) { block = { kind: 'B', title: '', info: '', items: [] }; step.blocks.push(block); }
    block.items.push(r);
    if (r.id) (zone === 'fiche' ? fiche : zone === 'complement' ? complement : null || []).push(r);
  });
  const etab = [];
  steps.forEach(s => s.blocks.forEach(b => { if (b.kind === 'B') b.items.forEach(r => { if (r.id) etab.push(r); }); }));
  return { steps, etab, fiche, complement, ficheBlock, complBlock };
}

function fillHeader(p, subtitle) {
  $('#evtTitle').textContent = p.titre;
  $('#evtSubtitle').textContent = subtitle;
  $('#evtPlace').textContent = [p.lieuDates, p.adresseLieu].filter(Boolean).join(' — ');
  // Photo du lieu (paramètre imageLieu : fichier déposé sur GitHub) - masquée si absente ou introuvable
  const venue = $('#venue'), img = $('#venueImg'), fic = String(p.imageLieu || '').trim();
  if (venue && img && /^[\w.\- ]+\.(jpe?g|png|webp)$/i.test(fic)) {
    img.onerror = () => { venue.hidden = true; };
    img.onload = () => { venue.hidden = false; };
    img.alt = 'Lieu du congrès' + (p.adresseLieu ? ' : ' + p.adresseLieu : '');
    $('#venueCaption').textContent = p.lieuDates || p.adresseLieu || '';
    if (img.getAttribute('src') !== fic) img.src = fic;
  } else if (venue) venue.hidden = true;
  $('#footerContact').innerHTML = 'Une question ? <a href="mailto:' + esc(p.emailContact) + '">' + esc(p.emailContact) + '</a>';
}
function emailParams(p) {
  const o = {};
  ['titre', 'nomEvenement', 'lieuDates', 'emailContact'].forEach(k => { o[k] = p[k]; });
  return o;
}
const labelOf = r => r.short || r.q;

let toastTimer = null;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
}

/* Envoi « text/plain » (pas de requête CORS préalable). */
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

/* ---------------------------------------------------------------------
   Champs générés depuis la configuration. Chaque champ est repéré par
   data-f="identifiant" à l'intérieur d'un conteneur (page, ou fiche
   d'un stagiaire), ce qui permet de répéter la fiche.
   --------------------------------------------------------------------- */
const F = {
  uid: 0,
  /* Texte simple -> HTML : paragraphes, listes « - », **gras** */
  richText(t) {
    return String(t || '').replace(/\r/g, '').split(/\n\s*\n/).map(b => {
      const lines = b.split('\n').filter(l => l.trim());
      let html = '', para = [], list = [];
      const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      const fp = () => { if (para.length) html += '<p>' + para.map(inl).join('<br>') + '</p>'; para = []; };
      const fl = () => {
        if (list.length) html += '<ul>' + list.map(it => '<li>' + inl(it.t) + (it.sub.length ? '<ul>' + it.sub.map(x => '<li>' + inl(x) + '</li>').join('') + '</ul>' : '') + '</li>').join('') + '</ul>';
        list = [];
      };
      lines.forEach(l => {
        const sub = /^\s+[-•]\s/.test(l) && list.length;     // « - » précédé d'espaces = sous-liste
        const x = l.trim();
        if (sub) list[list.length - 1].sub.push(x.replace(/^[-•]\s*/, ''));
        else if (/^[-•]\s/.test(x)) { fp(); list.push({ t: x.replace(/^[-•]\s*/, ''), sub: [] }); }
        else { fl(); para.push(x); }
      });
      fp(); fl();
      return html;
    }).join('');
  },
  helpButton(text) {
    if (!text) return '';
    return `<span class="help-wrap"><button type="button" class="help-btn" aria-label="Informations" aria-expanded="false">?</button><span class="help-bubble" role="tooltip" hidden>${F.richText(text)}</span></span>`;
  },
  /* Élément HTML d'une ligne de configuration (question ou texte) */
  render(row) {
    const t = row.type, wrap = document.createElement('div');
    if (t === 'F') { wrap.className = 'reading'; wrap.innerHTML = F.richText(row.q); return wrap; }
    if (t === 'I') {   // image : nom du fichier déposé sur GitHub (ex. Diagora.jpg) ou adresse web
      const src = String(row.q || '').trim(); if (!src) return null;
      wrap.className = 'venue-inline';
      wrap.innerHTML = `<img src="${esc(src)}" alt="${esc(row.info || '')}" loading="lazy">` + (row.info ? `<div class="venue-caption">📍 ${esc(row.info)}</div>` : '');
      $('img', wrap).onerror = () => { wrap.hidden = true; };
      return wrap;
    }
    if (t === 'C') { wrap.className = row.style === 'titre' ? 'info-title' : 'price-info'; wrap.innerHTML = esc(row.q).replace(/\n/g, '<br>'); return wrap; }
    if (!row.id) return null;
    const fid = 'f' + (++F.uid);
    wrap.className = 'form-group';
    wrap.dataset.f = row.id; wrap.dataset.type = t;
    const help = row.info ? `<div class="help">${esc(row.info).replace(/\n/g, '<br>')}</div>` : '';
    const label = `<label class="q-label${row.req ? ' required' : ''}" for="${fid}">${esc(row.q)}</label>`;
    switch (t) {
      case '1': case '3': case '4':
        wrap.innerHTML = label + `<input id="${fid}" type="${t === '3' ? 'email' : t === '4' ? 'tel' : 'text'}" autocomplete="off">` + help; break;
      case '2':
        wrap.innerHTML = label + `<textarea id="${fid}" rows="3"></textarea>` + help; break;
      case '5':
        if (row.max != null) {
          const o = []; for (let i = 0; i <= row.max; i++) o.push(`<option value="${i}">${i}</option>`);
          wrap.innerHTML = label + `<select id="${fid}">${o.join('')}</select>` + help;
        } else wrap.innerHTML = label + `<input id="${fid}" type="number" min="0" step="1" inputmode="numeric">` + help;
        break;
      case '6':
        wrap.innerHTML = label + `<select id="${fid}"><option value="">Sélectionnez...</option>${row.options.map(o => `<option value="${esc(o.label)}">${esc(o.label)}</option>`).join('')}</select>` + help; break;
      case '7': case '8': {
        const radio = t === '7';
        const items = row.options.map((o, i) => `<label class="choice-item"><input type="${radio ? 'radio' : 'checkbox'}" name="${fid}" value="${esc(o.label)}" id="${fid}_${i}"><span>${esc(o.label)}</span></label>`).join('');
        wrap.innerHTML = `<div class="q-label${row.req ? ' required' : ''}">${esc(row.q)}</div><div class="choice-group ${radio ? 'is-radio' : 'is-checkbox'}" role="${radio ? 'radiogroup' : 'group'}">${items}</div>` + help;
        break;
      }
      default: return null;
    }
    return wrap;
  },
  /* Bloc de questions (lignes d'un bloc B/G/H) : champs courts côte à côte */
  renderItems(items, host) {
    let grid = null;
    items.forEach(row => {
      const el = F.render(row); if (!el) return;
      if (['1', '3', '4', '5'].includes(row.type) && !row.info) {
        if (!grid) { grid = document.createElement('div'); grid.className = 'inline-fields'; host.appendChild(grid); }
        grid.appendChild(el);
      } else { grid = null; host.appendChild(el); }
    });
  },
  group(root, id) { return $(`[data-f="${id}"]`, root); },
  get(root, row) {
    const g = F.group(root, row.id); if (!g) return '';
    if (row.type === '7') { const c = $('input:checked', g); return c ? c.value : ''; }
    if (row.type === '8') return $$('input:checked', g).map(c => c.value).join(', ');
    const el = $('input, textarea, select', g); return el ? String(el.value).trim() : '';
  },
  set(root, row, v) {
    const g = F.group(root, row.id); if (!g) return;
    v = v == null ? '' : String(v);
    if (row.type === '7') { $$('input', g).forEach(i => { i.checked = i.value === v; }); return; }
    if (row.type === '8') { const l = F.choices(row, v); $$('input', g).forEach(i => { i.checked = l.includes(i.value); }); return; }
    const el = $('input, textarea, select', g); if (!el) return;
    if (el.tagName === 'SELECT' && v !== '' && !$$('option', el).some(o => o.value === v)) {
      const o = document.createElement('option'); o.value = v; o.textContent = v; el.appendChild(o);   // ancienne réponse conservée
    }
    el.value = v;
  },
  read(root, rows) { const v = {}; rows.forEach(r => { v[r.id] = F.get(root, r); }); return v; },
  write(root, rows, values) { rows.forEach(r => { if (values[r.id] !== undefined) F.set(root, r, values[r.id]); }); },
  /* Cases cochées enregistrées « A, B » : on reconnaît les libellés connus */
  choices(row, raw) {
    let rest = ', ' + String(raw || '').trim() + ', ';
    const found = [];
    (row.options || []).slice().sort((a, b) => b.label.length - a.label.length).forEach(o => {
      const tok = ', ' + o.label + ', ', i = rest.indexOf(tok);
      if (i >= 0) { found.push(o.label); rest = rest.slice(0, i) + ', ' + rest.slice(i + tok.length); }
    });
    rest.split(',').map(s => s.trim()).filter(Boolean).forEach(s => found.push(s));
    return found;
  },
  visible(row, values, byId) {
    if (!row.condId) return true;
    const target = byId[row.condId];
    if (target && !F.visible(target, values, byId)) return false;
    const exp = String(row.condVal || '').trim().toLowerCase();
    const v = values[row.condId];
    if (target && target.type === '8') return F.choices(target, v).map(s => s.toLowerCase()).includes(exp);
    return String(v == null ? '' : v).trim().toLowerCase() === exp;
  },
  applyVisibility(root, rows, values, byId) {
    rows.forEach(r => { const g = F.group(root, r.id); if (g) g.hidden = !F.visible(r, values, byId); });
  },
  /* Contrôle : renvoie la liste des blocs en erreur (et affiche les messages) */
  validate(root, rows, values, byId) {
    const errors = [];
    rows.forEach(r => {
      if (!F.visible(r, values, byId)) return;
      const g = F.group(root, r.id), v = values[r.id];
      if (!g) return;
      if (r.req && !String(v || '').trim()) { setError(g, /^[678]$/.test(r.type) ? 'Merci de choisir une réponse.' : 'Ce champ est obligatoire.'); errors.push(g); }
      else if (r.type === '3' && v && !isEmail(v)) { setError(g, 'Adresse email invalide.'); errors.push(g); }
    });
    return errors;
  },
  byId(rows) { const o = {}; rows.forEach(r => { o[r.id] = r; }); return o; }
};

function clearErrors(root) {
  $$('.has-error', root).forEach(e => e.classList.remove('has-error'));
  $$('.error-msg', root).forEach(e => e.remove());
}
function setError(group, msg) {
  if (!group) return;
  group.classList.add('has-error');
  const m = document.createElement('div'); m.className = 'error-msg'; m.textContent = msg; group.appendChild(m);
}
function clearOne(el) {
  const g = el.closest('.has-error');
  if (g) { g.classList.remove('has-error'); const m = $('.error-msg', g); if (m) m.remove(); }
}
document.addEventListener('input', e => clearOne(e.target));
document.addEventListener('change', e => clearOne(e.target));

/* Bulles « ? » */
document.addEventListener('click', e => {
  const btn = e.target.closest('.help-btn');
  $$('.help-bubble').forEach(b => { if (!btn || b !== btn.nextElementSibling) { b.hidden = true; b.parentElement.classList.remove('open'); } });
  if (btn) { const b = btn.nextElementSibling; b.hidden = !b.hidden; btn.parentElement.classList.toggle('open', !b.hidden); btn.setAttribute('aria-expanded', String(!b.hidden)); }
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
