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
check('bémol en majuscules', Chords.parseChord('LAB'), { root: 8, suffix: '', bass: null });
check('SIB majuscules', Chords.parseChord('SIB'), { root: 10, suffix: '', bass: null });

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
check('Faug international', Chords.parseChord('Faug'), { root: 5, suffix: 'aug', bass: null });
check('Fadd9 international', Chords.parseChord('Fadd9'), { root: 5, suffix: 'add9', bass: null });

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
check('paroles onomatopées non avalées (minuscules)', Chords.isChordLine('La la la la'), false);
check('grille en minuscules non détectée (choix assumé)', Chords.isChordLine('sol do'), false);
check('isChordLine non-chaîne', Chords.isChordLine(null), false);
check('tabulation = taquet de 8 colonnes',
  Chords.gridToBrackets('Do\tSol\nJesus est ici'),
  '[Do]Jesus es[Sol]t ici');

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
check('Sol7 3e renversement notes (toujours montant)', pos7[3].notes, [17, 19, 23, 26]);
check('renversements toujours plus hauts que la fondamentale', pos7.every((p, i) => i === 0 || p.notes[0] > pos7[i - 1].notes[0]), true);

check('transposition appliquée', Chords.chordPositions(Chords.parseChord('Do'), 2)[0].notes, [2, 6, 9]);
check('2 sons : fondamentale seule', Chords.chordPositions(Chords.parseChord('Do5'), 0).length, 1);
check('doigté 2 sons', Chords.chordPositions(Chords.parseChord('Do5'), 0)[0].fingering, [1, 5]);
check('5 sons : fondamentale seule', Chords.chordPositions(Chords.parseChord('Do9'), 0).length, 1);
check('5 sons sans doigté', Chords.chordPositions(Chords.parseChord('Do9'), 0)[0].fingering, null);
check('dim7', Chords.chordPositions(Chords.parseChord('Sidim7'), 0)[0].notes, [11, 14, 17, 20]);
check('aug', Chords.chordPositions(Chords.parseChord('Doaug'), 0)[0].notes, [0, 4, 8]);
check('basse ignorée pour les positions', Chords.chordPositions(Chords.parseChord('Do/Mi'), 0)[0].notes, [0, 4, 7]);
check('add9 : fondamentale seule (9e hors octave)', Chords.chordPositions(Chords.parseChord('Doadd9'), 0).length, 1);
check('add9 notes', Chords.chordPositions(Chords.parseChord('Doadd9'), 0)[0].notes, [0, 4, 7, 14]);
check('add9 sans doigté (écart injouable)', Chords.chordPositions(Chords.parseChord('Doadd9'), 0)[0].fingering, null);
check('chordPositions null-safe', Chords.chordPositions(null, 0), null);

// --- écritures courantes des grilles de louange ---
check('Dsus = sus4', Chords.chordPositions(Chords.parseChord('Dsus'), 0)[0].notes, [2, 7, 9]);
check('Amin = La mineur', Chords.chordPositions(Chords.parseChord('Amin'), 0)[0].notes, [9, 12, 16]);
check('Emin7', Chords.parseChord('Emin7'), { root: 4, suffix: 'min7', bass: null });
check('G7sus', Chords.chordPositions(Chords.parseChord('G7sus'), 0)[0].notes, [7, 12, 14, 17]);
check('Cmaj9 : 5 sons, fondamentale seule', Chords.chordPositions(Chords.parseChord('Cmaj9'), 0).length, 1);
check('Cadd2 : 4 sons renversables', Chords.chordPositions(Chords.parseChord('Cadd2'), 0).length, 4);
check('Solsus transposé', Chords.renderChord(Chords.parseChord('Solsus'), 2, false), 'Lasus');
check('grille avec sus et min reconnue', Chords.isChordLine('Dsus  Amin  G'), true);
check('toujours refusé : suffixe inconnu', Chords.parseChord('Csusx'), null);

// --- note à la basse d'une position ---
check('majeur : fondamentale, tierce, quinte',
  [0, 1, 2].map(i => Chords.bassDegreeName('', i)), ['fondamentale', 'tierce', 'quinte']);
check('septième : 3e renversement = septième à la basse', Chords.bassDegreeName('7', 3), 'septième');
check('sus4 : 1er renversement = quarte à la basse', Chords.bassDegreeName('sus4', 1), 'quarte');
check('sus2 : 1er renversement = seconde à la basse', Chords.bassDegreeName('sus2', 1), 'seconde');
check('sixte : 3e renversement = sixte à la basse', Chords.bassDegreeName('6', 3), 'sixte');
check('dim7 : 3e renversement = septième (diminuée) à la basse', Chords.bassDegreeName('dim7', 3), 'septième');
check('position ou suffixe inconnus : vide', [Chords.bassDegreeName('zz', 0), Chords.bassDegreeName('', 9)], ['', '']);

// --- marqueurs de refrain ChordPro ---
const cp = Chords.parseBody('couplet\n{soc}\nrefrain\n{eoc}\nsuite\n{Start_Of_Chorus}\nencore\n{end_of_chorus}');
check('ChordPro : {soc}/{eoc} et la forme longue', cp.map(b => b.refrain), [false, true, false, true]);

// --- lineAtoms : retour à la ligne propre ---
const texts = (line) => Chords.lineAtoms(Chords.parseLine(line)).map(g => g.map(a => a.text));
check('ligne sans accord : un atome par mot', texts('À genoux devant toi'), [['À '], ['genoux '], ['devant '], ['toi']]);
check('la tête porte l\'accord sur assez de mots',
  texts('[Sol]À toi la [Do]gloire'), [['À toi '], ['la '], ['gloire']]);
check('accord au milieu d\'un mot : les deux moitiés restent groupées',
  texts('pour l\'é[Ré]terni[Sol]té !'), [['pour '], ['l\'é', 'terni', 'té !']]);
check('accord seul puis accord', texts('[Sol] [Do]mot'), [[' '], ['mot']]);
check('accords sans texte', texts('[Sol][Do]'), [[''], ['']]);
const atomes = Chords.lineAtoms(Chords.parseLine('[Sol]À toi [Do]la'));
check('l\'atome de tête garde son segment (accord)', atomes[0][0].seg.chordRaw, 'Sol');
check('les atomes suivants n\'ont pas d\'accord', atomes.length === 2 && atomes[1][0].seg.chordRaw, 'Do');
check('longueur d\'étiquette fournie : tête élargie',
  Chords.lineAtoms(Chords.parseLine('[Sol]À toi la gloire'), () => 8).map(g => g[0].text), ['À toi la ', 'gloire']);
check('le texte est intégralement conservé',
  texts('  [Sol]À  toi,   la [Do]gloi[Ré]re  ').flat().join(''), '  À  toi,   la gloire  ');
check('lineAtoms null-safe', Chords.lineAtoms(null), []);

// --- recherche ---
check('normalizeText : accents et casse', Chords.normalizeText('Éternel RÉDEMPTEUR'), 'eternel redempteur');
check('normalizeText : ligatures et apostrophes', Chords.normalizeText('Cœur d’amour'), "coeur d'amour");
check('normalizeText null-safe', Chords.normalizeText(null), '');
check('plainLyrics : sans accords ni marqueurs',
  Chords.plainLyrics('[Sol]À toi la [Do]gloire\n{refrain}\n[Ré]Brillant\n{fin}'), 'À toi la gloire\nBrillant');

// --- BILAN ---
console.log(`${passed} réussite(s), ${failed} échec(s)`);
if (failed) process.exit(1);
