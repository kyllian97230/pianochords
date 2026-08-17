'use strict';
const Lecons = require('../lecons.js');
const Chords = require('../chords.js');
const Pratique = require('../pratique.js');
const Progress = require('../progress.js');

let passed = 0, failed = 0;
function check(desc, actual, expected) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { passed++; }
  else { failed++; console.error(`ÉCHEC: ${desc}\n  attendu: ${e}\n  obtenu : ${a}`); }
}
function ok(desc, cond) {
  if (cond) { passed++; }
  else { failed++; console.error(`ÉCHEC: ${desc}`); }
}
const filled = (v) => typeof v === 'string' && v.trim().length > 0;
const pc = (v) => Number.isInteger(v) && v >= 0 && v <= 11;

/* =========================================================================
   MODULES — métadonnées des 4 cartes
   ========================================================================= */
const totals = Progress.defaultProgress().totals;
check('4 modules', Lecons.MODULES.length, 4);
check('les ids des modules sont exactement les compteurs de progress.js',
  Lecons.MODULES.map(m => m.id).sort(), Object.keys(totals).sort());
ok('chaque module a icône, titre et description',
  Lecons.MODULES.every(m => filled(m.icone) && filled(m.titre) && filled(m.description)));

/* =========================================================================
   Comptes EXACTS : ils sont les totaux du modèle de progression
   ========================================================================= */
check('12 accords essentiels', Lecons.ACCORDS_ITEMS.length, totals.accords);
check('8 progressions', Lecons.PROGRESSIONS_ITEMS.length, totals.progressions);
check('6 rythmes', Lecons.RYTHMES_ITEMS.length, totals.rythmes);
check('10 exercices de pratique guidée', Lecons.PRATIQUE_ITEMS.length, totals.pratique);

/* =========================================================================
   ACCORDS_ITEMS — accords jouables + astuce pédagogique
   ========================================================================= */
ok('accords : titre et astuce non vides',
  Lecons.ACCORDS_ITEMS.every(it => filled(it.titre) && filled(it.astuce)));
ok('accords : fondamentales dans 0…11',
  Lecons.ACCORDS_ITEMS.every(it => pc(it.root)));
ok('accords : suffixes reconnus par chords.js',
  Lecons.ACCORDS_ITEMS.every(it => Chords.SUFFIXES.has(it.suffix)));
ok('accords : tous ont un diagramme (chordPositions résolu)',
  Lecons.ACCORDS_ITEMS.every(it =>
    !!Chords.chordPositions({ root: it.root, suffix: it.suffix, bass: null }, 0)));
check('accords : aucun doublon (fondamentale + suffixe)',
  new Set(Lecons.ACCORDS_ITEMS.map(it => it.root + '|' + it.suffix)).size,
  Lecons.ACCORDS_ITEMS.length);
// le parcours demandé par le design, dans l'ordre
check('accords : la liste attendue, dans l\'ordre',
  Lecons.ACCORDS_ITEMS.map(it => Chords.noteName(it.root, false) + it.suffix),
  ['Do', 'Sol', 'Fa', 'Ré', 'La', 'Mi', 'Lam', 'Mim', 'Rém', 'Sol7', 'Do7', 'Fa7']);

/* =========================================================================
   PROGRESSIONS_ITEMS — chacune adossée à un preset de Pratique
   ========================================================================= */
ok('progressions : titre et théorie non vides',
  Lecons.PROGRESSIONS_ITEMS.every(it => filled(it.titre) && filled(it.theorie)));
ok('progressions : presetId résolubles via Pratique.presetById',
  Lecons.PROGRESSIONS_ITEMS.every(it => !!Pratique.presetById(it.presetId)));
ok('progressions : tonalités dans 0…11',
  Lecons.PROGRESSIONS_ITEMS.every(it => pc(it.keyPc)));
ok('progressions : chacune se construit (au moins 2 accords)',
  Lecons.PROGRESSIONS_ITEMS.every(it =>
    Pratique.buildProgression(it.presetId, it.keyPc).length >= 2));
check('progressions : les 7 presets sont couverts',
  new Set(Lecons.PROGRESSIONS_ITEMS.map(it => it.presetId)).size, Pratique.PRESETS.length);
