'use strict';

/* ---------- État et persistance ---------- */
const STORAGE_KEY = 'cantiques.songs';
const LAST_SONG_KEY = 'pianochords.lastSong';

const SETTINGS_KEY = 'pianochords.reglages';
// Défilement automatique d'un chant : vitesses en pixels par seconde.
const SCROLL_SPEEDS = [8, 14, 22, 32, 46, 64];

// Un chant propre à partir d'une donnée venue du stockage, d'un import ou du
// recueil de démarrage : tout champ absent ou d'un mauvais type est remis à
// une valeur sûre. Rend null si le titre ou le corps manquent.
function sanitizeSong(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.titre !== 'string' || typeof raw.corps !== 'string') return null;
  const str = v => (typeof v === 'string' ? v : '');
  const origine = Number.isInteger(raw.tonaliteOrigine) ? Chords.mod12(raw.tonaliteOrigine) : 0;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    titre: raw.titre,
    auteur: str(raw.auteur),
    reference: str(raw.reference),
    categorie: str(raw.categorie),
    bpm: Number.isFinite(raw.bpm) && raw.bpm > 0 ? raw.bpm : null,
    tags: Array.isArray(raw.tags) ? raw.tags.filter(t => typeof t === 'string') : [],
    tonaliteOrigine: origine,
    tonaliteAffichage: Number.isInteger(raw.tonaliteAffichage) ? Chords.mod12(raw.tonaliteAffichage) : origine,
    corps: raw.corps,
  };
}
// Liste de chants propre : entrées invalides écartées, identifiants uniques.
function sanitizeSongs(arr) {
  const out = [], ids = new Set();
  for (const raw of Array.isArray(arr) ? arr : []) {
    const s = sanitizeSong(raw);
    if (!s) continue;
    if (ids.has(s.id)) s.id = uid();
    ids.add(s.id);
    out.push(s);
  }
  return out;
}

function loadSongs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return sanitizeSongs(raw ? JSON.parse(raw) : []);
  } catch (e) {
    return [];
  }
}

// Réglages de l'appareil : taille du texte, favoris, vitesse de défilement,
// options de l'écran Pratique. Jamais exportés avec le recueil.
function loadSettings() {
  const def = { fontScale: 1, favoris: [], scrollSpeed: 2, pr: {} };
  try {
    const o = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if (!o || typeof o !== 'object' || Array.isArray(o)) return def;
    return {
      fontScale: Number.isFinite(o.fontScale) ? Math.min(1.8, Math.max(0.7, o.fontScale)) : 1,
      favoris: Array.isArray(o.favoris) ? o.favoris.filter(x => typeof x === 'string') : [],
      scrollSpeed: Number.isInteger(o.scrollSpeed)
        ? Math.min(SCROLL_SPEEDS.length - 1, Math.max(0, o.scrollSpeed)) : 2,
      pr: o.pr && typeof o.pr === 'object' && !Array.isArray(o.pr) ? o.pr : {},
    };
  } catch (e) {
    return def;
  }
}
function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    /* réglages de confort : on n'alerte pas si le stockage refuse */
  }
}
function saveSongs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(songs));
  } catch (e) {
    alert('Impossible d\'enregistrer (stockage plein ou indisponible). Vos dernières modifications ne sont pas sauvegardées.');
  }
}

// Dernier chant ouvert (pour la carte « Reprendre » de l'accueil).
function loadLastSong() {
  try {
    const raw = localStorage.getItem(LAST_SONG_KEY);
    const o = raw ? JSON.parse(raw) : null;
    return o && typeof o.id === 'string' && typeof o.titre === 'string' ? o : null;
  } catch (e) {
    return null;
  }
}
function saveLastSong(s) {
  try {
    localStorage.setItem(LAST_SONG_KEY, JSON.stringify({ id: s.id, titre: s.titre }));
  } catch (e) {
    /* la reprise est un confort : on n'alerte pas si le stockage refuse */
  }
}

let songs = loadSongs();
const settings = loadSettings();
let editingId = null;    // chant en cours d'édition (null = nouveau)
let edDirty = false;     // l'éditeur contient des modifications non enregistrées
let currentSongId = null;
let currentView = 'view-accueil';
let searchQuery = '';
let listFilter = 'tous'; // 'tous' | 'favoris' | 'cat:<catégorie>'
let listOrder = [];      // identifiants de la liste affichée (chant précédent / suivant)
let listScrollY = 0;     // position de la liste au moment d'ouvrir un chant
let pendingListScroll = 0;
let fontScale = settings.fontScale;
let dictFrom = 'accueil'; // d'où le dictionnaire a été ouvert (bouton retour)
let dictRoot = 0;        // page Accords : fondamentale choisie
let dictSuffix = '';     // page Accords : type choisi

/* ---------- Utilitaires ---------- */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function uid() {
  return (crypto.randomUUID && crypto.randomUUID())
    || ('id-' + Date.now() + '-' + Math.floor(Math.random() * 1e9));
}
function keyLabel(pc) {
  if (!Number.isInteger(pc)) return '?';
  const k = Chords.KEYS.find(k => k.pc === Chords.mod12(pc));
  return k ? k.label : '?';
}
function getSong(id) { return songs.find(s => s.id === id) || null; }

/* ---------- Rendu du corps (partagé aperçu / affichage) ---------- */
// Une ligne trop longue passe à la ligne ENTRE deux mots, jamais au milieu
// d'un mot : Chords.lineAtoms découpe en mots et garde groupées les moitiés
// d'un mot coupé par un accord (« éterni[Sol]té »).
function renderBody(corps, delta, useFlats, markInvalid) {
  const blocks = Chords.parseBody(corps);
  const label = seg => (seg.chord ? Chords.renderChord(seg.chord, delta, useFlats) : String(seg.chordRaw || ''));
  return blocks.map(block => {
    const lines = block.lines.map(segments => {
      const hasChords = segments.some(seg => seg.chordRaw);
      if (!hasChords) {
        const text = segments.map(seg => seg.text).join('');
        return `<div class="line line-plain">${esc(text)}</div>`;
      }
      const groups = Chords.lineAtoms(segments, seg => label(seg).length);
      const html = groups.map(group => {
        const atoms = group.map(atom => {
          const seg = atom.seg;
          let chordHtml = '<span class="chord-slot"> </span>';
          if (seg && seg.chordRaw) {
            if (seg.chord) {
              chordHtml = `<span class="chord" data-chord="${esc(seg.chordRaw)}">${esc(label(seg))}</span>`;
            } else {
              chordHtml = `<span class="chord chord-invalid"${markInvalid ? ' title="Accord non reconnu"' : ''}>${esc(seg.chordRaw)}</span>`;
            }
          }
          return `<span class="seg">${chordHtml}<span class="txt">${atom.text ? esc(atom.text) : ' '}</span></span>`;
        }).join('');
        return group.length > 1 ? `<span class="wgroup">${atoms}</span>` : atoms;
      }).join('');
      return `<div class="line">${html}</div>`;
    }).join('');
    return `<div class="block${block.refrain ? ' refrain' : ''}">${lines}</div>`;
  }).join('');
}

/* ---------- Navigation ---------- */
// 8 vues pour 5 onglets : les 3 vues « Partitions » (liste, éditeur, chant)
// et le dictionnaire, rattaché visuellement à l'onglet Leçons.
const TABS = ['nav-accueil', 'nav-partitions', 'nav-pratique', 'nav-lecons', 'nav-progres'];
const VIEW_TAB = {
  'view-accueil': 'nav-accueil',
  'view-list': 'nav-partitions',
  'view-editor': 'nav-partitions',
  'view-song': 'nav-partitions',
  'view-pratique': 'nav-pratique',
  'view-chords': 'nav-lecons',
  'view-lecons': 'nav-lecons',
  'view-progres': 'nav-progres',
};
const VIEWS = Object.keys(VIEW_TAB);
function showView(id) {
  // Quitter l'écran Pratique arrête la lecture (et valide la session) :
  // aucun métronome ne continue derrière une vue masquée.
  if (id !== 'view-pratique') prStop();
  // Même règle pour les Leçons : écoutes d'accords, motifs de rythme et
  // timers du jeu meurent avec l'écran.
  if (id !== 'view-lecons') lgStop();
  // … et pour le défilement automatique d'un chant.
  if (id !== 'view-song') scrollStop();
  const changed = id !== currentView;
  // La liste est encore à l'écran ici : on retient où elle en était.
  if (changed && currentView === 'view-list') listScrollY = window.scrollY;
  for (const v of VIEWS) document.getElementById(v).classList.toggle('hidden', v !== id);
  const active = VIEW_TAB[id];
  for (const t of TABS) {
    const el = document.getElementById(t);
    el.classList.toggle('active', t === active);
    if (t === active) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
  }
  currentView = id;
  // Un nouvel écran s'ouvre en haut de page (sauf la liste retrouvée par
  // « Retour », qui revient là où on l'avait laissée).
  const y = id === 'view-list' ? pendingListScroll : 0;
  pendingListScroll = 0;
  if (changed) window.scrollTo(0, y);
  // L'écran reste allumé tant qu'on lit un chant ou qu'on pratique.
  wakeWant(id === 'view-song' || id === 'view-pratique');
  histPush();
}

/* ---------- Écran toujours allumé (chant ouvert, pratique) ---------- */
// Le pianiste a les deux mains prises : l'écran ne doit pas se mettre en
// veille. Sans prise en charge du navigateur, rien ne se passe.
let wakeLock = null;
let wakeWanted = false;
function wakeAcquire() {
  if (!wakeWanted || wakeLock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  navigator.wakeLock.request('screen').then(lock => {
    if (!wakeWanted) { lock.release().catch(() => {}); return; }
    wakeLock = lock;
    lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
  }).catch(() => { /* refus du navigateur (batterie faible…) : tant pis */ });
}
function wakeWant(on) {
  wakeWanted = !!on;
  if (wakeWanted) { wakeAcquire(); return; }
  if (wakeLock) { const l = wakeLock; wakeLock = null; l.release().catch(() => {}); }
}
// Le verrou est perdu quand l'app passe en arrière-plan : on le reprend au retour.
document.addEventListener('visibilitychange', wakeAcquire);

/* ---------- Bouton « Retour » du téléphone ---------- */
// Chaque écran ouvert laisse une entrée dans l'historique : le bouton retour
// d'Android (ou le geste de retour) revient à l'écran précédent au lieu de
// fermer l'application.
let histRestoring = false;
// La position de page est gérée ici (haut d'écran, liste retrouvée) : le
// navigateur ne doit pas la restaurer de son côté.
try { history.scrollRestoration = 'manual'; } catch (e) { /* ancien navigateur */ }
function histState() {
  return { v: currentView, song: currentView === 'view-song' ? currentSongId : null,
    mod: currentView === 'view-lecons' ? lg.module : null };
}
function histPush() {
  if (histRestoring) return;
  try {
    const st = histState(), cur = history.state;
    if (cur && cur.v === st.v && cur.song === st.song && cur.mod === st.mod) return;
    if (cur && cur.v) history.pushState(st, ''); else history.replaceState(st, '');
  } catch (e) { /* historique indisponible : la navigation marche quand même */ }
}
function routeTo(st) {
  switch (st.v) {
    case 'view-song':
      if (getSong(st.song)) { openSong(st.song); return; }
      // chant supprimé entre-temps : on retombe sur la liste
    case 'view-editor':   // un brouillon ne se restaure pas : retour à la liste
    case 'view-list': pendingListScroll = listScrollY; renderList(); showView('view-list'); return;
    case 'view-pratique': renderPratique(); showView('view-pratique'); return;
    case 'view-lecons': lg.module = st.mod || null; lgRender(); showView('view-lecons'); return;
    case 'view-chords': renderChordsPage(); showView('view-chords'); return;
    case 'view-progres': renderProgres(); showView('view-progres'); return;
    default: renderAccueil(); showView('view-accueil');
  }
}
window.addEventListener('popstate', e => {
  const st = e.state;
  if (!st || !st.v) return;
  if (!confirmLeaveEditor()) {            // on reste dans l'éditeur
    try { history.pushState(histState(), ''); } catch (err) { /* sans gravité */ }
    return;
  }
  histRestoring = true;
  try { routeTo(st); } finally { histRestoring = false; }
});

// Vrai si on peut quitter l'écran en cours : toujours, sauf si l'éditeur
// contient des modifications que l'utilisateur ne veut pas perdre.
function confirmLeaveEditor() {
  if (currentView !== 'view-editor' || !edDirty) return true;
  if (!confirm('Quitter sans enregistrer ? Les modifications de ce chant seront perdues.')) return false;
  edDirty = false;
  return true;
}
window.addEventListener('beforeunload', e => {
  if (currentView === 'view-editor' && edDirty) { e.preventDefault(); e.returnValue = ''; }
});

/* ---------- Export / Import / Partage ---------- */
function downloadJSON(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportSongs() {
  downloadJSON({ version: 1, songs }, 'mes-cantiques.json');
}

// Un seul chant, pour l'envoyer à un autre pianiste : feuille de partage du
// téléphone si elle accepte les fichiers, sinon simple téléchargement. Le
// fichier s'ajoute chez l'autre par « Importer ».
function shareSong(s) {
  const data = { version: 1, songs: [s] };
  const name = (Chords.normalizeText(s.titre).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'chant') + '.json';
  try {
    const file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: s.titre }).catch(() => { /* partage annulé */ });
      return;
    }
  } catch (e) { /* pas de partage de fichiers ici : on télécharge */ }
  downloadJSON(data, name);
  prToast('Fichier du chant téléchargé');
}

function importSongs(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      const incoming = Array.isArray(data) ? data : data.songs;
      if (!Array.isArray(incoming)) throw new Error('format inattendu');
      let added = 0, skipped = 0;
      for (const raw of incoming) {
        const clean = sanitizeSong(raw);
        if (!clean) { skipped++; continue; }
        const dup = songs.find(s => s.titre === clean.titre);
        if (dup && dup.corps === clean.corps) { skipped++; continue; }
        clean.id = uid();                       // jamais l'identifiant d'un autre appareil
        if (dup) clean.titre += ' (importé)';
        songs.push(clean);
        added++;
      }
      saveSongs();
      renderList();
      alert(`${added} chant(s) importé(s)` + (skipped ? `, ${skipped} ignoré(s) (doublons ou invalides)` : '') + '.');
    } catch (err) {
      alert('Fichier invalide : import annulé, aucun chant modifié.');
    }
  };
  reader.readAsText(file);
}

