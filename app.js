'use strict';

/* ---------- État et persistance ---------- */
const STORAGE_KEY = 'cantiques.songs';
const LAST_SONG_KEY = 'pianochords.lastSong';

function loadSongs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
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
let editingId = null;    // chant en cours d'édition (null = nouveau)
let currentSongId = null;
let searchQuery = '';
let fontScale = 1;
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
function renderBody(corps, delta, useFlats, markInvalid) {
  const blocks = Chords.parseBody(corps);
  return blocks.map(block => {
    const lines = block.lines.map(segments => {
      const hasChords = segments.some(seg => seg.chordRaw);
      if (!hasChords) {
        const text = segments.map(seg => seg.text).join('');
        return `<div class="line">${text ? `<span class="seg"><span class="txt">${esc(text)}</span></span>` : ''}</div>`;
      }
      const segs = segments.map(seg => {
        let chordHtml = '<span class="chord-slot"> </span>';
        if (seg.chordRaw) {
          if (seg.chord) {
            chordHtml = `<span class="chord" data-chord="${esc(seg.chordRaw)}">${esc(Chords.renderChord(seg.chord, delta, useFlats))}</span>`;
          } else {
            chordHtml = `<span class="chord chord-invalid"${markInvalid ? ' title="Accord non reconnu"' : ''}>${esc(seg.chordRaw)}</span>`;
          }
        }
        return `<span class="seg">${chordHtml}<span class="txt">${seg.text ? esc(seg.text) : ' '}</span></span>`;
      }).join('');
      return `<div class="line">${segs}</div>`;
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
  for (const v of VIEWS) document.getElementById(v).classList.toggle('hidden', v !== id);
  const active = VIEW_TAB[id];
  for (const t of TABS) document.getElementById(t).classList.toggle('active', t === active);
}

/* ---------- Export / Import ---------- */
function exportSongs() {
  const blob = new Blob([JSON.stringify({ version: 1, songs }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'mes-cantiques.json';
  a.click();
  URL.revokeObjectURL(a.href);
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
        if (!raw || typeof raw.titre !== 'string' || typeof raw.corps !== 'string') { skipped++; continue; }
        const dup = songs.find(s => s.titre === raw.titre);
        if (dup && dup.corps === raw.corps) { skipped++; continue; }
        const origine = Number.isInteger(raw.tonaliteOrigine) ? Chords.mod12(raw.tonaliteOrigine) : 0;
        songs.push({
          id: uid(),
          titre: dup ? raw.titre + ' (importé)' : raw.titre,
          auteur: typeof raw.auteur === 'string' ? raw.auteur : '',
          reference: typeof raw.reference === 'string' ? raw.reference : '',
          categorie: typeof raw.categorie === 'string' ? raw.categorie : '',
          bpm: Number.isFinite(raw.bpm) ? raw.bpm : null,
          tags: Array.isArray(raw.tags) ? raw.tags.filter(t => typeof t === 'string') : [],
          tonaliteOrigine: origine,
          tonaliteAffichage: Number.isInteger(raw.tonaliteAffichage) ? Chords.mod12(raw.tonaliteAffichage) : origine,
          corps: raw.corps,
        });
        added++;
      }
      saveSongs();
      refreshCards();
      alert(`${added} chant(s) importé(s)` + (skipped ? `, ${skipped} ignoré(s) (doublons ou invalides)` : '') + '.');
    } catch (err) {
      alert('Fichier invalide : import annulé, aucun chant modifié.');
    }
  };
  reader.readAsText(file);
}

/* ---------- Accueil ---------- */
// Illustration décorative : clavier sobre, accord de Do majeur allumé (Do–Mi–Sol).
// Aucune image externe ; ids de dégradés préfixés « hero- » pour ne jamais
// entrer en collision avec les SVG de keyboard.js.
const HERO_ART = (() => {
  const STEP = 40.5, W_W = 37.5, X0 = 19.5, KY = 38;
  const LIT = new Set([0, 2, 4]);           // 1re, 3e et 5e touche blanche
  let keys = '';
  for (let i = 0; i < 7; i++) {
    const on = LIT.has(i);
    keys += `<rect class="wk${on ? ' key-on' : ''}"${on ? ' style="fill:url(#hero-on) #8b6bff"' : ''}` +
      ` x="${X0 + i * STEP}" y="${KY}" width="${W_W}" height="92" rx="4"/>`;
  }
  for (const i of [0, 1, 3, 4, 5]) {
    keys += `<rect class="bk" x="${18 + (i + 1) * STEP - 12}" y="${KY}" width="24" height="58" rx="3"/>`;
  }
  return '<svg class="hero-art" viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    '<defs>' +
    '<radialGradient id="hero-halo"><stop offset="0" stop-color="#7c5cff" stop-opacity=".45"/>' +
    '<stop offset="1" stop-color="#7c5cff" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="hero-on" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#8b6bff"/><stop offset="1" stop-color="#4f8cff"/></linearGradient>' +
    '</defs>' +
    '<ellipse cx="160" cy="80" rx="158" ry="70" fill="url(#hero-halo)"/>' +
    '<rect class="kbase" x="10.5" y="26.5" width="299" height="111" rx="14"/>' +
    '<rect class="krail" x="18" y="33" width="284" height="9" rx="2"/>' +
    keys + '</svg>';
})();

function openSong(id) {
  currentSongId = id;
  renderSong();
  showView('view-song');
}

// Splash screen de lancement (maquette) : plein écran à l'ouverture, disparaît
// sur « Commencer ». Il ne fait PAS partie des onglets de l'application.
function showSplash() {
  const el = document.createElement('div');
  el.id = 'splash';
  el.innerHTML = `
    <div class="splash-inner">
      <h1><span class="hero-line">Accompagnement</span><span class="hero-line hero-grad">Piano</span></h1>
      <p class="subtitle">Apprenez à jouer de magnifiques accompagnements, pas à pas.</p>
      ${HERO_ART}
      <div class="hero-cta"><button id="splash-start" class="btn btn-primary">Commencer</button></div>
    </div>`;
  document.body.appendChild(el);
  document.getElementById('splash-start').addEventListener('click', () => {
    el.classList.add('splash-out');
    setTimeout(() => el.remove(), 350);
  });
}

function renderAccueil() {
  const profile = Progress.load().profile;
  const niveau = Progress.levelForXp(profile.xp).level;
  const last = loadLastSong();
  const lastSong = last ? getSong(last.id) : null;   // le chant a pu être supprimé
  document.getElementById('view-accueil').innerHTML = `
    <div class="profile-strip">
      <span class="profile-avatar" aria-hidden="true">${esc(profile.avatar)}</span>
      <span class="profile-name">${esc(profile.prenom)}</span>
      <span class="badge profile-level">Niveau ${esc(niveau)}</span>
    </div>
    <div class="page-head">
      <h1>Accueil</h1>
      <p class="subtitle">Bon retour ! Reprenez là où vous vous étiez arrêté.</p>
    </div>
    ${lastSong ? `
    <div class="home-section">
      <h2>Reprendre</h2>
      <button id="ac-resume" class="home-card home-card-resume">
        <span class="home-card-title">▶ ${esc(lastSong.titre)}</span>
        <span class="home-card-note">Reprendre le dernier chant ouvert</span>
      </button>
    </div>` : ''}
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
  document.getElementById('ac-pratique').addEventListener('click', () => { renderPratique(); showView('view-pratique'); });
  document.getElementById('ac-dict').addEventListener('click', () => { renderChordsPage(); showView('view-chords'); });
}

/* ---------- Vues (implémentées dans les tâches suivantes) ---------- */
function cardHTML(s) {
  return `
    <article class="card" data-id="${esc(s.id)}">
      <div class="card-head">
        <h3 class="card-title" data-action="open">${esc(s.titre)}</h3>
        <span class="badge">${keyLabel(s.tonaliteOrigine)}</span>
      </div>
      ${s.auteur ? `<p class="card-author">${esc(s.auteur)}</p>` : ''}
      <div class="card-meta">
        ${s.bpm ? `<span class="meta">🕐 ${esc(s.bpm)} BPM</span>` : ''}
        ${s.categorie ? `<span class="chip chip-cat">${esc(s.categorie)}</span>` : ''}
        ${(s.tags || []).map(t => `<span class="chip">${esc(t)}</span>`).join('')}
      </div>
      <div class="card-actions">
        <button class="btn btn-small" data-action="open">Ouvrir</button>
        <button class="btn btn-small" data-action="edit">Modifier</button>
        <button class="btn btn-small btn-danger" data-action="delete">Supprimer</button>
      </div>
    </article>`;
}

function refreshCards() {
  const q = searchQuery.toLowerCase();
  const list = songs
    .filter(s => (s.titre + ' ' + (s.auteur || '')).toLowerCase().includes(q))
    .sort((a, b) => (a.titre || '').localeCompare(b.titre || '', 'fr'));
  const emptyMsg = songs.length === 0
    ? '<p class="empty">Aucun chant. Cliquez sur « + Nouveau morceau » pour commencer, ou importez un recueil.</p>'
    : `<p class="empty">Aucun résultat pour « ${esc(searchQuery)} ».</p>`;
  document.querySelector('#view-list .cards').innerHTML =
    list.map(cardHTML).join('') || emptyMsg;
}

function renderList() {
  document.getElementById('view-list').innerHTML = `
    <div class="page-head">
      <h1>🎵 Mes Partitions</h1>
      <p class="subtitle">Gérez vos morceaux et accords de piano</p>
    </div>
    <div class="toolbar">
      <input id="search" type="search" placeholder="Rechercher un morceau…" value="${esc(searchQuery)}">
      <button id="btn-new" class="btn btn-primary">+ Nouveau morceau</button>
    </div>
    <div class="cards"></div>
    <div class="io-bar">
      <button id="btn-export" class="btn">⬇ Exporter le recueil</button>
      <button id="btn-import" class="btn">⬆ Importer</button>
      <input id="import-file" type="file" accept=".json,application/json" hidden>
    </div>`;
  refreshCards();
  document.getElementById('search').addEventListener('input', e => {
    searchQuery = e.target.value;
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
    const id = btn.closest('.card').dataset.id;
    const song = getSong(id);
    if (!song) return;
    if (btn.dataset.action === 'open') {
      currentSongId = id;
      renderSong();
      showView('view-song');
    } else if (btn.dataset.action === 'edit') {
      editingId = id;
      renderEditor();
      showView('view-editor');
    } else if (btn.dataset.action === 'delete') {
      if (confirm(`Supprimer « ${song.titre} » ?`)) {
        songs = songs.filter(s => s.id !== id);
        saveSongs();
        refreshCards();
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
    refresh();
  });

  const backToList = () => { renderList(); showView('view-list'); };
  document.getElementById('ed-cancel').addEventListener('click', backToList);
  document.getElementById('ed-back').addEventListener('click', backToList);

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
      if (keyChanged) song.tonaliteAffichage = data.tonaliteOrigine;
      currentSongId = song.id;
    } else {
      const song = { id: uid(), ...data, tonaliteAffichage: data.tonaliteOrigine };
      songs.push(song);
      currentSongId = song.id;
      Progress.addXp(Progress.XP_EVENTS.songAdded);   // +10 XP par nouveau chant
    }
    saveSongs();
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
  const HINTS = ['fondamentale à la basse', 'tierce à la basse', 'quinte à la basse', 'septième à la basse'];
  return `<h2 class="diag-name">${esc(name)}</h2>` + positions.map((p, i) => {
    // Les notes voyagent en JSON dans l'attribut : la délégation de clic les
    // relit sans dépendre de l'ordre de rendu des positions.
    const notes = esc(JSON.stringify(p.notes));
    return `
    <div class="position">
      <h4>${esc(p.label)}${HINTS[i] ? ` <span class="pos-hint">· ${HINTS[i]}</span>` : ''}</h4>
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

function renderSong() {
  const s = getSong(currentSongId);
  if (!s) { renderList(); showView('view-list'); return; }
  saveLastSong(s);
  const delta = Chords.mod12(s.tonaliteAffichage - s.tonaliteOrigine);
  const signed = delta > 6 ? delta - 12 : delta;
  const useFlats = Chords.keyUsesFlats(s.tonaliteAffichage);
  const options = Chords.KEYS.map(k =>
    `<option value="${k.pc}"${k.pc === s.tonaliteAffichage ? ' selected' : ''}>${k.label}${k.pc === s.tonaliteOrigine ? ' (originale)' : ''}</option>`).join('');
  // Accords du chant tels qu'ils sont AFFICHÉS (delta et bémols courants) :
  // le bouton n'apparaît que s'il y a de quoi pratiquer.
  const practiceItems = Pratique.songProgression(s.corps, delta, useFlats);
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
        <button id="sv-down" class="btn btn-small" title="Un demi-ton plus bas">▼</button>
        <span class="delta">${signed > 0 ? '+' + signed : signed}</span>
        <button id="sv-up" class="btn btn-small" title="Un demi-ton plus haut">▲</button>
      </span>
      <span class="fontsize">
        <button id="sv-smaller" class="btn btn-small">A−</button>
        <button id="sv-bigger" class="btn btn-small">A+</button>
      </span>
    </div>
    ${practiceItems.length ? `<div class="song-actions">
      <button id="sv-practice" class="btn btn-primary">🎹 Pratiquer ces accords</button>
      <span class="meta">${esc(practiceItems.map(it => it.label).join(' · '))}</span>
    </div>` : ''}
    <div id="sv-body" class="song-body" style="font-size:${fontScale}em">${renderBody(s.corps, delta, useFlats, false)}</div>
    <div id="sv-panel" class="diagram-panel hidden"></div>`;

  const setKey = (pc) => {
    s.tonaliteAffichage = Chords.mod12(pc);
    saveSongs();
    renderSong();
  };
  document.getElementById('sv-key').addEventListener('change', e => setKey(Number(e.target.value)));
  document.getElementById('sv-down').addEventListener('click', () => setKey(s.tonaliteAffichage - 1));
  document.getElementById('sv-up').addEventListener('click', () => setKey(s.tonaliteAffichage + 1));
  document.getElementById('sv-smaller').addEventListener('click', () => {
    fontScale = Math.max(0.7, Math.round((fontScale - 0.1) * 10) / 10);
    document.getElementById('sv-body').style.fontSize = fontScale + 'em';
  });
  document.getElementById('sv-bigger').addEventListener('click', () => {
    fontScale = Math.min(1.8, Math.round((fontScale + 0.1) * 10) / 10);
    document.getElementById('sv-body').style.fontSize = fontScale + 'em';
  });
  if (practiceItems.length) {
    document.getElementById('sv-practice').addEventListener('click', () =>
      openPratiqueForSong(s, practiceItems, useFlats));
  }
  document.getElementById('btn-back').addEventListener('click', () => { renderList(); showView('view-list'); });
  document.getElementById('btn-song-edit').addEventListener('click', () => {
    editingId = s.id;
    renderEditor();
    showView('view-editor');
  });
  document.getElementById('sv-body').addEventListener('click', e => {
    const el = e.target.closest('.chord[data-chord]');
    if (!el) return;
    const chord = Chords.parseChord(el.dataset.chord);
    if (!chord) return;
    const panel = document.getElementById('sv-panel');
    panel.innerHTML = `
      <div class="diag-head"><span></span><button id="sv-panel-close" class="btn btn-small">✕ Fermer</button></div>
      ${diagramsHTML(chord, delta, useFlats)}`;
    panel.classList.remove('hidden');
    document.getElementById('sv-panel-close').addEventListener('click', () => panel.classList.add('hidden'));
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
}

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
    <button class="btn btn-link" id="ch-back">← Leçons</button>
    <div class="page-head">
      <h1>🎹 Dictionnaire d'accords</h1>
      <p class="subtitle">Choisissez un accord pour voir comment le jouer</p>
    </div>
    <div class="picker">
      <div class="picker-row">${rootBtns}</div>
      <div class="picker-row">${sufBtns}</div>
    </div>
    <div class="diagram-panel">${diagramsHTML({ root: dictRoot, suffix: dictSuffix, bass: null }, 0, useFlats)}</div>`;
  // Le dictionnaire appartient à l'onglet Leçons (VIEW_TAB) : son retour y ramène.
  document.getElementById('ch-back').addEventListener('click', () => {
    renderLecons();
    showView('view-lecons');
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
const PR_BEATS = 4;                        // temps par mesure (un accord par mesure)
const PR_BPM_MIN = 40, PR_BPM_MAX = 200, PR_BPM_STEP = 4;
const PR_SESSION_BARS = 4;                 // mesures minimales pour valider une session
const PR_TOAST_MS = 2600;

// État de l'écran — mémoire de session : rien n'est persisté.
const pr = {
  presetId: 'pop',
  keyPc: 0,
  bpm: 80,
  mainGauche: false,
  arpege: false,
  chant: null,      // progression venue d'un chant : { titre, items, keyPc, useFlats }
  index: 0,         // accord courant dans la progression
};
let prRun = null;          // lecture en cours : { metro, bars, startedMs }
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

/* ---------- Rafraîchissements ciblés (jamais de re-render pendant la lecture) ---------- */
// Tous ces helpers sont sans effet si l'écran n'est pas rendu : un callback
// tardif ne peut ni lever d'exception ni ressusciter du DOM disparu.
function prRefreshCurrent() {
  const nameEl = document.getElementById('pr-name');
  if (!nameEl) return;
  const items = prItems();
  const cur = items[pr.index] || null;
  // textContent partout : les libellés d'accords ne sont jamais interprétés en HTML.
  nameEl.textContent = cur ? cur.label : '—';
  const notesEl = document.getElementById('pr-notes');
  if (notesEl) notesEl.textContent = cur ? 'Notes : ' + prNoteNames(cur) : '';
  const kbd = document.getElementById('pr-kbd');
  if (kbd) kbd.innerHTML = cur ? Keyboard.render(cur.notes, null, prUseFlats(), Chords.noteName) : '';
  document.querySelectorAll('#pr-chips .pr-chip').forEach((c, i) => {
    const on = i === pr.index;
    c.classList.toggle('is-current', on);
    if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
  });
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
  const bar = PR_BEATS * 60 / pr.bpm;                       // durée d'une mesure (s)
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
function prOnBeat(beatIndex, barBeat) {
  if (barBeat === 0) {
    const items = prItems();
    if (items.length) {
      pr.index = Math.floor(beatIndex / PR_BEATS) % items.length;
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
  const metro = PianoAudio.createMetronome({ bpm: pr.bpm, beatsPerBar: PR_BEATS, onBeat: prOnBeat });
  metro.start();
  if (!metro.running) { metro.stop(); return; }   // sans Web Audio : on reste à l'arrêt
  prRun = { metro, bars: 0, startedMs: Date.now() };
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
}

// Session validée à partir de 4 mesures jouées : +20 XP, série du jour, temps cumulé.
function prFinishSession(run) {
  if (!run || run.bars < PR_SESSION_BARS) return;
  const minutes = Math.max(1, Math.round((Date.now() - run.startedMs) / 60000));
  const state = Progress.practiceDone(minutes, new Date().toISOString().slice(0, 10));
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
  const stepped = Math.round(n / PR_BPM_STEP) * PR_BPM_STEP;
  pr.bpm = Math.min(PR_BPM_MAX, Math.max(PR_BPM_MIN, stepped));
  const out = document.getElementById('pr-bpm');
  if (out) out.textContent = String(pr.bpm);
  if (prRun) prRun.metro.setBpm(pr.bpm);      // le tempo change sans couper la lecture
}
function prToggleOption(field, btn) {
  pr[field] = !pr[field];
  btn.classList.toggle('active', pr[field]);
  btn.setAttribute('aria-pressed', String(pr[field]));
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
    <div class="page-head">
      <h1>🎹 Pratique</h1>
      <p class="subtitle">Enchaînez une progression d'accords au métronome</p>
    </div>
    <div class="toolbar pr-pickers">
      <label>Progression <select id="pr-preset">${presetOptions}</select></label>
      <label>Tonalité <select id="pr-key"${isChant ? ' disabled title="Tonalité d\'affichage du chant"' : ''}>${keyOptions}</select></label>
    </div>
    <p class="pr-desc">${esc(desc)}</p>
    <div id="pr-chips" class="pr-chips">${items.map((it, i) =>
      `<button type="button" class="pr-chip${i === pr.index ? ' is-current' : ''}"${i === pr.index ? ' aria-current="true"' : ''} data-i="${i}">${esc(it.label)}</button>`).join('')}</div>
    <div class="pr-stage">
      <div class="pr-now">
        <span class="pr-now-label">Accord courant</span>
        <span id="pr-name" class="pr-name">${esc(cur ? cur.label : '—')}</span>
        <p id="pr-notes" class="pr-notes">${cur ? 'Notes : ' + esc(prNoteNames(cur)) : ''}</p>
      </div>
      <div id="pr-kbd" class="pr-kbd">${cur ? Keyboard.render(cur.notes, null, useFlats, Chords.noteName) : ''}</div>
    </div>
    <div class="pr-panel">
      <div id="pr-beats" class="pr-beats" aria-hidden="true">${'<span class="pr-beat"></span>'.repeat(PR_BEATS)}</div>
      <div class="pr-transport">
        <button type="button" id="pr-play" class="pr-play" aria-pressed="false" aria-label="Lancer la lecture">
          <span class="pr-play-icon" aria-hidden="true">▶</span>
        </button>
        <div class="pr-bpm">
          <button type="button" id="pr-bpm-down" class="btn pr-step" aria-label="Ralentir de 4 BPM">−</button>
          <span class="pr-bpm-read"><strong id="pr-bpm">${esc(pr.bpm)}</strong><small>BPM</small></span>
          <button type="button" id="pr-bpm-up" class="btn pr-step" aria-label="Accélérer de 4 BPM">+</button>
        </div>
      </div>
      <div class="pr-toggles">
        <button type="button" id="pr-left" class="pr-toggle${pr.mainGauche ? ' active' : ''}" aria-pressed="${pr.mainGauche}">🖐 Main gauche</button>
        <button type="button" id="pr-arp" class="pr-toggle${pr.arpege ? ' active' : ''}" aria-pressed="${pr.arpege}">♪ Arpège</button>
      </div>
      <p class="pr-hint">Un accord par mesure · les touches du clavier se jouent au doigt.</p>
    </div>`;

  document.getElementById('pr-preset').addEventListener('change', e => {
    pr.presetId = e.target.value;
    pr.index = 0;
    renderPratique();
  });
  document.getElementById('pr-key').addEventListener('change', e => {
    pr.keyPc = Chords.mod12(Number(e.target.value));
    pr.index = 0;
    renderPratique();
  });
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

   Modèle de progression assumé : progress.js compte un NOMBRE d'items faits,
   pas un identifiant par item. Les items d'une liste sont donc considérés
   « faits » du haut vers le bas (les `done` premiers), et « ✔ Fait » avance
   simplement le compteur. C'est une approximation : marquer le 5e item alors
   que le compteur vaut 0 cochera visuellement le 1er. Acceptée telle quelle —
   les parcours sont pensés pour être suivis dans l'ordre.
   ========================================================================= */
const LG_CHORD_GAP = 0.6;      // secondes entre deux accords d'une écoute
const LG_RH_BARS = 2;          // mesures jouées par un motif de rythme
const LG_ERR_MS = 300;         // durée du marquage rouge d'une fausse touche
const LG_WIN_MS = 750;         // glow de succès avant de passer à l'exercice suivant

const lg = { module: null, won: false };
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
  return { done: g.modules[moduleId] || 0, total: g.totals[moduleId] || 0 };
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

/* ---------- Accueil : les 4 cartes ---------- */
function lgHomeHTML() {
  const g = Progress.load().progress;
  const cards = Lecons.MODULES.map(m => {
    const done = g.modules[m.id] || 0, total = g.totals[m.id] || 0;
    return `
      <button type="button" class="lg-card" data-module="${esc(m.id)}">
        <span class="lg-icon" aria-hidden="true">${esc(m.icone)}</span>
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
      <h1>📚 Leçons</h1>
      <p class="subtitle">Choisissez un module</p>
    </div>
    <div class="lg-modules">${cards}</div>`;
}

/* ---------- Module Accords ---------- */
function lgAccordsHTML(mod) {
  const { done, total } = lgCounts(mod.id);
  const items = Lecons.ACCORDS_ITEMS.map((it, i) => {
    const isDone = i < done;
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
  const { done, total } = lgCounts(mod.id);
  const items = Lecons.PROGRESSIONS_ITEMS.map((it, i) => {
    const isDone = i < done;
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
  const { done, total } = lgCounts(mod.id);
  const items = Lecons.RYTHMES_ITEMS.map((it, i) => {
    const isDone = i < done;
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
// L'exercice courant est le premier non fait : le compteur du module EST
// l'index de progression du jeu.
function lgGameItem() {
  return Lecons.PRATIQUE_ITEMS[lgCounts('pratique').done] || null;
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
  if (!item) return head + lgFullHTML(done, total);
  const useFlats = Chords.keyUsesFlats(item.root);
  const chord = { root: item.root, suffix: item.suffix, bass: null };
  const expected = lgGameExpected(item);
  const noms = expected.map(n => Chords.noteName(n % 12, useFlats)).join(' – ');
  return head + `
    <div class="lg-game" id="lg-game">
      <span class="lg-game-label">Jouez cet accord</span>
      <span class="lg-game-name">${esc(Chords.renderChord(chord, 0, useFlats))}</span>
      <p class="lg-game-pos">${esc(noms)}</p>
      <p class="lg-game-consigne">${esc(item.consigne)}</p>
      <div class="lg-kbd" id="lg-kbd">${Keyboard.render([], null, useFlats, Chords.noteName)}</div>
      <p class="lg-hint">Maintenez les touches jusqu'à ce que toutes soient illuminées (${esc(expected.length)} touches).</p>
      <div class="lg-game-actions">
        <button type="button" class="btn" id="lg-reset">↺ Réinitialiser</button>
      </div>
      <p class="lg-game-step">Exercice ${esc(done + 1)} sur ${esc(total)}</p>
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
  path.setAttribute('style', `fill:${ids.grad ? `url(#${ids.grad}) ` : ''}#8b6bff;stroke:#4f8cff`);
  if (ids.glow) path.setAttribute('filter', `url(#${ids.glow})`);
  path.classList.add('lg-sel');
}

function lgOnKeyClick(e) {
  const key = e.target.closest('[data-note]');
  if (!key) return;
  const note = Number(key.getAttribute('data-note'));
  if (!Number.isFinite(note)) return;
  if (lg.won) return;                    // succès en cours : le clavier se fige
  const item = lgGameItem();
  if (!item) return;
  const expected = lgGameExpected(item);
  if (!expected.includes(note)) {
    lgMarkKey(key, 'err');
    lgTimers.push(setTimeout(() => lgMarkKey(key, 'none'), LG_ERR_MS));
    return;
  }
  if (lgPicked.has(note)) { lgPicked.delete(note); lgMarkKey(key, 'none'); return; }
  lgPicked.add(note);
  lgMarkKey(key, 'sel');
  if (expected.every(n => lgPicked.has(n))) lgGameWin();
}

function lgGameWin() {
  lg.won = true;
  const stage = document.getElementById('lg-game');
  if (stage) stage.classList.add('is-win');
  const r = Progress.completeItem('pratique');
  prToast('✔ Bien joué !' + (r.moduleComplete
    ? ` · module terminé, +${Progress.XP_EVENTS.lessonDone} XP` : ''));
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
      const r = Progress.completeItem(lg.module);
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
  if (back) back.addEventListener('click', () => { lg.module = null; lgRender(); });
  const cards = root.querySelector('.lg-modules');
  if (cards) {
    cards.addEventListener('click', e => {
      const card = e.target.closest('.lg-card');
      if (!card) return;
      lg.module = card.dataset.module;     // valeur inconnue → lgRender rend l'accueil
      lgRender();
    });
  }
  const list = root.querySelector('.lg-list');
  if (list) list.addEventListener('click', lgOnListClick);
  const kbd = document.getElementById('lg-kbd');
  if (kbd) kbd.addEventListener('click', lgOnKeyClick);
  const reset = document.getElementById('lg-reset');
  if (reset) reset.addEventListener('click', lgRender);
}

// Entrée par l'onglet : on repart toujours de l'accueil des modules.
function renderLecons() {
  lg.module = null;
  lgRender();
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

function pgTileHTML(icon, valeur, libelle) {
  return `
    <li class="pg-tile">
      <span class="pg-tile-icon" aria-hidden="true">${esc(icon)}</span>
      <span class="pg-tile-value">${esc(valeur)}</span>
      <span class="pg-tile-label">${esc(libelle)}</span>
    </li>`;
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
      <span class="pg-hex-level" aria-hidden="true"><small>Niveau</small><strong>${esc(lvl.level)}</strong></span>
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
    </form>`;
}

function pgBadgesHTML(earned) {
  const cells = Progress.BADGES.map(b => {
    const on = earned.includes(b.id);
    return `
      <li class="pg-badge${on ? ' is-earned' : ' is-locked'}" title="${esc(b.titre + ' — ' + b.description)}">
        <span class="pg-hex" aria-hidden="true"><span class="pg-hex-emoji">${esc(on ? b.emoji : '🔒')}</span></span>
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
  const modules = PG_MODULE_ORDER.map(id => {
    const meta = pgModuleMeta(id);
    return `
      <li class="pg-module">
        <span class="pg-module-icon" aria-hidden="true">${esc(meta.icone)}</span>
        <span class="pg-module-main">
          <span class="pg-module-name">${esc(meta.titre)}</span>
          <span class="lg-track">${lgBarHTML(progress.modules[id] || 0, progress.totals[id] || 0)}</span>
        </span>
      </li>`;
  }).join('');

  document.getElementById('view-progres').innerHTML = `
    <div class="page-head">
      <h1>📈 Progrès</h1>
      <p class="subtitle">Votre profil, votre niveau et vos badges</p>
    </div>
    ${pgEdit ? pgEditHTML(profile) : pgProfileHTML(profile, lvl)}
    <div class="pg-section">
      <h2>Aperçu</h2>
      <ul class="pg-tiles">
        ${pgTileHTML('📚', progress.lecons, 'Leçons terminées')}
        ${pgTileHTML('⏱', pgMinutesLabel(progress.tempsPratiqueMin), 'Temps de pratique')}
        ${pgTileHTML('🔥', profile.streak, 'Série actuelle (jours)')}
        ${pgTileHTML('⭐', earned.length, 'Objectifs atteints')}
      </ul>
    </div>
    <div class="pg-section">
      <h2>Parcours d'apprentissage</h2>
      <ul class="pg-modules">${modules}</ul>
    </div>
    <div class="pg-section">
      <h2>Réalisations</h2>
      <p class="pg-note">${esc(earned.length)} objectif(s) atteint(s) sur ${esc(Progress.BADGES.length)}.</p>
      ${pgBadgesHTML(earned)}
    </div>`;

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

/* ---------- Démarrage ---------- */
document.getElementById('nav-accueil').addEventListener('click', () => { renderAccueil(); showView('view-accueil'); });
document.getElementById('nav-partitions').addEventListener('click', () => { renderList(); showView('view-list'); });
document.getElementById('nav-pratique').addEventListener('click', () => { renderPratique(); showView('view-pratique'); });
document.getElementById('nav-lecons').addEventListener('click', () => { renderLecons(); showView('view-lecons'); });
document.getElementById('nav-progres').addEventListener('click', () => { renderProgres(); showView('view-progres'); });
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
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
