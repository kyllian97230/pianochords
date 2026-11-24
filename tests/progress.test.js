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
  { prenom: 'Pianiste', avatar: '🎹', xp: 0, streak: 0, bestStreak: 0, lastDay: null });
check('progression par défaut', Progress.defaultProgress(), {
  modules: { accords: 0, rythmes: 0, progressions: 0, pratique: 0 },
  totals: { accords: 12, rythmes: 6, progressions: 8, pratique: 10 },
  faits: { accords: [], rythmes: [], progressions: [], pratique: [] },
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

/* =========================================================================
   BADGES / earnedBadges — fonction PURE : elle lit un profil et une
   progression, et rend les ids gagnés dans l'ordre de la table.
   ========================================================================= */
const BADGE_IDS = ['premier-pas', 'premiere-pratique', 'serie-3', 'premiere-lecon', 'niveau-3', 'module-complet'];

check('table BADGES : ids dans l\'ordre', Progress.BADGES.map(b => b.id), BADGE_IDS);
check('table BADGES : chaque entrée a emoji, titre et description',
  Progress.BADGES.every(b => typeof b.emoji === 'string' && b.emoji
    && typeof b.titre === 'string' && b.titre
    && typeof b.description === 'string' && b.description.length > 10), true);

// état neuf : aucun badge
const neufP = Progress.defaultProfile(), neufG = Progress.defaultProgress();
check('état neuf : aucun badge gagné', Progress.earnedBadges(neufP, neufG), []);

// --- chaque condition, isolée (les autres restent au repos) ---
check('premier-pas : dès 1 XP',
  Progress.earnedBadges({ ...neufP, xp: 1 }, neufG), ['premier-pas']);
check('premiere-pratique : 1 minute de pratique suffit',
  Progress.earnedBadges(neufP, { ...Progress.defaultProgress(), tempsPratiqueMin: 1 }), ['premiere-pratique']);
check('premiere-pratique : 0 minute ne suffit pas',
  Progress.earnedBadges(neufP, { ...Progress.defaultProgress(), tempsPratiqueMin: 0 }), []);
check('serie-3 : trois jours d\'affilée',
  Progress.earnedBadges({ ...neufP, streak: 3 }, neufG), ['serie-3']);
check('serie-3 : deux jours ne suffisent pas',
  Progress.earnedBadges({ ...neufP, streak: 2 }, neufG), []);
check('premiere-lecon : une leçon terminée',
  Progress.earnedBadges(neufP, { ...Progress.defaultProgress(), lecons: 1 }), ['premiere-lecon']);
// niveau 3 = 600 XP (donc premier-pas est acquis aussi : ordre de la table)
check('niveau-3 : à 600 XP', Progress.earnedBadges({ ...neufP, xp: 600 }, neufG),
  ['premier-pas', 'niveau-3']);
check('niveau-3 : pas à 599 XP', Progress.earnedBadges({ ...neufP, xp: 599 }, neufG),
  ['premier-pas']);
const complet = Progress.defaultProgress();
complet.modules.rythmes = complet.totals.rythmes;
check('module-complet : un module au total', Progress.earnedBadges(neufP, complet), ['module-complet']);
const presqueComplet = Progress.defaultProgress();
presqueComplet.modules.rythmes = presqueComplet.totals.rythmes - 1;
check('module-complet : un item avant le total, rien',
  Progress.earnedBadges(neufP, presqueComplet), []);

// --- combinaisons ---
check('combinaison : XP + pratique (les deux premiers badges)',
  Progress.earnedBadges({ ...neufP, xp: 25 }, { ...Progress.defaultProgress(), tempsPratiqueMin: 12 }),
  ['premier-pas', 'premiere-pratique']);
const tout = Progress.defaultProgress();
tout.modules = { accords: 12, rythmes: 6, progressions: 8, pratique: 10 };
tout.lecons = 4;
tout.tempsPratiqueMin = 84;
check('combinaison : tout gagné, dans l\'ordre de la table',
  Progress.earnedBadges({ prenom: 'Kyllian', avatar: '🔥', xp: 1200, streak: 12, lastDay: '2026-08-17' }, tout),
  BADGE_IDS);
check('un badge gagné n\'est jamais dupliqué',
  new Set(Progress.earnedBadges({ ...neufP, xp: 5000, streak: 30 }, tout)).size,
  Progress.earnedBadges({ ...neufP, xp: 5000, streak: 30 }, tout).length);

// --- pureté : aucune entrée mutée, aucun état partagé ---
const pAvant = { prenom: 'Anne', avatar: '🎵', xp: 640, streak: 4, lastDay: '2026-08-17' };
const gAvant = { modules: { accords: 12, rythmes: 2, progressions: 0, pratique: 0 },
  totals: { accords: 12, rythmes: 6, progressions: 8, pratique: 10 },
  lecons: 1, tempsPratiqueMin: 30, badges: [] };
const pCopie = JSON.parse(JSON.stringify(pAvant)), gCopie = JSON.parse(JSON.stringify(gAvant));
const gagnes = Progress.earnedBadges(pAvant, gAvant);
check('earnedBadges lit correctement un état avancé', gagnes,
  ['premier-pas', 'premiere-pratique', 'serie-3', 'premiere-lecon', 'niveau-3', 'module-complet']);
check('earnedBadges est pure : le profil reçu n\'est pas muté', pAvant, pCopie);
check('earnedBadges est pure : la progression reçue n\'est pas mutée', gAvant, gCopie);
check('earnedBadges ne touche pas au tableau badges enregistré', gAvant.badges, []);
check('earnedBadges rend un tableau neuf à chaque appel',
  Progress.earnedBadges(pAvant, gAvant) !== Progress.earnedBadges(pAvant, gAvant), true);
check('la table BADGES n\'est pas modifiée par un appel', Progress.BADGES.map(b => b.id), BADGE_IDS);

// --- entrées douteuses : jamais d'exception, jamais de badge indu ---
check('entrées absentes : aucun badge', Progress.earnedBadges(undefined, undefined), []);
check('entrées corrompues : aucun badge', Progress.earnedBadges('nope', 42), []);
check('XP négative : aucun badge', Progress.earnedBadges({ xp: -10 }, { tempsPratiqueMin: -3 }), []);
check('compteur de module au-delà du total : badge quand même',
  Progress.earnedBadges(neufP, { modules: { accords: 99 } }), ['module-complet']);

// --- cohérence avec la tuile « Objectifs atteints » de l'écran Progrès ---
check('nombre de badges gagnés ≤ taille de la table',
  Progress.earnedBadges(pAvant, gAvant).length <= Progress.BADGES.length, true);

/* =========================================================================
   Date locale, série affichée, meilleure série
   ========================================================================= */
check('localISO : date locale, mois et jour sur deux chiffres',
  Progress.localISO(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
check('localISO : tard le soir reste le même jour (pas de bascule UTC)',
  Progress.localISO(new Date(2026, 10, 23, 23, 30)), '2026-11-23');
check('localISO : date invalide = aujourd\'hui, sans exception',
  /^\d{4}-\d{2}-\d{2}$/.test(Progress.localISO(new Date(NaN))), true);

check('série affichée : pratique du jour', Progress.currentStreak(4, '2026-08-17', '2026-08-17'), 4);
check('série affichée : pratique d\'hier, encore vivante', Progress.currentStreak(4, '2026-08-16', '2026-08-17'), 4);
check('série affichée : deux jours sans jouer, retombée à 0', Progress.currentStreak(4, '2026-08-15', '2026-08-17'), 0);
check('série affichée : jamais pratiqué', Progress.currentStreak(0, null, '2026-08-17'), 0);
check('série affichée : dates illisibles, valeur enregistrée', Progress.currentStreak(3, 'nope', '2026-08-17'), 3);

check('meilleure série : au moins la série en cours',
  Progress.earnedBadges({ xp: 0, streak: 3 }, undefined), ['serie-3']);
check('badge de série gardé après une série retombée',
  Progress.earnedBadges({ xp: 0, streak: 1, bestStreak: 5 }, undefined), ['serie-3']);
check('meilleure série inférieure à 3 : pas de badge',
  Progress.earnedBadges({ xp: 0, streak: 1, bestStreak: 2 }, undefined), []);

/* =========================================================================
   Items faits par indice (cocher le 5e sans le 1er)
   ========================================================================= */
const libreG = Progress.defaultProgress();
const i5 = Progress.applyItemDone(libreG, 'accords', 4);
check('item visé : le 5e est coché, pas le 1er', i5.progress.faits.accords, [4]);
check('item visé : compteur à 1', [i5.done, i5.progress.modules.accords], [1, 1]);
const i5bis = Progress.applyItemDone(i5.progress, 'accords', 4);
check('item déjà fait : rien ne change', [i5bis.done, i5bis.xp, i5bis.progress.faits.accords], [1, 0, [4]]);
const i1 = Progress.applyItemDone(i5.progress, 'accords');
check('sans indice : le premier item pas encore fait', i1.progress.faits.accords, [0, 4]);
check('indice hors bornes : repli sur le premier libre',
  Progress.applyItemDone(libreG, 'accords', 99).progress.faits.accords, [0]);
check('nextItem : premier item libre', Progress.nextItem(i1.progress, 'accords'), 1);
check('nextItem : module terminé', Progress.nextItem({ modules: { rythmes: 6 } }, 'rythmes'), -1);
check('nextItem : module inconnu', Progress.nextItem(libreG, 'zzz'), -1);
check('applyItemDone avec indice est pure', libreG.faits.accords, []);

// anciennes sauvegardes : compteur seul → les premiers items sont cochés
const ancien = Progress.applyItemDone({ modules: { accords: 3 } }, 'accords', 7);
check('ancienne sauvegarde : compteur converti en items', ancien.progress.faits.accords, [0, 1, 2, 7]);
check('ancienne sauvegarde : compteur cohérent', ancien.progress.modules.accords, 4);
check('faits corrompus : nettoyés (doublons, hors bornes, non entiers)',
  Progress.applyItemDone({ faits: { rythmes: [2, 2, -1, 9, 'x', 1.5] } }, 'rythmes', 0).progress.faits.rythmes, [0, 2]);
// dernier item fait par indice : module terminé, XP créditée
let plein2 = Progress.defaultProgress();
for (const i of [5, 3, 1, 0, 2]) plein2 = Progress.applyItemDone(plein2, 'rythmes', i).progress;
const fin2 = Progress.applyItemDone(plein2, 'rythmes', 4);
check('dernier item par indice : module terminé',
  [fin2.done, fin2.moduleComplete, fin2.xp, fin2.progress.lecons], [6, true, Progress.XP_EVENTS.lessonDone, 1]);

// --- BILAN ---
console.log(`${passed} réussite(s), ${failed} échec(s)`);
if (failed) process.exit(1);