/* ---------- Accueil ---------- */
// Illustration du splash (maquette) : nuage de notes en traits lumineux,
// colonnes d'égaliseur bleues et clavier en perspective aux touches allumées.
// Aucune image externe ; ids stables préfixés « sp- » (un seul splash à la
// fois, retiré du DOM à l'entrée dans l'app) — jamais de collision avec les
// ids uniques de keyboard.js.
const SPLASH_ART = (() => {
  // clavier en perspective : 8 blanches dans un groupe incliné (skewX)
  const KW = 32, STEP = 35, KH = 82;
  const LIT = { 2: 'lit1', 4: 'lit2', 6: 'lit3' };   // cyan, bleu, violet
  let keys = '', shines = '', blacks = '';
  for (let i = 0; i < 8; i++) {
    const x = i * STEP, lit = LIT[i];
    keys += `<rect x="${x}" y="0" width="${KW}" height="${KH}" rx="3.5" fill="url(#sp-${lit || 'ivory'})"${lit ? ' filter="url(#sp-bloom)"' : ''}/>`;
    // reflet spéculaire : bande blanche fine, inclinée par le skew du groupe
    shines += `<rect x="${x + 3.5}" y="4" width="7" height="46" rx="3.5" fill="#fff" opacity="${lit ? '.32' : '.25'}"/>`;
  }
  for (const i of [0, 1, 3, 4, 5]) {
    const bx = (i + 1) * STEP - 11;
    blacks += `<rect x="${bx}" y="0" width="22" height="48" rx="3" fill="url(#sp-blk)"/>`;
    blacks += `<rect x="${bx + 4}" y="2.5" width="14" height="4.5" rx="2.2" fill="#fff" opacity=".3"/>`;
  }
  const note = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    '<path d="M4.5 -2V-26q7 3 9 10"/>' +
    '<ellipse cx="0" cy="0" rx="5.5" ry="4" fill="url(#sp-stroke)" stroke="none" transform="rotate(-16)"/></g>';
  return '<svg class="sp-art" viewBox="0 0 340 260" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    '<defs>' +
    '<linearGradient id="sp-stroke" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#5ea2ff"/><stop offset="1" stop-color="#8a63ff"/></linearGradient>' +
    '<linearGradient id="sp-bar" x1="0" y1="1" x2="0" y2="0">' +
    '<stop offset="0" stop-color="#3d7bff" stop-opacity=".8"/><stop offset="1" stop-color="#3d7bff" stop-opacity="0"/></linearGradient>' +
    '<linearGradient id="sp-ivory" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#fdfdff"/><stop offset="1" stop-color="#c9d0ea"/></linearGradient>' +
    '<linearGradient id="sp-lit1" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#7ff0ff"/><stop offset="1" stop-color="#4f7dff"/></linearGradient>' +
    '<linearGradient id="sp-lit2" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#7fb0ff"/><stop offset="1" stop-color="#6a5bff"/></linearGradient>' +
    '<linearGradient id="sp-lit3" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#b18cff"/><stop offset="1" stop-color="#7a4ffb"/></linearGradient>' +
    '<linearGradient id="sp-blk" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#05070f"/><stop offset="1" stop-color="#1c2340"/></linearGradient>' +
    '<filter id="sp-glow" x="-40%" y="-40%" width="180%" height="180%">' +
    '<feDropShadow dx="0" dy="0" stdDeviation="3" flood-color="#3d7bff" flood-opacity=".9"/></filter>' +
    '<filter id="sp-bloom" x="-80%" y="-60%" width="260%" height="220%">' +
    '<feDropShadow dx="0" dy="0" stdDeviation="7" flood-color="#4f7dff" flood-opacity=".95"/></filter>' +
    '</defs>' +
    // colonnes lumineuses (égaliseur) montant du bas, opacités variées
    '<rect x="26" y="96" width="9" height="132" rx="4.5" fill="url(#sp-bar)" opacity=".4"/>' +
    '<rect x="66" y="128" width="9" height="100" rx="4.5" fill="url(#sp-bar)" opacity=".65"/>' +
    '<rect x="160" y="108" width="9" height="120" rx="4.5" fill="url(#sp-bar)" opacity=".5"/>' +
    '<rect x="258" y="88" width="9" height="140" rx="4.5" fill="url(#sp-bar)" opacity=".75"/>' +
    '<rect x="306" y="124" width="9" height="104" rx="4.5" fill="url(#sp-bar)" opacity=".45"/>' +
    // clé de sol stylisée + notes (croches), en nuage ascendant vers la droite
    '<g fill="none" stroke="url(#sp-stroke)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" filter="url(#sp-glow)">' +
    '<path d="M56 118c-7 1-11-7-6-12 5-4 11 1 9 7l-10-52c-2-10 3-19 9-15 7 5 4 15-3 22-9 9-15 16-10 27 3 8 15 9 18 0 2-7-3-14-11-12"/>' +
    note(140, 84, 1) +
    '<g transform="translate(196 56)"><path d="M4.5 -2V-24M22.5 -6V-28M4.5 -24L22.5 -28"/>' +
    '<ellipse cx="0" cy="0" rx="5.5" ry="4" fill="url(#sp-stroke)" stroke="none" transform="rotate(-16)"/>' +
    '<ellipse cx="18" cy="-4" rx="5.5" ry="4" fill="url(#sp-stroke)" stroke="none" transform="rotate(-16 18 -4)"/></g>' +
    note(258, 46, 0.85) + note(300, 30, 0.7) +
    '</g>' +
    // clavier en perspective (trapèzes par skew), noires glossy, 3 touches allumées
    '<g transform="translate(46 156) skewX(-16)">' +
    '<rect x="-12" y="-10" width="301" height="100" rx="10" fill="#0b1130" stroke="rgba(255,255,255,.08)"/>' +
    '<rect x="-6" y="-6" width="289" height="1.4" rx=".7" fill="rgba(158,178,255,.3)"/>' +
    keys + shines + blacks + '</g>' +
    '</svg>';
})();

function openSong(id) {
  currentSongId = id;
  renderSong();
  showView('view-song');
}
// Retour à la liste là où on l'avait laissée (pas en haut de page).
function backToList() {
  pendingListScroll = listScrollY;
  renderList();
  showView('view-list');
}

// Splash screen de lancement (maquette) : plein écran à l'ouverture, disparaît
// sur « Commencer » ou « Se connecter » (même action : PAS de compte, purement
// esthétique). « S'inscrire » se contente d'un toast « Bientôt disponible ».
function showSplash() {
  const el = document.createElement('div');
  el.id = 'splash';
  el.innerHTML = `
    <div class="splash-inner">
      <h1><span class="splash-over">Accompagnement</span><span class="splash-name">Piano</span></h1>
      <p class="subtitle">Apprenez à jouer de magnifiques accompagnements, pas à pas.</p>
      ${SPLASH_ART}
      <div class="splash-actions">
        <button id="splash-start" class="btn btn-primary splash-btn">Commencer</button>
        <button id="splash-login" class="splash-ghost">Se connecter</button>
        <p class="splash-signup">Pas encore de compte ?
          <button type="button" id="splash-signup" class="splash-link">S'inscrire</button></p>
      </div>
    </div>`;
  document.body.appendChild(el);
  const enter = () => {
    el.classList.add('splash-out');
    setTimeout(() => el.remove(), 350);
  };
  document.getElementById('splash-start').addEventListener('click', enter);
  document.getElementById('splash-login').addEventListener('click', enter);
  document.getElementById('splash-signup').addEventListener('click', () => prToast('Bientôt disponible'));
}

function renderAccueil() {
  const { profile, progress } = Progress.load();
  const lvl = Progress.levelForXp(profile.xp);
  const serie = Progress.currentStreak(profile.streak, profile.lastDay, Progress.localISO(new Date()));
  const last = loadLastSong();
  const lastSong = last ? getSong(last.id) : null;   // le chant a pu être supprimé
  const favs = sortedSongs(songs.filter(s => isFav(s.id))).slice(0, 4);
  // Prochaine étape des leçons : le premier module pas encore terminé.
  const nextMod = Lecons.MODULES.find(m => (progress.modules[m.id] || 0) < (progress.totals[m.id] || 0)) || null;
  const nbChants = songs.length;
  document.getElementById('view-accueil').innerHTML = `
    <div class="profile-strip">
      <span class="profile-avatar" aria-hidden="true">${esc(profile.avatar)}</span>
      <span class="profile-name">${esc(profile.prenom)}</span>
      <span class="badge profile-level">Niveau ${esc(lvl.level)}</span>
    </div>
    <div class="page-head">
      <h1>Accueil</h1>
      <p class="subtitle">Bon retour ! Reprenez là où vous vous étiez arrêté.</p>
    </div>
    <ul class="home-stats">
      <li class="home-stat"><span class="pg-tile-icon pg-tone-orange" aria-hidden="true">${PG_TILE_ICONS.flame}</span>
        <span class="home-stat-main"><strong>${esc(serie)} ${serie > 1 ? 'jours' : 'jour'}</strong><small>Série en cours</small></span></li>
      <li class="home-stat"><span class="pg-tile-icon pg-tone-gold" aria-hidden="true">${PG_TILE_ICONS.star}</span>
        <span class="home-stat-main"><strong>${esc(lvl.intoLevel)} / ${esc(lvl.needed)} XP</strong><small>Vers le niveau ${esc(lvl.level + 1)}</small></span></li>
      <li class="home-stat"><span class="pg-tile-icon pg-tone-blue" aria-hidden="true">${PG_TILE_ICONS.note}</span>
        <span class="home-stat-main"><strong>${esc(nbChants)} ${nbChants > 1 ? 'chants' : 'chant'}</strong><small>Dans le recueil</small></span></li>
    </ul>
    ${lastSong ? `
    <div class="home-section">
      <h2>Reprendre</h2>
      <button id="ac-resume" class="home-card home-card-resume">
        <span class="home-card-title">▶ ${esc(lastSong.titre)}</span>
        <span class="home-card-note">Reprendre le dernier chant ouvert</span>
      </button>
    </div>` : ''}
    ${favs.length ? `
    <div class="home-section">
      <h2>Favoris</h2>
      <div class="home-grid" id="ac-favs">
        ${favs.map(s => `<button class="home-card home-card-fav" data-id="${esc(s.id)}">
          <span class="home-card-title"><span class="home-star" aria-hidden="true">★</span> ${esc(s.titre)}</span>
          <span class="home-card-note">Tonalité ${esc(keyLabel(s.tonaliteAffichage))}</span>
        </button>`).join('')}
      </div>
    </div>` : ''}
    <div class="home-section">
      <h2>Continuer d'apprendre</h2>
      <button id="ac-lecon" class="home-card">
        ${nextMod
          ? `<span class="home-card-title">${esc(nextMod.titre)}</span>
             <span class="home-card-note">${esc(progress.modules[nextMod.id] || 0)} sur ${esc(progress.totals[nextMod.id] || 0)} · ${esc(nextMod.description)}</span>`
          : `<span class="home-card-title">Toutes les leçons sont terminées</span>
             <span class="home-card-note">Bravo ! Rejouez la pratique guidée pour entretenir vos réflexes.</span>`}
      </button>
    </div>
    <div class="home-section">
      <h2>Raccourcis</h2>
      <div class="home-grid">
        <button id="ac-pratique" class="home-card">
          <span class="home-card-title">🎹 Pratique</span>
          <span class="home-card-note">Progressions d'accords au métronome</span>
        </button>
        <button id="ac-dict" class="home-card">
          <span class="home-card-title">📖 Dictionnaire d'accords</span>
          <span class="home-card-note">Voir comment jouer chaque accord</span>
        </button>
      </div>
    </div>`;
  if (lastSong) {
    document.getElementById('ac-resume').addEventListener('click', () => openSong(lastSong.id));
  }
  const favBox = document.getElementById('ac-favs');
  if (favBox) {
    favBox.addEventListener('click', e => {
      const b = e.target.closest('[data-id]');
      if (b && getSong(b.dataset.id)) openSong(b.dataset.id);
    });
  }
  document.getElementById('ac-lecon').addEventListener('click', () => openLecon(nextMod ? nextMod.id : 'pratique'));
  document.getElementById('ac-pratique').addEventListener('click', () => { renderPratique(); showView('view-pratique'); });
  document.getElementById('ac-dict').addEventListener('click', () => { dictFrom = 'accueil'; renderChordsPage(); showView('view-chords'); });
}

/* ---------- Liste des chants ---------- */
// Recherche : sans accents ni majuscules, dans le titre, l'auteur, la
// référence, la catégorie, les tags ET les paroles. Le texte de recherche
// d'un chant est calculé une fois, puis oublié dès que le chant est modifié.
const searchCache = new WeakMap();
function songHaystack(s) {
  let hay = searchCache.get(s);
  if (hay === undefined) {
    hay = Chords.normalizeText([s.titre, s.auteur, s.reference, s.categorie,
      (s.tags || []).join(' '), Chords.plainLyrics(s.corps)].join('\n'));
    searchCache.set(s, hay);
  }
  return hay;
}
function isFav(id) { return settings.favoris.includes(id); }
function toggleFav(id) {
  const i = settings.favoris.indexOf(id);
  if (i === -1) settings.favoris.push(id); else settings.favoris.splice(i, 1);
  saveSettings();
  return i === -1;
}
function sortedSongs(list) {
  return list.slice().sort((a, b) => (a.titre || '').localeCompare(b.titre || '', 'fr', { sensitivity: 'base' }));
}
function filteredSongs() {
  const words = Chords.normalizeText(searchQuery).split(/\s+/).filter(Boolean);
  return sortedSongs(songs.filter(s => {
    if (listFilter === 'favoris' && !isFav(s.id)) return false;
    if (listFilter.startsWith('cat:') && s.categorie !== listFilter.slice(4)) return false;
    return words.every(w => songHaystack(s).includes(w));
  }));
}

