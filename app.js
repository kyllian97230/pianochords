'use strict';

/* ---------- État et persistance ---------- */
const STORAGE_KEY = 'cantiques.songs';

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
const VIEWS = ['view-list', 'view-editor', 'view-song', 'view-chords'];
function showView(id) {
  for (const v of VIEWS) document.getElementById(v).classList.toggle('hidden', v !== id);
  document.getElementById('nav-partitions').classList.toggle('active', id !== 'view-chords');
  document.getElementById('nav-accords').classList.toggle('active', id === 'view-chords');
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
  return `<h2 class="diag-name">${esc(name)}</h2>` + positions.map((p, i) => `
    <div class="position">
      <h4>${esc(p.label)}${HINTS[i] ? ` <span class="pos-hint">· ${HINTS[i]}</span>` : ''}</h4>
      <div class="position-body">${Keyboard.render(p.notes, p.fingering, useFlats, Chords.noteName)}${Keyboard.hand(p.fingering)}</div>
      <p class="notes-caption">${p.notes.map(n => Chords.noteName(n, useFlats)).join(' - ')}</p>
    </div>`).join('');
}

function renderSong() {
  const s = getSong(currentSongId);
  if (!s) { renderList(); showView('view-list'); return; }
  const delta = Chords.mod12(s.tonaliteAffichage - s.tonaliteOrigine);
  const signed = delta > 6 ? delta - 12 : delta;
  const useFlats = Chords.keyUsesFlats(s.tonaliteAffichage);
  const options = Chords.KEYS.map(k =>
    `<option value="${k.pc}"${k.pc === s.tonaliteAffichage ? ' selected' : ''}>${k.label}${k.pc === s.tonaliteOrigine ? ' (originale)' : ''}</option>`).join('');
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
    <div class="page-head">
      <h1>🎹 Dictionnaire d'accords</h1>
      <p class="subtitle">Choisissez un accord pour voir comment le jouer</p>
    </div>
    <div class="picker">
      <div class="picker-row">${rootBtns}</div>
      <div class="picker-row">${sufBtns}</div>
    </div>
    <div class="diagram-panel">${diagramsHTML({ root: dictRoot, suffix: dictSuffix, bass: null }, 0, useFlats)}</div>`;
  document.querySelectorAll('#view-chords .root-btn').forEach(b =>
    b.addEventListener('click', () => { dictRoot = Number(b.dataset.root); renderChordsPage(); }));
  document.querySelectorAll('#view-chords .suf-btn').forEach(b =>
    b.addEventListener('click', () => { dictSuffix = b.dataset.suffix; renderChordsPage(); }));
}

/* ---------- Démarrage ---------- */
document.getElementById('nav-partitions').addEventListener('click', () => { renderList(); showView('view-list'); });
document.getElementById('nav-accords').addEventListener('click', () => { renderChordsPage(); showView('view-chords'); });
renderList();
showView('view-list');

/* ---------- PWA ---------- */
if ('serviceWorker' in navigator
    && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
