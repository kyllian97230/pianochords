'use strict';

/* =========================================================================
   Contenu pédagogique des Leçons — DONNÉES SEULEMENT.

   Aucune fonction, aucun DOM, aucun son : ce fichier est le « manuel » de
   l'application. L'écran (app.js) le met en page, chords.js fournit les
   diagrammes, pratique.js les progressions et audio.js le son.

   Les comptes sont contractuels : ils DOIVENT correspondre aux totaux de
   progress.js (accords 12 · progressions 8 · rythmes 6 · pratique 10),
   sinon une barre de progression ne pourrait jamais atteindre 100 %.
   tests/lecons.test.js verrouille cette correspondance.
   ========================================================================= */

(function () {
  /* -----------------------------------------------------------------------
     Les 4 modules, dans l'ordre d'affichage des cartes.
     ----------------------------------------------------------------------- */
  const MODULES = [
    {
      id: 'accords',
      icone: '🎹',
      titre: 'Accords',
      description: 'Les 12 accords qui suffisent à accompagner la plupart des cantiques.',
    },
    {
      id: 'progressions',
      icone: '🔗',
      titre: 'Progressions',
      description: 'Pourquoi ces enchaînements sonnent juste, et où on les entend.',
    },
    {
      id: 'rythmes',
      icone: '🥁',
      titre: 'Rythmes',
      description: 'Six mesures à écouter, de l\'hymne lente au chant de joie.',
    },
    {
      id: 'pratique',
      icone: '✋',
      titre: 'Pratique guidée',
      description: 'Jouez l\'accord demandé sur le clavier : validation au toucher.',
    },
  ];

  /* -----------------------------------------------------------------------
     ACCORDS_ITEMS (12) — le parcours guidé du dictionnaire.
     Six majeurs, trois mineurs, trois septièmes : de quoi jouer un recueil
     entier. L'astuce dit la position, le doigté et l'emploi dans les chants.
     ----------------------------------------------------------------------- */
  const ACCORDS_ITEMS = [
    {
      root: 0, suffix: '', titre: 'Do majeur',
      astuce: 'Pouce sur Do, majeur sur Mi, auriculaire sur Sol, tout en touches blanches : c\'est l\'accord repère, celui du repos, par lequel commencent et finissent la plupart des cantiques en Do.',
    },
    {
      root: 7, suffix: '', titre: 'Sol majeur',
      astuce: 'Sol – Si – Ré, la main glissée d\'une touche vers la droite depuis Do : c\'est la dominante, l\'accord de tension qui appelle le retour à Do en fin de phrase.',
    },
    {
      root: 5, suffix: '', titre: 'Fa majeur',
      astuce: 'Fa – La – Do, pouce sur Fa juste à gauche du groupe de trois noires : la sous-dominante, celle qui ouvre et fait respirer le milieu du verset.',
    },
    {
      root: 2, suffix: '', titre: 'Ré majeur',
      astuce: 'Ré – Fa# – La : le majeur se pose sur la noire Fa#, repérée au bord gauche du groupe de trois ; tonalité très fréquente des chants entraînants.',
    },
    {
      root: 9, suffix: '', titre: 'La majeur',
      astuce: 'La – Do# – Mi : une seule noire au milieu, sous le majeur ; accord incontournable dès qu\'on accompagne des guitaristes, qui jouent souvent en La.',
    },
    {
      root: 4, suffix: '', titre: 'Mi majeur',
      astuce: 'Mi – Sol# – Si : le majeur monte sur la noire Sol#, poignet souple et main un peu plus haute ; c\'est la dominante de La, indispensable dans les chants en La.',
    },
    {
      root: 9, suffix: 'm', titre: 'La mineur',
      astuce: 'La – Do – Mi, aucune touche noire : abaissez simplement la tierce de La majeur d\'un demi-ton ; c\'est le relatif mineur de Do, la couleur des couplets recueillis.',
    },
    {
      root: 4, suffix: 'm', titre: 'Mi mineur',
      astuce: 'Mi – Sol – Si, également tout en blanches : le mineur le plus facile de tous, il assombrit joliment les strophes des cantiques en Sol.',
    },
    {
      root: 2, suffix: 'm', titre: 'Ré mineur',
      astuce: 'Ré – Fa – La : par rapport à Ré majeur, le majeur quitte Fa# pour Fa blanche ; on l\'entend dans les chants de repentance et les versets graves.',
    },
    {
      root: 7, suffix: '7', titre: 'Sol septième',
      astuce: 'Sol – Si – Ré – Fa, quatre doigts (1 – 2 – 3 – 5) : la septième Fa tire vers Do et annonce clairement la fin du couplet.',
    },
    {
      root: 0, suffix: '7', titre: 'Do septième',
      astuce: 'Do – Mi – Sol – Sib : ajoutez la noire juste à gauche de Si ; cet accord conduit vers Fa, c\'est le pivot des changements de tonalité en cours de chant.',
    },
    {
      root: 5, suffix: '7', titre: 'Fa septième',
      astuce: 'Fa – La – Do – Mib : la septième Mib prépare l\'arrivée sur Sib, une tournure très employée dans les hymnes anciens.',
    },
  ];

  /* -----------------------------------------------------------------------
     PROGRESSIONS_ITEMS (8) — chacune adossée à un preset de pratique.js.
     Pratique.PRESETS n'en compte que 7 : le 8e item réutilise la boucle pop
     dans une AUTRE tonalité (Sol), ce qui fait justement entendre qu'une
     progression est une forme, indépendante de la hauteur.
     ----------------------------------------------------------------------- */
  const PROGRESSIONS_ITEMS = [
    {
      presetId: 'cadence', keyPc: 0, titre: 'La cadence classique (en Do)',
      theorie: 'Le repos (I), l\'ouverture (IV), la tension (V), puis le retour au repos : c\'est la respiration complète d\'une phrase musicale. L\'oreille entend le V comme une question et le I final comme la réponse. Presque tous les hymnes anciens finissent ainsi.',
    },
    {
      presetId: 'pop', keyPc: 0, titre: 'La boucle de louange (en Do)',
      theorie: 'I – V – vi – IV alterne deux accords lumineux et deux accords plus doux, sans jamais vraiment conclure : la boucle peut tourner indéfiniment sous un refrain. C\'est la tournure la plus jouée du répertoire de louange contemporain.',
    },
    {
      presetId: 'vi-iv-i-v', keyPc: 0, titre: 'La même boucle, commencée en mineur',
      theorie: 'Ce sont les quatre mêmes accords que la boucle de louange, mais l\'oreille prend le relatif mineur pour point de départ : la couleur devient intérieure, presque méditative. On l\'emploie pour un couplet avant d\'ouvrir sur le refrain.',
    },
    {
      presetId: 'annees50', keyPc: 7, titre: 'Le balancement des années 50 (en Sol)',
      theorie: 'I – vi – IV – V descend doucement du majeur vers son relatif mineur avant de remonter par la dominante. Ce balancement régulier porte les vieux cantiques et les ballades, et se joue très bien à deux temps par accord.',
    },
    {
      presetId: 'jazz', keyPc: 0, titre: 'La cadence II – V – I enrichie',
      theorie: 'Rém7 – Sol7 – Domaj7 : trois accords de quatre notes dont les septièmes se résolvent l\'une dans l\'autre en glissant d\'un demi-ton. C\'est la cadence la plus chaude sous les doigts, idéale pour un interlude entre deux couplets.',
    },
    {
      presetId: 'balancement', keyPc: 5, titre: 'Deux accords seulement (en Fa)',
      theorie: 'I – IV, la respiration minimale : un accord de repos, un accord d\'ouverture, et rien d\'autre. C\'est l\'exercice de départ au métronome, celui où l\'on apprend à changer d\'accord pile sur le temps fort.',
    },
    {
      presetId: 'canon', keyPc: 2, titre: 'La descente du canon (en Ré)',
      theorie: 'Huit accords qui descendent par paliers, comme dans le canon de Pachelbel : chaque basse tombe d\'une note à la fois, ce qui donne une impression de marche continue. Très utile en introduction ou en fond de lecture biblique.',
    },
    {
      presetId: 'pop', keyPc: 7, titre: 'La boucle de louange transposée (en Sol)',
      theorie: 'Exactement la même forme que la boucle en Do, mais la tonique est Sol : les noms changent, la sensation reste identique. Savoir la rejouer dans une autre tonalité, c\'est pouvoir suivre n\'importe quel chanteur.',
    },
  ];

  /* -----------------------------------------------------------------------
     RYTHMES_ITEMS (6) — motifs de métronome à écouter.
     `mesures` est le motif d'accents d'UNE mesure, un chiffre par temps :
     2 = temps fort, 1 = temps semi-fort, 0 = temps faible.
     ----------------------------------------------------------------------- */
  const RYTHMES_ITEMS = [
    {
      titre: '4/4 lent — hymne', beatsPerBar: 4, bpm: 60, mesures: [2, 0, 1, 0],
      description: 'Quatre temps posés, le premier fort et le troisième un peu marqué : le tempo de recueillement des hymnes anciennes.',
    },
    {
      titre: '4/4 modéré — louange', beatsPerBar: 4, bpm: 88, mesures: [2, 0, 1, 0],
      description: 'La même mesure à quatre temps, mais avec l\'élan d\'un chant d\'assemblée : c\'est le tempo à viser pour la plupart des refrains.',
    },
    {
      titre: '3/4 — valse', beatsPerBar: 3, bpm: 96, mesures: [2, 0, 0],
      description: 'Trois temps, un seul accent au début : la main gauche donne la basse sur 1 et l\'accord sur 2 et 3.',
    },
    {
      titre: '6/8 — balancement', beatsPerBar: 6, bpm: 132, mesures: [2, 0, 0, 1, 0, 0],
      description: 'Six croches groupées deux par deux : on ressent surtout les temps 1 et 4, ce qui donne le bercement des chants de Noël.',
    },
    {
      titre: '2/4 — marche', beatsPerBar: 2, bpm: 104, mesures: [2, 0],
      description: 'Deux temps seulement, fort puis faible : la pulsation carrée des chants de procession et des cantiques d\'enfants.',
    },
    {
      titre: '4/4 rapide — chant de joie', beatsPerBar: 4, bpm: 132, mesures: [2, 0, 1, 0],
      description: 'Quatre temps enlevés : gardez la main légère et ne changez d\'accord que sur le temps 1, sinon la mesure s\'écroule.',
    },
  ];

  /* -----------------------------------------------------------------------
     PRATIQUE_ITEMS (10) — « jouez cet accord » sur le clavier.
     `position` indexe chordPositions : 0 = fondamentale, 1 = 1er renversement,
     2 = 2e renversement. Progression assumée : majeurs → mineurs →
     renversements → septième.
     Contrainte de l'écran : le jeu dessine un clavier VIDE de deux octaves
     (notes 0…23) — aucune position retenue ici n'en sort (test dédié).
     ----------------------------------------------------------------------- */
  const PRATIQUE_ITEMS = [
    {
      root: 0, suffix: '', position: 0,
      consigne: 'Trois touches blanches : Do, Mi, Sol. Sautez une touche blanche entre chaque doigt.',
    },
    {
      root: 5, suffix: '', position: 0,
      consigne: 'Même écartement de main, posé sur Fa : Fa, La, Do.',
    },
    {
      root: 7, suffix: '', position: 0,
      consigne: 'Sol, Si, Ré — attention, le Ré est dans l\'octave suivante.',
    },
    {
      root: 2, suffix: '', position: 0,
      consigne: 'Premier accord avec une noire : Ré, Fa#, La.',
    },
    {
      root: 9, suffix: 'm', position: 0,
      consigne: 'Premier mineur : La, Do, Mi. La tierce descend d\'un demi-ton, tout reste blanc.',
    },
    {
      root: 4, suffix: 'm', position: 0,
      consigne: 'Mi, Sol, Si : le mineur le plus simple du clavier.',
    },
    {
      root: 2, suffix: 'm', position: 0,
      consigne: 'Ré, Fa, La : comparez avec Ré majeur, seule la note du milieu change.',
    },
    {
      root: 0, suffix: '', position: 1,
      consigne: 'Premier renversement de Do : Mi, Sol, Do. La tierce passe à la basse.',
    },
    {
      root: 7, suffix: '', position: 2,
      consigne: 'Deuxième renversement de Sol : Ré, Sol, Si, avec la quinte à la basse.',
    },
    {
      root: 7, suffix: '7', position: 0,
      consigne: 'Quatre notes d\'un coup : Sol, Si, Ré, Fa. Doigté 1 – 2 – 3 – 5.',
    },
  ];

  const Lecons = { MODULES, ACCORDS_ITEMS, PROGRESSIONS_ITEMS, RYTHMES_ITEMS, PRATIQUE_ITEMS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lecons;
  else (typeof window !== 'undefined' ? window : globalThis).Lecons = Lecons;
})();