function cardHTML(s) {
  const fav = isFav(s.id);
  return `
    <article class="card" data-id="${esc(s.id)}">
      <div class="card-head">
        <h3 class="card-title" data-action="open">${esc(s.titre)}</h3>
        <span class="card-head-side">
          <span class="badge">${keyLabel(s.tonaliteOrigine)}</span>
          <button type="button" class="star-btn${fav ? ' is-on' : ''}" data-action="fav" aria-pressed="${fav}"
            aria-label="${fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}">${fav ? '★' : '☆'}</button>
        </span>
      </div>
      ${s.auteur ? `<p class="card-author">${esc(s.auteur)}</p>` : ''}
      <div class="card-meta">
        ${s.bpm ? `<span class="meta">🕐 ${esc(s.bpm)} BPM</span>` : ''}
        ${s.categorie ? `<span class="chip chip-cat">${esc(s.categorie)}</span>` : ''}
        ${(s.tags || []).map(t => `<button type="button" class="chip chip-btn" data-action="tag" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}
      </div>
      <div class="card-actions">
        <button class="btn btn-small" data-action="open">Ouvrir</button>
        <button class="btn btn-small" data-action="edit">Modifier</button>
        <button class="btn btn-small btn-danger" data-action="delete">Supprimer</button>
      </div>
    </article>`;
}

function refreshCards() {
  const list = filteredSongs();
  listOrder = list.map(s => s.id);
  let emptyMsg;
  if (songs.length === 0) {
    emptyMsg = '<p class="empty">Aucun chant. Cliquez sur « + Nouveau morceau » pour commencer, ou importez un recueil.</p>';
  } else if (listFilter === 'favoris' && !searchQuery.trim()) {
    emptyMsg = '<p class="empty">Aucun favori pour l\'instant. Touchez ☆ sur un chant pour le retrouver ici.</p>';
  } else {
    emptyMsg = `<p class="empty">Aucun résultat${searchQuery.trim() ? ` pour « ${esc(searchQuery)} »` : ''}.</p>`;
  }
  document.querySelector('#view-list .cards').innerHTML = list.map(cardHTML).join('') || emptyMsg;
  const count = document.getElementById('list-count');
  if (count) {
    const n = list.length, mot = n > 1 ? 'chants' : 'chant';
    count.textContent = n === songs.length ? `${n} ${mot}` : `${n} ${mot} sur ${songs.length}`;
  }
}

function renderList() {
  const cats = Array.from(new Set(songs.map(s => s.categorie).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, 'fr'));
  if (listFilter.startsWith('cat:') && !cats.includes(listFilter.slice(4))) listFilter = 'tous';
  const chip = (value, label) =>
    `<button type="button" class="chip chip-btn filter-chip${listFilter === value ? ' is-on' : ''}" data-filter="${esc(value)}" aria-pressed="${listFilter === value}">${esc(label)}</button>`;
  document.getElementById('view-list').innerHTML = `
    <div class="page-head">
      <h1>Mes Partitions</h1>
      <p class="subtitle">Gérez vos morceaux et accords de piano</p>
    </div>
    <div class="toolbar">
      <input id="search" type="search" placeholder="Rechercher un titre, un auteur, des paroles…" value="${esc(searchQuery)}" aria-label="Rechercher un chant">
      <button id="btn-new" class="btn btn-primary">+ Nouveau morceau</button>
    </div>
    <div class="filter-row" id="list-filters">
      ${chip('tous', 'Tous')}${chip('favoris', '★ Favoris')}${cats.length > 1 ? cats.map(c => chip('cat:' + c, c)).join('') : ''}
      <span class="meta list-count" id="list-count"></span>
    </div>
    <div class="cards"></div>
    <div class="io-bar">
      <button id="btn-export" class="btn">⬇ Exporter le recueil</button>
      <button id="btn-import" class="btn">⬆ Importer</button>
      <input id="import-file" type="file" accept=".json,application/json" hidden>
    </div>`;
  refreshCards();
  const searchEl = document.getElementById('search');
  searchEl.addEventListener('input', e => {
    searchQuery = e.target.value;
    refreshCards();
  });
  document.getElementById('list-filters').addEventListener('click', e => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    listFilter = b.dataset.filter;
    document.querySelectorAll('#list-filters .filter-chip').forEach(c => {
      const on = c === b;
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-pressed', String(on));
    });
    refreshCards();
  });
  document.getElementById('btn-new').addEventListener('click', () => {
    editingId = null;
    renderEditor();
    showView('view-editor');
  });
  document.querySelector('#view-list .cards').addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const card = btn.closest('.card');
    const id = card.dataset.id;
    const song = getSong(id);
    if (!song) return;
    if (btn.dataset.action === 'open') {
      openSong(id);
    } else if (btn.dataset.action === 'edit') {
      editingId = id;
      renderEditor();
      showView('view-editor');
    } else if (btn.dataset.action === 'fav') {
      const on = toggleFav(id);
      if (listFilter === 'favoris') { refreshCards(); return; }   // le chant sort de la liste
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? 'Retirer des favoris' : 'Ajouter aux favoris');
      btn.textContent = on ? '★' : '☆';
    } else if (btn.dataset.action === 'tag') {
      searchQuery = btn.dataset.tag || '';
      searchEl.value = searchQuery;
      refreshCards();
      window.scrollTo(0, 0);
    } else if (btn.dataset.action === 'delete') {
      if (confirm(`Supprimer « ${song.titre} » ?`)) {
        songs = songs.filter(s => s.id !== id);
        saveSongs();
        if (isFav(id)) toggleFav(id);
        renderList();
      }
    }
  });
  document.getElementById('btn-export').addEventListener('click', exportSongs);
  document.getElementById('btn-import').addEventListener('click', () =>
    document.getElementById('import-file').click());
  document.getElementById('import-file').addEventListener('change', e => {
    if (e.target.files[0]) importSongs(e.target.files[0]);
    e.target.value = '';
  });
}
function renderEditor() {
  const s = editingId ? getSong(editingId) : null;
  const t = s || { titre: '', auteur: '', reference: '', categorie: '', bpm: null, tags: [], tonaliteOrigine: 0, corps: '' };
  edDirty = false;
  const options = Chords.KEYS.map(k =>
    `<option value="${k.pc}"${k.pc === t.tonaliteOrigine ? ' selected' : ''}>${k.label}</option>`).join('');
  document.getElementById('view-editor').innerHTML = `
    <button class="btn btn-link" id="ed-back">← Retour</button>
    <h1>${s ? 'Modifier le chant' : 'Nouveau chant'}</h1>
    <form id="ed-form" class="editor-form">
      <div class="form-grid">
        <label>Titre * <input id="ed-titre" required value="${esc(t.titre)}"></label>
        <label>Auteur <input id="ed-auteur" value="${esc(t.auteur)}"></label>
        <label>Référence <input id="ed-reference" value="${esc(t.reference)}" placeholder="JEM 841"></label>
        <label>Catégorie <input id="ed-categorie" value="${esc(t.categorie)}" placeholder="Hymnes &amp; Louanges"></label>
        <label>BPM <input id="ed-bpm" type="number" min="20" max="300" value="${t.bpm ?? ''}"></label>
        <label>Tags (séparés par des virgules) <input id="ed-tags" value="${esc((t.tags || []).join(', '))}" placeholder="classique, français"></label>
        <label>Tonalité d'origine <select id="ed-tonalite">${options}</select></label>
      </div>
      <details class="paste-grid">
        <summary>📋 Coller une grille (accords au-dessus des paroles)</summary>
        <textarea id="ed-grille" rows="6" placeholder="Sol        Do&#10;À genoux, devant toi,"></textarea>
        <button type="button" id="ed-convert" class="btn">Convertir et insérer</button>
      </details>
      <label>Corps du chant — accords entre crochets : [Sol]À genoux [Do]devant toi — refrain entre {refrain} et {fin}
        <textarea id="ed-corps" rows="14">${esc(t.corps)}</textarea>
      </label>
      <div class="ed-tools">
        <button type="button" id="ed-refrain" class="btn btn-small">＋ Refrain</button>
        <span class="meta">Sélectionnez les lignes du refrain, puis touchez « ＋ Refrain ».</span>
      </div>
      <h3>Aperçu</h3>
      <div id="ed-preview" class="song-body preview"></div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">Enregistrer</button>
        <button type="button" id="ed-cancel" class="btn">Annuler</button>
      </div>
    </form>`;

  const corpsEl = document.getElementById('ed-corps');
  const refresh = () => {
    const keyPc = Number(document.getElementById('ed-tonalite').value);
    document.getElementById('ed-preview').innerHTML =
      renderBody(corpsEl.value, 0, Chords.keyUsesFlats(keyPc), true);
  };
  refresh();
  corpsEl.addEventListener('input', refresh);
  document.getElementById('ed-tonalite').addEventListener('change', refresh);

  document.getElementById('ed-convert').addEventListener('click', () => {
    const grid = document.getElementById('ed-grille').value;
    if (!grid.trim()) return;
    const converted = Chords.gridToBrackets(grid);
    const pos = corpsEl.selectionStart ?? corpsEl.value.length;
    corpsEl.value = corpsEl.value.slice(0, pos) + converted + corpsEl.value.slice(pos);
    document.getElementById('ed-grille').value = '';
    edDirty = true;
    refresh();
  });

  // « ＋ Refrain » : entoure les lignes sélectionnées de {refrain} … {fin}
  // (ou pose un refrain vide à l'endroit du curseur).
  document.getElementById('ed-refrain').addEventListener('click', () => {
    const v = corpsEl.value;
    const a = corpsEl.selectionStart ?? v.length, b = corpsEl.selectionEnd ?? a;
    const start = v.lastIndexOf('\n', a - 1) + 1;
    let end = v.indexOf('\n', b > a ? b - 1 : b);
    if (end === -1) end = v.length;
    const inner = v.slice(start, end);
    corpsEl.value = v.slice(0, start) + '{refrain}\n' + inner + '\n{fin}' + v.slice(end);
    const caret = start + '{refrain}\n'.length + (a === b ? 0 : inner.length);
    corpsEl.focus();
    corpsEl.setSelectionRange(caret, caret);
    edDirty = true;
    refresh();
  });

  // Toute saisie rend l'éditeur « modifié » : on demande avant de le quitter.
  const form = document.getElementById('ed-form');
  form.addEventListener('input', () => { edDirty = true; });
  form.addEventListener('change', () => { edDirty = true; });

  // Annuler / Retour : vers le chant qu'on modifiait, sinon vers la liste.
  const leave = () => {
    if (!confirmLeaveEditor()) return;
    if (s && getSong(s.id)) openSong(s.id); else backToList();
  };
  document.getElementById('ed-cancel').addEventListener('click', leave);
  document.getElementById('ed-back').addEventListener('click', leave);

  document.getElementById('ed-form').addEventListener('submit', e => {
    e.preventDefault();
    const titre = document.getElementById('ed-titre').value.trim();
    if (!titre) return;
    const bpmRaw = document.getElementById('ed-bpm').value;
    const data = {
      titre,
      auteur: document.getElementById('ed-auteur').value.trim(),
      reference: document.getElementById('ed-reference').value.trim(),
      categorie: document.getElementById('ed-categorie').value.trim(),
      bpm: bpmRaw ? Number(bpmRaw) : null,
      tags: document.getElementById('ed-tags').value.split(',').map(t => t.trim()).filter(Boolean),
      tonaliteOrigine: Number(document.getElementById('ed-tonalite').value),
      corps: corpsEl.value,
    };
    if (editingId) {
      const song = getSong(editingId);
      const keyChanged = song.tonaliteOrigine !== data.tonaliteOrigine;
      Object.assign(song, data);
      searchCache.delete(song);                 // le texte de recherche a changé
      if (keyChanged) song.tonaliteAffichage = data.tonaliteOrigine;
      currentSongId = song.id;
    } else {
      const song = { id: uid(), ...data, tonaliteAffichage: data.tonaliteOrigine };
      songs.push(song);
      currentSongId = song.id;
      Progress.addXp(Progress.XP_EVENTS.songAdded);   // +10 XP par nouveau chant
    }
    saveSongs();
    edDirty = false;
    renderSong();
    showView('view-song');
  });
}
/* ---------- Diagrammes d'accords ---------- */
function diagramsHTML(chord, delta, useFlats) {
  const name = Chords.renderChord(chord, delta, useFlats);
  const positions = Chords.chordPositions(chord, delta);
  if (!positions) return `<h2 class="diag-name">${esc(name)}</h2><p class="empty">Diagramme non disponible pour cet accord.</p>`;
  // Rappel de la règle des renversements : ce qui les définit, c'est la note À LA BASSE.
  // Le nom vient de l'intervalle réel (sus4 : quarte, sixte : sixte…).
  const hint = (i) => {
    const deg = Chords.bassDegreeName(chord.suffix, i);
    return deg ? deg + ' à la basse' : '';
  };
  return `<h2 class="diag-name">${esc(name)}</h2>` + positions.map((p, i) => {
    // Les notes voyagent en JSON dans l'attribut : la délégation de clic les
    // relit sans dépendre de l'ordre de rendu des positions.
    const notes = esc(JSON.stringify(p.notes));
    return `
    <div class="position">
      <h4>${esc(p.label)}${hint(i) ? ` <span class="pos-hint">· ${esc(hint(i))}</span>` : ''}</h4>
      <div class="position-body">${Keyboard.render(p.notes, p.fingering, useFlats, Chords.noteName)}${Keyboard.hand(p.fingering)}</div>
      <div class="position-foot">
        <p class="notes-caption">${p.notes.map(n => Chords.noteName(n, useFlats)).join(' - ')}</p>
        <span class="position-play">
          <button class="btn btn-small play-chord" data-notes="${notes}" data-mode="bloc" title="Jouer l'accord">▶ Écouter</button>
          <button class="btn btn-small play-chord" data-notes="${notes}" data-mode="arpege" title="Jouer note à note">♪ Arpège</button>
        </span>
      </div>
    </div>`;
  }).join('');
}

/* ---------- Écoute des diagrammes ---------- */
// Délégation posée UNE FOIS sur les sections persistantes (#view-song,
// #view-chords) : les panneaux de diagrammes sont réécrits à chaque rendu,
// l'écouteur, lui, survit.
//   · « ▶ Écouter » / « ♪ Arpège » → accord entier (+5 XP par écoute) ;
//   · clic sur une touche [data-note] → la note seule, comme un pianiste qui
//     essaie le clavier (sans XP : ce n'est pas une écoute d'accord).
function playChordFromButton(btn) {
  let notes = null;
  try { notes = JSON.parse(btn.dataset.notes); } catch (e) { return; }
  if (!Array.isArray(notes) || !notes.length) return;
  PianoAudio.playChord(notes, { mode: btn.dataset.mode === 'arpege' ? 'arpege' : 'bloc' });
  Progress.addXp(Progress.XP_EVENTS.chordListened);
}

function bindAudioDelegation(root) {
  if (!root || root.dataset.audioBound === '1') return;
  root.dataset.audioBound = '1';
  root.addEventListener('click', e => {
    if (typeof PianoAudio === 'undefined') return;   // audio.js absent : rien ne casse
    const btn = e.target.closest('.play-chord');
    if (btn) { playChordFromButton(btn); return; }
    const key = e.target.closest('[data-note]');
    if (!key) return;
    const note = Number(key.getAttribute('data-note'));
    if (Number.isFinite(note)) PianoAudio.playNote(note);
  });
}

/* ---------- Défilement automatique d'un chant ---------- */
// Le texte monte tout seul à vitesse réglable : le pianiste garde les mains
// sur le clavier. Une seule lecture à la fois (`scrollRun`), arrêtée en bas
// de page, au changement d'écran (showView) et à chaque nouveau rendu.
let scrollRun = null;            // { raf, last, acc }
function scrollSync() {
  const on = !!scrollRun;
  const bar = document.getElementById('sv-scrollbar');
  if (bar) bar.classList.toggle('hidden', !on);
  const btn = document.getElementById('sv-scroll');
  if (btn) { btn.classList.toggle('is-on', on); btn.setAttribute('aria-pressed', String(on)); }
  const sp = document.getElementById('sv-speed');
  if (sp) sp.textContent = 'Vitesse ' + (settings.scrollSpeed + 1);
}
function scrollStart() {
  if (scrollRun) return;
  const doc = document.documentElement;
  if (window.innerHeight + window.scrollY >= doc.scrollHeight - 1) {
    prToast('Vous êtes déjà en bas du chant');
    return;
  }
  const run = { raf: 0, last: 0, acc: 0 };
  const step = (t) => {
    if (scrollRun !== run) return;
    // dt borné : un onglet resté en arrière-plan ne provoque pas de saut
    if (run.last) run.acc += Math.min(0.1, (t - run.last) / 1000) * SCROLL_SPEEDS[settings.scrollSpeed];
    run.last = t;
    const whole = Math.floor(run.acc);
    if (whole >= 1) { window.scrollBy(0, whole); run.acc -= whole; }
    if (window.innerHeight + window.scrollY >= doc.scrollHeight - 1) { scrollStop(); return; }
    run.raf = requestAnimationFrame(step);
  };
  scrollRun = run;
  run.raf = requestAnimationFrame(step);
  scrollSync();
}
function scrollStop() {
  const run = scrollRun;
  scrollRun = null;
  if (run) cancelAnimationFrame(run.raf);
  scrollSync();
}
function scrollSetSpeed(i) {
  settings.scrollSpeed = Math.min(SCROLL_SPEEDS.length - 1, Math.max(0, i));
  saveSettings();
  scrollSync();
}

// Icônes en traits de la barre d'outils d'un chant (24×24, currentColor).
const SV_IC = {
  scroll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 4v15"/><path d="M6.5 13.5 12 19l5.5-5.5"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 15V4"/><path d="M7.5 8.5 12 4l4.5 4.5"/><path d="M5 13v5.5h14V13"/></svg>',
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
};

function renderSong() {
  const s = getSong(currentSongId);
  if (!s) { renderList(); showView('view-list'); return; }
  saveLastSong(s);
  scrollStop();                 // le rendu remplace la barre de défilement
  const delta = Chords.mod12(s.tonaliteAffichage - s.tonaliteOrigine);
  const signed = delta > 6 ? delta - 12 : delta;
  const useFlats = Chords.keyUsesFlats(s.tonaliteAffichage);
  const options = Chords.KEYS.map(k =>
    `<option value="${k.pc}"${k.pc === s.tonaliteAffichage ? ' selected' : ''}>${k.label}${k.pc === s.tonaliteOrigine ? ' (originale)' : ''}</option>`).join('');
  // Accords du chant tels qu'ils sont AFFICHÉS (delta et bémols courants) :
  // le bouton n'apparaît que s'il y a de quoi pratiquer.
  const practiceItems = Pratique.songProgression(s.corps, delta, useFlats);
  const fav = isFav(s.id);
  // Chant précédent / suivant : dans la liste telle qu'elle était affichée
  // (recherche, favoris…), sinon dans l'ordre alphabétique du recueil.
  const order = listOrder.includes(s.id) ? listOrder : sortedSongs(songs).map(x => x.id);
  const at = order.indexOf(s.id);
  const prev = at > 0 ? getSong(order[at - 1]) : null;
  const next = at >= 0 && at < order.length - 1 ? getSong(order[at + 1]) : null;
  document.getElementById('view-song').innerHTML = `
    <button class="btn btn-link" id="btn-back">← Retour</button>
    <div class="song-head">
      <h1>${esc(s.titre)}</h1>
      <p class="card-author">${esc(s.auteur || '')}${s.reference ? ' · ' + esc(s.reference) : ''}</p>
      <div class="card-meta">
        ${s.categorie ? `<span class="chip chip-cat">${esc(s.categorie)}</span>` : ''}
        ${s.bpm ? `<span class="meta">🕐 ${esc(s.bpm)} BPM</span>` : ''}
        <button id="btn-song-edit" class="btn btn-small">Modifier</button>
      </div>
    </div>
    <div class="toolbar song-toolbar">
      <label>Tonalité <select id="sv-key">${options}</select></label>
      <span class="transpose">
        <button id="sv-down" class="btn btn-small" title="Un demi-ton plus bas" aria-label="Un demi-ton plus bas">▼</button>
        <span class="delta">${signed > 0 ? '+' + signed : signed}</span>
        <button id="sv-up" class="btn btn-small" title="Un demi-ton plus haut" aria-label="Un demi-ton plus haut">▲</button>
      </span>
      <span class="fontsize">
        <button id="sv-smaller" class="btn btn-small" aria-label="Texte plus petit">A−</button>
        <button id="sv-bigger" class="btn btn-small" aria-label="Texte plus grand">A+</button>
      </span>
    </div>
    <div class="song-tools">
      <button type="button" id="sv-fav" class="btn btn-small tool-btn${fav ? ' is-on' : ''}" aria-pressed="${fav}"><span class="tool-star" aria-hidden="true">${fav ? '★' : '☆'}</span> Favori</button>
      <button type="button" id="sv-scroll" class="btn btn-small tool-btn" aria-pressed="false">${SV_IC.scroll} Défilement</button>
      <button type="button" id="sv-share" class="btn btn-small tool-btn">${SV_IC.share} Partager</button>
      <button type="button" id="sv-print" class="btn btn-small tool-btn">${SV_IC.print} Imprimer</button>
    </div>
    ${practiceItems.length ? `<div class="song-actions">
      <button id="sv-practice" class="btn btn-primary">🎹 Pratiquer ces accords</button>
      <span class="meta">${esc(practiceItems.map(it => it.label).join(' · '))}</span>
    </div>` : ''}
    <div id="sv-body" class="song-body" style="font-size:${fontScale}em">${renderBody(s.corps, delta, useFlats, false)}</div>
    ${prev || next ? `<div class="song-nav">
      ${prev ? `<button type="button" id="sv-prev" class="btn song-nav-btn"><span class="song-nav-dir">‹ Précédent</span><span class="song-nav-title">${esc(prev.titre)}</span></button>` : '<span></span>'}
      ${next ? `<button type="button" id="sv-next" class="btn song-nav-btn song-nav-next"><span class="song-nav-dir">Suivant ›</span><span class="song-nav-title">${esc(next.titre)}</span></button>` : '<span></span>'}
    </div>` : ''}
    <div id="sv-panel" class="diagram-panel sheet hidden" role="dialog" aria-label="Diagramme de l'accord"></div>
    <div id="sv-scrollbar" class="scrollbar hidden" role="group" aria-label="Défilement automatique">
      <button type="button" id="sv-slower" class="pr-mini" aria-label="Défiler moins vite">−</button>
      <span id="sv-speed" class="scrollbar-speed">Vitesse ${settings.scrollSpeed + 1}</span>
      <button type="button" id="sv-faster" class="pr-mini" aria-label="Défiler plus vite">+</button>
      <button type="button" id="sv-scroll-stop" class="pr-mini scrollbar-stop" aria-label="Arrêter le défilement">${SV_IC.pause}</button>
    </div>`;

  const setKey = (pc) => {
    s.tonaliteAffichage = Chords.mod12(pc);
    saveSongs();
    renderSong();
  };
  const setFont = (v) => {
    fontScale = Math.min(1.8, Math.max(0.7, Math.round(v * 10) / 10));
    settings.fontScale = fontScale;          // retenu d'une fois sur l'autre
    saveSettings();
    document.getElementById('sv-body').style.fontSize = fontScale + 'em';
  };
  document.getElementById('sv-key').addEventListener('change', e => setKey(Number(e.target.value)));
  document.getElementById('sv-down').addEventListener('click', () => setKey(s.tonaliteAffichage - 1));
  document.getElementById('sv-up').addEventListener('click', () => setKey(s.tonaliteAffichage + 1));
  document.getElementById('sv-smaller').addEventListener('click', () => setFont(fontScale - 0.1));
  document.getElementById('sv-bigger').addEventListener('click', () => setFont(fontScale + 0.1));
  document.getElementById('sv-fav').addEventListener('click', e => {
    const on = toggleFav(s.id);
    const b = e.currentTarget;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
    b.querySelector('.tool-star').textContent = on ? '★' : '☆';
    prToast(on ? '★ Ajouté aux favoris' : 'Retiré des favoris');
  });
  document.getElementById('sv-scroll').addEventListener('click', () => { if (scrollRun) scrollStop(); else scrollStart(); });
  document.getElementById('sv-scroll-stop').addEventListener('click', scrollStop);
  document.getElementById('sv-slower').addEventListener('click', () => scrollSetSpeed(settings.scrollSpeed - 1));
  document.getElementById('sv-faster').addEventListener('click', () => scrollSetSpeed(settings.scrollSpeed + 1));
  document.getElementById('sv-share').addEventListener('click', () => shareSong(s));
  document.getElementById('sv-print').addEventListener('click', () => window.print());
  if (practiceItems.length) {
    document.getElementById('sv-practice').addEventListener('click', () =>
      openPratiqueForSong(s, practiceItems, useFlats));
  }
  const goSong = (song) => { openSong(song.id); window.scrollTo(0, 0); };
  if (prev) document.getElementById('sv-prev').addEventListener('click', () => goSong(prev));
  if (next) document.getElementById('sv-next').addEventListener('click', () => goSong(next));
  document.getElementById('btn-back').addEventListener('click', backToList);
  document.getElementById('btn-song-edit').addEventListener('click', () => {
    editingId = s.id;
    renderEditor();
    showView('view-editor');
  });
  // Clic sur un accord : son diagramme s'ouvre dans un volet en bas d'écran,
  // sans quitter l'endroit du chant où l'on se trouve.
  const panel = document.getElementById('sv-panel');
  const closePanel = () => panel.classList.add('hidden');
  document.getElementById('sv-body').addEventListener('click', e => {
    const el = e.target.closest('.chord[data-chord]');
    if (!el) return;
    const chord = Chords.parseChord(el.dataset.chord);
    if (!chord) return;
    panel.innerHTML = `
      <div class="diag-head"><span class="meta">Touchez une touche pour l'entendre</span><button id="sv-panel-close" class="btn btn-small">✕ Fermer</button></div>
      ${diagramsHTML(chord, delta, useFlats)}`;
    panel.classList.remove('hidden');
    panel.scrollTop = 0;
    document.getElementById('sv-panel-close').addEventListener('click', closePanel);
  });
}
// Échap ferme le volet de diagramme d'un chant.
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const panel = document.getElementById('sv-panel');
  if (panel) panel.classList.add('hidden');
});

const DICT_SUFFIXES = [
  ['', 'Majeur'], ['m', 'Mineur'], ['7', '7'], ['m7', 'm7'], ['maj7', 'maj7'],
  ['sus4', 'sus4'], ['sus2', 'sus2'], ['7sus4', '7sus4'], ['dim', 'dim'],
  ['dim7', 'dim7'], ['aug', 'aug'], ['6', '6'], ['m6', 'm6'],
  ['add9', 'add9'], ['9', '9'], ['m9', 'm9'],
];

function renderChordsPage() {
  const rootBtns = Chords.KEYS.map(k =>
    `<button class="btn btn-small root-btn${k.pc === dictRoot ? ' active' : ''}" data-root="${k.pc}">${k.label}</button>`).join('');
  const sufBtns = DICT_SUFFIXES.map(([suf, label]) =>
    `<button class="btn btn-small suf-btn${suf === dictSuffix ? ' active' : ''}" data-suffix="${suf}">${label}</button>`).join('');
  const useFlats = Chords.keyUsesFlats(dictRoot);
  document.getElementById('view-chords').innerHTML = `
    <button class="btn btn-link" id="ch-back">${dictFrom === 'lecons' ? '← Accords' : '← Accueil'}</button>
    <div class="page-head">
      <h1>Dictionnaire d'accords</h1>
      <p class="subtitle">Choisissez un accord pour voir comment le jouer</p>
    </div>
    <div class="picker">
      <div class="picker-row">${rootBtns}</div>
      <div class="picker-row">${sufBtns}</div>
    </div>
    <div class="diagram-panel">${diagramsHTML({ root: dictRoot, suffix: dictSuffix, bass: null }, 0, useFlats)}</div>`;
  // Retour là d'où l'on vient : le module Accords des Leçons (resté ouvert)
  // ou l'accueil.
  document.getElementById('ch-back').addEventListener('click', () => {
    if (dictFrom === 'lecons') { lgRender(); showView('view-lecons'); }
    else { renderAccueil(); showView('view-accueil'); }
  });
  document.querySelectorAll('#view-chords .root-btn').forEach(b =>
    b.addEventListener('click', () => { dictRoot = Number(b.dataset.root); renderChordsPage(); }));
  document.querySelectorAll('#view-chords .suf-btn').forEach(b =>
    b.addEventListener('click', () => { dictSuffix = b.dataset.suffix; renderChordsPage(); }));
}

/* =========================================================================
   Pratique — une progression d'accords qui tourne au métronome.

   Découpage : pratique.js décide QUOI jouer (données pures, testées),
   PianoAudio JOUE, et cet écran ne fait que refléter l'état `pr`.

   Une seule règle à ne jamais perdre de vue : `prRun` est l'UNIQUE référence
   de la lecture en cours, et tout chemin de sortie (bouton stop, re-render,
   changement de vue) passe par prStop(). Aucun métronome, aucun timer et
   aucune session d'XP ne peuvent donc survivre à la disparition de l'écran.
   ========================================================================= */
const PR_BEATS_CHOICES = [2, 3, 4, 6];     // temps par mesure proposés (un accord par mesure)
const PR_BPM_MIN = 40, PR_BPM_MAX = 200, PR_BPM_STEP = 4;
const PR_SESSION_BARS = 4;                 // mesures minimales pour valider une session
const PR_TOAST_MS = 2600;

// État de l'écran. Les réglages (progression, tonalité, tempo, mesure, options)
// sont retenus d'une fois sur l'autre dans les réglages de l'appareil.
const pr = {
  presetId: 'pop',
  keyPc: 0,
  bpm: 80,
  beats: 4,         // temps par mesure
  mainGauche: false,
  arpege: false,
  clic: true,       // clic du métronome audible
  decompte: false,  // une mesure de décompte avant le premier accord
  options: false,   // panneau d'options (⋮) ouvert
  chant: null,      // progression venue d'un chant : { titre, items, keyPc, useFlats }
  index: 0,         // accord courant dans la progression
};
const prClampBpm = (n) => Math.min(PR_BPM_MAX, Math.max(PR_BPM_MIN, Math.round(n / PR_BPM_STEP) * PR_BPM_STEP));
(function prRestore() {
  const o = settings.pr || {};
  if (typeof o.presetId === 'string' && Pratique.presetById(o.presetId)) pr.presetId = o.presetId;
  if (Number.isInteger(o.keyPc)) pr.keyPc = Chords.mod12(o.keyPc);
  if (Number.isFinite(o.bpm)) pr.bpm = prClampBpm(o.bpm);
  if (PR_BEATS_CHOICES.includes(o.beats)) pr.beats = o.beats;
  for (const k of ['mainGauche', 'arpege', 'clic', 'decompte']) {
    if (typeof o[k] === 'boolean') pr[k] = o[k];
  }
})();
function prPersist() {
  settings.pr = {
    // « accords d'un chant » n'est pas une présélection : on garde la dernière vraie
    presetId: pr.presetId === 'chant' ? ((settings.pr && settings.pr.presetId) || 'pop') : pr.presetId,
    keyPc: pr.keyPc, bpm: pr.bpm, beats: pr.beats,
    mainGauche: pr.mainGauche, arpege: pr.arpege, clic: pr.clic, decompte: pr.decompte,
  };
  saveSettings();
}
let prRun = null;          // lecture en cours : { metro, bars, startedMs, countIn }
let prToastTimer = null;   // un seul timer de toast, toujours remplacé

function prItems() {
  if (pr.presetId === 'chant') return (pr.chant && pr.chant.items) || [];
  const items = Pratique.buildProgression(pr.presetId, pr.keyPc);
  return items.length ? items : Pratique.buildProgression(Pratique.PRESETS[0], pr.keyPc);
}
function prKeyPc() {
  return pr.presetId === 'chant' && pr.chant ? pr.chant.keyPc : pr.keyPc;
}
function prUseFlats() {
  return pr.presetId === 'chant' && pr.chant ? !!pr.chant.useFlats : Chords.keyUsesFlats(pr.keyPc);
}
function prNoteNames(it) {
  const useFlats = prUseFlats();
  return it.notes.map(n => Chords.noteName(n % 12, useFlats)).join(' – ');
}
// « Notes : Do – Mi – Sol » avec les noms de notes en bleu clair (maquette).
function prNotesHTML(it) {
  if (!it) return '';
  const useFlats = prUseFlats();
  return 'Notes : ' + it.notes
    .map(n => `<span class="pr-notename">${esc(Chords.noteName(n % 12, useFlats))}</span>`)
    .join(' – ');
}
// Version longue de l'accord courant : « Do majeur 7 », « La mineur »…
const PR_SUFFIX_LONG = {
  '': 'majeur', 'm': 'mineur', '7': '7', 'm7': 'mineur 7', 'maj7': 'majeur 7',
  'sus4': 'sus4', 'sus2': 'sus2', '7sus4': '7 sus4', 'dim': 'diminué',
  'dim7': 'diminué 7', 'aug': 'augmenté', '6': '6', 'm6': 'mineur 6',
  'add9': 'add9', '9': '9', 'm9': 'mineur 9',
};
function prLongLabel(it) {
  if (!it || !it.chord) return '';
  const root = Chords.noteName(Chords.mod12(it.chord.root), prUseFlats());
  const suffix = PR_SUFFIX_LONG[it.chord.suffix] ?? it.chord.suffix;
  return (root + ' ' + suffix).trim();
}
// Icônes en traits de l'écran Pratique (24×24, stroke 1.8, currentColor).
const PR_IC = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7"/></svg>',
  speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M13 5.5 8.1 9.5H4.5v5h3.6L13 18.5z"/><path d="M16 9.2a4.2 4.2 0 0 1 0 5.6"/><path d="M18.4 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="5.5" y="5.5" width="2.2" height="13" rx="1.1"/><path d="M18.5 6.4v11.2c0 .9-1 1.4-1.7.9L9 12.9c-.6-.45-.6-1.35 0-1.8l7.8-5.6c.7-.5 1.7 0 1.7.9z"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="16.3" y="5.5" width="2.2" height="13" rx="1.1"/><path d="M5.5 6.4v11.2c0 .9 1 1.4 1.7.9l7.8-5.6c.6-.45.6-1.35 0-1.8L7.2 5.5c-.7-.5-1.7 0-1.7.9z"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9.7 17V6.4l7-1.6V15"/><circle cx="7.6" cy="17.2" r="2.1" fill="currentColor" stroke="none"/><circle cx="14.6" cy="15.1" r="2.1" fill="currentColor" stroke="none"/></svg>',
  hand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 12V5.5a1.25 1.25 0 0 1 2.5 0V11m0-6.5a1.25 1.25 0 0 1 2.5 0V11m0-5.2a1.25 1.25 0 0 1 2.5 0V12m0-3.4a1.25 1.25 0 0 1 2.5 0v6c0 3.6-2.6 6.4-6.4 6.4-2.9 0-4.4-1.4-5.6-3.4l-2.3-4a1.3 1.3 0 0 1 2.2-1.3L8 14.2"/></svg>',
};

/* ---------- Rafraîchissements ciblés (jamais de re-render pendant la lecture) ---------- */
// Tous ces helpers sont sans effet si l'écran n'est pas rendu : un callback
// tardif ne peut ni lever d'exception ni ressusciter du DOM disparu.
function prRefreshCurrent() {
  const nameEl = document.getElementById('pr-name');
  if (!nameEl) return;
  const items = prItems();
  const cur = items[pr.index] || null;
  // textContent pour les libellés (jamais interprétés en HTML) ; la ligne des
  // notes est reconstruite à partir de fragments échappés (prNotesHTML).
  nameEl.textContent = cur ? cur.label : '—';
  const longEl = document.getElementById('pr-long');
  if (longEl) longEl.textContent = prLongLabel(cur);
  const notesEl = document.getElementById('pr-notes');
  if (notesEl) notesEl.innerHTML = prNotesHTML(cur);
  const kbd = document.getElementById('pr-kbd');
  if (kbd) kbd.innerHTML = cur ? Keyboard.render(cur.notes, null, prUseFlats(), Chords.noteName) : '';
  document.querySelectorAll('#pr-chips .pr-chip').forEach((c, i) => {
    const on = i === pr.index;
    c.classList.toggle('is-current', on);
    if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
  });
  // segments : remplis jusqu'à l'accord courant inclus + ligne « n / total »
  document.querySelectorAll('#pr-segs .pr-seg')
    .forEach((s, i) => s.classList.toggle('is-done', i <= pr.index));
  const count = document.getElementById('pr-count');
  if (count) count.textContent = items.length ? (pr.index + 1) + ' / ' + items.length : '0 / 0';
}
// ⏮ / ⏭ : recule ou avance d'un accord (boucle aux extrémités) et le joue.
function prStep(dir) {
  const items = prItems();
  if (!items.length) return;
  pr.index = (pr.index + dir + items.length) % items.length;
  prRefreshCurrent();
  prPlayCurrent(items[pr.index]);
}
function prSetBeat(barBeat) {
  document.querySelectorAll('#pr-beats .pr-beat')
    .forEach((d, i) => d.classList.toggle('is-on', i === barBeat));
}
function prSyncPlay() {
  const b = document.getElementById('pr-play');
  if (!b) return;
  const on = !!prRun;
  b.classList.toggle('is-playing', on);
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', on ? 'Arrêter la lecture' : 'Lancer la lecture');
  const icon = b.querySelector('.pr-play-icon');
  if (icon) icon.textContent = on ? '⏸' : '▶';
}

/* ---------- Son ---------- */
function prPlayCurrent(it) {
  if (typeof PianoAudio === 'undefined' || !it) return;
  const bar = pr.beats * 60 / pr.bpm;                       // durée d'une mesure (s)
  const duration = Math.min(2.6, Math.max(0.4, bar * 0.95));
  PianoAudio.playChord(it.notes, {
    mode: pr.arpege ? 'arpege' : 'bloc',
    duration,
    gap: Math.min(0.06, bar / 8),      // arpège toujours contenu dans la mesure
  });
  // Main gauche : fondamentale + quinte une octave plus bas, en plus de l'accord.
  if (pr.mainGauche) {
    PianoAudio.playChord(PianoAudio.leftHandNotes(it.chord.root),
      { mode: 'bloc', duration, velocity: 0.7 });
  }
}

/* ---------- Lecture ---------- */
// Ligne d'état au-dessus des accords : « Progression en cours » ou le décompte.
function prSetStatus(text) {
  const el = document.getElementById('pr-status');
  if (el) el.textContent = text;
}
function prOnBeat(beatIndex, barBeat) {
  const lead = prRun ? prRun.countIn : 0;        // temps de décompte avant le 1er accord
  if (beatIndex < lead) {
    prSetStatus('Décompte… ' + (lead - beatIndex));
    prSetBeat(barBeat);
    return;
  }
  if (barBeat === 0) {
    if (beatIndex === lead) prSetStatus('Progression en cours');
    const items = prItems();
    if (items.length) {
      pr.index = Math.floor((beatIndex - lead) / pr.beats) % items.length;
      prRefreshCurrent();
      prPlayCurrent(items[pr.index]);
    }
    if (prRun) prRun.bars++;
  }
  prSetBeat(barBeat);
}

function prPlay() {
  if (prRun || typeof PianoAudio === 'undefined') return;
  const items = prItems();
  if (!items.length) return;
  pr.index = 0;
  prRefreshCurrent();
  const countIn = pr.decompte ? pr.beats : 0;     // une mesure entière : les temps forts restent alignés
  const metro = PianoAudio.createMetronome({
    bpm: pr.bpm, beatsPerBar: pr.beats, onBeat: prOnBeat,
    // clic coupé : le décompte, lui, s'entend toujours (sinon il ne sert à rien)
    shouldClick: (i) => pr.clic || i < countIn,
  });
  metro.start();
  if (!metro.running) { metro.stop(); return; }   // sans Web Audio : on reste à l'arrêt
  prRun = { metro, bars: 0, startedMs: Date.now(), countIn };
  prSyncPlay();
}

function prStop() {
  const run = prRun;
  prRun = null;                    // d'abord : plus aucun callback ne compte de mesure
  if (run) {
    try { run.metro.stop(); } catch (e) { /* déjà arrêté */ }
    prFinishSession(run);
  }
  prSyncPlay();
  prSetBeat(-1);                   // aucun point allumé
  prSetStatus('Progression en cours');
}

// Session validée à partir de 4 mesures jouées : +20 XP, série du jour, temps cumulé.
function prFinishSession(run) {
  if (!run || run.bars < PR_SESSION_BARS) return;
  const minutes = Math.max(1, Math.round((Date.now() - run.startedMs) / 60000));
  // date LOCALE : une pratique du soir compte pour le jour où elle a lieu
  const state = Progress.practiceDone(minutes, Progress.localISO(new Date()));
  prToast(`+${Progress.XP_EVENTS.practiceSession} XP · série ${state.profile.streak} j`);
}

// Toast éphémère : UN seul élément réutilisé, UN seul timer (jamais empilés).
function prToast(text) {
  let el = document.getElementById('pr-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'pr-toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.classList.add('show');
  if (prToastTimer !== null) clearTimeout(prToastTimer);
  prToastTimer = setTimeout(() => {
    prToastTimer = null;
    el.classList.remove('show');
  }, PR_TOAST_MS);
}

/* ---------- Réglages ---------- */
function prSetBpm(n) {
  pr.bpm = prClampBpm(n);
  const out = document.getElementById('pr-bpm');
  if (out) out.textContent = String(pr.bpm);
  if (prRun) prRun.metro.setBpm(pr.bpm);      // le tempo change sans couper la lecture
  prPersist();
}
function prToggleOption(field, btn) {
  pr[field] = !pr[field];
  btn.classList.toggle('active', pr[field]);
  btn.setAttribute('aria-pressed', String(pr[field]));
  prPersist();
}

/* ---------- Rendu de l'écran ---------- */
function renderPratique() {
  prStop();                                   // un re-render ne laisse jamais une lecture derrière lui
  const items = prItems();
  if (!(pr.index >= 0 && pr.index < items.length)) pr.index = 0;
  const cur = items[pr.index] || null;
  const useFlats = prUseFlats();
  const isChant = pr.presetId === 'chant' && !!pr.chant;

  const presetOptions = Pratique.PRESETS.map(p =>
    `<option value="${esc(p.id)}"${p.id === pr.presetId ? ' selected' : ''}>${esc(p.nom)}</option>`).join('')
    + (pr.chant
      ? `<option value="chant"${isChant ? ' selected' : ''}>Accords du chant : ${esc(pr.chant.titre)}</option>`
      : '');
  const keyOptions = Chords.KEYS.map(k =>
    `<option value="${k.pc}"${k.pc === prKeyPc() ? ' selected' : ''}>${k.label}</option>`).join('');
  const preset = Pratique.presetById(pr.presetId);
  const desc = isChant
    ? `Les accords de « ${pr.chant.titre} », dans l'ordre d'apparition.`
    : (preset ? preset.description : '');

  document.getElementById('view-pratique').innerHTML = `
    <div class="pr-top">
      <button type="button" id="pr-back" class="pr-iconbtn" aria-label="Retour à l'accueil">${PR_IC.back}</button>
      <h1>Pratique</h1>
      <button type="button" id="pr-menu" class="pr-dots" aria-label="Options de pratique"
        aria-expanded="${pr.options}" aria-controls="pr-options">⋮</button>
    </div>
    <div id="pr-options" class="pr-options${pr.options ? '' : ' hidden'}">
      <div class="pr-opt-row">
        <span class="pr-opt-label">Temps par mesure</span>
        <span class="pr-opt-choices" id="pr-opt-beats">${PR_BEATS_CHOICES.map(n =>
          `<button type="button" class="pr-toggle pr-opt-n${n === pr.beats ? ' active' : ''}" data-beats="${n}" aria-pressed="${n === pr.beats}">${n}</button>`).join('')}</span>
      </div>
      <div class="pr-opt-row">
        <span class="pr-opt-label">Clic du métronome</span>
        <button type="button" id="pr-opt-clic" class="pr-toggle${pr.clic ? ' active' : ''}" aria-pressed="${pr.clic}">${pr.clic ? 'Activé' : 'Coupé'}</button>
      </div>
      <div class="pr-opt-row">
        <span class="pr-opt-label">Décompte d'une mesure avant de démarrer</span>
        <button type="button" id="pr-opt-decompte" class="pr-toggle${pr.decompte ? ' active' : ''}" aria-pressed="${pr.decompte}">${pr.decompte ? 'Activé' : 'Coupé'}</button>
      </div>
    </div>
    <div class="toolbar pr-pickers">
      <label>Progression <select id="pr-preset">${presetOptions}</select></label>
      <label>Tonalité <select id="pr-key"${isChant ? ' disabled title="Tonalité d\'affichage du chant"' : ''}>${keyOptions}</select></label>
    </div>
    <p class="pr-desc">${esc(desc)}</p>
    <div id="pr-segs" class="pr-segs" aria-hidden="true">${items.map((it, i) =>
      `<span class="pr-seg${i <= pr.index ? ' is-done' : ''}"></span>`).join('')}</div>
    <p class="pr-count-line"><span id="pr-status">Progression en cours</span><span id="pr-count">${items.length ? (pr.index + 1) + ' / ' + items.length : '0 / 0'}</span></p>
    <div id="pr-chips" class="pr-chips">${items.map((it, i) =>
      `<button type="button" class="pr-chip${i === pr.index ? ' is-current' : ''}"${i === pr.index ? ' aria-current="true"' : ''} data-i="${i}">${esc(it.label)}</button>`).join('')}</div>
    <div class="pr-stage">
      <div class="pr-nowrow">
        <span id="pr-name" class="pr-name">${esc(cur ? cur.label : '—')}</span>
        <span class="pr-nowside">
          <span id="pr-long" class="pr-long">${esc(prLongLabel(cur))}</span>
          <button type="button" id="pr-listen" class="pr-speaker" aria-label="Réécouter l'accord">${PR_IC.speaker}</button>
        </span>
      </div>
      <p id="pr-notes" class="pr-notes">${prNotesHTML(cur)}</p>
      <div id="pr-kbd" class="pr-kbd">${cur ? Keyboard.render(cur.notes, null, useFlats, Chords.noteName) : ''}</div>
    </div>
    <div class="pr-consigne">
      <div class="pr-consigne-main">
        <p class="pr-consigne-title">Jouez cet accord</p>
        <p class="pr-consigne-note">Jouez-le sur votre piano, puis validez pour passer à l'accord suivant.</p>
      </div>
      <button type="button" id="pr-done" class="pr-check" aria-label="Accord joué : passer au suivant">${PR_IC.check}</button>
    </div>
    <div class="pr-panel">
      <div id="pr-beats" class="pr-beats" aria-hidden="true">${'<span class="pr-beat"></span>'.repeat(pr.beats)}</div>
      <div class="pr-transport">
        <div class="pr-tile pr-bpmtile">
          <button type="button" id="pr-bpm-down" class="pr-mini" aria-label="Ralentir de 4 BPM">−</button>
          <span class="pr-bpm-ic" aria-hidden="true">${PR_IC.note}</span>
          <span class="pr-bpm-read"><strong id="pr-bpm">${esc(pr.bpm)}</strong><small>BPM</small></span>
          <button type="button" id="pr-bpm-up" class="pr-mini" aria-label="Accélérer de 4 BPM">+</button>
        </div>
        <div class="pr-transport-mid">
          <button type="button" id="pr-prev" class="pr-skip" aria-label="Accord précédent">${PR_IC.prev}</button>
          <button type="button" id="pr-play" class="pr-play" aria-pressed="false" aria-label="Lancer la lecture">
            <span class="pr-play-icon" aria-hidden="true">▶</span>
          </button>
          <button type="button" id="pr-next" class="pr-skip" aria-label="Accord suivant">${PR_IC.next}</button>
        </div>
        <button type="button" id="pr-left" class="pr-tile pr-tile-toggle pr-toggle${pr.mainGauche ? ' active' : ''}" aria-pressed="${pr.mainGauche}">${PR_IC.hand}<span>Main gauche</span></button>
      </div>
      <div class="pr-toggles">
        <button type="button" id="pr-arp" class="pr-toggle${pr.arpege ? ' active' : ''}" aria-pressed="${pr.arpege}">♪ Arpège</button>
      </div>
      <p class="pr-hint">Un accord par mesure · les touches du clavier se jouent au doigt.</p>
    </div>`;

  document.getElementById('pr-back').addEventListener('click', () => { renderAccueil(); showView('view-accueil'); });
  document.getElementById('pr-listen').addEventListener('click', () => {
    const it = prItems()[pr.index];
    if (it) prPlayCurrent(it);
  });
  document.getElementById('pr-prev').addEventListener('click', () => prStep(-1));
  document.getElementById('pr-next').addEventListener('click', () => prStep(1));
  document.getElementById('pr-preset').addEventListener('change', e => {
    pr.presetId = e.target.value;
    pr.index = 0;
    prPersist();
    renderPratique();
  });
  document.getElementById('pr-key').addEventListener('change', e => {
    pr.keyPc = Chords.mod12(Number(e.target.value));
    pr.index = 0;
    prPersist();
    renderPratique();
  });
  // ⋮ : options de pratique (mesure, clic, décompte)
  document.getElementById('pr-menu').addEventListener('click', e => {
    pr.options = !pr.options;
    document.getElementById('pr-options').classList.toggle('hidden', !pr.options);
    e.currentTarget.setAttribute('aria-expanded', String(pr.options));
  });
  document.getElementById('pr-opt-beats').addEventListener('click', e => {
    const b = e.target.closest('[data-beats]');
    const n = b ? Number(b.dataset.beats) : NaN;
    if (!PR_BEATS_CHOICES.includes(n) || n === pr.beats) return;
    pr.beats = n;
    prPersist();
    renderPratique();                 // arrête la lecture et redessine les temps
  });
  const onOff = (id, field) => document.getElementById(id).addEventListener('click', e => {
    prToggleOption(field, e.currentTarget);
    e.currentTarget.textContent = pr[field] ? 'Activé' : 'Coupé';
  });
  onOff('pr-opt-clic', 'clic');           // pris en compte tout de suite, même en lecture
  onOff('pr-opt-decompte', 'decompte');   // pris en compte au prochain démarrage
  // ✓ : « j'ai joué cet accord » → accord suivant
  document.getElementById('pr-done').addEventListener('click', () => prStep(1));
  document.getElementById('pr-chips').addEventListener('click', e => {
    const chip = e.target.closest('.pr-chip');
    if (!chip) return;
    const list = prItems();
    const i = Number(chip.dataset.i);
    if (!Number.isInteger(i) || !list[i]) return;
    pr.index = i;
    prRefreshCurrent();
    prPlayCurrent(list[i]);
  });
  document.getElementById('pr-play').addEventListener('click', () => { if (prRun) prStop(); else prPlay(); });
  document.getElementById('pr-bpm-down').addEventListener('click', () => prSetBpm(pr.bpm - PR_BPM_STEP));
  document.getElementById('pr-bpm-up').addEventListener('click', () => prSetBpm(pr.bpm + PR_BPM_STEP));
  document.getElementById('pr-left').addEventListener('click', e => prToggleOption('mainGauche', e.currentTarget));
  document.getElementById('pr-arp').addEventListener('click', e => prToggleOption('arpege', e.currentTarget));
}

// Depuis un chant : « 🎹 Pratiquer ces accords ». Les accords arrivent DÉJÀ
// transposés et nommés comme ils sont affichés dans le chant.
function openPratiqueForSong(song, items, useFlats) {
  pr.chant = { titre: song.titre, items, keyPc: Chords.mod12(song.tonaliteAffichage), useFlats };
  if (Number.isFinite(song.bpm) && song.bpm > 0) pr.bpm = prClampBpm(song.bpm);   // le tempo noté sur le chant
  pr.presetId = 'chant';
  pr.keyPc = Chords.mod12(song.tonaliteAffichage);   // si on repasse à une présélection
  pr.index = 0;
  renderPratique();
  showView('view-pratique');
}

// Depuis une leçon de Progressions : « 🎹 S'exercer ». La présélection et la
// tonalité imposées par la leçon deviennent celles de l'écran Pratique.
function openPratiquePreset(presetId, keyPc) {
  if (!Pratique.presetById(presetId)) return;
  pr.presetId = presetId;
  if (Number.isInteger(keyPc)) pr.keyPc = Chords.mod12(keyPc);
  pr.index = 0;
  renderPratique();
  showView('view-pratique');
}

/* =========================================================================
   Leçons — 4 modules dans UNE seule section (#view-lecons).

   L'état de navigation tient dans `lg.module` (null = accueil des cartes) :
   aucune vue supplémentaire, aucun historique à maintenir. Revenir sur
   l'onglet Leçons repart toujours de l'accueil (renderLecons).

   Règle de sûreté, calquée sur l'écran Pratique : TOUT ce qui sonne ou
   temporise est référencé dans lgMetro / lgVoices / lgTimers, et lgStop()
   est le seul point de sortie — appelé par showView (changement de vue) et
   par lgRender (re-render). Rien ne peut survivre à la disparition de l'écran.

   Modèle de progression : progress.js retient QUELS items sont faits (leurs
   indices). « ✔ Fait » coche donc exactement l'item touché, dans n'importe
   quel ordre ; les anciennes sauvegardes (simple compteur) sont converties
   en cochant les premiers items, comme elles s'affichaient avant.
   ========================================================================= */
const LG_CHORD_GAP = 0.6;      // secondes entre deux accords d'une écoute
const LG_RH_BARS = 2;          // mesures jouées par un motif de rythme
const LG_ERR_MS = 300;         // durée du marquage rouge d'une fausse touche
const LG_WIN_MS = 750;         // glow de succès avant de passer à l'exercice suivant

const lg = { module: null, won: false, replay: null };   // replay : indice de révision libre (null = parcours normal)
let lgVoices = [];             // voix d'accords programmées (écoute d'une progression)
let lgMetro = null;            // métronome d'un motif de rythme
let lgTimers = [];             // arrêts automatiques, effacement d'erreur, succès
const lgPicked = new Set();    // touches cliquées dans la pratique guidée

/* ---------- Arrêt total (unique point de sortie) ---------- */
function lgStop() {
  for (const id of lgTimers) clearTimeout(id);
  lgTimers = [];
  if (lgMetro) {
    try { lgMetro.stop(); } catch (e) { /* déjà arrêté */ }
    lgMetro = null;
  }
  for (const v of lgVoices) {
    // stop() avant l'instant de départ annule la voix : rien ne sonnera.
    try { v.osc.stop(); } catch (e) { /* déjà éteinte */ }
    try { v.harm.stop(); } catch (e) { /* déjà éteinte */ }
  }
  lgVoices = [];
  // Remise au repos des témoins visuels (sans effet si l'écran n'est pas rendu).
  document.querySelectorAll('#view-lecons .lg-listen.is-playing').forEach(b => {
    b.classList.remove('is-playing');
    b.setAttribute('aria-pressed', 'false');
  });
  document.querySelectorAll('#view-lecons .lg-beat.is-on')
    .forEach(d => d.classList.remove('is-on'));
}

/* ---------- Fragments partagés ---------- */
function lgCounts(moduleId) {
  const g = Progress.load().progress;
  return { done: g.modules[moduleId] || 0, total: g.totals[moduleId] || 0, faits: g.faits[moduleId] || [] };
}
function lgBarHTML(done, total) {
  const pct = total > 0 ? Math.min(100, Math.round(done * 100 / total)) : 0;
  return `<span class="lg-meter"><span class="lg-meter-fill" style="width:${pct}%"></span></span>` +
    `<span class="lg-count">${esc(done)}/${esc(total)}</span>`;
}
function lgHeadHTML(mod, done, total) {
  return `
    <button type="button" class="btn btn-link" id="lg-back">← Modules</button>
    <div class="page-head">
      <h1>${esc(mod.icone)} ${esc(mod.titre)}</h1>
      <p class="subtitle">${esc(mod.description)}</p>
    </div>
    <div class="lg-track">${lgBarHTML(done, total)}</div>`;
}
function lgTickHTML(isDone) {
  return `<span class="lg-tick${isDone ? ' is-done' : ''}" aria-hidden="true">${isDone ? '✔' : ''}</span>`;
}
function lgDoneBtnHTML(isDone, i) {
  return isDone ? '' :
    `<button type="button" class="btn btn-small" data-act="fait" data-i="${i}">✔ Fait</button>`;
}
function lgFullHTML(done, total) {
  return done >= total && total > 0
    ? '<p class="lg-full">✔ Module terminé — bravo, la leçon est comptée dans vos progrès.</p>' : '';
}

/* ---------- Icônes 3D des modules (maquette) ----------
   Construites en couches : base en dégradé saturé, reflet blanc .25,
   glow feDropShadow de la couleur de l'icône. `variant` distingue les ids
   par écran (Leçons ET Progrès sont dans le DOM en même temps : jamais
   deux defs homonymes, sinon le navigateur peut invalider la référence). */
function lgIconSVG(moduleId, variant) {
  const p = `ic-${esc(variant)}-${esc(moduleId)}`;
  const open = `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><defs>`;
  const glow = (color) =>
    `<filter id="${p}f" x="-45%" y="-45%" width="190%" height="190%">` +
    `<feDropShadow dx="0" dy="1" stdDeviation="2.5" flood-color="${color}" flood-opacity=".85"/></filter>`;
  switch (moduleId) {
    case 'accords':   // petit clavier en perspective, bleu
      return open +
        `<linearGradient id="${p}g" x1="0" y1="0" x2="0" y2="1">` +
        '<stop offset="0" stop-color="#7fb0ff"/><stop offset="1" stop-color="#2c55d4"/></linearGradient>' +
        glow('#3d7bff') + '</defs>' +
        `<g transform="translate(6 10) skewX(-8)" filter="url(#${p}f)">` +
        `<rect x="0" y="0" width="30" height="21" rx="3" fill="url(#${p}g)"/>` +
        '<path d="M10.2 9.5v11.5M20.4 9.5v11.5" stroke="#0d1234" stroke-width="1.6" opacity=".55" fill="none"/>' +
        '<rect x="7.5" y="0" width="5" height="9.5" rx="1" fill="#0d1234" opacity=".8"/>' +
        '<rect x="17.7" y="0" width="5" height="9.5" rx="1" fill="#0d1234" opacity=".8"/>' +
        '<rect x="1.6" y="1.2" width="26.8" height="5" rx="2.5" fill="#fff" opacity=".25"/>' +
        '</g></svg>';
    case 'rythmes':   // double croche épaisse, violette
      return open +
        `<linearGradient id="${p}g" x1="0" y1="0" x2="0" y2="1">` +
        '<stop offset="0" stop-color="#c3a2ff"/><stop offset="1" stop-color="#6a3ff0"/></linearGradient>' +
        glow('#8a63ff') + '</defs>' +
        `<g filter="url(#${p}f)">` +
        `<path d="M11.5 10.5 29.5 6.6v4.8L11.5 15.3z" fill="url(#${p}g)"/>` +
        `<path d="M11.5 17 29.5 13.1v3.4L11.5 20.4z" fill="url(#${p}g)"/>` +
        `<rect x="9.9" y="10.5" width="3.2" height="19.5" rx="1.4" fill="url(#${p}g)"/>` +
        `<rect x="26.3" y="6.8" width="3.2" height="17.8" rx="1.4" fill="url(#${p}g)"/>` +
        `<ellipse cx="9" cy="30.6" rx="4.7" ry="3.5" fill="url(#${p}g)"/>` +
        `<ellipse cx="25.4" cy="25.2" rx="4.7" ry="3.5" fill="url(#${p}g)"/>` +
        '<path d="M12 10.9 29 7.2v2L12 12.9z" fill="#fff" opacity=".25"/>' +
        '</g></svg>';
    case 'progressions':   // 3 barres montantes, violet → bleu
      return open +
        `<linearGradient id="${p}g" x1="0" y1="0" x2="1" y2="1">` +
        '<stop offset="0" stop-color="#a06bff"/><stop offset="1" stop-color="#3d7bff"/></linearGradient>' +
        glow('#7a6bff') + '</defs>' +
        `<g filter="url(#${p}f)">` +
        `<rect x="7" y="21" width="6.5" height="12" rx="2.6" fill="url(#${p}g)"/>` +
        `<rect x="16.75" y="14" width="6.5" height="19" rx="2.6" fill="url(#${p}g)"/>` +
        `<rect x="26.5" y="7" width="6.5" height="26" rx="2.6" fill="url(#${p}g)"/>` +
        '<rect x="8.2" y="22.2" width="2" height="9" rx="1" fill="#fff" opacity=".28"/>' +
        '<rect x="17.95" y="15.2" width="2" height="12" rx="1" fill="#fff" opacity=".28"/>' +
        '<rect x="27.7" y="8.2" width="2" height="15" rx="1" fill="#fff" opacity=".28"/>' +
        '</g></svg>';
    default:   // 'pratique' : 5 touches de piano, bleues
      return open +
        `<linearGradient id="${p}g" x1="0" y1="0" x2="0" y2="1">` +
        '<stop offset="0" stop-color="#8fc0ff"/><stop offset="1" stop-color="#3556d8"/></linearGradient>' +
        glow('#3d7bff') + '</defs>' +
        `<g filter="url(#${p}f)">` +
        [0, 1, 2, 3, 4].map(i =>
          `<rect x="${6.5 + i * 5.7}" y="8" width="4.7" height="24" rx="2.2" fill="url(#${p}g)"/>`).join('') +
        '<rect x="7.5" y="9.2" width="26.2" height="4.6" rx="2.3" fill="#fff" opacity=".25"/>' +
        '</g></svg>';
  }
}

/* ---------- Accueil : les 4 cartes ---------- */
function lgHomeHTML() {
  const g = Progress.load().progress;
  const cards = Lecons.MODULES.map(m => {
    const done = g.modules[m.id] || 0, total = g.totals[m.id] || 0;
    return `
      <button type="button" class="lg-card" data-module="${esc(m.id)}">
        <span class="lg-icon" aria-hidden="true">${lgIconSVG(m.id, 'lg')}</span>
        <span class="lg-card-main">
          <span class="lg-card-title">${esc(m.titre)}</span>
          <span class="lg-card-note">${esc(m.description)}</span>
          <span class="lg-track">${lgBarHTML(done, total)}</span>
        </span>
        <span class="lg-chev" aria-hidden="true">›</span>
      </button>`;
  }).join('');
  return `
    <div class="page-head">
      <h1>Leçons</h1>
      <p class="subtitle">Choisissez un module</p>
    </div>
    <div class="lg-modules">${cards}</div>`;
}

/* ---------- Module Accords ---------- */
function lgAccordsHTML(mod) {
  const { done, total, faits } = lgCounts(mod.id);
  const items = Lecons.ACCORDS_ITEMS.map((it, i) => {
    const isDone = faits.includes(i);
    const chord = { root: it.root, suffix: it.suffix, bass: null };
    const nom = Chords.renderChord(chord, 0, Chords.keyUsesFlats(it.root));
    return `
      <li class="lg-item${isDone ? ' is-done' : ''}">
        ${lgTickHTML(isDone)}
        <div class="lg-item-main">
          <p class="lg-item-title">${esc(it.titre)} <span class="badge">${esc(nom)}</span></p>
          <p class="lg-item-note">${esc(it.astuce)}</p>
        </div>
        <div class="lg-item-actions">
          <button type="button" class="btn btn-small" data-act="voir" data-i="${i}">Voir</button>
          ${lgDoneBtnHTML(isDone, i)}
        </div>
      </li>`;
  }).join('');
  return lgHeadHTML(mod, done, total) + `<ul class="lg-list">${items}</ul>` + lgFullHTML(done, total);
}

/* ---------- Module Progressions ---------- */
function lgProgressionsHTML(mod) {
  const { done, total, faits } = lgCounts(mod.id);
  const items = Lecons.PROGRESSIONS_ITEMS.map((it, i) => {
    const isDone = faits.includes(i);
    const chips = Pratique.buildProgression(it.presetId, it.keyPc)
      .map(p => `<span class="chip">${esc(p.label)}</span>`).join('');
    return `
      <li class="lg-item${isDone ? ' is-done' : ''}">
        ${lgTickHTML(isDone)}
        <div class="lg-item-main">
          <p class="lg-item-title">${esc(it.titre)}</p>
          <p class="lg-item-note">${esc(it.theorie)}</p>
          <div class="lg-item-chips">${chips}</div>
        </div>
        <div class="lg-item-actions">
          <button type="button" class="btn btn-small lg-listen" data-act="ecouter" data-i="${i}" aria-pressed="false">▶ Écouter</button>
          <button type="button" class="btn btn-small" data-act="exercer" data-i="${i}">🎹 S'exercer</button>
          ${lgDoneBtnHTML(isDone, i)}
        </div>
      </li>`;
  }).join('');
  return lgHeadHTML(mod, done, total) + `<ul class="lg-list">${items}</ul>` + lgFullHTML(done, total);
}

/* ---------- Module Rythmes ---------- */
function lgRythmesHTML(mod) {
  const { done, total, faits } = lgCounts(mod.id);
  const items = Lecons.RYTHMES_ITEMS.map((it, i) => {
    const isDone = faits.includes(i);
    const dots = it.mesures
      .map(a => `<span class="lg-beat lg-a${esc(a)}"></span>`).join('');
    return `
      <li class="lg-item${isDone ? ' is-done' : ''}">
        ${lgTickHTML(isDone)}
        <div class="lg-item-main">
          <p class="lg-item-title">${esc(it.titre)} <span class="badge">${esc(it.bpm)} BPM</span></p>
          <p class="lg-item-note">${esc(it.description)}</p>
          <div class="lg-beats" id="lg-beats-${i}" aria-hidden="true">${dots}</div>
        </div>
        <div class="lg-item-actions">
          <button type="button" class="btn btn-small lg-listen" data-act="ecouter" data-i="${i}" aria-pressed="false">▶ Écouter</button>
          ${lgDoneBtnHTML(isDone, i)}
        </div>
      </li>`;
  }).join('');
  return lgHeadHTML(mod, done, total)
    + `<p class="lg-note">Chaque écoute joue ${LG_RH_BARS} mesures puis s'arrête d'elle-même. Le gros point est le temps fort.</p>`
    + `<ul class="lg-list">${items}</ul>` + lgFullHTML(done, total);
}

/* ---------- Module Pratique guidée ---------- */
// L'exercice courant est le premier pas encore fait. Une fois le module
// terminé, la « révision » (lg.replay) rejoue les 10 exercices librement,
// sans rien créditer de plus.
function lgGameIndex() {
  if (lg.replay !== null) return lg.replay;
  return Progress.nextItem(Progress.load().progress, 'pratique');
}
function lgGameItem() {
  const i = lgGameIndex();
  return i >= 0 ? Lecons.PRATIQUE_ITEMS[i] || null : null;
}
function lgGameExpected(item) {
  const positions = Chords.chordPositions({ root: item.root, suffix: item.suffix, bass: null }, 0);
  if (!positions) return [];
  return (positions[item.position] || positions[0]).notes;
}

function lgPratiqueHTML(mod) {
  const { done, total } = lgCounts(mod.id);
  const head = lgHeadHTML(mod, done, total);
  const item = lgGameItem();
  if (!item) {
    return head + lgFullHTML(done, total) + `
      <div class="lg-game-actions lg-replay">
        <button type="button" class="btn" id="lg-replay">↺ Rejouer les exercices</button>
      </div>`;
  }
  const useFlats = Chords.keyUsesFlats(item.root);
  const chord = { root: item.root, suffix: item.suffix, bass: null };
  const expected = lgGameExpected(item);
  const noms = expected.map(n => Chords.noteName(n % 12, useFlats)).join(' – ');
  const rang = lgGameIndex() + 1;
  return head + `
    <div class="lg-game" id="lg-game">
      <span class="lg-game-label">Jouez cet accord</span>
      <span class="lg-game-name">${esc(Chords.renderChord(chord, 0, useFlats))}</span>
      <p class="lg-game-pos">${esc(noms)}</p>
      <p class="lg-game-consigne">${esc(item.consigne)}</p>
      <div class="lg-kbd" id="lg-kbd">${Keyboard.render([], null, useFlats, Chords.noteName)}</div>
      <p class="lg-hint" id="lg-hint">Touchez les ${esc(expected.length)} touches de l'accord, de la plus grave à la plus aiguë. Une touche juste s'allume en bleu.</p>
      <div class="lg-game-actions">
        <button type="button" class="btn" id="lg-hear">▶ Écouter l'accord</button>
        <button type="button" class="btn" id="lg-reset">↺ Réinitialiser</button>
        ${lg.replay !== null ? '<button type="button" class="btn" id="lg-quit">Quitter la révision</button>' : ''}
      </div>
      <p class="lg-game-step">${lg.replay !== null ? 'Révision' : 'Exercice'} ${esc(rang)} sur ${esc(total)}</p>
    </div>`;
}

/* ---------- Marquage des touches du jeu ---------- */
// Les dégradés référencés appartiennent au SVG COURANT (keyboard.js pose des
// ids uniques) : jamais un defs partagé avec une vue masquée, qui pourrait
// invalider la référence et faire disparaître la touche.
function lgSvgIds() {
  const kbd = document.getElementById('lg-kbd');
  const grad = kbd && kbd.querySelector('linearGradient[id$="-on"]');
  const glow = kbd && kbd.querySelector('filter[id$="-glow"]');
  return { grad: grad ? grad.id : '', glow: glow ? glow.id : '' };
}
function lgMarkKey(path, state) {
  // Le style d'origine est mémorisé au premier marquage : le restaurer rend
  // exactement la touche telle que keyboard.js l'a dessinée.
  if (path.dataset.lgBase === undefined) path.dataset.lgBase = path.getAttribute('style') || '';
  path.classList.remove('lg-sel', 'lg-err');
  path.removeAttribute('filter');
  if (state === 'none') { path.setAttribute('style', path.dataset.lgBase); return; }
  if (state === 'err') {
    path.setAttribute('style', 'fill:#ef4444;stroke:#b91c1c');
    path.classList.add('lg-err');
    return;
  }
  const ids = lgSvgIds();
  path.setAttribute('style', `fill:${ids.grad ? `url(#${ids.grad}) ` : ''}#7fb0ff;stroke:#4f7dff`);
  if (ids.glow) path.setAttribute('filter', `url(#${ids.glow})`);
  path.classList.add('lg-sel');
}

