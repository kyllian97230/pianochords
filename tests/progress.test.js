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

/* =========================================================================
   applyItemDone — un item de leçon terminé (fonction PURE)
   ========================================================================= */
const base = Progress.defaultProgress();
const r1 = Progress.applyItemDone(base, 'accords');
check('un item fait : compteur à 1', r1.done, 1);
check('un item fait : total rendu', r1.total, 12);
check('un item fait : module pas encore terminé', r1.moduleComplete, false);
check('un item fait : lecons inchangé', r1.progress.lecons, 0);
check('un item fait : les autres modules ne bougent pas', r1.progress.modules.rythmes, 0);
check('applyItemDone est pure : l\'objet reçu n\'est pas muté', base.modules.accords, 0);

// dernier item d'un module : lecons + 1 et 30 XP à créditer
const presque = Progress.defaultProgress();
presque.modules.rythmes = 5;
const r2 = Progress.applyItemDone(presque, 'rythmes');
check('dernier item : compteur au total', [r2.done, r2.total], [6, 6]);
check('dernier item : module terminé', r2.moduleComplete, true);
check('dernier item : une leçon de plus', r2.progress.lecons, 1);
check('dernier item : XP de leçon à créditer', r2.xp, Progress.XP_EVENTS.lessonDone);

// plafond : idempotent, aucune leçon ni XP supplémentaire
const plein = Progress.defaultProgress();
plein.modules.rythmes = 6;
plein.lecons = 1;
const r3 = Progress.applyItemDone(plein, 'rythmes');
check('au plafond : compteur inchangé', r3.done, 6);
check('au plafond : ni leçon ni XP',
  [r3.moduleComplete, r3.progress.lecons, r3.xp], [false, 1, 0]);
check('au plafond : deux appels de plus ne changent rien',
  Progress.applyItemDone(r3.progress, 'rythmes').progress.modules.rythmes, 6);

// module inconnu : état rigoureusement inchangé
const r4 = Progress.applyItemDone(Progress.defaultProgress(), 'solfège');
check('module inconnu : progression inchangée', r4.progress, Progress.defaultProgress());
check('module inconnu : rien à créditer',
  [r4.done, r4.total, r4.moduleComplete, r4.xp], [0, 0, false, 0]);
check('progression corrompue = repartie des défauts',
  Progress.applyItemDone('pas un objet', 'accords').done, 1);

// completeItem : gardé navigateur — hors navigateur il calcule sans persister
check('completeItem rend le premier item', Progress.completeItem('accords'),
  { done: 1, total: 12, moduleComplete: false });
check('completeItem ne persiste rien hors navigateur (2e appel identique)',
  Progress.completeItem('accords'), { done: 1, total: 12, moduleComplete: false });
check('completeItem : module inconnu', Progress.completeItem('zzz'),
  { done: 0, total: 0, moduleComplete: false });

// --- BILAN ---
console.log(`${passed} réussite(s), ${failed} échec(s)`);
if (failed) process.exit(1);
