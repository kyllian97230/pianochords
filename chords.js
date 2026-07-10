'use strict';

(function () {
  // Ordre important : jetons les plus longs d'abord (analyse gloutonne).
  const ROOT_TOKENS = [
    ['sol', 7], ['do', 0], ['ré', 2], ['re', 2], ['mi', 4], ['fa', 5], ['la', 9], ['si', 11],
    ['c', 0], ['d', 2], ['e', 4], ['f', 5], ['g', 7], ['a', 9], ['b', 11],
  ];

  // Liste blanche assumée : °, min, M seul, bb/x (doubles altérations), 7b9… ne sont pas reconnus.
  const SUFFIXES = new Set(['', 'm', '2', '4', '5', '6', '7', '9', '11', '13',
    'm6', 'm7', 'm9', 'maj7', 'M7', '7M', 'sus2', 'sus4', '7sus4',
    'dim', 'dim7', 'aug', '+', 'add9', 'm7b5']);

  function mod12(n) { return ((n % 12) + 12) % 12; }

  // Rend LA LISTE de tous les matchs possibles { pc, length } en début de chaîne,
  // dans l'ordre de ROOT_TOKENS (altération #/b appliquée le cas échéant).
  function parseNoteCandidates(s) {
    const lower = s.toLowerCase();
    const candidates = [];
    for (const [tok, pc] of ROOT_TOKENS) {
      if (lower.startsWith(tok)) {
        let length = tok.length, val = pc;
        const acc = lower[length];
        if (acc === '#') { val = mod12(val + 1); length++; }
        else if (acc === 'b') { val = mod12(val - 1); length++; }
        candidates.push({ pc: val, length });
      }
    }
    return candidates;
  }

  // Analyse une note en début de chaîne ; rend { pc, length } ou null.
  function parseNote(s) {
    return parseNoteCandidates(s)[0] ?? null;
  }

  // Analyse un accord complet ; rend { root, suffix, bass } ou null.
  function parseChord(token) {
    if (typeof token !== 'string') return null;
    const raw = token.trim();
    if (!raw) return null;
    const slash = raw.indexOf('/');
    const main = slash === -1 ? raw : raw.slice(0, slash);
    const bassRaw = slash === -1 ? null : raw.slice(slash + 1);
    // Essaie chaque candidat racine : le premier dont le suffixe résiduel est connu gagne
    // (ex. « Faug » : « fa »+« ug » échoue, mais « f »+« aug » réussit).
    let note = null, suffix = null;
    for (const cand of parseNoteCandidates(main)) {
      const rest = main.slice(cand.length);
      if (SUFFIXES.has(rest)) { note = cand; suffix = rest; break; }
    }
    if (!note) return null;
    let bass = null;
    if (bassRaw !== null) {
      const b = parseNote(bassRaw);
      if (!b || b.length !== bassRaw.length) return null; // la basse est une note seule
      bass = b.pc;
    }
    return { root: note.pc, suffix, bass };
  }

  const NOTE_FR_SHARP = ['Do', 'Do#', 'Ré', 'Ré#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
  const NOTE_FR_FLAT  = ['Do', 'Réb', 'Ré', 'Mib', 'Mi', 'Fa', 'Solb', 'Sol', 'Lab', 'La', 'Sib', 'Si'];
  const FLAT_KEYS = new Set([1, 3, 5, 8, 10]); // Réb, Mib, Fa, Lab, Sib

  const KEYS = [
    { pc: 0, label: 'Do' }, { pc: 1, label: 'Réb' }, { pc: 2, label: 'Ré' },
    { pc: 3, label: 'Mib' }, { pc: 4, label: 'Mi' }, { pc: 5, label: 'Fa' },
    { pc: 6, label: 'Fa#' }, { pc: 7, label: 'Sol' }, { pc: 8, label: 'Lab' },
    { pc: 9, label: 'La' }, { pc: 10, label: 'Sib' }, { pc: 11, label: 'Si' },
  ];

  function noteName(pc, useFlats) {
    return (useFlats ? NOTE_FR_FLAT : NOTE_FR_SHARP)[mod12(pc)];
  }

  function keyUsesFlats(keyPc) { return FLAT_KEYS.has(mod12(keyPc)); }

  // Rend un accord analysé en français, transposé de `delta` demi-tons.
  function renderChord(chord, delta, useFlats) {
    const root = noteName(chord.root + delta, useFlats);
    const bass = chord.bass === null || chord.bass === undefined
      ? '' : '/' + noteName(chord.bass + delta, useFlats);
    return root + chord.suffix + bass;
  }

  const Chords = { mod12, parseNote, parseChord, SUFFIXES, noteName, keyUsesFlats, renderChord, KEYS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Chords;
  else (typeof window !== 'undefined' ? window : globalThis).Chords = Chords;
})();
