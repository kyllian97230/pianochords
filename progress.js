'use strict';

(function () {
  /* Barème d'XP (décisions du design v2). */
  const XP_EVENTS = { chordListened: 5, songAdded: 10, practiceSession: 20, lessonDone: 30 };

  const PROFILE_KEY = 'pianochords.profile';
  const PROGRESS_KEY = 'pianochords.progress';

  /* =======================================================================
     Fonctions PURES (testables en Node) : elles ne touchent JAMAIS au
     stockage et ne lisent jamais l'horloge — les dates arrivent en
     paramètres au format 'YYYY-MM-DD'.
     ======================================================================= */

  function toCount(n) {
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  // Le niveau n demande 200 × n XP ; le seuil cumulatif pour ATTEINDRE le
  // niveau n vaut donc 200 × (n−1) × n / 2 = 100 × n × (n−1).
  // Niveau 1 : 0–199 · niveau 2 : 200–599 · niveau 3 : 600–1199 · …
  function levelThreshold(level) { return 100 * level * (level - 1); }

  function levelForXp(xp) {
    const total = toCount(xp);
    // Racine de 100·n·(n−1) ≤ total, puis correction des arrondis flottants
    // (indispensable sur les grands nombres, où sqrt peut manquer d'un rang).
    let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + total / 25)) / 2));
    while (level > 1 && levelThreshold(level) > total) level--;
    while (levelThreshold(level + 1) <= total) level++;
    return { level, intoLevel: total - levelThreshold(level), needed: 200 * level };
  }

  // Numéro de jour absolu d'une date 'YYYY-MM-DD' (null si illisible).
  // UTC uniquement : aucun décalage de fuseau ne peut décaler la série.
  function dayNumber(iso) {
    if (typeof iso !== 'string') return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const t = Date.UTC(y, mo - 1, d);
    if (!Number.isFinite(t)) return null;
    // rejette les dates inexistantes (31 février…) que Date.UTC reporterait
    const back = new Date(t);
    if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
    return Math.round(t / 86400000);
  }

  // Série de jours de pratique : +1 si le jour suit immédiatement le dernier,
  // inchangée si c'est le même jour, retombe à 1 sinon.
  function updateStreak(streak, lastDayISO, todayISO) {
    const cur = toCount(streak);
    const today = dayNumber(todayISO);
    if (today === null) return { streak: cur, lastDay: dayNumber(lastDayISO) === null ? null : lastDayISO };
    const last = dayNumber(lastDayISO);
    if (last === null) return { streak: 1, lastDay: todayISO };
    if (last === today) return { streak: cur || 1, lastDay: todayISO };
    if (today - last === 1) return { streak: cur + 1, lastDay: todayISO };
    return { streak: 1, lastDay: todayISO };
  }

  // Date LOCALE d'un objet Date, au format 'YYYY-MM-DD'. La série de jours se
  // compte sur le calendrier de l'utilisateur : avec la date UTC, une pratique
  // du soir aux Antilles (UTC−4) tombait déjà « le lendemain ».
  function localISO(date) {
    const d = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
    const p2 = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  }

  // Série À AFFICHER aujourd'hui : la série enregistrée ne retombe qu'à la
  // pratique suivante ; sans cette lecture, « 5 jours » resterait affiché
  // après deux semaines sans jouer.
  function currentStreak(streak, lastDayISO, todayISO) {
    const cur = toCount(streak);
    const last = dayNumber(lastDayISO), today = dayNumber(todayISO);
    if (last === null || today === null) return cur;
    const gap = today - last;
    return gap === 0 || gap === 1 ? cur : (gap < 0 ? cur : 0);
  }

  function defaultProfile() {
    return { prenom: 'Pianiste', avatar: '🎹', xp: 0, streak: 0, bestStreak: 0, lastDay: null };
  }

  const MODULE_IDS = ['accords', 'rythmes', 'progressions', 'pratique'];

  function defaultProgress() {
    return {
      modules: { accords: 0, rythmes: 0, progressions: 0, pratique: 0 },
      totals: { accords: 12, rythmes: 6, progressions: 8, pratique: 10 },
      // items faits, par module : indices triés (le compteur `modules` en est
      // la longueur). C'est ce qui permet de cocher le 5e item sans le 1er.
      faits: { accords: [], rythmes: [], progressions: [], pratique: [] },
      lecons: 0, tempsPratiqueMin: 0, badges: [],
    };
  }

  /* =======================================================================
     Badges — la table est le SEUL endroit où un badge existe : id, emoji,
     titre et description pour l'affichage ; la condition juste en dessous.
     ======================================================================= */
  const BADGES = [
    { id: 'premier-pas', emoji: '🎵', titre: 'Premiers pas',
      description: 'Vos premiers points d\'expérience : la route est ouverte.' },
    { id: 'premiere-pratique', emoji: '🎹', titre: 'Première pratique',
      description: 'Une première minute de pratique au métronome.' },
    { id: 'serie-3', emoji: '🔥', titre: '3 jours d\'affilée',
      description: 'Trois jours de pratique consécutifs — c\'est là que tout se joue.' },
    { id: 'premiere-lecon', emoji: '📚', titre: 'Première leçon',
      description: 'Une leçon menée jusqu\'au bout.' },
    { id: 'niveau-3', emoji: '⭐', titre: 'Niveau 3',
      description: 'Niveau 3 atteint (600 XP cumulés).' },
    { id: 'module-complet', emoji: '🏆', titre: 'Module maîtrisé',
      description: 'Un module des Leçons terminé à 100 %.' },
  ];

  // Conditions, par id : profil et progression DÉJÀ normalisés.
  const BADGE_RULES = {
    'premier-pas': (p) => p.xp > 0,
    'premiere-pratique': (p, g) => g.tempsPratiqueMin >= 1,
    'serie-3': (p) => p.bestStreak >= 3,
    'premiere-lecon': (p, g) => g.lecons >= 1,
    'niveau-3': (p) => levelForXp(p.xp).level >= 3,
    'module-complet': (p, g) => Object.keys(g.modules).some(k => g.modules[k] >= g.totals[k]),
  };

  /* -----------------------------------------------------------------------
     earnedBadges(profile, progress) → ids gagnés, dans l'ordre de BADGES.

     PURE : mergeProfile / mergeProgress normalisent ET copient, donc rien de
     ce qui est reçu n'est lu de travers ni modifié, et un stockage corrompu
     ne peut pas offrir un badge indu (ni faire échouer l'affichage).
     ----------------------------------------------------------------------- */
  function earnedBadges(profile, progress) {
    const p = mergeProfile(profile);
    const g = mergeProgress(progress);
    return BADGES.filter(b => BADGE_RULES[b.id](p, g)).map(b => b.id);
  }

  /* =======================================================================
     Persistance — côté navigateur uniquement (localStorage). En Node, ces
     fonctions rendent simplement les valeurs par défaut.
     ======================================================================= */

  function hasStore() {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  }

  function isPlainObject(o) {
    return !!o && typeof o === 'object' && !Array.isArray(o);
  }

  // Lit une clé JSON ; toute corruption (JSON invalide, type inattendu,
  // stockage indisponible) rend les valeurs par défaut (pattern loadSongs).
  function readObject(key) {
    if (!hasStore()) return null;
    try {
      const raw = localStorage.getItem(key);
      const obj = raw ? JSON.parse(raw) : null;
      return isPlainObject(obj) ? obj : null;
    } catch (e) {
      return null;
    }
  }

  function mergeProfile(raw) {
    const p = defaultProfile();
    if (!isPlainObject(raw)) return p;
    if (typeof raw.prenom === 'string' && raw.prenom.trim()) p.prenom = raw.prenom;
    if (typeof raw.avatar === 'string' && raw.avatar.trim()) p.avatar = raw.avatar;
    p.xp = toCount(raw.xp);
    p.streak = toCount(raw.streak);
    // meilleure série jamais atteinte : au moins la série en cours
    p.bestStreak = Math.max(toCount(raw.bestStreak), p.streak);
    p.lastDay = dayNumber(raw.lastDay) === null ? null : raw.lastDay;
    return p;
  }

  function mergeProgress(raw) {
    const g = defaultProgress();
    if (!isPlainObject(raw)) return g;
    if (isPlainObject(raw.modules)) {
      for (const k of Object.keys(g.modules)) g.modules[k] = toCount(raw.modules[k]);
    }
    if (isPlainObject(raw.totals)) {
      for (const k of Object.keys(g.totals)) {
        if (Number.isFinite(raw.totals[k]) && raw.totals[k] > 0) g.totals[k] = Math.floor(raw.totals[k]);
      }
    }
    // Items faits : on réconcilie la liste d'indices et l'ancien compteur.
    // Une sauvegarde d'avant (compteur seul) coche les premiers items, comme
    // l'affichait l'ancienne version ; la liste et le compteur restent d'accord.
    for (const k of Object.keys(g.modules)) {
      const total = g.totals[k];
      const brut = isPlainObject(raw.faits) && Array.isArray(raw.faits[k]) ? raw.faits[k] : [];
      const set = new Set(brut.filter(i => Number.isInteger(i) && i >= 0 && i < total));
      for (let i = 0; i < total && set.size < Math.min(g.modules[k], total); i++) set.add(i);
      g.faits[k] = Array.from(set).sort((a, b) => a - b);
      g.modules[k] = Math.max(g.modules[k], g.faits[k].length);
    }
    g.lecons = toCount(raw.lecons);
    g.tempsPratiqueMin = toCount(raw.tempsPratiqueMin);
    if (Array.isArray(raw.badges)) g.badges = raw.badges.filter(b => typeof b === 'string');
    return g;
  }

  // Premier item pas encore fait d'un module (−1 si tout est fait ou module inconnu).
  function nextItem(progress, moduleId) {
    const g = mergeProgress(progress);
    if (!Object.prototype.hasOwnProperty.call(g.modules, moduleId)) return -1;
    for (let i = 0; i < g.totals[moduleId]; i++) if (!g.faits[moduleId].includes(i)) return i;
    return -1;
  }

  /* -----------------------------------------------------------------------
     applyItemDone(progress, moduleId) — un item de leçon terminé.

     PURE (testée en Node) : elle ne touche ni au stockage ni à l'objet reçu.
     Elle rend TOUJOURS une progression normalisée, plus de quoi décider de
     l'affichage et de l'XP :
       { progress, done, total, moduleComplete, xp }
     Le compteur ne dépasse jamais son total (rejouer un module déjà terminé
     ne redonne ni leçon ni XP), et un module inconnu laisse tout intact.
     ----------------------------------------------------------------------- */
  function applyItemDone(progress, moduleId, index) {
    const g = mergeProgress(progress);        // normalise ET copie : rien n'est muté
    const known = typeof moduleId === 'string'
      && Object.prototype.hasOwnProperty.call(g.modules, moduleId);
    if (!known) return { progress: g, done: 0, total: 0, moduleComplete: false, xp: 0 };
    const total = g.totals[moduleId];
    const before = g.modules[moduleId];
    if (before >= total) {
      return { progress: g, done: before, total, moduleComplete: false, xp: 0 };
    }
    // Item visé : celui demandé s'il est valide, sinon le premier pas encore fait.
    const libre = () => { for (let i = 0; i < total; i++) if (!g.faits[moduleId].includes(i)) return i; return -1; };
    const idx = Number.isInteger(index) && index >= 0 && index < total ? index : libre();
    if (idx < 0 || g.faits[moduleId].includes(idx)) {
      return { progress: g, done: before, total, moduleComplete: false, xp: 0 };   // déjà fait
    }
    g.faits[moduleId] = g.faits[moduleId].concat(idx).sort((a, b) => a - b);
    const done = Math.max(before + 1, g.faits[moduleId].length);
    g.modules[moduleId] = done;
    const moduleComplete = done >= total;
    if (moduleComplete) g.lecons += 1;
    return {
      progress: g, done, total, moduleComplete,
      xp: moduleComplete ? XP_EVENTS.lessonDone : 0,
    };
  }

  function load() {
    return { profile: mergeProfile(readObject(PROFILE_KEY)), progress: mergeProgress(readObject(PROGRESS_KEY)) };
  }

  function save(state) {
    const s = {
      profile: mergeProfile(state && state.profile),
      progress: mergeProgress(state && state.progress),
    };
    if (hasStore()) {
      try {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(s.profile));
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(s.progress));
      } catch (e) {
        /* stockage plein ou indisponible : la progression n'est pas critique */
      }
    }
    return s;
  }

  // Ajoute n XP au profil et rend l'état enregistré.
  function addXp(n) {
    const state = load();
    state.profile.xp += toCount(n);
    return save(state);
  }

  // Un item de leçon terminé : avance le compteur du module et, si l'item
  // atteint le total, compte une leçon de plus et crédite XP_EVENTS.lessonDone.
  // L'XP est ajoutée DANS le même save() que la progression (plutôt qu'en
  // appelant addXp, qui relirait puis réécrirait le stockage) : une seule
  // écriture, donc aucun risque d'état à moitié enregistré.
  function completeItem(moduleId, index) {
    const state = load();
    const r = applyItemDone(state.progress, moduleId, index);
    state.progress = r.progress;
    state.profile.xp += r.xp;
    save(state);
    return { done: r.done, total: r.total, moduleComplete: r.moduleComplete };
  }

  // Session de pratique terminée : XP + série de jours + temps cumulé.
  function practiceDone(minutes, todayISO) {
    const state = load();
    state.profile.xp += XP_EVENTS.practiceSession;
    const st = updateStreak(state.profile.streak, state.profile.lastDay, todayISO);
    state.profile.streak = st.streak;
    state.profile.bestStreak = Math.max(toCount(state.profile.bestStreak), st.streak);
    state.profile.lastDay = st.lastDay;
    state.progress.tempsPratiqueMin += toCount(minutes);
    return save(state);
  }

  const Progress = {
    XP_EVENTS, PROFILE_KEY, PROGRESS_KEY,
    levelThreshold, levelForXp, dayNumber, updateStreak, localISO, currentStreak,
    defaultProfile, defaultProgress, applyItemDone, nextItem, MODULE_IDS,
    BADGES, earnedBadges,
    load, save, addXp, completeItem, practiceDone,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Progress;
  else (typeof window !== 'undefined' ? window : globalThis).Progress = Progress;
})();
