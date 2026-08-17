'use strict';

/* =========================================================================
   Progressions d'accords du mode Pratique — données + logique PURE.

   Aucun DOM, aucun son, aucune horloge : tout est testable en Node
   (tests/pratique.test.js). L'écran (app.js) se contente d'afficher ce que
   ces fonctions rendent et de le confier à PianoAudio.

   Un « degré » est un OFFSET en demi-tons depuis la tonique (+ un suffixe) :
   c'est ce qui permet de rendre la même progression dans les 12 tonalités
   sans table de correspondance.
   ========================================================================= */

(function () {
  // chords.js est chargé avant nous dans la page ; en Node il est requis.
  // Résolution paresseuse : ni l'ordre des balises <script> ni le cache de
  // require ne peuvent nous prendre au dépourvu.
  let chordsCache = null;
  function C() {
    if (chordsCache) return chordsCache;
    const g = typeof globalThis !== 'undefined' ? globalThis : null;
    if (g && g.Chords) { chordsCache = g.Chords; return chordsCache; }
    if (typeof require === 'function') { chordsCache = require('./chords.js'); return chordsCache; }
    return null;
  }

  const MAX_SONG_CHORDS = 8;   // au-delà, les puces ne tiennent plus sur mobile

  const d = (offset, suffix) => ({ offset, suffix });

  /* -----------------------------------------------------------------------
     Catalogue : des progressions qui servent VRAIMENT à accompagner un
     cantique, nommées en chiffrage romain (majuscule = majeur, minuscule =
     mineur) avec un surnom parlant.
     ----------------------------------------------------------------------- */
  const PRESETS = [
    {
      id: 'cadence',
      nom: 'I – IV – V – I (cadence classique)',
      description: 'La respiration de base : tonique, sous-dominante, dominante, retour au repos.',
      degres: [d(0, ''), d(5, ''), d(7, ''), d(0, '')],
    },
    {
      id: 'pop',
      nom: 'I – V – vi – IV (pop louange)',
      description: 'La tournure la plus jouée des chants de louange modernes.',
      degres: [d(0, ''), d(7, ''), d(9, 'm'), d(5, '')],
    },
    {
      id: 'vi-iv-i-v',
      nom: 'vi – IV – I – V',
      description: 'La même boucle commencée sur le relatif mineur : plus intérieure.',
      degres: [d(9, 'm'), d(5, ''), d(0, ''), d(7, '')],
    },
    {
      id: 'annees50',
      nom: 'I – vi – IV – V (années 50)',
      description: 'Le balancement doux des vieux cantiques et des ballades.',
      degres: [d(0, ''), d(9, 'm'), d(5, ''), d(7, '')],
    },
    {
      id: 'jazz',
      nom: 'II – V – I (jazz doux)',
      description: 'Enchaînement à trois accords enrichis, très chaud sous les doigts.',
      degres: [d(2, 'm7'), d(7, '7'), d(0, 'maj7')],
    },
    {
      id: 'balancement',
      nom: 'I – IV (balancement)',
      description: 'Deux accords seulement : l\'exercice idéal pour débuter au métronome.',
      degres: [d(0, ''), d(5, '')],
    },
    {
      id: 'canon',
      nom: 'I – V – vi – iii – IV – I – IV – V (canon)',
      description: 'La descente du canon de Pachelbel, huit accords pleins de mouvement.',
      degres: [d(0, ''), d(7, ''), d(9, 'm'), d(4, 'm'), d(5, ''), d(0, ''), d(5, ''), d(7, '')],
    },
  ];

  function presetById(id) {
    return PRESETS.find(p => p.id === id) || null;
  }

  // Un élément de progression : ce qu'il faut pour AFFICHER (label),
  // pour ouvrir le dictionnaire (chord) et pour JOUER (notes).
  function item(chords, chord, delta, useFlats) {
    const positions = chords.chordPositions(chord, delta);
    if (!positions || !positions.length) return null;
    return {
      label: chords.renderChord(chord, delta, useFlats),
      chord,
      notes: positions[0].notes,        // position fondamentale
    };
  }

  /* -----------------------------------------------------------------------
     buildProgression(preset | id, keyPc) → éléments prêts à afficher/jouer,
     nommés en français dans la tonalité demandée (bémols si la tonalité en
     utilise : Mib, Lab, Sib…).
     ----------------------------------------------------------------------- */
  function buildProgression(preset, keyPc) {
    const chords = C();
    if (!chords) return [];
    const p = typeof preset === 'string' ? presetById(preset) : preset;
    if (!p || !Array.isArray(p.degres)) return [];
    const key = chords.mod12(Number.isFinite(Number(keyPc)) ? Number(keyPc) : 0);
    const useFlats = chords.keyUsesFlats(key);
    const out = [];
    for (const deg of p.degres) {
      if (!deg || !Number.isFinite(deg.offset)) continue;
      const chord = { root: chords.mod12(key + deg.offset), suffix: String(deg.suffix || ''), bass: null };
      const it = item(chords, chord, 0, useFlats);
      if (it) out.push(it);
    }
    return out;
  }

  /* -----------------------------------------------------------------------
     songProgression(corps, delta, useFlats) → les accords UNIQUES du chant,
     dans leur ordre d'apparition (8 au maximum). Les jetons non reconnus
     sont ignorés, les doublons (même fondamentale, même suffixe, même
     basse — quelle que soit l'orthographe) fusionnés.
     ----------------------------------------------------------------------- */
  function songProgression(corps, delta, useFlats) {
    const chords = C();
    if (!chords || typeof corps !== 'string' || !corps) return [];
    const dl = Number.isFinite(delta) ? delta : 0;
    const seen = new Set();
    const out = [];
    for (const block of chords.parseBody(corps)) {
      for (const line of block.lines) {
        for (const seg of line) {
          const ch = seg.chord;
          if (!ch) continue;                       // pas d'accord, ou accord non reconnu
          const key = ch.root + '|' + ch.suffix + '|' + (ch.bass === null || ch.bass === undefined ? '-' : ch.bass);
          if (seen.has(key)) continue;
          const it = item(chords, { root: ch.root, suffix: ch.suffix, bass: ch.bass ?? null }, dl, !!useFlats);
          if (!it) continue;                       // suffixe sans diagramme : injouable ici
          seen.add(key);
          out.push(it);
          if (out.length >= MAX_SONG_CHORDS) return out;
        }
      }
    }
    return out;
  }

  const Pratique = { PRESETS, MAX_SONG_CHORDS, presetById, buildProgression, songProgression };
  if (typeof module !== 'undefined' && module.exports) module.exports = Pratique;
  else (typeof window !== 'undefined' ? window : globalThis).Pratique = Pratique;
})();