// Validation par la FORME de l'accord, pas par l'octave : Do – Mi – Sol est
// juste dans la 1re comme dans la 2e octave du clavier. Une note étrangère à
// l'accord clignote en rouge ; les bonnes notes posées dans un autre ordre
// (mauvais renversement) reçoivent un indice au lieu d'un échec muet.
function lgOnKeyClick(e) {
  const key = e.target.closest('[data-note]');
  if (!key) return;
  const note = Number(key.getAttribute('data-note'));
  if (!Number.isFinite(note)) return;
  if (lg.won) return;                    // succès en cours : le clavier se fige
  const item = lgGameItem();
  if (!item) return;
  const expected = lgGameExpected(item);
  if (!expected.length) return;
  const pcs = new Set(expected.map(n => n % 12));
  if (!pcs.has(note % 12)) {
    lgMarkKey(key, 'err');
    lgTimers.push(setTimeout(() => lgMarkKey(key, 'none'), LG_ERR_MS));
    return;
  }
  if (lgPicked.has(note)) { lgPicked.delete(note); lgMarkKey(key, 'none'); return; }
  lgPicked.add(note);
  lgMarkKey(key, 'sel');
  if (lgPicked.size < expected.length) return;
  const sel = Array.from(lgPicked).sort((a, b) => a - b);
  const sameShape = sel.length === expected.length
    && sel[0] % 12 === expected[0] % 12
    && sel.every((n, i) => n - sel[0] === expected[i] - expected[0]);
  if (sameShape) { lgGameWin(expected); return; }
  const hint = document.getElementById('lg-hint');
  if (hint) {
    const useFlats = Chords.keyUsesFlats(item.root);
    const noms = expected.map(n => Chords.noteName(n % 12, useFlats));
    hint.textContent = `Presque ! Dans cette position, la note la plus grave est ${noms[0]} : `
      + `${noms.join(' – ')}, côte à côte, sans doubler de note. Touchez une touche bleue pour l'enlever.`;
    hint.classList.add('is-warn');
  }
}

