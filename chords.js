'use strict';

(function () {
  // Ordre important : jetons les plus longs d'abord (analyse gloutonne).
  const ROOT_TOKENS = [
    ['sol', 7], ['do', 0], ['ré', 2], ['re', 2], ['mi', 4], ['fa', 5], ['la', 9], ['si', 11],
    ['c', 0], ['d', 2], ['e', 4], ['f', 5], ['g', 7], ['a', 9], ['b', 11],
  ];

  const SUFFIXES = new Set(['', 'm', '2', '4', '5', '6', '7', '9', '11', '13',
    'm6', 'm7', 'm9', 'maj7', 'M7', '7M', 'sus2', 'sus4', '7sus4',
    'dim', 'dim7', 'aug', '+', 'add9', 'm7b5']);

  function mod12(n) { return ((n % 12) + 12) % 12; }

  // Analyse une note en début de chaîne ; rend { pc, length } ou null.
  function parseNote(s) {
    const lower = s.toLowerCase();
    for (const [tok, pc] of ROOT_TOKENS) {
      if (lower.startsWith(tok)) {
        let length = tok.length, val = pc;
        const acc = s[length];
        if (acc === '#') { val = mod12(val + 1); length++; }
        else if (acc === 'b') { val = mod12(val - 1); length++; }
        return { pc: val, length };
      }
    }
    return null;
  }

  // Analyse un accord complet ; rend { root, suffix, bass } ou null.
  function parseChord(token) {
    if (typeof token !== 'string') return null;
    const raw = token.trim();
    if (!raw) return null;
    const slash = raw.indexOf('/');
    const main = slash === -1 ? raw : raw.slice(0, slash);
    const bassRaw = slash === -1 ? null : raw.slice(slash + 1);
    const note = parseNote(main);
    if (!note) return null;
    const suffix = main.slice(note.length);
    if (!SUFFIXES.has(suffix)) return null;
    let bass = null;
    if (bassRaw !== null) {
      const b = parseNote(bassRaw);
      if (!b || b.length !== bassRaw.length) return null; // la basse est une note seule
      bass = b.pc;
    }
    return { root: note.pc, suffix, bass };
  }

  const Chords = { mod12, parseNote, parseChord, SUFFIXES };
  if (typeof module !== 'undefined' && module.exports) module.exports = Chords;
  else (typeof window !== 'undefined' ? window : globalThis).Chords = Chords;
})();
