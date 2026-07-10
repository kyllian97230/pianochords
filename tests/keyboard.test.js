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
