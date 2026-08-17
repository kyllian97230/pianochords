'use strict';
const Progress = require('../progress.js');

let passed = 0, failed = 0;
function check(desc, actual, expected) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { passed++; }
  else { failed++; console.error(`ÉCHEC: ${desc}\n  attendu: ${e}\n  obtenu : ${a}`); }
}

// --- Barème d'XP ---
check('barème XP', Progress.XP_EVENTS,
  { chordListened: 5, songAdded: 10, practiceSession: 20, lessonDone: 30 });

// --- levelForXp : paliers cumulatifs 200 × niveau ---
// seuils : niveau 1 = 0, niveau 2 = 200, niveau 3 = 600, niveau 4 = 1200, niveau 5 = 2000
check('0 XP = niveau 1', Progress.levelForXp(0), { level: 1, intoLevel: 0, needed: 200 });
check('120 XP reste niveau 1', Progress.levelForXp(120), { level: 1, intoLevel: 120, needed: 200 });
check('199 XP = dernier point du niveau 1', Progress.levelForXp(199), { level: 1, intoLevel: 199, needed: 200 });
check('200 XP fait passer niveau 2', Progress.levelForXp(200), { level: 2, intoLevel: 0, needed: 400 });
check('350 XP dans le niveau 2', Progress.levelForXp(350), { level: 2, intoLevel: 150, needed: 400 });
check('599 XP = dernier point du niveau 2', Progress.levelForXp(599), { level: 2, intoLevel: 399, needed: 400 });
check('600 XP fait passer niveau 3', Progress.levelForXp(600), { level: 3, intoLevel: 0, needed: 600 });
check('1199 XP = dernier point du niveau 3', Progress.levelForXp(1199), { level: 3, intoLevel: 599, needed: 600 });
check('1200 XP fait passer niveau 4', Progress.levelForXp(1200), { level: 4, intoLevel: 0, needed: 800 });
check('1999 XP reste niveau 4', Progress.levelForXp(1999), { level: 4, intoLevel: 799, needed: 800 });
check('2000 XP fait passer niveau 5', Progress.levelForXp(2000), { level: 5, intoLevel: 0, needed: 1000 });
// gros nombres : seuil du niveau 1000 = 200 × 999 × 1000 / 2 = 99 900 000
check('seuil exact du niveau 1000', Progress.levelForXp(99900000), { level: 1000, intoLevel: 0, needed: 200000 });
check('un point sous le niveau 1000', Progress.levelForXp(99899999), { level: 999, intoLevel: 199799, needed: 199800 });
check('intoLevel < needed sur 400 valeurs',
  Array.from({ length: 400 }, (_, i) => Progress.levelForXp(i * 137))
    .every(r => r.intoLevel >= 0 && r.intoLevel < r.needed && r.needed === 200 * r.level), true);
// entrées douteuses : jamais de NaN, jamais de niveau < 1
check('XP négative = niveau 1', Progress.levelForXp(-50), { level: 1, intoLevel: 0, needed: 200 });
check('XP non numérique = niveau 1', Progress.levelForXp(undefined), { level: 1, intoLevel: 0, needed: 200 });
check('XP décimale tronquée', Progress.levelForXp(250.7), { level: 2, intoLevel: 50, needed: 400 });

// --- updateStreak : fonction PURE, dates 'YYYY-MM-DD' en paramètres ---
check('premier jour (aucun jour enregistré)', Progress.updateStreak(0, null, '2026-08-17'),
  { streak: 1, lastDay: '2026-08-17' });
check('jour consécutif : +1', Progress.updateStreak(3, '2026-08-16', '2026-08-17'),
  { streak: 4, lastDay: '2026-08-17' });
check('même jour : inchangé', Progress.updateStreak(3, '2026-08-17', '2026-08-17'),
  { streak: 3, lastDay: '2026-08-17' });
check('trou d\'un jour : retombe à 1', Progress.updateStreak(9, '2026-08-15', '2026-08-17'),
  { streak: 1, lastDay: '2026-08-17' });
check('trou de plusieurs mois : retombe à 1', Progress.updateStreak(42, '2026-01-02', '2026-08-17'),
  { streak: 1, lastDay: '2026-08-17' });
check('changement de mois consécutif', Progress.updateStreak(2, '2026-07-31', '2026-08-01'),
  { streak: 3, lastDay: '2026-08-01' });
check('changement d\'année consécutif', Progress.updateStreak(5, '2025-12-31', '2026-01-01'),
  { streak: 6, lastDay: '2026-01-01' });
check('année bissextile : 28 fév → 29 fév 2028', Progress.updateStreak(1, '2028-02-28', '2028-02-29'),
  { streak: 2, lastDay: '2028-02-29' });
check('date antérieure (horloge en arrière) : retombe à 1',
  Progress.updateStreak(7, '2026-08-17', '2026-08-10'), { streak: 1, lastDay: '2026-08-10' });
check('dernier jour illisible : repart à 1', Progress.updateStreak(4, 'n\'importe quoi', '2026-08-17'),
  { streak: 1, lastDay: '2026-08-17' });
check('jour du jour illisible : état inchangé', Progress.updateStreak(4, '2026-08-16', 'pas-une-date'),
  { streak: 4, lastDay: '2026-08-16' });
check('série incohérente un même jour : au moins 1',
  Progress.updateStreak(0, '2026-08-17', '2026-08-17'), { streak: 1, lastDay: '2026-08-17' });

// --- Valeurs par défaut ---
check('profil par défaut', Progress.defaultProfile(),
  { prenom: 'Pianiste', avatar: '🎹', xp: 0, streak: 0, lastDay: null });
check('progression par défaut', Progress.defaultProgress(), {
  modules: { accords: 0, rythmes: 0, progressions: 0, pratique: 0 },
  totals: { accords: 12, rythmes: 6, progressions: 8, pratique: 10 },
  lecons: 0, tempsPratiqueMin: 0, badges: [],
});
check('défauts recréés à chaque appel (pas d\'objet partagé)',
  Progress.defaultProfile() !== Progress.defaultProfile(), true);
check('défauts : modules recréés aussi',
  Progress.defaultProgress().modules !== Progress.defaultProgress().modules, true);
// niveau de départ cohérent avec le profil par défaut
check('profil par défaut = niveau 1', Progress.levelForXp(Progress.defaultProfile().xp),
  { level: 1, intoLevel: 0, needed: 200 });

// --- Pureté : hors navigateur, aucune persistance et aucune erreur ---
check('les fonctions pures ne dépendent pas de localStorage', typeof localStorage, 'undefined');
check('load() rend les défauts hors navigateur', Progress.load(),
  { profile: Progress.defaultProfile(), progress: Progress.defaultProgress() });

// --- BILAN ---
console.log(`${passed} réussite(s), ${failed} échec(s)`);
if (failed) process.exit(1);
