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
function saveSongs() { localStorage.setItem(STORAGE_KEY, JSON.stringify(songs)); }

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

/* ---------- Vues (implémentées dans les tâches suivantes) ---------- */
function renderList() {
  document.getElementById('view-list').innerHTML = '<p class="empty">Liste — à venir (Task 8)</p>';
}
function renderEditor() {
  document.getElementById('view-editor').innerHTML = '<p class="empty">Éditeur — à venir (Task 9)</p>';
}
function renderSong() {
  document.getElementById('view-song').innerHTML = '<p class="empty">Chant — à venir (Task 10)</p>';
}
function renderChordsPage() {
  document.getElementById('view-chords').innerHTML = '<p class="empty">Accords — à venir (Task 11)</p>';
}

/* ---------- Démarrage ---------- */
document.getElementById('nav-partitions').addEventListener('click', () => { renderList(); showView('view-list'); });
document.getElementById('nav-accords').addEventListener('click', () => { renderChordsPage(); showView('view-chords'); });
renderList();
showView('view-list');