ok('progressions : aucun couple (preset, tonalité) en double',
  new Set(Lecons.PROGRESSIONS_ITEMS.map(it => it.presetId + '|' + it.keyPc)).size
    === Lecons.PROGRESSIONS_ITEMS.length);

/* =========================================================================
   RYTHMES_ITEMS — motifs de métronome
   ========================================================================= */
ok('rythmes : titre et description non vides',
  Lecons.RYTHMES_ITEMS.every(it => filled(it.titre) && filled(it.description)));
ok('rythmes : beatsPerBar entier de 2 à 12',
  Lecons.RYTHMES_ITEMS.every(it => Number.isInteger(it.beatsPerBar) && it.beatsPerBar >= 2 && it.beatsPerBar <= 12));
ok('rythmes : bpm jouables (40…200)',
  Lecons.RYTHMES_ITEMS.every(it => Number.isInteger(it.bpm) && it.bpm >= 40 && it.bpm <= 200));
ok('rythmes : le motif d\'accents couvre exactement la mesure',
  Lecons.RYTHMES_ITEMS.every(it => Array.isArray(it.mesures) && it.mesures.length === it.beatsPerBar));
ok('rythmes : accents de 0 (faible) à 2 (fort), le temps 1 toujours fort',
  Lecons.RYTHMES_ITEMS.every(it =>
    it.mesures.every(a => a === 0 || a === 1 || a === 2) && it.mesures[0] === 2));
check('rythmes : les six mesures demandées par le design',
  Lecons.RYTHMES_ITEMS.map(it => it.beatsPerBar), [4, 4, 3, 6, 2, 4]);

/* =========================================================================
   PRATIQUE_ITEMS — « jouez cet accord », du plus simple au plus riche
   ========================================================================= */
ok('pratique : consignes non vides',
  Lecons.PRATIQUE_ITEMS.every(it => filled(it.consigne)));
ok('pratique : fondamentales dans 0…11 et suffixes reconnus',
  Lecons.PRATIQUE_ITEMS.every(it => pc(it.root) && Chords.SUFFIXES.has(it.suffix)));
ok('pratique : la position demandée existe dans chordPositions',
  Lecons.PRATIQUE_ITEMS.every(it => {
    const pos = Chords.chordPositions({ root: it.root, suffix: it.suffix, bass: null }, 0);
    return !!pos && Number.isInteger(it.position) && it.position >= 0 && !!pos[it.position];
  }));
// le jeu dessine un clavier VIDE (Keyboard.render([]) = 2 octaves, notes 0…23) :
// aucun exercice ne doit donc demander une note hors de ces deux octaves.
ok('pratique : toutes les notes attendues tiennent sur les 2 octaves affichées',
  Lecons.PRATIQUE_ITEMS.every(it => {
    const pos = Chords.chordPositions({ root: it.root, suffix: it.suffix, bass: null }, 0);
    return pos[it.position].notes.every(n => n >= 0 && n <= 23);
  }));
ok('pratique : progression du simple au riche (majeurs, mineurs, renversements, 7e)',
  Lecons.PRATIQUE_ITEMS[0].suffix === '' && Lecons.PRATIQUE_ITEMS[0].position === 0
    && Lecons.PRATIQUE_ITEMS.some(it => it.suffix === 'm')
    && Lecons.PRATIQUE_ITEMS.some(it => it.position > 0)
    && Lecons.PRATIQUE_ITEMS[Lecons.PRATIQUE_ITEMS.length - 1].suffix === '7');
check('pratique : le 1er exercice est Do majeur en position fondamentale (3 touches)',
  Chords.chordPositions({ root: Lecons.PRATIQUE_ITEMS[0].root, suffix: '', bass: null }, 0)[0].notes,
  [0, 4, 7]);

/* =========================================================================
   Pas de logique : le module n'expose que des données
   ========================================================================= */
ok('lecons.js n\'expose aucune fonction',
  Object.keys(Lecons).every(k => typeof Lecons[k] !== 'function'));
ok('tous les tableaux exposés sont non vides',
  ['MODULES', 'ACCORDS_ITEMS', 'PROGRESSIONS_ITEMS', 'RYTHMES_ITEMS', 'PRATIQUE_ITEMS']
    .every(k => Array.isArray(Lecons[k]) && Lecons[k].length > 0));

/* --- BILAN --- */
console.log(`${passed} réussite(s), ${failed} échec(s)`);
if (failed) process.exit(1);
