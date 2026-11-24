'use strict';

/* =========================================================================
   Moteur audio de PianoChords — Web Audio API, ZÉRO dépendance.

   Deux moitiés bien séparées :
   · les fonctions PURES (hauteurs, fréquences, planification) ne touchent
     jamais à Web Audio : elles sont testées en Node (tests/audio.test.js) ;
   · les fonctions SONORES sont toutes gardées par isSupported() et ne font
     RIEN (sans jamais lever d'exception) si Web Audio est absente.

   Le global s'appelle `PianoAudio` : `window.Audio` est déjà pris par le DOM.
   ========================================================================= */

(function () {
  /* =======================================================================
     Parties PURES (testables en Node)
     ======================================================================= */

  // La note 0 du clavier affiché est le Do de la 1re octave dessinée. On la
  // place sur Do3 (midi 48) : les accords et leurs renversements tombent
  // alors au médium du piano, là où s'accompagne un cantique.
  const BASE_MIDI = 48;
  const DEFAULT_GAP = 0.06;          // écart entre deux notes d'un arpège (s)

  // Arrondi à la microseconde : évite le bruit du binaire flottant
  // (3 × 0.06 = 0.18000000000000002) sans nuire à la précision audio
  // (une période d'échantillon vaut ~21 µs à 48 kHz).
  const R6 = (v) => Math.round(v * 1e6) / 1e6;

  const num = (v, fallback) => (Number.isFinite(v) ? v : fallback);

  function noteToMidi(note) {
    return BASE_MIDI + num(note, 0);
  }

  function midiToFreq(m) {
    return 440 * Math.pow(2, (num(m, 69) - 69) / 12);
  }

  // Décalages temporels d'un arpège : [0, gap, 2×gap, …] (n éléments).
  function arpeggioOffsets(n, gap = DEFAULT_GAP) {
    const count = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    const g = Number.isFinite(gap) && gap >= 0 ? gap : DEFAULT_GAP;
    const out = [];
    for (let i = 0; i < count; i++) out.push(R6(i * g));
    return out;
  }

  // Main gauche : fondamentale + quinte, une octave sous la main droite.
  // Les valeurs négatives sont normales (noteToMidi les accepte).
  function leftHandNotes(rootPc) {
    const r = num(rootPc, 0);
    return [r - 12, r - 5];
  }

  // `count` instants espacés de 60/bpm à partir de `startTime`.
  function beatTimes(startTime, bpm, count) {
    const t0 = num(startTime, 0);
    const tempo = Number.isFinite(bpm) && bpm > 0 ? bpm : 80;
    const n = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
    const step = 60 / tempo;
    const out = [];
    for (let i = 0; i < n; i++) out.push(R6(t0 + i * step));
    return out;
  }

  /* =======================================================================
     Parties NAVIGATEUR — toutes gardées : sans Web Audio, elles rendent
     null et ne lèvent jamais d'exception.
     ======================================================================= */

  function audioCtor() {
    if (typeof window === 'undefined') return null;
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function isSupported() {
    return audioCtor() !== null;
  }

  // Contexte paresseux : créé au premier geste utilisateur (un navigateur
  // refuse de démarrer le son avant), puis réveillé s'il a été suspendu.
  let ctxSingleton = null;
  function ensureCtx() {
    const Ctor = audioCtor();
    if (!Ctor) return null;
    if (!ctxSingleton) {
      try { ctxSingleton = new Ctor(); } catch (e) { return null; }
    }
    if (ctxSingleton.state === 'suspended' && typeof ctxSingleton.resume === 'function') {
      try {
        const p = ctxSingleton.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (e) { /* le geste utilisateur suivant réessaiera */ }
    }
    return ctxSingleton;
  }

  function pickCtx(opts) {
    return (opts && opts.ctx) || ensureCtx();
  }

  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  // Une voix de « piano doux » : triangle à f + sinus à 2f (partiel discret),
  // passe-bas ~2 kHz pour arrondir l'attaque, enveloppe percussive
  // (attaque 5 ms, décroissance exponentielle sur `duration`).
  const ATTACK = 0.005;
  const FLOOR = 0.0001;        // cible des rampes exponentielles (jamais 0)
  const PEAK_GAIN = 0.22;      // gain maximal d'une voix, à vélocité 1
  const HARMONIC_GAIN = 0.25;  // poids du partiel à l'octave
  const LOWPASS_HZ = 2000;

  function playNote(note, opts) {
    const o = opts || {};
    const ctx = pickCtx(o);
    if (!ctx) return null;
    try {
      const duration = Math.max(0.05, num(o.duration, 1.4));
      const velocity = clamp01(num(o.velocity, 0.8));
      const t0 = ctx.currentTime + Math.max(0, num(o.when, 0));
      const freq = midiToFreq(noteToMidi(note));
      const peak = Math.max(FLOOR * 2, PEAK_GAIN * velocity);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = LOWPASS_HZ;
      lp.connect(ctx.destination);

      const voice = ctx.createGain();
      voice.gain.setValueAtTime(FLOOR, t0);
      voice.gain.linearRampToValueAtTime(peak, t0 + ATTACK);
      voice.gain.exponentialRampToValueAtTime(FLOOR, t0 + duration);
      voice.connect(lp);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.connect(voice);

      const harmGain = ctx.createGain();
      harmGain.gain.value = HARMONIC_GAIN;
      harmGain.connect(voice);
      const harm = ctx.createOscillator();
      harm.type = 'sine';
      harm.frequency.value = freq * 2;
      harm.connect(harmGain);

      const stopAt = t0 + duration;
      osc.start(t0); harm.start(t0);
      osc.stop(stopAt); harm.stop(stopAt);
      // Libère le graphe dès l'extinction (sinon les nœuds s'accumulent).
      osc.onended = () => {
        try { voice.disconnect(); lp.disconnect(); harmGain.disconnect(); } catch (e) { /* déjà libéré */ }
      };
      return { osc, harm, gain: voice, freq, stopAt };
    } catch (e) {
      return null;   // navigateur récalcitrant : on reste muet, jamais bruyant
    }
  }

  // Joue un accord. `mode` : 'bloc' (toutes ensemble) ou 'arpege' (égrené).
  // Volume normalisé par 1/√(nb notes) : un accord de 5 notes ne sature pas.
  function playChord(notes, opts) {
    const o = opts || {};
    const ctx = pickCtx(o);
    if (!ctx || !Array.isArray(notes) || notes.length === 0) return null;
    const mode = o.mode === 'arpege' ? 'arpege' : 'bloc';
    const duration = Math.max(0.05, num(o.duration, 1.6));
    const when = Math.max(0, num(o.when, 0));
    const velocity = clamp01(num(o.velocity, 0.8)) / Math.sqrt(notes.length);
    const offsets = mode === 'arpege'
      ? arpeggioOffsets(notes.length, o.gap)
      : notes.map(() => 0);
    const voices = [];
    for (let i = 0; i < notes.length; i++) {
      const v = playNote(notes[i], { when: when + offsets[i], duration, velocity, ctx });
      if (v) voices.push(v);
    }
    return voices.length ? voices : null;
  }

  // Clic de métronome : oscillateur très court. Le temps 1 de la mesure est
  // accentué (plus aigu et plus fort) pour s'entendre dans la mesure.
  // ATTENTION : ici `when` est un instant ABSOLU de l'horloge du contexte
  // (contrairement à playNote/playChord, où il est relatif à maintenant) —
  // c'est ce que réclame la planification à fenêtre d'avance du métronome.
  const CLICK_MS = 0.03;
  const CLICK_HZ = 1000, CLICK_ACCENT_HZ = 1500;
  const CLICK_GAIN = 0.14, CLICK_ACCENT_GAIN = 0.24;

  function playClick(opts) {
    const o = opts || {};
    const ctx = pickCtx(o);
    if (!ctx) return null;
    try {
      const accent = !!o.accent;
      const t0 = Math.max(ctx.currentTime, num(o.when, ctx.currentTime));
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(accent ? CLICK_ACCENT_GAIN : CLICK_GAIN, t0);
      gain.gain.exponentialRampToValueAtTime(FLOOR, t0 + CLICK_MS);
      gain.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = accent ? CLICK_ACCENT_HZ : CLICK_HZ;
      osc.connect(gain);
      osc.start(t0);
      osc.stop(t0 + CLICK_MS);
      osc.onended = () => { try { gain.disconnect(); } catch (e) { /* déjà libéré */ } };
      return { osc, gain, stopAt: t0 + CLICK_MS };
    } catch (e) {
      return null;
    }
  }

  /* -----------------------------------------------------------------------
     Métronome — planification à fenêtre d'avance (le patron classique) :
     un timer réveille l'ordonnanceur toutes les 25 ms, qui programme sur
     l'horloge de l'AudioContext tous les temps tombant dans les 0,12 s
     suivantes. Le son ne dépend JAMAIS de la régularité de setInterval.
     ----------------------------------------------------------------------- */
  const TIMER_MS = 25;        // réveil de l'ordonnanceur
  const LOOKAHEAD = 0.12;     // fenêtre d'avance (s)
  const START_PAD = 0.06;     // petit retard au démarrage (évite un clic tronqué)

  function createMetronome(opts) {
    const o = opts || {};
    let bpm = Number.isFinite(o.bpm) && o.bpm > 0 ? o.bpm : 80;
    const beatsPerBar = Number.isFinite(o.beatsPerBar) && o.beatsPerBar > 0
      ? Math.floor(o.beatsPerBar) : 4;
    const onBeat = typeof o.onBeat === 'function' ? o.onBeat : null;
    // shouldClick(beatIndex) → false coupe le SON de ce temps (l'affichage et
    // onBeat continuent) : métronome muet, ou audible pendant le seul décompte.
    const shouldClick = typeof o.shouldClick === 'function' ? o.shouldClick : null;

    let running = false;
    let timer = null;
    let nextTime = 0;      // instant (horloge ctx) du prochain temps
    let beatIndex = 0;
    let uiTimers = [];     // setTimeout d'affichage, alignés sur les clics
    let voices = [];       // clics programmés, pour pouvoir tout couper

    function schedule() {
      const ctx = pickCtx(o);
      if (!ctx) { stop(); return; }
      while (nextTime < ctx.currentTime + LOOKAHEAD) {
        const barBeat = beatIndex % beatsPerBar;
        let audible = true;
        if (shouldClick) {
          try { audible = !!shouldClick(beatIndex); } catch (e) { audible = true; }
        }
        const v = audible ? playClick({ when: nextTime, accent: barBeat === 0, ctx }) : null;
        if (v) voices.push(v);
        if (onBeat) {
          const idx = beatIndex, bb = barBeat;
          const delayMs = Math.max(0, (nextTime - ctx.currentTime) * 1000);
          uiTimers.push(setTimeout(() => {
            try { onBeat(idx, bb); } catch (e) { /* l'UI ne doit pas casser le son */ }
          }, delayMs));
        }
        beatIndex++;
        nextTime += 60 / bpm;
      }
      // purge des clics éteints
      if (voices.length > 64) voices = voices.filter(v => v.stopAt > ctx.currentTime);
    }

    function start() {
      if (running) return;
      const ctx = pickCtx(o);
      if (!ctx) return;                 // sans Web Audio : silencieusement inopérant
      running = true;
      beatIndex = 0;
      nextTime = ctx.currentTime + START_PAD;
      schedule();
      timer = setInterval(schedule, TIMER_MS);
    }

    function stop() {
      running = false;
      if (timer !== null) { clearInterval(timer); timer = null; }
      for (const id of uiTimers) clearTimeout(id);
      uiTimers = [];
      for (const v of voices) {
        try { v.osc.stop(); } catch (e) { /* déjà terminé */ }
      }
      voices = [];
    }

    function setBpm(n) {
      if (Number.isFinite(n) && n > 0) bpm = n;
      return bpm;
    }

    return {
      start, stop, setBpm,
      get bpm() { return bpm; },
      get beatsPerBar() { return beatsPerBar; },
      get running() { return running; },
    };
  }

  const PianoAudio = {
    // pures
    BASE_MIDI, noteToMidi, midiToFreq, arpeggioOffsets, leftHandNotes, beatTimes,
    // navigateur
    isSupported, ensureCtx, playNote, playChord, playClick, createMetronome,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = PianoAudio;
  else (typeof window !== 'undefined' ? window : globalThis).PianoAudio = PianoAudio;
})();
