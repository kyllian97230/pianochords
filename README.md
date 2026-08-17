# 🎹 PianoChords

Application web pour les pianistes d'église : cantiques avec accords **en notation
française** (Do, Ré, Sol7, Lam…), transposition instantanée, diagrammes de clavier
avec renversements et doigtés, dictionnaire d'accords, export/import du recueil.

## Utilisation

Ouvrir `index.html` dans un navigateur. Aucune installation, aucun serveur :
les chants sont enregistrés dans le navigateur de l'appareil.

- **Nouveau chant** : accords entre crochets, placés avant la syllabe :
  `[Sol]À genoux [Do]devant toi`. Notations française et internationale acceptées
  (`Sol` ou `G`). Refrain entre `{refrain}` et `{fin}`.
- **Coller une grille** : dans l'éditeur, collez un texte « accords au-dessus,
  paroles en dessous » — il est converti automatiquement.
- **Transposer** : sélecteur de tonalité ou boutons ▼/▲ ; le choix est mémorisé.
- **Diagrammes** : cliquez un accord dans un chant, ou ouvrez l'onglet « Accords ».
- **Partager** : « Exporter le recueil » produit `mes-cantiques.json`, à envoyer
  aux autres pianistes qui l'ajoutent via « Importer ».
- **Recueil de démarrage** : `recueil-demarrage.json` contient 7 grands cantiques
  du domaine public (vérifiés, sources dans `docs/recueil-demarrage-sources.md`) —
  chargez-le via « ⬆ Importer ».

## Mode apprentissage (v2)

Cinq onglets : **Accueil · Partitions · Pratique · Leçons · Progrès**.

- **Accueil** : reprise du dernier chant ouvert et raccourcis vers la Pratique
  et le dictionnaire d'accords.
- **Pratique** : progressions présélectionnées (ou les accords d'un chant, via
  « 🎹 Pratiquer ces accords ») qui défilent au métronome, un accord par mesure,
  main gauche et arpège en option. Le son est **synthétisé sur l'appareil**
  (Web Audio) : aucun fichier à télécharger.
- **Leçons** : 4 modules — Accords (dictionnaire guidé), Progressions, Rythmes,
  Pratique guidée (jouer l'accord demandé sur le clavier).
- **Progrès** : profil **local** (prénom et avatar au choix), niveau et barre
  d'XP, série de jours de pratique, avancement par module et badges.

Tout est stocké dans le navigateur de l'appareil (`cantiques.songs`,
`pianochords.profile`, `pianochords.progress`) : pas de compte, pas de serveur,
**aucune donnée envoyée en ligne**.

## Hébergement (pour l'installation en app / PWA)

Servi en HTTPS (par ex. GitHub Pages : Settings → Pages → branche `master`),
le site devient installable sur téléphone/tablette et fonctionne hors ligne.

> **Important — à chaque mise à jour publiée :** incrémenter le nom du cache
> dans `sw.js` (`pianochords-v1` → `pianochords-v2`, etc.), sinon les appareils
> qui ont déjà installé l'app continueront d'utiliser l'ancienne version en cache.

## Tests

Node, sans dépendance — les parties pures de chaque module :

```
node tests/chords.test.js
node tests/keyboard.test.js
node tests/progress.test.js
node tests/audio.test.js
node tests/pratique.test.js
node tests/lecons.test.js
```

## Fichiers

| Fichier | Rôle |
|---|---|
| `chords.js` | Moteur : analyse, transposition, rendu français, positions |
| `keyboard.js` | Clavier SVG |
| `audio.js` | Son synthétisé (accords, métronome) — Web Audio |
| `progress.js` | Profil local, XP, niveaux, série de jours, badges |
| `pratique.js` | Progressions d'accords (présélections, accords d'un chant) |
| `lecons.js` | Contenu pédagogique des 4 modules (données seules) |
| `app.js` | Interface (accueil, partitions, pratique, leçons, progrès) |
| `sw.js`, `manifest.webmanifest` | PWA / hors ligne |
