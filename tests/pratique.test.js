'use strict';
const Pratique = require('../pratique.js');
const Chords = require('../chords.js');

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
const labels = (items) => items.map(i => i.label);
const byName = (frag) => Pratique.PRESETS.find(p => p.nom.includes(frag));

/* =========================================================================
   PRESETS — catalogue de progressions bien formé
   ========================================================================= */
ok('PRESETS est un tableau', Array.isArray(Pratique.PRESETS));
ok('au moins 6 progressions', Pratique.PRESETS.length >= 6);
ok('tous les noms sont des chaînes non vides',
  Pratique.PRESETS.every(p => typeof p.nom === 'string' && p.nom.trim().length > 0));
ok('toutes les descriptions sont des chaînes non vides',
  Pratique.PRESETS.every(p => typeof p.description === 'string' && p.description.trim().length > 0));
ok('tous les ids sont des chaînes non vides',
  Pratique.PRESETS.every(p => typeof p.id === 'string' && p.id.trim().length > 0));
ok('les ids sont uniques',
  new Set(Pratique.PRESETS.map(p => p.id)).size === Pratique.PRESETS.length);
ok('degres : au moins 2 accords par progression',
  Pratique.PRESETS.every(p => Array.isArray(p.degres) && p.degres.length >= 2));
ok('degres : offsets entiers dans 0…11',
  Pratique.PRESETS.every(p => p.degres.every(d =>
    Number.isInteger(d.offset) && d.offset >= 0 && d.offset <= 11)));
ok('degres : suffixes reconnus par chords.js',
  Pratique.PRESETS.every(p => p.degres.every(d => Chords.SUFFIXES.has(d.suffix))));
ok('degres : au plus 8 accords (les puces tiennent sur un écran)',
  Pratique.PRESETS.every(p => p.degres.length <= 8));

// Les six progressions demandées par le design sont présentes
ok('présence de I – IV – V – I (cadence classique)', !!byName('I – IV – V – I'));
ok('présence de I – V – vi – IV (pop louange)', !!byName('I – V – vi – IV'));
ok('présence de vi – IV – I – V', !!byName('vi – IV – I – V'));
ok('présence de I – vi – IV – V (années 50)', !!byName('I – vi – IV – V'));
ok('présence de II – V – I (jazz doux)', !!byName('II – V – I'));
ok('présence de I – IV (balancement)', !!byName('I – IV (balancement)'));

check('cadence classique = I IV V I en demi-tons',
  byName('I – IV – V – I').degres,
  [{ offset: 0, suffix: '' }, { offset: 5, suffix: '' }, { offset: 7, suffix: '' }, { offset: 0, suffix: '' }]);
check('II – V – I jazz = m7 / 7 / maj7',
  byName('II – V – I').degres,
  [{ offset: 2, suffix: 'm7' }, { offset: 7, suffix: '7' }, { offset: 0, suffix: 'maj7' }]);
check('balancement = I IV',
  byName('I – IV (balancement)').degres,
  [{ offset: 0, suffix: '' }, { offset: 5, suffix: '' }]);

/* =========================================================================
   buildProgression — noms français dans la tonalité choisie
   ========================================================================= */
const pop = byName('I – V – vi – IV');
check('pop louange en Do', labels(Pratique.buildProgression(pop, 0)), ['Do', 'Sol', 'Lam', 'Fa']);
check('pop louange en Sol', labels(Pratique.buildProgression(pop, 7)), ['Sol', 'Ré', 'Mim', 'Do']);
check('pop louange en Fa (tonalité à bémols)',
  labels(Pratique.buildProgression(pop, 5)), ['Fa', 'Do', 'Rém', 'Sib']);
check('cadence classique en Mib (bémols)',
  labels(Pratique.buildProgression(byName('I – IV – V – I'), 3)), ['Mib', 'Lab', 'Sib', 'Mib']);
check('II – V – I en Do', labels(Pratique.buildProgression(byName('II – V – I'), 0)),
  ['Rém7', 'Sol7', 'Domaj7']);
check('vi – IV – I – V en Do', labels(Pratique.buildProgression(byName('vi – IV – I – V'), 0)),
  ['Lam', 'Fa', 'Do', 'Sol']);
check('années 50 en Do', labels(Pratique.buildProgression(byName('I – vi – IV – V'), 0)),
  ['Do', 'Lam', 'Fa', 'Sol']);