function lgGameWin(expected) {
  lg.won = true;
  const stage = document.getElementById('lg-game');
  if (stage) stage.classList.add('is-win');
  if (typeof PianoAudio !== 'undefined' && Array.isArray(expected)) {
    PianoAudio.playChord(expected, { mode: 'bloc', when: 0.12 });     // l'accord réussi s'entend
  }
  if (lg.replay !== null) {
    lg.replay += 1;
    const fini = lg.replay >= Lecons.PRATIQUE_ITEMS.length;
    if (fini) lg.replay = null;
    prToast(fini ? '✔ Révision terminée, bravo !' : '✔ Bien joué !');
  } else {
    const r = Progress.completeItem('pratique', lgGameIndex());
    prToast('✔ Bien joué !' + (r.moduleComplete
      ? ` · module terminé, +${Progress.XP_EVENTS.lessonDone} XP` : ''));
  }
  // Le passage à l'exercice suivant attend la fin du glow ; si l'écran est
  // quitté d'ici là, lgStop() a déjà annulé ce timer.
  lgTimers.push(setTimeout(() => { if (lg.module === 'pratique') lgRender(); }, LG_WIN_MS));
}

/* ---------- Écoutes ---------- */
function lgListenProgression(i, btn) {
  const it = Lecons.PROGRESSIONS_ITEMS[i];
  if (!it || typeof PianoAudio === 'undefined') return;
  const wasPlaying = btn.classList.contains('is-playing');
  lgStop();                                  // une seule écoute à la fois
  if (wasPlaying) return;                    // re-clic = arrêt
  const prog = Pratique.buildProgression(it.presetId, it.keyPc);
  if (!prog.length) return;
  // Tout est programmé d'un coup sur l'horloge audio (un accord toutes les
  // 0,6 s) : la lecture ne dépend d'aucun setInterval, et lgStop() peut
  // éteindre les voix même avant leur instant de départ.
  for (let k = 0; k < prog.length; k++) {
    const voices = PianoAudio.playChord(prog[k].notes,
      { when: k * LG_CHORD_GAP, duration: LG_CHORD_GAP + 0.3 });
    if (voices) lgVoices = lgVoices.concat(voices);
  }
  if (!lgVoices.length) return;              // sans Web Audio : rien ne s'allume
  btn.classList.add('is-playing');
  btn.setAttribute('aria-pressed', 'true');
  lgTimers.push(setTimeout(lgStop, (prog.length - 1) * LG_CHORD_GAP * 1000 + 900));
}

