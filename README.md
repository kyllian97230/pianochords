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

## Hébergement (pour l'installation en app / PWA)

Servi en HTTPS (par ex. GitHub Pages : Settings → Pages → branche `master`),
le site devient installable sur téléphone/tablette et fonctionne hors ligne.

> **Important — à chaque mise à jour publiée :** incrémenter le nom du cache
> dans `sw.js` (`pianochords-v1` → `pianochords-v2`, etc.), sinon les appareils
> qui ont déjà installé l'app continueront d'utiliser l'ancienne version en cache.

## Tests

```
node tests/chords.test.js
node tests/keyboard.test.js
```

## Fichiers

| Fichier | Rôle |
|---|---|
| `chords.js` | Moteur : analyse, transposition, rendu français, positions |
| `keyboard.js` | Clavier SVG |
| `app.js` | Interface (liste, éditeur, chant, dictionnaire) |
| `sw.js`, `manifest.webmanifest` | PWA / hors ligne |
