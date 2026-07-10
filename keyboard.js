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