// Accords analysables et jouables : { root, suffix, bass } + notes de la fondamentale
check('accord de Lam construit', Pratique.buildProgression(pop, 0)[2].chord,
  { root: 9, suffix: 'm', bass: null });
check('notes de Do majeur (position fondamentale)',
  Pratique.buildProgression(pop, 0)[0].notes, [0, 4, 7]);
check('notes de Lam (position fondamentale)',
  Pratique.buildProgression(pop, 0)[2].notes, [9, 12, 16]);
check('notes de Domaj7', Pratique.buildProgression(byName('II – V – I'), 0)[2].notes,
  [0, 4, 7, 11]);
ok('les notes correspondent à chordPositions du même accord',
  Pratique.buildProgression(pop, 7).every(it =>
    JSON.stringify(it.notes) === JSON.stringify(Chords.chordPositions(it.chord, 0)[0].notes)));
ok('un id de preset est accepté à la place de l\'objet',
  JSON.stringify(labels(Pratique.buildProgression(pop.id, 0))) === JSON.stringify(['Do', 'Sol', 'Lam', 'Fa']));
check('preset inconnu = progression vide', Pratique.buildProgression(null, 0), []);
check('tonalité illisible = traitée comme Do', labels(Pratique.buildProgression(pop, 'zz')),
  ['Do', 'Sol', 'Lam', 'Fa']);

/* =========================================================================
   songProgression — accords UNIQUES du chant, dans l'ordre d'apparition
   ========================================================================= */
const corps1 = '[Sol]À toi la [Do]gloire, [Sol]ô Ressusci[Ré]té !\n[Sol]À toi la vic[Do]toire';
check('accords du chant, uniques et ordonnés', labels(Pratique.songProgression(corps1, 0, false)),
  ['Sol', 'Do', 'Ré']);
check('accords du chant transposés (+2)', labels(Pratique.songProgression(corps1, 2, false)),
  ['La', 'Ré', 'Mi']);
check('accords du chant en tonalité à bémols',
  labels(Pratique.songProgression('[Do#]a [Réb]b [Mi]c', 0, true)), ['Réb', 'Mi']);
check('notes transposées avec le delta',
  Pratique.songProgression('[Do]a', 2, false)[0].notes, [2, 6, 9]);
check('accords non reconnus ignorés',
  labels(Pratique.songProgression('[Xyz]a [Do]b [H7]c [Fa]d', 0, false)), ['Do', 'Fa']);
check('doublons écrits autrement (casse) fusionnés',
  labels(Pratique.songProgression('[Do]a [do]b [Fa]c', 0, false)), ['Do', 'Fa']);
check('un accord avec basse garde sa basse',
  labels(Pratique.songProgression('[Do/Mi]a [Do]b', 0, false)), ['Do/Mi', 'Do']);
check('maximum 8 accords',
  labels(Pratique.songProgression('[Do]a [Ré]b [Mi]c [Fa]d [Sol]e [La]f [Si]g [Do#]h [Ré#]i [Fa#]j', 0, false)),
  ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do#']);
check('les marqueurs de refrain n\'empêchent pas la collecte',
  labels(Pratique.songProgression('[Sol]a\n{refrain}\n[Do]b\n{fin}\n[Ré]c', 0, false)),
  ['Sol', 'Do', 'Ré']);
check('corps vide = aucune progression', Pratique.songProgression('', 0, false), []);
check('corps non textuel = aucune progression', Pratique.songProgression(null, 0, false), []);
check('corps sans aucun accord = aucune progression',
  Pratique.songProgression('Juste des paroles\nsans accords', 0, false), []);
ok('chaque accord du chant est jouable (notes non vides)',
  Pratique.songProgression(corps1, 0, false).every(it => Array.isArray(it.notes) && it.notes.length >= 2));
check('accords du chant : forme identique à buildProgression',
  Object.keys(Pratique.songProgression('[Do]a', 0, false)[0]).sort(),
  Object.keys(Pratique.buildProgression(pop, 0)[0]).sort());
check('septième du chant conservée (La7)',
  labels(Pratique.songProgression('[Ré]a [La7]b', 0, false)), ['Ré', 'La7']);

/* --- BILAN --- */
console.log(`${passed} réussite(s), ${failed} échec(s)`);
if (failed) process.exit(1);
