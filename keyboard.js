'use strict';

(function () {
  const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];
  // index de touche blanche dans l'octave -> classe de hauteur de la noire qui la suit
  // (pas de noire entre Mi-Fa ni Si-Do)
  const BLACK_AFTER_WHITE = [[0, 1], [1, 3], [3, 6], [4, 8], [5, 10]];

  // ---- Géométrie (unités viewBox) ----
  const STEP = 44;                 // pas d'une touche blanche (touche + interstice)
  const GAP = 3;                   // interstice visuel entre touches blanches
  const WK_W = STEP - GAP;         // 41
  const WK_H = 150;
  const BK_W = 26, BK_H = 92;
  const PAD = 6;                   // marge interne du plateau
  const RAIL_Y = 6, RAIL_H = 9;    // barre sombre supérieure
  const KY = 13;                   // haut des touches (glissées 2px sous la barre)
  const H = KY + WK_H + PAD;       // 169

  const N = (v) => Math.round(v * 100) / 100;

  // Convention pédagogique de couleurs par doigt (1 = pouce … 5 = auriculaire).
  // Teinte forte (badges) + teinte claire (corps des doigts de la main illustrée).
  const FINGER_COLOR = { 1: '#b45309', 2: '#1d4ed8', 3: '#047857', 4: '#6d28d9', 5: '#b91c1c' };
  const FINGER_TINT = { 1: '#fbe3c4', 2: '#dbeafe', 3: '#d1fae5', 4: '#ede9fe', 5: '#fecaca' };

  // Dégradés retenus + ombre douce sous les noires + halo violet des touches
  // allumées. Chaque rendu reçoit des ids UNIQUES : une référence url(#…) se
  // résout sur tout le document, et si elle tombe sur un defs homonyme situé
  // dans une vue masquée (display:none), le navigateur peut invalider le filtre
  // — ce qui fait disparaître le groupe entier.
  // Ids uniques + remplissages inline avec couleur de secours = SVG autonome.
  let uidCounter = 0;
  function defsFor(id) {
    return '<defs>' +
      `<linearGradient id="${id}-wg" x1="0" y1="0" x2="0" y2="1">` +
      '<stop offset="0" stop-color="#f4f5fb"/><stop offset="1" stop-color="#dfe2f0"/>' +
      '</linearGradient>' +
      // touche allumée : bleu dominant (maquette), du ciel vers l'indigo
      `<linearGradient id="${id}-on" x1="0" y1="0" x2="0" y2="1">` +
      '<stop offset="0" stop-color="#7fb0ff"/><stop offset="1" stop-color="#6a5bff"/>' +
      '</linearGradient>' +
      `<linearGradient id="${id}-rail" x1="0" y1="0" x2="0" y2="1">` +
      '<stop offset="0" stop-color="#26336b"/><stop offset="1" stop-color="#121a3e"/>' +
      '</linearGradient>' +
      // corps des noires : noir bleuté glossy (haut sombre, bas bleu nuit)
      `<linearGradient id="${id}-bg" x1="0" y1="0" x2="0" y2="1">` +
      '<stop offset="0" stop-color="#05070f"/><stop offset="1" stop-color="#1c2340"/>' +
      '</linearGradient>' +
      // reflet spéculaire des blanches (blanc 22 % fondu vers le bas)
      `<linearGradient id="${id}-shine" x1="0" y1="0" x2="0" y2="1">` +
      '<stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/>' +
      '<stop offset="1" stop-color="#ffffff" stop-opacity="0"/>' +
      '</linearGradient>' +
      // reflet fin en haut des noires (blanc 28 % fondu)
      `<linearGradient id="${id}-shb" x1="0" y1="0" x2="0" y2="1">` +
      '<stop offset="0" stop-color="#ffffff" stop-opacity="0.28"/>' +
      '<stop offset="1" stop-color="#ffffff" stop-opacity="0"/>' +
      '</linearGradient>' +
      // faisceau montant des touches allumées (opaque en bas, éteint en haut)
      `<linearGradient id="${id}-beam" x1="0" y1="0" x2="0" y2="1">` +
      '<stop offset="0" stop-color="#ffffff" stop-opacity="0"/>' +
      '<stop offset="1" stop-color="#ffffff" stop-opacity="0.35"/>' +
      '</linearGradient>' +
      `<filter id="${id}-ks" x="-20%" y="-10%" width="140%" height="130%">` +
      '<feDropShadow dx="0" dy="1.5" stdDeviation="1.5" flood-color="#05071a" flood-opacity="0.55"/>' +
      '</filter>' +
      // bloom bleu des touches allumées (maquette : halo large et franc)
      `<filter id="${id}-glow" x="-60%" y="-40%" width="220%" height="190%">` +
      '<feDropShadow dx="0" dy="0" stdDeviation="5" flood-color="#4f7dff" flood-opacity="0.8"/>' +
      '</filter>' +
      '</defs>';
  }

  // Rectangle aux coins supérieurs (rt) et inférieurs (rb) arrondis séparément.
  function keyPath(x, y, w, h, rt, rb) {
    return 'M' + N(x) + ' ' + N(y + rt) +
      'Q' + N(x) + ' ' + N(y) + ' ' + N(x + rt) + ' ' + N(y) +
      'H' + N(x + w - rt) +
      'Q' + N(x + w) + ' ' + N(y) + ' ' + N(x + w) + ' ' + N(y + rt) +
      'V' + N(y + h - rb) +
      'Q' + N(x + w) + ' ' + N(y + h) + ' ' + N(x + w - rb) + ' ' + N(y + h) +
      'H' + N(x + rb) +
      'Q' + N(x) + ' ' + N(y + h) + ' ' + N(x) + ' ' + N(y + h - rb) + 'Z';
  }

  // notes : hauteurs absolues (0 = Do de la 1re octave affichée), fingering : tableau
  // parallèle à notes (ou null), noteNameFn : (pc, useFlats) => nom français.
  function render(notes, fingering, useFlats, noteNameFn) {
    const id = 'pk' + (++uidCounter);
    const octaves = Math.max(2, Math.ceil((Math.max(...notes) + 1) / 12));
    const W = PAD * 2 + octaves * 7 * STEP;
    // Cap desktop : taille de touche ~constante quel que soit le nombre d'octaves.
    const maxW = Math.min(Math.round(W * 0.73), 660);
    const on = new Set(notes);
    const finger = new Map();
    if (fingering) notes.forEach((n, i) => finger.set(n, fingering[i]));

    // Décor : plateau bleu nuit, barre sombre à liseré lumineux, repères
    // d'octave (dans l'interstice Si/Do)
    let base = `<rect class="kbase" x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12"/>`;
    base += `<rect class="ktopline" x="${PAD}" y="${N(RAIL_Y - 1.6)}" width="${W - PAD * 2}" height="1.2" rx="0.6"/>`;
    base += `<rect class="krail" style="fill:url(#${id}-rail) #26336b" x="${PAD}" y="${RAIL_Y}" width="${W - PAD * 2}" height="${RAIL_H}" rx="2"/>`;
    for (let o = 1; o < octaves; o++) {
      const bx = PAD + o * 7 * STEP;
      base += `<rect class="ksep" x="${N(bx - 1)}" y="${RAIL_Y}" width="2" height="${RAIL_H}" rx="1"/>`;
    }

    let whites = '', blacks = '', overlays = '';
    for (let o = 0; o < octaves; o++) {
      for (let w = 0; w < 7; w++) {
        const note = o * 12 + WHITE_PCS[w];
        const x = PAD + (o * 7 + w) * STEP + GAP / 2;
        const isOn = on.has(note);
        const cx = N(x + WK_W / 2);
        whites += `<path class="wk${isOn ? ' key-on' : ''}" data-note="${note}" style="fill:url(#${id}-${isOn ? 'on' : 'wg'}) ${isOn ? '#7fb0ff' : '#f4f5fb'}"${isOn ? ` filter="url(#${id}-glow)"` : ''} d="${keyPath(x, KY, WK_W, WK_H, 2.5, 8)}"/>`;
        // reflet spéculaire (maquette) : bande fine en haut de CHAQUE blanche
        whites += `<rect class="kshine" x="${N(x + WK_W * 0.12)}" y="${KY + 2}" width="${N(WK_W * 0.3)}" height="${N(WK_H * 0.55)}" rx="2" style="fill:url(#${id}-shine) rgba(255,255,255,.1)"/>`;
        if (isOn) {
          // faisceau de lumière montant, sous la pastille du nom
          overlays += `<rect class="kbeam" x="${N(cx - 4)}" y="${KY + 2}" width="8" height="110" rx="4" style="fill:url(#${id}-beam) rgba(255,255,255,.18)"/>`;
          overlays += `<rect class="kpill" x="${N(cx - 16.5)}" y="131" width="33" height="17" rx="8.5"/>`;
          overlays += `<text class="klabel" x="${cx}" y="144" text-anchor="middle">${noteNameFn(note % 12, useFlats)}</text>`;
          if (finger.get(note) != null) {
            const fn = finger.get(note);
            overlays += `<circle class="kdot kf-${fn}" cx="${cx}" cy="120" r="8"/>`;
            overlays += `<text class="kfinger" x="${cx}" y="124" text-anchor="middle">${fn}</text>`;
          }
        } else if (note % 12 === 0) {
          // point-repère discret sur chaque Do éteint (ancrage visuel du débutant)
          overlays += `<circle class="kmark" cx="${cx}" cy="${N(KY + WK_H - 20)}" r="3"/>`;
        }
        // nom français en tout petit au bas de CHAQUE blanche (maquette Pratique)
        overlays += `<text class="kname" x="${cx}" y="160" text-anchor="middle"${isOn ? ' style="fill:#fff"' : ''}>${noteNameFn(note % 12, useFlats)}</text>`;
      }
      for (const [wIdx, pc] of BLACK_AFTER_WHITE) {
        const note = o * 12 + pc;
        const bx = PAD + (o * 7 + wIdx + 1) * STEP; // frontière entre les deux blanches
        const x = bx - BK_W / 2;
        const isOn = on.has(note);
        blacks += `<path class="bk${isOn ? ' key-on' : ''}" data-note="${note}" style="fill:url(#${id}-${isOn ? 'on' : 'bg'}) ${isOn ? '#7fb0ff' : '#0d1021'}"${isOn ? ` filter="url(#${id}-glow)"` : ''} d="${keyPath(x, KY, BK_W, BK_H, 2, 5)}"/>`;
        // reflet fin en haut de chaque noire (verre glossy de la maquette)
        blacks += `<rect class="kshine-b" x="${N(bx - BK_W * 0.3)}" y="${KY + 2.5}" width="${N(BK_W * 0.6)}" height="12" rx="2" style="fill:url(#${id}-shb) rgba(255,255,255,.12)"/>`;
        if (isOn) {
          overlays += `<rect class="kbeam" x="${N(bx - 3)}" y="${KY + 2}" width="6" height="54" rx="3" style="fill:url(#${id}-beam) rgba(255,255,255,.18)"/>`;
          const name = noteNameFn(note % 12, useFlats);
          // pastille adaptative : jamais de rognage des noms longs (Sol#, Solb)
          const pw = Math.max(24, N(name.length * 6.2 + 7));
          overlays += `<rect class="kpill" x="${N(bx - pw / 2)}" y="83" width="${pw}" height="16" rx="8"/>`;
          overlays += `<text class="klabel-b" x="${bx}" y="95.3" text-anchor="middle">${name}</text>`;
          if (finger.get(note) != null) {
            const fn = finger.get(note);
            overlays += `<circle class="kdot kf-${fn}" cx="${bx}" cy="70.5" r="7.5"/>`;
            overlays += `<text class="kfinger-b" x="${bx}" y="74.3" text-anchor="middle">${fn}</text>`;
          }
        }
      }
    }
    return `<svg class="kbd" style="max-width:${maxW}px" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${defsFor(id)}${base}${whites}<g filter="url(#${id}-ks)">${blacks}</g>${overlays}</svg>`;
  }

  // ---- Main de doigté (illustration à côté du clavier) ----
  // Vue de dessus, main droite, paume vers le bas -> le pouce est à gauche,
  // puis index / majeur / annulaire / auriculaire en allant vers la droite.
  const HAND_W = 120, HAND_H = 132;
  // Doigts droits (2=index … 5=auriculaire) : centre x, sommet y (bas commun = HAND_FBASE).
  const HAND_FBASE = 78;
  const HAND_FW = 15;
  const HAND_FINGERS = [
    { n: 2, cx: 42, top: 26 },
    { n: 3, cx: 60, top: 14 }, // majeur : le plus long
    { n: 4, cx: 78, top: 30 },
    { n: 5, cx: 96, top: 46 }, // auriculaire : le plus court
  ];
  // Paume : forme arrondie, plus large en haut (attache des doigts) qu'au poignet.
  const HAND_PALM =
    '<path class="hpalm" d="M30,80 C30,74 34,70 40,70 L96,70 C102,70 106,74 106,80 ' +
    'L102,106 C101,114 96,118 88,118 L48,118 C40,118 33,113 31,104 Z"/>';

  function hand(fingering) {
    if (!fingering || !fingering.length) return '';
    const used = new Set(fingering);

    let fingers = '';
    for (const f of HAND_FINGERS) {
      const style = used.has(f.n)
        ? ` style="fill:${FINGER_TINT[f.n]};stroke:${FINGER_COLOR[f.n]}"` : '';
      fingers += `<rect class="hfinger hf-${f.n}" x="${N(f.cx - HAND_FW / 2)}" y="${f.top}" ` +
        `width="${HAND_FW}" height="${N(HAND_FBASE - f.top)}" rx="${HAND_FW / 2}"${style}/>`;
    }
    // Pouce : capsule inclinée vers la gauche, ancrée sur le bord gauche de la paume.
    const thumbOn = used.has(1);
    const thumbStyle = thumbOn ? ` style="fill:${FINGER_TINT[1]};stroke:${FINGER_COLOR[1]}"` : '';
    const thumb = `<rect class="hfinger hf-1" x="26" y="50" width="16" height="42" rx="8" ` +
      `transform="rotate(-35 34 92)"${thumbStyle}/>`;

    let badges = '';
    for (const f of HAND_FINGERS) {
      if (!used.has(f.n)) continue;
      const cy = f.top + 9;
      badges += `<g class="hbadge kf-${f.n}"><circle cx="${f.cx}" cy="${cy}" r="9"/>` +
        `<text x="${f.cx}" y="${N(cy + 3.5)}" text-anchor="middle">${f.n}</text></g>`;
    }
    if (thumbOn) {
      badges += '<g class="hbadge kf-1"><circle cx="10" cy="58" r="9"/>' +
        '<text x="10" y="61.5" text-anchor="middle">1</text></g>';
    }

    const caption = `<text class="hand-caption" x="${HAND_W / 2}" y="127" text-anchor="middle">Main droite</text>`;

    return `<svg class="hand-svg" viewBox="0 0 ${HAND_W} ${HAND_H}" xmlns="http://www.w3.org/2000/svg">` +
      `${HAND_PALM}${fingers}${thumb}${badges}${caption}</svg>`;
  }

  const Keyboard = { render, hand };
  if (typeof module !== 'undefined' && module.exports) module.exports = Keyboard;
  else (typeof window !== 'undefined' ? window : globalThis).Keyboard = Keyboard;
})();
