# PianoChords v2 — extension « Accompagnement Piano » (design du webdesigner associé)

**Date :** 2026-08-17 · **Statut :** validé (l'utilisateur a choisi « Tout »)

## Objectif

Étendre PianoChords (recueil de cantiques, accords français, transposition, diagrammes)
avec les écrans et fonctionnalités de la maquette mobile de l'associé, **sans serveur** :
tout reste local à l'appareil. Les fonctionnalités v1 sont intégralement conservées.

## Décisions

| Sujet | Décision |
|---|---|
| Comptes en ligne (« Se connecter ») | NON — profil **local** (prénom, avatar emoji, niveau/XP) ; l'écran d'accueil garde le bouton « Commencer » |
| Son | Web Audio API, zéro dépendance : lecture d'accords (bloc + arpège), métronome programmé (BPM) |
| Navigation | Barre 5 onglets (bas sur mobile, haut sur desktop) : **Accueil · Partitions · Pratique · Leçons · Progrès** |
| Dictionnaire d'accords | Reste accessible : clic sur accord dans un chant + module « Accords » des Leçons + accès direct depuis Accueil |
| Profil | En tête de l'écran Progrès (comme la maquette) ; édition prénom/avatar |
| Gamification | XP locale : +5 accord écouté, +10 chant ajouté, +20 session de pratique terminée, +30 leçon terminée ; niveaux = paliers 200 XP × niveau ; série de jours de pratique ; badges hexagonaux |
| Données | localStorage : `cantiques.songs` (inchangé), `pianochords.profile`, `pianochords.progress` |

## Écrans (structure cible)

1. **Accueil** — héros « Accompagnement Piano » (titre dégradé, halo), bouton « Commencer »
   (→ Partitions), reprise du dernier chant ouvert, raccourcis (Pratique, Dictionnaire).
2. **Partitions** — l'existant (liste, éditeur, chant) inchangé.
3. **Pratique** — progressions d'accords : présélections (I–V–vi–IV, I–IV–V, II–V–I… affichées
   en français dans la tonalité choisie) **et** « accords de ce chant » depuis un cantique ;
   accord courant en grand + notes ; clavier néon dont les touches JOUENT le son au clic ;
   lecture auto au métronome (BPM réglable, play/pause, un accord par mesure) ;
   bascule main gauche (fondamentale+quinte) / main droite (accord complet).
4. **Leçons** — 4 modules en cartes : Accords (parcours du dictionnaire guidé),
   Progressions (théorie courte + écoute), Rythmes (motifs de métronome à écouter),
   Pratique guidée (jouer la progression affichée, validation au toucher). Chaque module
   marque sa progression (n/total) dans `pianochords.progress`.
5. **Progrès** — carte profil (avatar, prénom éditable, niveau, barre XP), aperçu
   (leçons terminées, temps de pratique cumulé, série de jours, objectifs), barres par
   module, badges hexagonaux (débloqués/verrouillés).

## Architecture

| Fichier | Rôle |
|---|---|
| `audio.js` (nouveau) | Moteur son pur Web Audio : `playChord(notes, {mode})`, `Metronome` (start/stop/BPM, callback par temps), helpers purs testables (fréquences midi→Hz, planification) |
| `progress.js` (nouveau) | Profil + XP + niveaux + série + badges : fonctions pures (calculs) + persistance ; testable en Node |
| `app.js` | Vues Accueil/Pratique/Leçons/Progrès + navigation 5 onglets (vues v1 inchangées) |
| `index.html` | Sections des nouvelles vues + styles (thème néon existant) |
| `tests/audio.test.js`, `tests/progress.test.js` | Node, sans dépendance (parties pures uniquement) |

Hors périmètre : comptes en ligne, synchro multi-appareils, détection MIDI d'un vrai piano,
sons échantillonnés (le son est synthétisé).
