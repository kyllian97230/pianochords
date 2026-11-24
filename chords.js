'use strict';

(function () {
  // Ordre important : jetons les plus longs d'abord (analyse gloutonne).
  const ROOT_TOKENS = [
    ['sol', 7], ['do', 0], ['ré', 2], ['re', 2], ['mi', 4], ['fa', 5], ['la', 9], ['si', 11],
    ['c', 0], ['d', 2], ['e', 4], ['f', 5], ['g', 7], ['a', 9], ['b', 11],
  ];

  // Liste blanche assumée : °, M seul, bb/x (doubles altérations), 7b9… ne sont pas reconnus.
  // « sus », « min », « min7 », « 7sus », « maj9 » et « add2 » sont les écritures
  // courantes des grilles de louange collées depuis le web : sans elles l'accord
  // restait « non reconnu » et n'était donc pas transposé.
  const SUFFIXES = new Set(['', 'm', '2', '4', '5', '6', '7', '9', '11', '13',
    'm6', 'm7', 'm9', 'maj7', 'M7', '7M', 'sus2', 'sus4', '7sus4',
    'dim', 'dim7', 'aug', '+', 'add9', 'm7b5',
    'sus', 'min', 'min7', '7sus', 'maj9', 'add2']);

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

  // Découpe une ligne en segments { chordRaw, chord, text }.
  // Chaque segment porte l'accord qui précède son texte (chordRaw null = texte sans accord).
  function parseLine(line) {
    const segments = [];
    const re = /\[([^\]]*)\]/g;
    let m, prevEnd = 0, prevChord = null;
    while ((m = re.exec(line)) !== null) {
      segments.push({
        chordRaw: prevChord,
        chord: prevChord === null ? null : parseChord(prevChord),
        text: line.slice(prevEnd, m.index),
      });
      prevChord = m[1];
      prevEnd = re.lastIndex;
    }
    segments.push({
      chordRaw: prevChord,
      chord: prevChord === null ? null : parseChord(prevChord),
      text: line.slice(prevEnd),
    });
    if (segments.length > 1 && segments[0].chordRaw === null && segments[0].text === '') segments.shift();
    return segments;
  }

  // Marqueurs de refrain : les nôtres ({refrain}/{fin}) et ceux du format
  // ChordPro ({soc}/{eoc}, {start_of_chorus}/{end_of_chorus}), très répandu.
  const REFRAIN_OPEN = new Set(['{refrain}', '{soc}', '{start_of_chorus}']);
  const REFRAIN_CLOSE = new Set(['{fin}', '{eoc}', '{end_of_chorus}']);

  // Découpe un corps en blocs { refrain, lines } selon les marqueurs {refrain}/{fin}.
  function parseBody(corps) {
    const blocks = [];
    let current = { refrain: false, lines: [] };
    const flush = () => { if (current.lines.length) blocks.push(current); };
    const lines = String(corps || '').replace(/\r\n?/g, '\n').split('\n');
    if (lines.length === 1 && lines[0] === '') return [];
    for (const line of lines) {
      const marker = line.trim().toLowerCase();
      if (REFRAIN_OPEN.has(marker)) { flush(); current = { refrain: true, lines: [] }; continue; }
      if (REFRAIN_CLOSE.has(marker)) { flush(); current = { refrain: false, lines: [] }; continue; }
      current.lines.push(parseLine(line));
    }
    flush();
    return blocks;
  }

  /* -----------------------------------------------------------------------
     lineAtoms(segments, labelLen) — prépare une ligne pour l'affichage.

     Un « atome » est le plus petit morceau qui peut passer à la ligne seul :
     un mot avec ses espaces. Le premier atome d'un segment porte l'accord et
     prend assez de mots pour que le nom de l'accord tienne au-dessus sans
     étirer le texte. Les atomes sont rendus par GROUPES : deux atomes sans
     espace entre eux (accord posé au milieu d'un mot : « éterni[Sol]té »)
     restent dans le même groupe, donc sur la même ligne à l'écran.
     Rend [[{ seg, text }, …], …] — `seg` est le segment d'origine pour un
     atome qui porte un accord, null sinon.
     ----------------------------------------------------------------------- */
  function lineAtoms(segments, labelLen) {
    const groups = [];
    let prevGlue = false;          // le texte précédent ne finit pas par une espace
    for (const seg of Array.isArray(segments) ? segments : []) {
      const text = typeof seg.text === 'string' ? seg.text : '';
      const tokens = text.match(/\s*\S+\s*/g) || [text];
      const hasChord = seg.chordRaw !== null && seg.chordRaw !== undefined;
      const need = hasChord
        ? (typeof labelLen === 'function' ? labelLen(seg) : String(seg.chordRaw).length) + 1 : 0;
      let head = tokens.shift();
      while (tokens.length && head.length < need) head += tokens.shift();
      const atoms = [{ seg: hasChord ? seg : null, text: head }]
        .concat(tokens.map(t => ({ seg: null, text: t })));
      const glued = prevGlue && text !== '' && !/^\s/.test(text) && groups.length > 0;
      atoms.forEach((a, i) => {
        if (i === 0 && glued) groups[groups.length - 1].push(a);
        else groups.push([a]);
      });
      prevGlue = text !== '' && !/\s$/.test(text);
    }
    return groups;
  }

  // Texte ramené à sa forme de recherche : minuscules, sans accents ni ligatures.
  // « Éternel », « eternel » et « ÉTERNEL » se retrouvent donc tous.
  function normalizeText(s) {
    return String(s ?? '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').replace(/[’‘`]/g, "'")
      .toLowerCase();
  }

  // Paroles seules d'un corps : sans les accords entre crochets ni les marqueurs.
  function plainLyrics(corps) {
    return String(corps || '').replace(/\r\n?/g, '\n').split('\n')
      .filter(l => !/^\s*\{[^}]*\}\s*$/.test(l))
      .map(l => l.replace(/\[[^\]]*\]/g, ''))
      .join('\n');
  }

  // Vrai si tous les jetons non vides de la ligne sont des accords reconnus.
  // Majuscule initiale exigée (convention des grilles) : évite d'avaler « la la la ».
  function isChordLine(line) {
    if (typeof line !== 'string') return false;
    const tokens = line.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) return false;
    return tokens.every(t => /^[A-Z]/.test(t) && parseChord(t) !== null);
  }

  // Convertit un texte « ligne d'accords au-dessus / ligne de paroles » en format crochets.
  // Les accords sont insérés à la colonne où ils commencent (de droite à gauche
  // pour ne pas décaler les colonnes suivantes).
  function gridToBrackets(text) {
    const detab = (s) => {
      let out = '';
      for (const ch of s) {
        if (ch === '\t') out += ' '.repeat(8 - (out.length % 8));
        else out += ch;
      }
      return out;
    };
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').map(detab);
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!isChordLine(line)) { out.push(line); continue; }
      const next = lines[i + 1];
      if (next === undefined || !next.trim() || isChordLine(next)) {
        out.push(line.trim().split(/\s+/).map(t => '[' + t + ']').join(' '));
        continue;
      }
      const chords = [];
      const re = /\S+/g;
      let m;
      while ((m = re.exec(line)) !== null) chords.push({ col: m.index, tok: m[0] });
      let merged = next;
      for (let c = chords.length - 1; c >= 0; c--) {
        const { col, tok } = chords[c];
        const insert = '[' + tok + ']';
        if (col >= merged.length) merged = merged + ' '.repeat(col - merged.length) + insert;
        else merged = merged.slice(0, col) + insert + merged.slice(col);
      }
      out.push(merged);
      i++; // la ligne de paroles est consommée
    }
    return out.join('\n');
  }

  // Intervalles (demi-tons depuis la fondamentale) par suffixe.
  const CHORD_INTERVALS = {
    '': [0, 4, 7], 'm': [0, 3, 7], '2': [0, 2, 7], 'sus2': [0, 2, 7],
    '4': [0, 5, 7], 'sus4': [0, 5, 7], '5': [0, 7],
    '6': [0, 4, 7, 9], 'm6': [0, 3, 7, 9], '7': [0, 4, 7, 10], 'm7': [0, 3, 7, 10],
    'maj7': [0, 4, 7, 11], 'M7': [0, 4, 7, 11], '7M': [0, 4, 7, 11],
    '7sus4': [0, 5, 7, 10], 'dim': [0, 3, 6], 'dim7': [0, 3, 6, 9],
    'aug': [0, 4, 8], '+': [0, 4, 8], 'add9': [0, 4, 7, 14],
    '9': [0, 4, 7, 10, 14], 'm9': [0, 3, 7, 10, 14], 'm7b5': [0, 3, 6, 10],
    '11': [0, 5, 7, 10], '13': [0, 4, 7, 10, 21],
    'sus': [0, 5, 7], 'min': [0, 3, 7], 'min7': [0, 3, 7, 10], '7sus': [0, 5, 7, 10],
    'maj9': [0, 4, 7, 11, 14], 'add2': [0, 2, 4, 7],
  };

  // Nom de la note qui se trouve À LA BASSE d'une position (0 = fondamentale,
  // 1 = 1er renversement…). Calculé sur l'intervalle réel : dans un sus4, le
  // 1er renversement a la QUARTE à la basse, pas la tierce.
  function bassDegreeName(suffix, inversion) {
    const iv = CHORD_INTERVALS[suffix];
    if (!iv || !Number.isInteger(inversion) || inversion < 0 || inversion >= iv.length) return '';
    const d = iv[inversion] % 12;
    if (d === 0) return 'fondamentale';
    if (d === 1 || d === 2) return 'seconde';
    if (d === 3 || d === 4) return 'tierce';
    if (d === 5) return 'quarte';
    if (d <= 8) return 'quinte';
    if (d === 9) return suffix === 'dim7' ? 'septième' : 'sixte';
    return 'septième';
  }

  // Doigtés main droite standard.
  function fingeringFor(n, inversion) {
    if (n === 3) return [[1, 3, 5], [1, 2, 5], [1, 3, 5]][inversion] || null;
    if (n === 4 && inversion === 0) return [1, 2, 3, 5];
    if (n === 2) return [1, 5];
    return null;
  }

  // Positions jouables d'un accord (transposé de delta) : fondamentale + renversements.
  // Notes = hauteurs absolues depuis Do de la première octave (peuvent dépasser 11).
  function chordPositions(chord, delta) {
    if (!chord) return null;
    const intervals = CHORD_INTERVALS[chord.suffix];
    if (!intervals) return null;
    const rootPc = mod12(chord.root + (delta || 0));
    const n = intervals.length;
    // Les accords dont un intervalle sort de l'octave (add9) ne sont pas renversés et n'ont pas de doigté suggéré.
    const compact = intervals[intervals.length - 1] < 12;
    const positions = [{
      label: 'Position fondamentale',
      notes: intervals.map(iv => rootPc + iv),
      fingering: compact ? fingeringFor(n, 0) : null,
    }];
    if ((n === 3 || n === 4) && compact) {
      const labels = ['1er renversement', '2e renversement', '3e renversement'];
      let cur = positions[0].notes;
      for (let inv = 1; inv < n; inv++) {
        // Chaque renversement monte : la basse passe à l'octave et le dessin ne
        // redescend jamais — l'ordre visuel suit l'ordre musical (grave → aigu).
        cur = cur.slice(1).concat(cur[0] + 12);
        positions.push({ label: labels[inv - 1], notes: cur, fingering: fingeringFor(n, inv) });
      }
    }
    return positions;
  }

  const Chords = { mod12, parseNote, parseChord, SUFFIXES, noteName, keyUsesFlats, renderChord, KEYS, parseLine, parseBody, isChordLine, gridToBrackets, CHORD_INTERVALS, chordPositions, bassDegreeName, lineAtoms, normalizeText, plainLyrics };
  if (typeof module !== 'undefined' && module.exports) module.exports = Chords;
  else (typeof window !== 'undefined' ? window : globalThis).Chords = Chords;
})();