function lgListenRythme(i, btn) {
  const it = Lecons.RYTHMES_ITEMS[i];
  if (!it || typeof PianoAudio === 'undefined') return;
  const wasPlaying = btn.classList.contains('is-playing');
  lgStop();
  if (wasPlaying) return;
  const beats = document.getElementById('lg-beats-' + i);
  const beatMs = 60000 / it.bpm;
  const lastBeat = LG_RH_BARS * it.beatsPerBar - 1;
  const metro = PianoAudio.createMetronome({
    bpm: it.bpm,
    beatsPerBar: it.beatsPerBar,
    onBeat: (idx, barBeat) => {
      if (beats) {
        beats.querySelectorAll('.lg-beat')
          .forEach((d, k) => d.classList.toggle('is-on', k === barBeat));
      }
      // Arrêt automatique après LG_RH_BARS mesures : une DEMI-pulsation après
      // le dernier temps, donc avant que l'ordonnanceur (fenêtre d'avance de
      // 0,12 s) n'ait programmé le clic suivant — aucun clic en trop.
      if (idx >= lastBeat) lgTimers.push(setTimeout(lgStop, beatMs / 2));
    },
  });
  metro.start();
  if (!metro.running) { metro.stop(); return; }
  lgMetro = metro;
  btn.classList.add('is-playing');
  btn.setAttribute('aria-pressed', 'true');
}

