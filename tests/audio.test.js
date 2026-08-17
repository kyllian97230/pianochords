'use strict';
const PianoAudio = require('../audio.js');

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
const r2 = (v) => Math.round(v * 100) / 100;
const near = (a, b) => Math.abs(a - b) < 1e-9;

/* =========================================================================
   midiToFreq : tempérament égal, La3 (midi 69) = 440 Hz
   ========================================================================= */
check('La440 = midi 69', PianoAudio.midiToFreq(69), 440);
check('octave au-dessus du La440', PianoAudio.midiToFreq(81), 880);
check('octave en dessous du La440', PianoAudio.midiToFreq(57), 220);
check('Do central (midi 60) ≈ 261.63 Hz', r2(PianoAudio.midiToFreq(60)), 261.63);
check('Do3 (midi 48) ≈ 130.81 Hz', r2(PianoAudio.midiToFreq(48)), 130.81);
ok('demi-ton = rapport 2^(1/12)',
  near(PianoAudio.midiToFreq(70) / PianoAudio.midiToFreq(69), Math.pow(2, 1 / 12)));

/* =========================================================================
   noteToMidi : note 0 du clavier affiché = Do3 (midi 48) → accords au médium
   ========================================================================= */
check('note 0 = Do3 (midi 48)', PianoAudio.noteToMidi(0), 48);
check('note 12 = Do4 (midi 60)', PianoAudio.noteToMidi(12), 60);
check('note négative acceptée (main gauche)', PianoAudio.noteToMidi(-5), 43);
check('aller-retour note → midi → note',
  Array.from({ length: 40 }, (_, i) => PianoAudio.noteToMidi(i - 12) - 48),
  Array.from({ length: 40 }, (_, i) => i - 12));
ok('une octave de notes double la fréquence',
  near(PianoAudio.midiToFreq(PianoAudio.noteToMidi(12)),
    2 * PianoAudio.midiToFreq(PianoAudio.noteToMidi(0))));

/* =========================================================================
   arpeggioOffsets : décalages temporels d'un arpège
   ========================================================================= */
check('arpège de 4 notes (écart par défaut 0.06 s)', PianoAudio.arpeggioOffsets(4), [0, 0.06, 0.12, 0.18]);
check('arpège d\'une seule note', PianoAudio.arpeggioOffsets(1), [0]);
check('arpège de 0 note', PianoAudio.arpeggioOffsets(0), []);
check('écart personnalisé', PianoAudio.arpeggioOffsets(3, 0.1), [0, 0.1, 0.2]);
check('écart personnalisé large', PianoAudio.arpeggioOffsets(5, 0.25), [0, 0.25, 0.5, 0.75, 1]);
check('nombre douteux = aucun décalage', PianoAudio.arpeggioOffsets(undefined), []);

/* =========================================================================
   leftHandNotes : fondamentale + quinte, une octave sous la main droite
   ========================================================================= */
check('main gauche de Sol (pc 7)', PianoAudio.leftHandNotes(7), [-5, 2]);
check('main gauche de Do (pc 0)', PianoAudio.leftHandNotes(0), [-12, -5]);
check('main gauche de Si (pc 11)', PianoAudio.leftHandNotes(11), [-1, 6]);
check('main gauche : une octave sous la main droite',
  PianoAudio.leftHandNotes(0).map(PianoAudio.noteToMidi), [36, 43]);

/* =========================================================================
   beatTimes : planification des temps du métronome
   ========================================================================= */
check('4 temps à 60 BPM depuis 0', PianoAudio.beatTimes(0, 60, 4), [0, 1, 2, 3]);
check('3 temps à 120 BPM depuis 2 s', PianoAudio.beatTimes(2, 120, 3), [2, 2.5, 3]);
check('2 temps à 80 BPM', PianoAudio.beatTimes(0, 80, 2), [0, 0.75]);
check('aucun temps demandé', PianoAudio.beatTimes(1, 60, 0), []);
check('BPM rapide (240)', PianoAudio.beatTimes(0, 240, 4), [0, 0.25, 0.5, 0.75]);

/* =========================================================================
   Hors navigateur : aucune Web Audio, aucune exception
   ========================================================================= */
check('pas de window en Node', typeof window, 'undefined');
check('Web Audio absente', PianoAudio.isSupported(), false);
check('playNote() inopérant sans Web Audio', PianoAudio.playNote(0), null);
check('playChord() inopérant sans Web Audio', PianoAudio.playChord([0, 4, 7]), null);
check('playClick() inopérant sans Web Audio', PianoAudio.playClick(), null);
const metro = PianoAudio.createMetronome({ bpm: 120, onBeat: () => { throw new Error('jamais'); } });
metro.start();
check('métronome sans Web Audio : ne démarre pas', metro.running, false);
metro.setBpm(200);
metro.stop();
ok('métronome sans Web Audio : start/stop/setBpm sans exception', metro.running === false);

console.log(`${passed} réussite(s), ${failed} échec(s)`);
if (failed) process.exit(1);
