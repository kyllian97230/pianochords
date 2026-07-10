# PianoChords — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web app statique (PWA) pour pianistes d'église : saisie de cantiques, accords français au-dessus des paroles, transposition, diagrammes de clavier avec renversements, dictionnaire d'accords, export/import JSON.

**Architecture:** Fichiers statiques sans build : `chords.js` (moteur pur, testé en TDD sous Node), `keyboard.js` (rendu SVG clavier), `app.js` (4 vues DOM), `index.html` (structure + styles). PWA ajoutée en fin (manifest + service worker). Spec de référence : `docs/superpowers/specs/2026-07-10-cantiques-accords-design.md` (v2 — modèle visuel = prototype Base44 de l'utilisateur, thème clair accent orange).

**Tech Stack:** HTML/CSS/JavaScript vanilla, Node ≥ 18 pour les tests (aucune dépendance npm), PowerShell pour générer les icônes.

**Conventions générales:**
- Tous les fichiers en UTF-8. Les tonalités sont des entiers 0–11 (Do = 0).
- Tests : `node tests/chords.test.js` et `node tests/keyboard.test.js` — sortie `N réussite(s), 0 échec(s)`, code de sortie 1 si échec.
- Dans `tests/chords.test.js`, chaque tâche **insère ses tests AVANT le bloc final** marqué `// --- BILAN ---`.
- Commits fréquents, messages en français, préfixes `feat:`/`test:`/`chore:`.

---

### Task 1: Harnais de test + analyse des accords (`parseChord`)

**Files:**
- Create: `chords.js`
- Create: `tests/chords.test.js`

- [ ] **Step 1: Écrire le harnais de test et les tests de `parseChord` (échouants)**

Créer `tests/chords.test.js` :

```js
'use strict';
const Chords = require('../chords.js');

let passed = 0, failed = 0;
function check(desc, actual, expected) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { passed++; }
  else { failed++; console.error(`ÉCHEC: ${desc}\n  attendu: ${e}\n  obtenu : ${a}`); }
}

// --- parseChord : fondamentales, deux notations ---
check('Do majeur', Chords.parseChord('Do'), { root: 0, suffix: '', bass: null });
check('C = Do', Chords.parseChord('C'), { root: 0, suffix: '', bass: null });
check('Sol', Chords.parseChord('Sol'), { root: 7, suffix: '', bass: null });
check('G = Sol', Chords.parseChord('G'), { root: 7, suffix: '', bass: null });
check('Ré avec accent', Chords.parseChord('Ré'), { root: 2, suffix: '', bass: null });
check('Re sans accent', Chords.parseChord('Re'), { root: 2, suffix: '', bass: null });
check('Si', Chords.parseChord('Si'), { root: 11, suffix: '', bass: null });
check('B international', Chords.parseChord('B'), { root: 11, suffix: '', bass: null });
check('casse indifférente', Chords.parseChord('sol'), { root: 7, suffix: '', bass: null });
check('casse indifférente 2', Chords.parseChord('SOL'), { root: 7, suffix: '', bass: null });

// --- altérations ---
check('Fa#', Chords.parseChord('Fa#'), { root: 6, suffix: '', bass: null });
check('F#', Chords.parseChord('F#'), { root: 6, suffix: '', bass: null });
check('Sib', Chords.parseChord('Sib'), { root: 10, suffix: '', bass: null });
check('Bb', Chords.parseChord('Bb'), { root: 10, suffix: '', bass: null });
check('Lab', Chords.parseChord('Lab'), { root: 8, suffix: '', bass: null });
check('Do# ', Chords.parseChord('Do#'), { root: 1, suffix: '', bass: null });
check('Dob = Si', Chords.parseChord('Dob'), { root: 11, suffix: '', bass: null });

// --- suffixes ---
check('Lam', Chords.parseChord('Lam'), { root: 9, suffix: 'm', bass: null });
check('Am', Chords.parseChord('Am'), { root: 9, suffix: 'm', bass: null });
check('Sol7', Chords.parseChord('Sol7'), { root: 7, suffix: '7', bass: null });
check('Solsus4', Chords.parseChord('Solsus4'), { root: 7, suffix: 'sus4', bass: null });
check('Gsus4', Chords.parseChord('Gsus4'), { root: 7, suffix: 'sus4', bass: null });
check('Rém7', Chords.parseChord('Rém7'), { root: 2, suffix: 'm7', bass: null });
check('Dmaj7', Chords.parseChord('Dmaj7'), { root: 2, suffix: 'maj7', bass: null });
check('MiM7', Chords.parseChord('MiM7'), { root: 4, suffix: 'M7', bass: null });
check('Do#m', Chords.parseChord('Do#m'), { root: 1, suffix: 'm', bass: null });
check('Sibm7', Chords.parseChord('Sibm7'), { root: 10, suffix: 'm7', bass: null });
check('Fadim', Chords.parseChord('Fadim'), { root: 5, suffix: 'dim', bass: null });
check('Laaug', Chords.parseChord('Laaug'), { root: 9, suffix: 'aug', bass: null });
check('Do+', Chords.parseChord('Do+'), { root: 0, suffix: '+', bass: null });
check('Miadd9', Chords.parseChord('Miadd9'), { root: 4, suffix: 'add9', bass: null });
check('Sol5', Chords.parseChord('Sol5'), { root: 7, suffix: '5', bass: null });
check('La13', Chords.parseChord('La13'), { root: 9, suffix: '13', bass: null });
check('Sim7b5', Chords.parseChord('Sim7b5'), { root: 11, suffix: 'm7b5', bass: null });

// --- basses ---
check('Sol/Si', Chords.parseChord('Sol/Si'), { root: 7, suffix: '', bass: 11 });
check('G/B', Chords.parseChord('G/B'), { root: 7, suffix: '', bass: 11 });
check('Do/Mi', Chords.parseChord('Do/Mi'), { root: 0, suffix: '', bass: 4 });
check('Lam7/Sol', Chords.parseChord('Lam7/Sol'), { root: 9, suffix: 'm7', bass: 7 });
check('Ré/Fa#', Chords.parseChord('Ré/Fa#'), { root: 2, suffix: '', bass: 6 });

// --- rejets ---
check('mot ordinaire', Chords.parseChord('Bonjour'), null);
check('suffixe inconnu', Chords.parseChord('Solx'), null);
check('X7 inconnu', Chords.parseChord('X7'), null);
check('vide', Chords.parseChord(''), null);
check('basse invalide', Chords.parseChord('Sol/'), null);
check('basse avec suffixe refusée', Chords.parseChord('Sol/Sim'), null);
check('non-chaîne', Chords.parseChord(null), null);
check('espaces autour tolérés', Chords.parseChord(' Sol7 '), { root: 7, suffix: '7', bass: null });

// --- BILAN ---
console.log(`${passed} réussite(s), ${failed} échec(s)`);
if (failed) process.exit(1);
```

- [ ] **Step 2: Vérifier que les tests échouent**

Run: `node tests/chords.test.js`
Expected: erreur `Cannot find module '../chords.js'`

- [ ] **Step 3: Implémenter `chords.js` (analyse seulement)**

Créer `chords.js` :

```js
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
```

- [ ] **Step 4: Vérifier que les tests passent**

Run: `node tests/chords.test.js`
Expected: `47 réussite(s), 0 échec(s)` (code de sortie 0)

- [ ] **Step 5: Commit**

```bash
git add chords.js tests/chords.test.js
git commit -m "feat: moteur d'accords - analyse des deux notations, suffixes et basses"
```

---

### Task 2: Rendu français et transposition

**Files:**
- Modify: `chords.js` (ajouter les fonctions AVANT la ligne `const Chords = {…}` et compléter cet objet)
- Modify: `tests/chords.test.js` (insérer AVANT `// --- BILAN ---`)

- [ ] **Step 1: Écrire les tests (échouants)**

Insérer dans `tests/chords.test.js` avant `// --- BILAN ---` :

```js
// --- noteName : rendu français ---
check('0 = Do', Chords.noteName(0, false), 'Do');
check('1 dièse', Chords.noteName(1, false), 'Do#');
check('1 bémol', Chords.noteName(1, true), 'Réb');
check('6 dièse', Chords.noteName(6, false), 'Fa#');
check('6 bémol', Chords.noteName(6, true), 'Solb');
check('10 bémol', Chords.noteName(10, true), 'Sib');
check('11 = Si', Chords.noteName(11, false), 'Si');
check('modulo négatif', Chords.noteName(-1, false), 'Si');
check('modulo > 11', Chords.noteName(12, false), 'Do');

// --- keyUsesFlats ---
check('Fa bémolisée', Chords.keyUsesFlats(5), true);
check('Sib bémolisée', Chords.keyUsesFlats(10), true);
check('Mib bémolisée', Chords.keyUsesFlats(3), true);
check('Lab bémolisée', Chords.keyUsesFlats(8), true);
check('Réb bémolisée', Chords.keyUsesFlats(1), true);
check('Do diésée', Chords.keyUsesFlats(0), false);
check('Sol diésée', Chords.keyUsesFlats(7), false);
check('Fa# diésée', Chords.keyUsesFlats(6), false);

// --- KEYS : les 12 tonalités de l'interface ---
check('12 tonalités', Chords.KEYS.length, 12);
check('KEYS[0]', Chords.KEYS[0], { pc: 0, label: 'Do' });
check('KEYS[6]', Chords.KEYS[6], { pc: 6, label: 'Fa#' });
check('KEYS[10]', Chords.KEYS[10], { pc: 10, label: 'Sib' });

// --- renderChord : rendu + transposition ---
const sol = Chords.parseChord('G');
check('rendu français simple', Chords.renderChord(sol, 0, false), 'Sol');
check('transposition +2', Chords.renderChord(sol, 2, false), 'La');
check('transposition -2', Chords.renderChord(sol, -2, false), 'Fa');
check('transposition +12 = identique', Chords.renderChord(sol, 12, false), 'Sol');
const gsus4 = Chords.parseChord('Gsus4');
check('suffixe conservé', Chords.renderChord(gsus4, 0, false), 'Solsus4');
check('suffixe transposé', Chords.renderChord(gsus4, 5, false), 'Dosus4');
const am = Chords.parseChord('Am');
check('mineur transposé dièse', Chords.renderChord(am, 4, false), 'Do#m');
check('mineur transposé bémol', Chords.renderChord(am, 4, true), 'Rébm');
const gb = Chords.parseChord('G/B');
check('basse transposée', Chords.renderChord(gb, 2, false), 'La/Do#');
check('basse bémol', Chords.renderChord(gb, 3, true), 'Sib/Ré');
```

- [ ] **Step 2: Vérifier que les tests échouent**

Run: `node tests/chords.test.js`
Expected: échecs `Chords.noteName is not a function` (le harnais s'arrête à la première erreur levée — c'est attendu)

- [ ] **Step 3: Implémenter**

Dans `chords.js`, ajouter avant `const Chords = {…}` :

```js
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
```

Puis remplacer la ligne d'export par :

```js
  const Chords = { mod12, parseNote, parseChord, SUFFIXES, noteName, keyUsesFlats, renderChord, KEYS };
```

- [ ] **Step 4: Vérifier que les tests passent**

Run: `node tests/chords.test.js`
Expected: `82 réussite(s), 0 échec(s)` (51 tests de la Task 1 — dont 4 ajoutés en revue — + 31 nouveaux)

- [ ] **Step 5: Commit**

```bash
git add chords.js tests/chords.test.js
git commit -m "feat: rendu français des accords et transposition"
```

---

### Task 3: Analyse du corps d'un chant (`parseBody`)

**Files:**
- Modify: `chords.js`
- Modify: `tests/chords.test.js` (insérer AVANT `// --- BILAN ---`)

- [ ] **Step 1: Écrire les tests (échouants)**

```js
// --- parseLine : segments accord/texte ---
check('ligne sans accord', Chords.parseLine('Intro douce'),
  [{ chordRaw: null, chord: null, text: 'Intro douce' }]);
check('ligne accords + texte', Chords.parseLine('[Sol]À ge[Do]noux'),
  [{ chordRaw: 'Sol', chord: { root: 7, suffix: '', bass: null }, text: 'À ge' },
   { chordRaw: 'Do', chord: { root: 0, suffix: '', bass: null }, text: 'noux' }]);
check('texte avant le premier accord', Chords.parseLine('Oh [Sol]oui'),
  [{ chordRaw: null, chord: null, text: 'Oh ' },
   { chordRaw: 'Sol', chord: { root: 7, suffix: '', bass: null }, text: 'oui' }]);
check('accord invalide conservé', Chords.parseLine('[Xyz]la la'),
  [{ chordRaw: 'Xyz', chord: null, text: 'la la' }]);
check('accord final sans texte', Chords.parseLine('fin[Ré]'),
  [{ chordRaw: null, chord: null, text: 'fin' },
   { chordRaw: 'Ré', chord: { root: 2, suffix: '', bass: null }, text: '' }]);
check('ligne vide', Chords.parseLine(''),
  [{ chordRaw: null, chord: null, text: '' }]);

// --- parseBody : blocs et refrain ---
const body = Chords.parseBody('[Sol]Couplet un\n\n{refrain}\n[Lam]Mon refrain\n{fin}\n[Sol]Couplet deux');
check('3 blocs', body.length, 3);
check('bloc 1 normal', body[0].refrain, false);
check('bloc 2 refrain', body[1].refrain, true);
check('bloc 3 normal', body[2].refrain, false);
check('bloc 1 : 2 lignes (couplet + vide)', body[0].lines.length, 2);
check('bloc 2 : 1 ligne', body[1].lines.length, 1);
check('contenu refrain', body[1].lines[0][0].chordRaw, 'Lam');
check('marqueurs insensibles à la casse', Chords.parseBody('{REFRAIN}\ntexte\n{Fin}')[0].refrain, true);
check('corps vide', Chords.parseBody(''), []);
check('retours Windows tolérés', Chords.parseBody('a\r\nb')[0].lines.length, 2);
```

- [ ] **Step 2: Vérifier l'échec**

Run: `node tests/chords.test.js`
Expected: échec `Chords.parseLine is not a function`

- [ ] **Step 3: Implémenter**

Dans `chords.js`, ajouter avant `const Chords = {…}` :

```js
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

  // Découpe un corps en blocs { refrain, lines } selon les marqueurs {refrain}/{fin}.
  function parseBody(corps) {
    const blocks = [];
    let current = { refrain: false, lines: [] };
    const flush = () => { if (current.lines.length) blocks.push(current); };
    const lines = String(corps || '').replace(/\r\n?/g, '\n').split('\n');
    if (lines.length === 1 && lines[0] === '') return [];
    for (const line of lines) {
      const marker = line.trim().toLowerCase();
      if (marker === '{refrain}') { flush(); current = { refrain: true, lines: [] }; continue; }
      if (marker === '{fin}') { flush(); current = { refrain: false, lines: [] }; continue; }
      current.lines.push(parseLine(line));
    }
    flush();
    return blocks;
  }
```

Et compléter l'export :

```js
  const Chords = { mod12, parseNote, parseChord, SUFFIXES, noteName, keyUsesFlats, renderChord, KEYS, parseLine, parseBody };
```

- [ ] **Step 4: Vérifier que les tests passent**

Run: `node tests/chords.test.js`
Expected: `98 réussite(s), 0 échec(s)`

- [ ] **Step 5: Commit**

```bash
git add chords.js tests/chords.test.js
git commit -m "feat: analyse du corps d'un chant (crochets, blocs refrain)"
```

---

### Task 4: Conversion « deux lignes » → crochets (`gridToBrackets`)

**Files:**
- Modify: `chords.js`
- Modify: `tests/chords.test.js` (insérer AVANT `// --- BILAN ---`)

- [ ] **Step 1: Écrire les tests (échouants)**

```js
// --- isChordLine ---
check('ligne d accords', Chords.isChordLine('Sol   Do  Rém7'), true);
check('ligne d accords internationale', Chords.isChordLine('G  C  Dm7'), true);
check('ligne de paroles', Chords.isChordLine('À genoux devant toi'), false);
check('ligne mixte', Chords.isChordLine('Sol devant toi'), false);
check('ligne vide', Chords.isChordLine(''), false);
check('espaces seuls', Chords.isChordLine('   '), false);

// --- gridToBrackets ---
// NB : colonnes exactes — 'Do Sol' place Sol en colonne 3 ; 'Do   Sol' (3 espaces) en colonne 5.
check('fusion simple',
  Chords.gridToBrackets('Do Sol\nLa-bas'),
  '[Do]La-[Sol]bas');
check('accord au-delà de la fin des paroles',
  Chords.gridToBrackets('Do   Sol\nCourt'),
  '[Do]Court[Sol]');
check('paroles sans accords conservées',
  Chords.gridToBrackets('Premier couplet :\nSol\nMa ligne'),
  'Premier couplet :\n[Sol]Ma ligne');
check('ligne d accords orpheline (suivie d une vide)',
  Chords.gridToBrackets('Sol  Do\n\ntexte'),
  '[Sol] [Do]\n\ntexte');
check('ligne d accords orpheline (fin de texte)',
  Chords.gridToBrackets('Sol  Do'),
  '[Sol] [Do]');
check('deux paires successives',
  Chords.gridToBrackets('Do\nUn\nSol\nDeux'),
  '[Do]Un\n[Sol]Deux');
check('deux lignes d accords successives',
  Chords.gridToBrackets('Do  Fa\nSol\nParoles'),
  '[Do] [Fa]\n[Sol]Paroles');
check('retours Windows tolérés',
  Chords.gridToBrackets('Sol\r\nParoles'),
  '[Sol]Paroles');
check('accord en milieu de mot préservé',
  Chords.gridToBrackets('   Mi\nGloire'),
  'Glo[Mi]ire');
```

- [ ] **Step 2: Vérifier l'échec**

Run: `node tests/chords.test.js`
Expected: échec `Chords.isChordLine is not a function`

- [ ] **Step 3: Implémenter**

Dans `chords.js`, ajouter avant `const Chords = {…}` :

```js
  // Vrai si tous les jetons non vides de la ligne sont des accords reconnus.
  function isChordLine(line) {
    const tokens = line.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) return false;
    return tokens.every(t => parseChord(t) !== null);
  }

  // Convertit un texte « ligne d'accords au-dessus / ligne de paroles » en format crochets.
  // Les accords sont insérés à la colonne où ils commencent (de droite à gauche
  // pour ne pas décaler les colonnes suivantes).
  function gridToBrackets(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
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
```

Et compléter l'export :

```js
  const Chords = { mod12, parseNote, parseChord, SUFFIXES, noteName, keyUsesFlats, renderChord, KEYS, parseLine, parseBody, isChordLine, gridToBrackets };
```

- [ ] **Step 4: Vérifier que les tests passent**

Run: `node tests/chords.test.js`
Expected: `113 réussite(s), 0 échec(s)`

- [ ] **Step 5: Commit**

```bash
git add chords.js tests/chords.test.js
git commit -m "feat: conversion des grilles deux-lignes vers le format crochets"
```

---

### Task 5: Positions d'accords — intervalles, renversements, doigtés

**Files:**
- Modify: `chords.js`
- Modify: `tests/chords.test.js` (insérer AVANT `// --- BILAN ---`)

- [ ] **Step 1: Écrire les tests (échouants)**

```js
// --- chordPositions ---
const posMi = Chords.chordPositions(Chords.parseChord('Mi'), 0);
check('triade : 3 positions', posMi.length, 3);
check('Mi fondamentale', posMi[0],
  { label: 'Position fondamentale', notes: [4, 8, 11], fingering: [1, 3, 5] });
check('Mi 1er renversement', posMi[1],
  { label: '1er renversement', notes: [8, 11, 16], fingering: [1, 2, 5] });
check('Mi 2e renversement', posMi[2],
  { label: '2e renversement', notes: [11, 16, 20], fingering: [1, 3, 5] });

const posDo = Chords.chordPositions(Chords.parseChord('Do'), 0);
check('Do fondamentale', posDo[0].notes, [0, 4, 7]);
check('Do 1er renversement', posDo[1].notes, [4, 7, 12]);
check('Do 2e renversement', posDo[2].notes, [7, 12, 16]);

check('mineur', Chords.chordPositions(Chords.parseChord('Lam'), 0)[0].notes, [9, 12, 16]);
check('sus4', Chords.chordPositions(Chords.parseChord('Solsus4'), 0)[0].notes, [7, 12, 14]);

const pos7 = Chords.chordPositions(Chords.parseChord('Sol7'), 0);
check('4 sons : 4 positions', pos7.length, 4);
check('Sol7 fondamentale', pos7[0],
  { label: 'Position fondamentale', notes: [7, 11, 14, 17], fingering: [1, 2, 3, 5] });
check('Sol7 3e renversement sans doigté', pos7[3].fingering, null);
check('Sol7 3e renversement notes', pos7[3].notes, [5, 7, 11, 14]);

check('transposition appliquée', Chords.chordPositions(Chords.parseChord('Do'), 2)[0].notes, [2, 6, 9]);
check('2 sons : fondamentale seule', Chords.chordPositions(Chords.parseChord('Do5'), 0).length, 1);
check('doigté 2 sons', Chords.chordPositions(Chords.parseChord('Do5'), 0)[0].fingering, [1, 5]);
check('5 sons : fondamentale seule', Chords.chordPositions(Chords.parseChord('Do9'), 0).length, 1);
check('5 sons sans doigté', Chords.chordPositions(Chords.parseChord('Do9'), 0)[0].fingering, null);
check('dim7', Chords.chordPositions(Chords.parseChord('Sidim7'), 0)[0].notes, [11, 14, 17, 20]);
check('aug', Chords.chordPositions(Chords.parseChord('Doaug'), 0)[0].notes, [0, 4, 8]);
check('basse ignorée pour les positions', Chords.chordPositions(Chords.parseChord('Do/Mi'), 0)[0].notes, [0, 4, 7]);
```

- [ ] **Step 2: Vérifier l'échec**

Run: `node tests/chords.test.js`
Expected: échec `Chords.chordPositions is not a function`

- [ ] **Step 3: Implémenter**

Dans `chords.js`, ajouter avant `const Chords = {…}` :

```js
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
  };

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
    const intervals = CHORD_INTERVALS[chord.suffix];
    if (!intervals) return null;
    const rootPc = mod12(chord.root + (delta || 0));
    const n = intervals.length;
    const positions = [{
      label: 'Position fondamentale',
      notes: intervals.map(iv => rootPc + iv),
      fingering: fingeringFor(n, 0),
    }];
    if (n === 3 || n === 4) {
      const labels = ['1er renversement', '2e renversement', '3e renversement'];
      let cur = positions[0].notes;
      for (let inv = 1; inv < n; inv++) {
        cur = cur.slice(1).concat(cur[0] + 12);
        while (cur[0] >= 12) cur = cur.map(x => x - 12);
        positions.push({ label: labels[inv - 1], notes: cur, fingering: fingeringFor(n, inv) });
      }
    }
    return positions;
  }
```

Et compléter l'export :

```js
  const Chords = { mod12, parseNote, parseChord, SUFFIXES, noteName, keyUsesFlats, renderChord, KEYS, parseLine, parseBody, isChordLine, gridToBrackets, CHORD_INTERVALS, chordPositions };
```

- [ ] **Step 4: Vérifier que les tests passent**

Run: `node tests/chords.test.js`
Expected: `138 réussite(s), 0 échec(s)` (117 après correctifs de revue Task 4 + 21 nouveaux)

- [ ] **Step 5: Commit**

```bash
git add chords.js tests/chords.test.js
git commit -m "feat: positions d'accords - intervalles, renversements, doigtés"
```

---

### Task 6: Clavier SVG (`keyboard.js`)

**Files:**
- Create: `keyboard.js`
- Create: `tests/keyboard.test.js`

- [ ] **Step 1: Écrire les tests (échouants)**

Créer `tests/keyboard.test.js` :

```js
'use strict';
const Keyboard = require('../keyboard.js');
const Chords = require('../chords.js');

let passed = 0, failed = 0;
function ok(desc, cond) {
  if (cond) { passed++; }
  else { failed++; console.error(`ÉCHEC: ${desc}`); }
}
function count(haystack, needle) {
  return haystack.split(needle).length - 1;
}

// Mi majeur : Mi(4), Sol#(8), Si(11) — 2 blanches + 1 noire surlignées
const svg = Keyboard.render([4, 8, 11], [1, 3, 5], false, Chords.noteName);
ok('rend un SVG', svg.startsWith('<svg') && svg.endsWith('</svg>'));
ok('3 touches surlignées', count(svg, 'key-on') === 3);
ok('2 octaves par défaut = 14 blanches', count(svg, 'class="wk') === 14);
ok('10 noires sur 2 octaves', count(svg, 'class="bk') === 10);
ok('étiquette Mi présente', svg.includes('>Mi</text>'));
ok('étiquette Si présente', svg.includes('>Si</text>'));
ok('étiquette Sol# présente', svg.includes('>Sol#</text>'));
ok('doigté 1 présent', svg.includes('>1</text>'));
ok('doigté 5 présent', svg.includes('>5</text>'));

// Bémols
const svgFlat = Keyboard.render([10], null, true, Chords.noteName);
ok('étiquette bémol', svgFlat.includes('>Sib</text>'));
ok('sans doigté : aucun kfinger', !svgFlat.includes('kfinger'));

// Note haute (2e renversement de Si : [11,16,20] tient sur 2 octaves)
const svgHigh = Keyboard.render([11, 16, 20], [1, 3, 5], false, Chords.noteName);
ok('2e renversement : 3 surlignées', count(svgHigh, 'key-on') === 3);

// Note ≥ 24 : le clavier s'élargit à 3 octaves (21 blanches)
const svgWide = Keyboard.render([10, 14, 17, 24], null, false, Chords.noteName);
ok('3 octaves si nécessaire', count(svgWide, 'class="wk') === 21);

console.log(`${passed} réussite(s), ${failed} échec(s)`);
if (failed) process.exit(1);
```

- [ ] **Step 2: Vérifier l'échec**

Run: `node tests/keyboard.test.js`
Expected: erreur `Cannot find module '../keyboard.js'`

- [ ] **Step 3: Implémenter `keyboard.js`**

```js
'use strict';

(function () {
  const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];
  // index de touche blanche dans l'octave -> classe de hauteur de la noire qui la suit
  const BLACK_AFTER_WHITE = [[0, 1], [1, 3], [3, 6], [4, 8], [5, 10]];
  const WK_W = 40, WK_H = 120, BK_W = 24, BK_H = 76;

  // notes : hauteurs absolues (0 = Do de la 1re octave affichée), fingering : tableau
  // parallèle à notes (ou null), noteNameFn : (pc, useFlats) => nom français.
  function render(notes, fingering, useFlats, noteNameFn) {
    const octaves = Math.max(2, Math.ceil((Math.max(...notes) + 1) / 12));
    const width = octaves * 7 * WK_W;
    const on = new Set(notes);
    const finger = new Map();
    if (fingering) notes.forEach((n, i) => finger.set(n, fingering[i]));
    let whites = '', blacks = '';
    for (let o = 0; o < octaves; o++) {
      for (let w = 0; w < 7; w++) {
        const note = o * 12 + WHITE_PCS[w];
        const x = (o * 7 + w) * WK_W;
        const isOn = on.has(note);
        whites += `<rect class="wk${isOn ? ' key-on' : ''}" x="${x}" y="0" width="${WK_W}" height="${WK_H}" rx="3"/>`;
        if (isOn) {
          whites += `<text class="klabel" x="${x + WK_W / 2}" y="${WK_H - 8}" text-anchor="middle">${noteNameFn(note % 12, useFlats)}</text>`;
          if (finger.get(note) != null) {
            whites += `<text class="kfinger" x="${x + WK_W / 2}" y="${WK_H - 26}" text-anchor="middle">${finger.get(note)}</text>`;
          }
        }
      }
      for (const [wIdx, pc] of BLACK_AFTER_WHITE) {
        const note = o * 12 + pc;
        const x = (o * 7 + wIdx + 1) * WK_W - BK_W / 2;
        const isOn = on.has(note);
        blacks += `<rect class="bk${isOn ? ' key-on' : ''}" x="${x}" y="0" width="${BK_W}" height="${BK_H}" rx="2"/>`;
        if (isOn) {
          blacks += `<text class="klabel-b" x="${x + BK_W / 2}" y="${BK_H - 20}" text-anchor="middle">${noteNameFn(note % 12, useFlats)}</text>`;
          if (finger.get(note) != null) {
            blacks += `<text class="kfinger-b" x="${x + BK_W / 2}" y="${BK_H - 6}" text-anchor="middle">${finger.get(note)}</text>`;
          }
        }
      }
    }
    return `<svg class="kbd" viewBox="0 0 ${width} ${WK_H + 4}" xmlns="http://www.w3.org/2000/svg">${whites}${blacks}</svg>`;
  }

  const Keyboard = { render };
  if (typeof module !== 'undefined' && module.exports) module.exports = Keyboard;
  else (typeof window !== 'undefined' ? window : globalThis).Keyboard = Keyboard;
})();
```

- [ ] **Step 4: Vérifier que les tests passent**

Run: `node tests/keyboard.test.js`
Expected: `13 réussite(s), 0 échec(s)`

Run aussi: `node tests/chords.test.js` (non-régression)
Expected: `142 réussite(s), 0 échec(s)`

- [ ] **Step 5: Commit**

```bash
git add keyboard.js tests/keyboard.test.js
git commit -m "feat: rendu SVG du clavier avec touches surlignées et doigtés"
```

---

### Task 7: Squelette de l'app — `index.html`, styles, navigation, stockage

**Files:**
- Create: `index.html`
- Create: `app.js`

Pas de test Node pour l'interface : vérification manuelle dans le navigateur à chaque tâche UI.

- [ ] **Step 1: Créer `index.html`**

```html
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PianoChords</title>
<style>
  :root {
    --bg: #faf8f5; --card: #ffffff; --ink: #1f2937; --muted: #6b7280;
    --accent: #f59e0b; --accent-dark: #b45309; --accent-bg: #fef3c7;
    --border: #e5e7eb; --danger: #dc2626;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--ink);
    font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .hidden { display: none !important; }

  /* --- En-tête --- */
  .topbar {
    display: flex; justify-content: space-between; align-items: center;
    padding: 10px 20px; background: var(--card); border-bottom: 1px solid var(--border);
    position: sticky; top: 0; z-index: 10;
  }
  .brand { font-weight: 700; font-size: 1.1em; }
  .tab {
    background: none; border: none; padding: 8px 14px; font-size: 1em;
    color: var(--muted); cursor: pointer; border-radius: 8px;
  }
  .tab.active { color: var(--accent-dark); background: var(--accent-bg); font-weight: 600; }

  main { max-width: 900px; margin: 0 auto; padding: 20px 16px 60px; }

  /* --- Communs --- */
  .page-head h1 { margin: 8px 0 2px; }
  .subtitle { color: var(--muted); margin: 0 0 18px; }
  .btn {
    background: var(--card); border: 1px solid var(--border); color: var(--ink);
    padding: 8px 14px; border-radius: 8px; font-size: 0.95em; cursor: pointer;
  }
  .btn:hover { border-color: var(--accent); }
  .btn-primary { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .btn-small { padding: 4px 10px; font-size: 0.85em; }
  .btn-danger { color: var(--danger); }
  .btn-link { background: none; border: none; color: var(--muted); padding: 4px 0; }
  .toolbar { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-bottom: 18px; }
  .toolbar input[type="search"] {
    flex: 1; min-width: 200px; padding: 10px 14px; border: 1px solid var(--border);
    border-radius: 10px; font-size: 1em; background: var(--card);
  }
  .badge {
    background: var(--accent-bg); color: var(--accent-dark); font-weight: 700;
    border-radius: 6px; padding: 2px 8px; font-size: 0.85em; white-space: nowrap;
  }
  .chip {
    background: #f3f4f6; color: var(--muted); border-radius: 999px;
    padding: 2px 10px; font-size: 0.8em;
  }
  .chip-cat { background: var(--accent-bg); color: var(--accent-dark); }
  .meta { color: var(--muted); font-size: 0.85em; }
  .empty { color: var(--muted); font-style: italic; }

  /* --- Cartes (liste) --- */
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
  .card {
    background: var(--card); border: 1px solid var(--border); border-radius: 12px;
    padding: 14px 16px; display: flex; flex-direction: column; gap: 8px;
  }
  .card-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .card-title { margin: 0; font-size: 1.05em; cursor: pointer; }
  .card-title:hover { color: var(--accent-dark); }
  .card-author { margin: 0; color: var(--muted); font-size: 0.9em; }
  .card-meta { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
  .card-actions { display: flex; gap: 8px; margin-top: auto; }
  .io-bar { display: flex; gap: 10px; margin-top: 24px; }

  /* --- Corps de chant --- */
  .song-body {
    font-family: Consolas, 'Courier New', monospace; line-height: 1.35;
    background: var(--card); border: 1px solid var(--border); border-radius: 12px;
    padding: 18px; overflow-x: auto;
  }
  .block { margin-bottom: 14px; }
  .block.refrain { border-left: 4px solid var(--accent); padding-left: 12px; }
  .line { min-height: 1.3em; }
  .seg { display: inline-block; vertical-align: bottom; white-space: pre; }
  .chord, .chord-slot { display: block; font-weight: 700; min-height: 1.4em; }
  .chord {
    color: var(--accent-dark); background: var(--accent-bg); border-radius: 4px;
    padding: 0 4px; width: fit-content; cursor: pointer;
  }
  .chord-invalid { background: #ffedd5; color: #ea580c; outline: 1px dashed #ea580c; }
  .txt { display: block; }

  /* --- Éditeur --- */
  .editor-form { display: flex; flex-direction: column; gap: 14px; }
  .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
  .editor-form label { display: flex; flex-direction: column; gap: 4px; font-size: 0.9em; color: var(--muted); }
  .editor-form input, .editor-form select, .editor-form textarea {
    padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px;
    font-size: 1em; background: var(--card); color: var(--ink);
  }
  .editor-form textarea { font-family: Consolas, 'Courier New', monospace; }
  .paste-grid { background: var(--card); border: 1px dashed var(--border); border-radius: 10px; padding: 10px 14px; }
  .paste-grid summary { cursor: pointer; color: var(--accent-dark); }
  .paste-grid textarea { width: 100%; margin: 10px 0; }
  .form-actions { display: flex; gap: 10px; }
  .preview { margin-top: 4px; }

  /* --- Affichage chant --- */
  .song-head h1 { margin: 4px 0; }
  .song-actions { margin-top: 6px; }
  .song-toolbar { background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 10px 14px; }
  .song-toolbar label { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 0.9em; }
  .song-toolbar select { padding: 6px 8px; border: 1px solid var(--border); border-radius: 8px; font-size: 1em; }
  .transpose, .fontsize { display: flex; align-items: center; gap: 4px; }
  .delta { min-width: 2.2em; text-align: center; font-weight: 700; color: var(--accent-dark); }

  /* --- Diagrammes --- */
  .diagram-panel {
    background: var(--card); border: 1px solid var(--border); border-radius: 12px;
    padding: 16px 18px; margin-top: 16px;
  }
  .diag-head { display: flex; justify-content: space-between; align-items: center; }
  .diag-name { margin: 0 0 10px; color: var(--accent-dark); }
  .position { margin-bottom: 18px; }
  .position h4 { margin: 0 0 6px; text-transform: uppercase; font-size: 0.75em; color: var(--muted); letter-spacing: 0.05em; }
  .notes-caption { color: var(--muted); font-size: 0.9em; margin: 4px 0 0; }
  .kbd { width: 100%; max-width: 420px; height: auto; display: block; }
  .wk { fill: #fff; stroke: #9ca3af; }
  .wk.key-on { fill: var(--accent-bg); stroke: var(--accent); }
  .bk { fill: #1f2937; }
  .bk.key-on { fill: var(--accent); }
  .klabel { font-size: 11px; fill: var(--accent-dark); font-weight: 700; }
  .klabel-b { font-size: 9px; fill: #7c2d12; font-weight: 700; } /* foncé : l'étiquette n'apparaît que sur touche allumée orange */
  .kfinger { font-size: 11px; fill: #374151; font-weight: 700; }
  .kfinger-b { font-size: 10px; fill: #1f2937; font-weight: 700; }

  /* --- Dictionnaire --- */
  .picker-row { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
  .picker .btn.active { background: var(--accent); border-color: var(--accent); color: #fff; }
</style>
</head>
<body>
<header class="topbar">
  <div class="brand">🎹 PianoChords</div>
  <nav>
    <button id="nav-partitions" class="tab active">🎵 Partitions</button>
    <button id="nav-accords" class="tab">🎹 Accords</button>
  </nav>
</header>
<main>
  <section id="view-list" class="view"></section>
  <section id="view-editor" class="view hidden"></section>
  <section id="view-song" class="view hidden"></section>
  <section id="view-chords" class="view hidden"></section>
</main>
<script src="chords.js"></script>
<script src="keyboard.js"></script>
<script src="app.js"></script>
</body>
</html>
```

- [ ] **Step 2: Créer `app.js` (état, stockage, utilitaires, navigation)**

```js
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
      const hasChords = segments.some(seg => seg.chordRaw); // truthy : '' (crochets vides) = pas d'accord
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
```

Note : les corps des quatre fonctions `renderList`/`renderEditor`/`renderSong`/`renderChordsPage` sont des espaces réservés **volontaires** ; les tâches 8 à 11 les remplacent intégralement (c'est le seul endroit du plan où un « à venir » est permis).

- [ ] **Step 3: Vérifier dans le navigateur**

Ouvrir `index.html` dans un navigateur (`Start-Process .\index.html` ou l'aperçu intégré).
Vérifier : en-tête « 🎹 PianoChords » avec les deux onglets ; le clic sur « Accords » puis « Partitions » bascule les vues (textes « à venir ») ; aucune erreur dans la console.

- [ ] **Step 4: Commit**

```bash
git add index.html app.js
git commit -m "feat: squelette de l'app - structure, styles, navigation, stockage"
```

---

### Task 8: Vue liste « Mes Partitions »

**Files:**
- Modify: `app.js` (remplacer l'espace réservé `renderList` ; ajouter `cardHTML` et `refreshCards` juste au-dessus)

- [ ] **Step 1: Implémenter la liste**

Remplacer la fonction `renderList` de `app.js` par :

```js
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
    .sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));
  document.querySelector('#view-list .cards').innerHTML =
    list.map(cardHTML).join('')
    || '<p class="empty">Aucun chant. Cliquez sur « + Nouveau morceau » pour commencer, ou importez un recueil.</p>';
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
  // Export / import branchés en Task 12 ; boutons inertes en attendant.
}
```

- [ ] **Step 2: Vérifier dans le navigateur**

Recharger `index.html`. Pour peupler sans éditeur, coller dans la console :

```js
localStorage.setItem('cantiques.songs', JSON.stringify([
  { id: 'demo-1', titre: 'À genoux devant toi', auteur: 'François Reymond', reference: 'JEM 841',
    categorie: 'Hymnes & Louanges', bpm: 80, tags: ['classique'], tonaliteOrigine: 7, tonaliteAffichage: 7,
    corps: '[Solsus4]À ge[Do]noux, devant [Solsus4]toi,' },
  { id: 'demo-2', titre: 'Vous, qui sur la terre habitez', auteur: 'Louis Bourgeois', reference: '',
    categorie: 'Hymnes & Louanges', bpm: null, tags: ['français'], tonaliteOrigine: 4, tonaliteAffichage: 4,
    corps: '[Mi]Vous qui sur la [Si]terre habi[Mi]tez,' },
])); location.reload();
```

Vérifier : deux cartes triées alphabétiquement avec badge de tonalité (Sol, Mi), BPM, chips ; la recherche « genoux » filtre en direct ; « Supprimer » demande confirmation puis retire la carte (recharger la page : la suppression persiste) ; restaurer ensuite les données de démo avec le même extrait de console.

- [ ] **Step 3: Commit**

```bash
git add app.js
git commit -m "feat: liste des chants - cartes, recherche, suppression"
```

---

### Task 9: Éditeur — formulaire, aperçu en direct, collage de grille

**Files:**
- Modify: `app.js` (remplacer l'espace réservé `renderEditor`)

- [ ] **Step 1: Implémenter l'éditeur**

Remplacer la fonction `renderEditor` de `app.js` par :

```js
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
```

- [ ] **Step 2: Vérifier dans le navigateur**

Recharger, cliquer « + Nouveau morceau » :
1. Saisir titre « Test », corps `[Sol]À genoux [Do]devant toi` → l'aperçu montre Sol et Do en jetons orange au-dessus des syllabes.
2. Taper `[Xyz]erreur` → jeton surligné orange vif pointillé (invalide).
3. Ouvrir « Coller une grille », coller deux lignes (accords puis paroles), « Convertir et insérer » → le corps reçoit la version crochets, l'aperçu suit.
4. Ajouter `{refrain}` / `{fin}` autour d'une ligne → bordure orange à gauche dans l'aperçu.
5. Enregistrer → bascule sur la vue chant (encore « à venir ») ; revenir via « Partitions » : la carte « Test » existe ; la modifier → champs pré-remplis ; supprimer « Test » ensuite.

- [ ] **Step 3: Commit**

```bash
git add app.js
git commit -m "feat: éditeur de chant - formulaire, aperçu en direct, collage de grille"
```

---

### Task 10: Affichage du chant — transposition, taille du texte

**Files:**
- Modify: `app.js` (remplacer l'espace réservé `renderSong`)

- [ ] **Step 1: Implémenter la vue chant**

Remplacer la fonction `renderSong` de `app.js` par :

```js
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
  // Clic sur un accord → diagrammes (branché en Task 11).
}
```

- [ ] **Step 2: Vérifier dans le navigateur**

Avec les données de démo de la Task 8, ouvrir « À genoux devant toi » (origine Sol) :
1. Accords affichés en français : `Solsus4`, `Do`.
2. Sélecteur → « La » : les accords deviennent `Lasus4`, `Ré` ; compteur `+2`.
3. Sélecteur → « Fa » : compteur `-2`, accords `Fasus4`, `Sib` (bémols car tonalité bémolisée).
4. ▲ depuis Sol : compteur `+1`, `Lab...` (tonalité Lab = bémols) ; ▼ deux fois : `-1`.
5. Recharger la page puis rouvrir le chant : la tonalité choisie est conservée (persistance).
6. A+ / A− changent la taille du corps.
7. « (originale) » apparaît bien à côté de Sol dans le sélecteur.

- [ ] **Step 3: Commit**

```bash
git add app.js
git commit -m "feat: affichage du chant - transposition persistée, taille du texte"
```

---

### Task 11: Diagrammes de clavier au clic + page « Accords »

**Files:**
- Modify: `app.js` (ajouter `diagramsHTML` + brancher le clic dans `renderSong` ; remplacer l'espace réservé `renderChordsPage`)

- [ ] **Step 1: Ajouter `diagramsHTML` (au-dessus de `renderSong`)**

```js
/* ---------- Diagrammes d'accords ---------- */
function diagramsHTML(chord, delta, useFlats) {
  const name = Chords.renderChord(chord, delta, useFlats);
  const positions = Chords.chordPositions(chord, delta);
  if (!positions) return `<h2 class="diag-name">${esc(name)}</h2><p class="empty">Diagramme non disponible pour cet accord.</p>`;
  return `<h2 class="diag-name">${esc(name)}</h2>` + positions.map(p => `
    <div class="position">
      <h4>${esc(p.label)}</h4>
      ${Keyboard.render(p.notes, p.fingering, useFlats, Chords.noteName)}
      <p class="notes-caption">${p.notes.map(n => Chords.noteName(n, useFlats)).join(' - ')}</p>
    </div>`).join('');
}
```

- [ ] **Step 2: Brancher le clic dans `renderSong`**

Remplacer le commentaire `// Clic sur un accord → diagrammes (branché en Task 11).` à la fin de `renderSong` par :

```js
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
```

- [ ] **Step 3: Implémenter la page « Accords »**

Remplacer la fonction `renderChordsPage` de `app.js` par :

```js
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
```

- [ ] **Step 4: Vérifier dans le navigateur**

1. Ouvrir « Vous, qui sur la terre habitez » (origine Mi), cliquer sur l'accord `Mi` → panneau : titre « Mi », 3 claviers (Position fondamentale / 1er renversement / 2e renversement), touches Mi-Sol#-Si surlignées orange, doigtés 1-3-5 / 1-2-5 / 1-3-5, légendes « Mi - Sol# - Si » etc. ; « ✕ Fermer » masque le panneau.
2. Transposer en Fa puis cliquer le premier accord → le panneau affiche « Fa » et les notes Fa-La-Do.
3. Onglet « Accords » : choisir Sol + 7 → 4 positions (Sol7) ; choisir Réb + Mineur → notes en bémols (Réb - Mi - Lab → vérifier : Rébm = Réb-Fab-Lab en théorie, l'app affiche Mi pour la classe 4, c'est le comportement attendu de l'app qui n'utilise pas les doubles altérations).
4. Un accord avec basse (`Lam7/Sol` dans un chant) → le clic montre les positions de Lam7 (la basse n'ajoute pas de position).

- [ ] **Step 5: Commit**

```bash
git add app.js
git commit -m "feat: diagrammes de clavier au clic et dictionnaire d'accords"
```

---

### Task 12: Export / Import du recueil

**Files:**
- Modify: `app.js` (ajouter `exportSongs`/`importSongs` au-dessus de `renderList` ; brancher les boutons dans `renderList`)

- [ ] **Step 1: Ajouter les fonctions**

```js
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
```

- [ ] **Step 2: Brancher les boutons**

Remplacer le commentaire `// Export / import branchés en Task 12 ; boutons inertes en attendant.` à la fin de `renderList` par :

```js
  document.getElementById('btn-export').addEventListener('click', exportSongs);
  document.getElementById('btn-import').addEventListener('click', () =>
    document.getElementById('import-file').click());
  document.getElementById('import-file').addEventListener('change', e => {
    if (e.target.files[0]) importSongs(e.target.files[0]);
    e.target.value = '';
  });
```

- [ ] **Step 3: Vérifier dans le navigateur**

1. « ⬇ Exporter le recueil » → télécharge `mes-cantiques.json` ; l'ouvrir : `{"version":1,"songs":[…]}`.
2. Vider le stockage (`localStorage.clear()` en console, recharger) → liste vide ; « ⬆ Importer » avec le fichier → les chants reviennent, alerte « 2 chant(s) importé(s). ».
3. Réimporter le même fichier → « 0 chant(s) importé(s), 2 ignoré(s)… » (doublons exacts).
4. Modifier le corps d'un chant dans le fichier JSON puis réimporter → un chant « … (importé) » s'ajoute.
5. Importer un fichier texte quelconque → « Fichier invalide… », recueil intact.

- [ ] **Step 4: Commit**

```bash
git add app.js
git commit -m "feat: export et import du recueil en JSON avec gestion des doublons"
```

---

### Task 13: PWA — manifest, service worker, icônes, README, vérification finale

**Files:**
- Create: `manifest.webmanifest`
- Create: `sw.js`
- Create: `tools/make-icons.ps1`
- Create: `icons/icon-192.png`, `icons/icon-512.png` (générées par le script)
- Create: `README.md`
- Modify: `index.html` (lien manifest + theme-color)
- Modify: `app.js` (enregistrement du service worker)

- [ ] **Step 1: Créer `manifest.webmanifest`**

```json
{
  "name": "PianoChords",
  "short_name": "PianoChords",
  "description": "Cantiques avec accords français, transposition et diagrammes de piano",
  "lang": "fr",
  "start_url": ".",
  "display": "standalone",
  "background_color": "#faf8f5",
  "theme_color": "#f59e0b",
  "icons": [
    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

- [ ] **Step 2: Créer `tools/make-icons.ps1` et générer les icônes**

```powershell
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
New-Item -ItemType Directory -Force (Join-Path $root 'icons') | Out-Null

function New-Icon([int]$size, [string]$path) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::FromArgb(255, 245, 158, 11))  # orange #f59e0b
  $white = [System.Drawing.Brushes]::White
  $dark = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 31, 41, 55))
  $m = [float]($size * 0.16)
  $w = [float](($size - 2 * $m) / 5)
  $top = [float]($size * 0.28)
  $h = [float]($size * 0.5)
  for ($i = 0; $i -lt 5; $i++) {
    $g.FillRectangle($white, [float]($m + $i * $w + $size * 0.006), $top, [float]($w - $size * 0.012), $h)
  }
  foreach ($i in 1, 2, 4) {
    $g.FillRectangle($dark, [float]($m + $i * $w - $w * 0.3), $top, [float]($w * 0.6), [float]($h * 0.6))
  }
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

New-Icon 192 (Join-Path $root 'icons/icon-192.png')
New-Icon 512 (Join-Path $root 'icons/icon-512.png')
Write-Host 'Icônes générées dans icons/'
```

Run: `pwsh -File tools/make-icons.ps1` (ou `powershell -File`)
Expected: `Icônes générées dans icons/` et les deux PNG existent.

- [ ] **Step 3: Créer `sw.js`**

```js
'use strict';

const CACHE = 'pianochords-v1';
const ASSETS = [
  './', './index.html', './chords.js', './keyboard.js', './app.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
```

- [ ] **Step 4: Brancher dans `index.html` et `app.js`**

Dans `index.html`, ajouter dans `<head>` après la balise `<title>` :

```html
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#f59e0b">
```

Dans `app.js`, ajouter tout à la fin (après `showView('view-list');`) :

```js
/* ---------- PWA ---------- */
if ('serviceWorker' in navigator
    && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
```

- [ ] **Step 5: Créer `README.md`**

````markdown
# 🎹 PianoChords

Application web pour les pianistes d'église : cantiques avec accords **en notation
française** (Do, Ré, Sol7, Lam…), transposition instantanée, diagrammes de clavier
avec renversements et doigtés, dictionnaire d'accords, export/import du recueil.

## Utilisation

Ouvrir `index.html` dans un navigateur. Aucune installation, aucun serveur :
les chants sont enregistrés dans le navigateur de l'appareil.

- **Nouveau chant** : accords entre crochets, placés avant la syllabe :
  `[Sol]À genoux [Do]devant toi`. Notations française et internationale acceptées
  (`Sol` ou `G`). Refrain entre `{refrain}` et `{fin}`.
- **Coller une grille** : dans l'éditeur, collez un texte « accords au-dessus,
  paroles en dessous » — il est converti automatiquement.
- **Transposer** : sélecteur de tonalité ou boutons ▼/▲ ; le choix est mémorisé.
- **Diagrammes** : cliquez un accord dans un chant, ou ouvrez l'onglet « Accords ».
- **Partager** : « Exporter le recueil » produit `mes-cantiques.json`, à envoyer
  aux autres pianistes qui l'ajoutent via « Importer ».

## Hébergement (pour l'installation en app / PWA)

Servi en HTTPS (par ex. GitHub Pages : Settings → Pages → branche `master`),
le site devient installable sur téléphone/tablette et fonctionne hors ligne.

## Tests

```
node tests/chords.test.js
node tests/keyboard.test.js
```

## Fichiers

| Fichier | Rôle |
|---|---|
| `chords.js` | Moteur : analyse, transposition, rendu français, positions |
| `keyboard.js` | Clavier SVG |
| `app.js` | Interface (liste, éditeur, chant, dictionnaire) |
| `sw.js`, `manifest.webmanifest` | PWA / hors ligne |
````

- [ ] **Step 6: Vérification finale complète**

1. `node tests/chords.test.js` → `142 réussite(s), 0 échec(s)`.
2. `node tests/keyboard.test.js` → `13 réussite(s), 0 échec(s)`.
3. Servir en local (`npx --yes http-server -p 8080` puis `http://localhost:8080`) :
   - console : `serviceWorker` enregistré sans erreur ; onglet Application → Manifest reconnu, icônes visibles ;
   - parcours complet : créer un chant avec grille collée → afficher → transposer → cliquer un accord → dictionnaire → exporter → `localStorage.clear()` → importer ;
   - couper le serveur, recharger la page → l'app se charge depuis le cache (hors ligne).
4. Ouvrir aussi `index.html` en direct (file://) → tout fonctionne sauf PWA (attendu).

- [ ] **Step 7: Commit final**

```bash
git add manifest.webmanifest sw.js tools/make-icons.ps1 icons README.md index.html app.js
git commit -m "feat: PWA - manifest, service worker, icônes, README"
```

---

## Après le plan

- L'hébergement GitHub Pages (pour l'installation sur les appareils des pianistes) se fait à la demande de l'utilisateur : créer un dépôt GitHub, pousser, activer Pages. Hors périmètre des tâches ci-dessus.
- Rappel spec : `docs/superpowers/specs/2026-07-10-cantiques-accords-design.md`.