/* ---------- Interactions des listes ---------- */
function lgOnListClick(e) {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const i = Number(btn.dataset.i);
  if (!Number.isInteger(i)) return;
  switch (btn.dataset.act) {
    case 'fait': {
      const r = Progress.completeItem(lg.module, i);
      if (r.moduleComplete) {
        prToast(`✔ Module terminé · +${Progress.XP_EVENTS.lessonDone} XP`);
      }
      lgRender();
      return;
    }
    case 'voir': {
      const it = Lecons.ACCORDS_ITEMS[i];
      if (!it) return;
      dictRoot = Chords.mod12(it.root);
      dictSuffix = it.suffix;
      dictFrom = 'lecons';
      renderChordsPage();
      showView('view-chords');       // showView → lgStop() : plus rien ne sonne
      return;
    }
    case 'exercer': {
      const it = Lecons.PROGRESSIONS_ITEMS[i];
      if (it) openPratiquePreset(it.presetId, it.keyPc);
      return;
    }
    case 'ecouter':
      if (lg.module === 'progressions') lgListenProgression(i, btn);
      else if (lg.module === 'rythmes') lgListenRythme(i, btn);
      return;
  }
}

/* ---------- Rendu ---------- */
function lgRender() {
  lgStop();                     // un re-render ne laisse jamais un son derrière lui
  lgPicked.clear();
  lg.won = false;
  const mod = Lecons.MODULES.find(m => m.id === lg.module) || null;
  const root = document.getElementById('view-lecons');
  if (!mod) root.innerHTML = lgHomeHTML();
  else if (mod.id === 'accords') root.innerHTML = lgAccordsHTML(mod);
  else if (mod.id === 'progressions') root.innerHTML = lgProgressionsHTML(mod);
  else if (mod.id === 'rythmes') root.innerHTML = lgRythmesHTML(mod);
  else root.innerHTML = lgPratiqueHTML(mod);

  const back = document.getElementById('lg-back');
  if (back) back.addEventListener('click', () => { lg.module = null; lg.replay = null; lgRender(); window.scrollTo(0, 0); histPush(); });
  const cards = root.querySelector('.lg-modules');
  if (cards) {
    cards.addEventListener('click', e => {
      const card = e.target.closest('.lg-card');
      if (!card) return;
      lg.module = card.dataset.module;     // valeur inconnue → lgRender rend l'accueil
      lg.replay = null;
      lgRender();
      window.scrollTo(0, 0);
      histPush();
    });
  }
  const list = root.querySelector('.lg-list');
  if (list) list.addEventListener('click', lgOnListClick);
  const kbd = document.getElementById('lg-kbd');
  if (kbd) kbd.addEventListener('click', lgOnKeyClick);
  const reset = document.getElementById('lg-reset');
  if (reset) reset.addEventListener('click', lgRender);
  const hear = document.getElementById('lg-hear');
  if (hear) hear.addEventListener('click', () => {
    const item = lgGameItem();
    if (item && typeof PianoAudio !== 'undefined') PianoAudio.playChord(lgGameExpected(item), { mode: 'arpege', gap: 0.22 });
  });
  const replay = document.getElementById('lg-replay');
  if (replay) replay.addEventListener('click', () => { lg.replay = 0; lgRender(); });
  const quit = document.getElementById('lg-quit');
  if (quit) quit.addEventListener('click', () => { lg.replay = null; lgRender(); });
}

// Entrée par l'onglet : on repart toujours de l'accueil des modules.
function renderLecons() {
  lg.module = null;
  lg.replay = null;
  lgRender();
}
// Ouvre directement un module (carte « Continuer » de l'accueil).
function openLecon(moduleId) {
  lg.module = moduleId;
  lg.replay = null;
  lgRender();
  showView('view-lecons');
}

/* =========================================================================
   Progrès — profil local, niveau/XP, aperçu, parcours par module, badges.

   Rien n'est calculé ici : progress.js fournit le niveau (levelForXp) et les
   badges gagnés (earnedBadges, fonction pure) ; cet écran ne fait que mettre
   en page l'état lu par Progress.load(). Aucun compte, aucun réseau.

   Deux états seulement, portés par `pgEdit` : lecture et édition du profil.
   Comme pour les Leçons, entrer par l'onglet repart toujours de la lecture.
   ========================================================================= */
const PG_AVATARS = ['🎹', '🎵', '🎶', '🙏', '✝️', '🕊️', '🌟', '🎼', '❤️', '🔥'];
const PG_NAME_MAX = 20;
// Ordre d'affichage du parcours (celui de la maquette), indépendant de
// l'ordre des cartes de Leçons.
const PG_MODULE_ORDER = ['accords', 'rythmes', 'progressions', 'pratique'];

let pgEdit = false;          // carte profil en mode édition
let pgAvatarDraft = null;    // avatar choisi pendant l'édition (null = celui du profil)
const pgMore = { apercu: false, badges: false };   // sections dépliées par « Voir tout »

// « 45 min » sous l'heure, « 1h 24 » au-delà.
function pgMinutesLabel(min) {
  const m = Number.isFinite(min) && min > 0 ? Math.floor(min) : 0;
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0');
}

// Icône et nom d'un module : lecons.js reste la source unique des libellés.
function pgModuleMeta(id) {
  const m = typeof Lecons !== 'undefined' ? Lecons.MODULES.find(x => x.id === id) : null;
  return { icone: m ? m.icone : '•', titre: m ? m.titre : id };
}

// Icônes en traits des tuiles d'aperçu (24×24, stroke 1.8, currentColor) :
// la pastille ronde colorée est portée par la classe de ton (pg-tone-*).
const PG_TILE_ICONS = {
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9.7 17V6.4l7-1.6V15"/><circle cx="7.6" cy="17.2" r="2.1" fill="currentColor" stroke="none"/><circle cx="14.6" cy="15.1" r="2.1" fill="currentColor" stroke="none"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3.5c.9 3-3.6 4.8-3.6 8.6a4.8 4.8 0 0 0 9.6.2c0-3.5-2.7-4.6-3.5-7.3-.9 1.3-1.5 2-2.5 2.9"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 4l2.35 4.85 5.35.7-3.95 3.7 1 5.3L12 15.95l-4.75 2.6 1-5.3-3.95-3.7 5.35-.7z"/></svg>',
};

function pgTileHTML(iconKey, tone, valeur, libelle) {
  return `
    <li class="pg-tile">
      <span class="pg-tile-icon pg-tone-${esc(tone)}" aria-hidden="true">${PG_TILE_ICONS[iconKey] || ''}</span>
      <span class="pg-tile-value">${esc(valeur)}</span>
      <span class="pg-tile-label">${esc(libelle)}</span>
    </li>`;
}

// En-tête de section avec, à droite, le « Voir tout » de la maquette — un
// vrai bouton : il déplie le détail de la section (ou ouvre les Leçons).
function pgSectionHead(titre, action, ouvert) {
  return `<div class="pg-sechead"><h2>${esc(titre)}</h2>` +
    `<button type="button" class="pg-seeall" data-seeall="${esc(action)}"` +
    `${ouvert === undefined ? '' : ` aria-expanded="${ouvert}"`}>${ouvert ? 'Réduire' : 'Voir tout'}</button></div>`;
}

function pgProfileHTML(profile, lvl) {
  const pct = lvl.needed > 0 ? Math.min(100, Math.round(lvl.intoLevel * 100 / lvl.needed)) : 0;
  return `
    <div class="pg-card">
      <span class="pg-avatar" aria-hidden="true">${esc(profile.avatar)}</span>
      <div class="pg-ident">
        <p class="pg-name">${esc(profile.prenom)}</p>
        <p class="pg-level">Niveau ${esc(lvl.level)}</p>
        <span class="pg-xp" aria-hidden="true"><span class="pg-xp-fill" style="width:${pct}%"></span></span>
        <p class="pg-xp-label">${esc(lvl.intoLevel)} / ${esc(lvl.needed)} XP</p>
      </div>
      <span class="pg-hex-level" aria-hidden="true"><span class="pg-hex-level-in"><small>Niveau</small><strong>${esc(lvl.level)}</strong></span></span>
      <button type="button" id="pg-edit" class="pg-pencil"
        aria-label="Modifier le profil" title="Modifier le prénom et l'avatar">✏️</button>
    </div>`;
}

function pgEditHTML(profile) {
  const avatar = pgAvatarDraft || profile.avatar;
  const choix = PG_AVATARS.map(a => {
    const on = a === avatar;
    return `<button type="button" class="pg-avatar-choice${on ? ' active' : ''}" data-avatar="${esc(a)}"` +
      ` aria-pressed="${on}" aria-label="Avatar ${esc(a)}">${esc(a)}</button>`;
  }).join('');
  return `
    <form class="pg-card pg-form" id="pg-form">
      <label class="pg-field">Prénom
        <input id="pg-prenom" type="text" maxlength="${PG_NAME_MAX}" value="${esc(profile.prenom)}"
          autocomplete="given-name" placeholder="Votre prénom">
      </label>
      <p class="pg-field-label">Avatar</p>
      <div class="pg-avatars" id="pg-avatars">${choix}</div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">Enregistrer</button>
        <button type="button" class="btn" id="pg-cancel">Annuler</button>
      </div>
      <button type="button" class="btn btn-link btn-danger pg-reset" id="pg-reset">Remettre mes progrès à zéro</button>
    </form>`;
}

/* Badges hexagonaux : anneau « métallique » en dégradé propre à chaque badge
   (classes pg-ring-*), intérieur sombre, icône SVG glossy au centre. Les ids
   de dégradés sont stables et préfixés par badge (« ic-bg-<id> ») : chaque
   icône n'est rendue qu'une fois, dans #view-progres. */
const PG_BADGE_TONE = {
  'premier-pas': 'blue', 'premiere-pratique': 'violet', 'serie-3': 'orange',
  'premiere-lecon': 'teal', 'niveau-3': 'gold', 'module-complet': 'gold',
};
const PG_TONE_STOPS = {
  blue: ['#9dc3ff', '#3d7bff'], violet: ['#cdb4ff', '#8a63ff'],
  orange: ['#ffd29d', '#ff7a1a'], teal: ['#9af0e4', '#18a58f'],
  gold: ['#ffe9ad', '#f0a92e'],
};
function pgBadgeIconSVG(badgeId, earned) {
  if (!earned) {
    // cadenas discret, sans dégradé (l'anneau gris suffit à dire « verrouillé »)
    return '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">' +
      '<rect x="12.5" y="18" width="15" height="12.5" rx="3" fill="#8e97c2"/>' +
      '<path d="M15.5 18v-3.6a4.5 4.5 0 0 1 9 0V18" fill="none" stroke="#8e97c2" stroke-width="2.6"/></svg>';
  }
  const tone = PG_BADGE_TONE[badgeId] || 'blue';
  const [c1, c2] = PG_TONE_STOPS[tone] || PG_TONE_STOPS.blue;
  const p = `ic-bg-${esc(badgeId)}`;
  const open = '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><defs>' +
    `<linearGradient id="${p}g" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>`;
  const G = `fill="url(#${p}g)"`;
  switch (badgeId) {
    case 'premier-pas':        // double note
      return open +
        `<path d="M13.5 12 28.5 8.6v4.6L13.5 16.6z" ${G}/>` +
        `<rect x="11.9" y="12" width="3" height="16.5" rx="1.3" ${G}/>` +
        `<rect x="25.5" y="8.8" width="3" height="15" rx="1.3" ${G}/>` +
        `<ellipse cx="11" cy="28.8" rx="4.3" ry="3.2" ${G}/>` +
        `<ellipse cx="24.6" cy="24.1" rx="4.3" ry="3.2" ${G}/>` +
        '<path d="M14 12.4 28 9.2v1.9L14 14.3z" fill="#fff" opacity=".3"/></svg>';
    case 'premiere-pratique':  // mini clavier
      return open +
        `<rect x="7" y="11" width="26" height="18" rx="3" ${G}/>` +
        '<path d="M15.7 19v10M24.3 19v10" stroke="#0d1234" stroke-width="1.6" opacity=".55" fill="none"/>' +
        '<rect x="13.3" y="11" width="4.5" height="8" rx="1" fill="#0d1234" opacity=".8"/>' +
        '<rect x="22.2" y="11" width="4.5" height="8" rx="1" fill="#0d1234" opacity=".8"/>' +
        '<rect x="8.4" y="12.2" width="23.2" height="4.4" rx="2.2" fill="#fff" opacity=".25"/></svg>';
    case 'serie-3':            // flamme
      return open +
        `<path d="M20 6c1.6 5.4-6.4 8.4-6.4 15a6.4 6.4 0 0 0 12.8.3C26.4 16 21.8 14 20 6z" ${G}/>` +
        '<path d="M20 16.5c.9 2.8-2.9 4-2.9 7a2.9 2.9 0 0 0 5.8.1c0-2.4-2-3.3-2.9-7.1z" fill="#fff" opacity=".3"/></svg>';
    case 'premiere-lecon':     // livre ouvert
      return open +
        `<path d="M20 11.5c-2.4-2-5.6-2.7-10-2.7v17.4c4.4 0 7.6.7 10 2.8 2.4-2.1 5.6-2.8 10-2.8V8.8c-4.4 0-7.6.7-10 2.7z" ${G}/>` +
        '<path d="M20 11.5v17.5" stroke="#0d1234" stroke-width="1.6" opacity=".55" fill="none"/>' +
        '<path d="M11.6 10.7c3.2.2 5.7.8 7.4 2v2c-1.7-1.2-4.2-1.9-7.4-2.1z" fill="#fff" opacity=".3"/></svg>';
    case 'niveau-3':           // étoile
      return open +
        `<path d="M20 6.5l4 8.2 9 1.2-6.6 6.2 1.7 8.9L20 26.7 11.9 31l1.7-8.9L7 15.9l9-1.2z" ${G}/>` +
        '<path d="M20 9.5l2.8 5.8 3.2.4-4.8 1.3z" fill="#fff" opacity=".3"/></svg>';
    default:                   // 'module-complet' : trophée
      return open +
        `<path d="M13 8h14v7.5a7 7 0 0 1-14 0z" ${G}/>` +
        `<path d="M13 9.8H8.6a5 5 0 0 0 4.9 6M27 9.8h4.4a5 5 0 0 1-4.9 6" fill="none" stroke="url(#${p}g)" stroke-width="2.4"/>` +
        `<rect x="18.4" y="21.5" width="3.2" height="5.5" ${G}/>` +
        `<rect x="13.5" y="27" width="13" height="4" rx="1.6" ${G}/>` +
        '<rect x="14.5" y="9.2" width="4.4" height="6.5" rx="2.2" fill="#fff" opacity=".3"/></svg>';
  }
}

function pgBadgesHTML(earned) {
  const cells = Progress.BADGES.map(b => {
    const on = earned.includes(b.id);
    const tone = PG_BADGE_TONE[b.id] || 'blue';
    return `
      <li class="pg-badge${on ? ' is-earned' : ' is-locked'}" data-badge="${esc(b.id)}" title="${esc(b.titre + ' — ' + b.description)}">
        <span class="pg-hex${on ? ' pg-ring-' + esc(tone) : ''}" aria-hidden="true"><span class="pg-hex-in">${pgBadgeIconSVG(b.id, on)}</span></span>
        <span class="pg-badge-label">${esc(b.titre)}</span>
        <span class="pg-sr">${on ? 'Gagné' : 'Verrouillé'} — ${esc(b.description)}</span>
      </li>`;
  }).join('');
  return `<ul class="pg-badges">${cells}</ul>`;
}

// Enregistre prénom et avatar SANS toucher au reste : l'état complet est relu
// et seuls ces deux champs changent (Progress.save réécrit les deux clés).
function pgSaveProfile() {
  const input = document.getElementById('pg-prenom');
  const saisi = input ? input.value.trim().slice(0, PG_NAME_MAX) : '';
  const state = Progress.load();
  if (saisi) state.profile.prenom = saisi;                    // vide : prénom actuel conservé
  if (PG_AVATARS.includes(pgAvatarDraft)) state.profile.avatar = pgAvatarDraft;
  Progress.save(state);
  pgEdit = false;
  pgAvatarDraft = null;
  pgRender();
  prToast('✔ Profil enregistré');
}

function pgRender() {
  const { profile, progress } = Progress.load();
  const lvl = Progress.levelForXp(profile.xp);
  const earned = Progress.earnedBadges(profile, progress);
  // série telle qu'elle vaut AUJOURD'HUI (0 si un jour a été manqué)
  const serie = Progress.currentStreak(profile.streak, profile.lastDay, Progress.localISO(new Date()));
  const nbFavs = songs.filter(s => isFav(s.id)).length;
  const modules = PG_MODULE_ORDER.map(id => {
    const meta = pgModuleMeta(id);
    return `
      <li class="pg-module">
        <span class="pg-module-icon" aria-hidden="true">${lgIconSVG(id, 'pg')}</span>
        <span class="pg-module-main">
          <span class="pg-module-name">${esc(meta.titre)}</span>
          <span class="lg-track">${lgBarHTML(progress.modules[id] || 0, progress.totals[id] || 0)}</span>
        </span>
      </li>`;
  }).join('');

  document.getElementById('view-progres').innerHTML = `
    <div class="page-head">
      <h1>Progrès</h1>
      <p class="subtitle">Votre profil, votre niveau et vos badges</p>
    </div>
    ${pgEdit ? pgEditHTML(profile) : pgProfileHTML(profile, lvl)}
    <div class="pg-section">
      ${pgSectionHead('Aperçu', 'apercu', pgMore.apercu)}
      <ul class="pg-tiles">
        ${pgTileHTML('note', 'blue', progress.lecons, 'Leçons terminées')}
        ${pgTileHTML('clock', 'blue', pgMinutesLabel(progress.tempsPratiqueMin), 'Temps de pratique')}
        ${pgTileHTML('flame', 'orange', serie, 'Série actuelle (jours)')}
        ${pgTileHTML('star', 'gold', earned.length, 'Objectifs atteints')}
      </ul>
      ${pgMore.apercu ? `<dl class="pg-details">
        <div><dt>Points d'expérience au total</dt><dd>${esc(profile.xp)} XP</dd></div>
        <div><dt>Prochain niveau</dt><dd>encore ${esc(lvl.needed - lvl.intoLevel)} XP</dd></div>
        <div><dt>Meilleure série</dt><dd>${esc(profile.bestStreak)} ${profile.bestStreak > 1 ? 'jours' : 'jour'}</dd></div>
        <div><dt>Chants dans le recueil</dt><dd>${esc(songs.length)}</dd></div>
        <div><dt>Chants favoris</dt><dd>${esc(nbFavs)}</dd></div>
      </dl>` : ''}
    </div>
    <div class="pg-section">
      ${pgSectionHead('Parcours d\'apprentissage', 'parcours')}
      <ul class="pg-modules">${modules}</ul>
    </div>
    <div class="pg-section">
      ${pgSectionHead('Réalisations', 'badges', pgMore.badges)}
      <p class="pg-note">${esc(earned.length)} objectif(s) atteint(s) sur ${esc(Progress.BADGES.length)}. Touchez un badge pour savoir comment le gagner.</p>
      ${pgBadgesHTML(earned)}
      ${pgMore.badges ? `<ul class="pg-badge-list">${Progress.BADGES.map(b => `
        <li class="${earned.includes(b.id) ? 'is-earned' : ''}"><strong>${esc(b.titre)}</strong>
          <span>${esc(b.description)}</span>
          <em>${earned.includes(b.id) ? 'Gagné' : 'À débloquer'}</em></li>`).join('')}</ul>` : ''}
    </div>`;

  // « Voir tout » : détail de l'aperçu, liste des badges, ou les Leçons.
  document.getElementById('view-progres').querySelectorAll('[data-seeall]').forEach(b =>
    b.addEventListener('click', () => {
      const what = b.dataset.seeall;
      if (what === 'parcours') { renderLecons(); showView('view-lecons'); return; }
      pgMore[what] = !pgMore[what];
      pgRender();
    }));
  // Un badge touché dit comment on le gagne (l'info-bulle n'existe pas au doigt).
  const badges = document.querySelector('#view-progres .pg-badges');
  if (badges) {
    badges.addEventListener('click', e => {
      const li = e.target.closest('[data-badge]');
      const b = li && Progress.BADGES.find(x => x.id === li.dataset.badge);
      if (b) prToast(`${b.titre} : ${b.description}`);
    });
  }
  const reset = document.getElementById('pg-reset');
  if (reset) {
    reset.addEventListener('click', () => {
      if (!confirm('Remettre à zéro le niveau, les points, la série, les leçons et les badges ?\nVos chants ne sont pas touchés.')) return;
      const state = Progress.load();
      Progress.save({ profile: { prenom: state.profile.prenom, avatar: state.profile.avatar }, progress: null });
      pgEdit = false;
      pgAvatarDraft = null;
      pgRender();
      prToast('Progrès remis à zéro');
    });
  }

  const edit = document.getElementById('pg-edit');
  if (edit) edit.addEventListener('click', () => { pgEdit = true; pgAvatarDraft = null; pgRender(); });
  const cancel = document.getElementById('pg-cancel');
  if (cancel) cancel.addEventListener('click', () => { pgEdit = false; pgAvatarDraft = null; pgRender(); });
  const avatars = document.getElementById('pg-avatars');
  if (avatars) {
    avatars.addEventListener('click', e => {
      const b = e.target.closest('[data-avatar]');
      if (!b) return;
      pgAvatarDraft = b.dataset.avatar;
      // Marquage sans re-render : le prénom en cours de saisie est préservé.
      avatars.querySelectorAll('.pg-avatar-choice').forEach(c => {
        const on = c === b;
        c.classList.toggle('active', on);
        c.setAttribute('aria-pressed', String(on));
      });
    });
  }
  const form = document.getElementById('pg-form');
  if (form) form.addEventListener('submit', e => { e.preventDefault(); pgSaveProfile(); });
}

// Entrée par l'onglet : toujours en lecture, jamais un brouillon d'édition.
function renderProgres() {
  pgEdit = false;
  pgAvatarDraft = null;
  pgRender();
}

/* ---------- Recueil de démarrage ---------- */
// Premier lancement sur un appareil (aucune clé enregistrée) : on charge les
// cantiques du domaine public fournis avec l'app. Si l'utilisateur vide sa
// liste lui-même, la clé existe (tableau vide) et on ne le contredit pas.
(function seedFirstLaunch() {
  let jamaisInitialise = false;
  try { jamaisInitialise = localStorage.getItem(STORAGE_KEY) === null; } catch (e) { return; }
  if (!jamaisInitialise) return;
  fetch('recueil-demarrage.json')
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (!data || !Array.isArray(data.songs) || songs.length) return;
      songs = sanitizeSongs(data.songs);
      saveSongs();
      const listeVisible = !document.getElementById('view-list').classList.contains('hidden');
      const accueilVisible = !document.getElementById('view-accueil').classList.contains('hidden');
      if (listeVisible) renderList();
      else if (accueilVisible) renderAccueil();
    })
    .catch(() => { /* hors-ligne ou file:// : l'app démarre simplement vide */ });
})();

/* ---------- Démarrage ---------- */
// Changer d'onglet depuis l'éditeur demande d'abord s'il faut perdre les
// modifications en cours ; un onglet rouvert repart toujours du haut.
const navTo = (fn) => () => {
  if (!confirmLeaveEditor()) return;
  fn();
  window.scrollTo(0, 0);
  histPush();
};
document.getElementById('nav-accueil').addEventListener('click', navTo(() => { renderAccueil(); showView('view-accueil'); }));
document.getElementById('nav-partitions').addEventListener('click', navTo(() => { renderList(); showView('view-list'); }));
document.getElementById('nav-pratique').addEventListener('click', navTo(() => { renderPratique(); showView('view-pratique'); }));
document.getElementById('nav-lecons').addEventListener('click', navTo(() => { renderLecons(); showView('view-lecons'); }));
document.getElementById('nav-progres').addEventListener('click', navTo(() => { renderProgres(); showView('view-progres'); }));
bindAudioDelegation(document.getElementById('view-song'));
bindAudioDelegation(document.getElementById('view-chords'));
bindAudioDelegation(document.getElementById('view-pratique'));   // clavier sonore de la Pratique
bindAudioDelegation(document.getElementById('view-lecons'));     // clavier sonore du jeu guidé
renderAccueil();
showView('view-accueil');
showSplash();

/* ---------- PWA ---------- */
if ('serviceWorker' in navigator
    && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  // Une version était déjà installée : quand la nouvelle prend la main, on le
  // dit (les fichiers déjà chargés restent ceux de l'ancienne jusqu'à la
  // prochaine ouverture). Au tout premier lancement, rien à annoncer.
  const dejaInstallee = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (dejaInstallee) prToast('Mise à jour installée : rouvrez l\'app pour en profiter');
  });
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
