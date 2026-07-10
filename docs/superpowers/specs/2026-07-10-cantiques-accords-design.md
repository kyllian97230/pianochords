# Cantiques & Accords — Document de conception

**Date :** 2026-07-10
**Statut :** validé par l'utilisateur (brainstorming du 2026-07-10)

## 1. Objectif

Application web pour les pianistes d'une église. Chaque pianiste peut :

- saisir ses propres cantiques (paroles + accords) ;
- afficher les accords **en notation française** (Do, Ré, Sol7, Lam, Solsus4…) au-dessus des paroles, dans une présentation inspirée des recueils JEM / shir.fr (référence visuelle : capture d'écran « À genoux devant toi », JEM 841) ;
- **changer la tonalité** d'un morceau — tous les accords sont recalculés instantanément ;
- partager son recueil avec les autres pianistes via un fichier d'export.

## 2. Décisions actées

| Sujet | Décision |
|---|---|
| Source des accords | Saisis manuellement par l'utilisateur (aucune génération automatique) |
| Stockage | Local au navigateur (localStorage) + export/import par fichier JSON |
| Notation en saisie | Française **et** internationale acceptées (`Sol` ou `G`, `Lam` ou `Am`) |
| Notation à l'affichage | Toujours française |
| Architecture | Fichiers statiques sans build ni framework, transformée en PWA installable |
| Saisie des accords | Format crochets (canonique) + collage « deux lignes » converti automatiquement |

## 3. Structure technique

Aucun framework, aucun outil de build. Fichiers :

| Fichier | Rôle |
|---|---|
| `index.html` | Page unique de l'app : structure et styles |
| `chords.js` | Moteur d'accords : analyse, transposition, rendu français (fonctions pures, testables) |
| `app.js` | Interface : liste, éditeur, affichage, import/export, persistance |
| `tests/chords.test.js` | Tests unitaires du moteur (exécutés avec Node, sans dépendance) |
| `manifest.webmanifest`, `sw.js`, `icons/` | Installation PWA + fonctionnement hors ligne (actifs une fois hébergé en HTTPS, ex. GitHub Pages) |

L'app reste entièrement fonctionnelle en ouvrant `index.html` sans hébergement ; la partie PWA (installation, cache hors ligne) s'active quand l'app est servie en HTTPS.

## 4. Modèle de données

Clé localStorage : `cantiques.songs` (tableau JSON). Un chant :

```json
{
  "id": "uuid",
  "titre": "À genoux devant toi",
  "auteur": "François Reymond",
  "reference": "JEM 841",
  "tonaliteOrigine": "Sol",
  "tonaliteAffichage": "La",
  "corps": "[Solsus4]À ge[Do]noux, devant [Solsus4]toi,\n…\n{refrain}\n[Lam]Alors mon [Sol]cœur…\n{fin}"
}
```

- `corps` : texte au format crochets. `[Accord]` placé immédiatement avant la syllabe concernée.
- `{refrain}` … `{fin}` : délimite un bloc stylé différemment (bordure gauche rouge, texte rouge foncé, cf. capture de référence).
- `tonaliteAffichage` : dernière tonalité choisie pour ce chant, mémorisée par appareil.

## 5. Moteur d'accords (`chords.js`)

### Reconnaissance

- Fondamentales : `Do Ré/Re Mi Fa Sol La Si` et `C D E F G A B`, suivies éventuellement de `#` ou `b`.
- Suffixes reconnus : `m`, `7`, `m7`, `maj7`, `M7`, `sus4`, `sus2`, `dim`, `aug`, `add9`, `5`, `6`, `m6`, `9`, `m9`, `7sus4`, `11`, `13` (le suffixe est conservé tel quel, seule la fondamentale est transposée).
- Basse optionnelle : `Sol/Si`, `G/B` — la basse est transposée aussi.
- Représentation interne : `{ root: 0–11, suffix: string, bass: 0–11|null }`.

### Transposition et orthographe

- Transposition par demi-tons (delta = tonalité cible − tonalité d'origine).
- Choix dièses/bémols selon la tonalité cible : tonalités diésées (Sol, Ré, La, Mi, Si, Fa#) → `Do# Ré# Fa# Sol# La#` ; tonalités bémolisées (Fa, Sib, Mib, Lab, Réb) → `Réb Mib Solb Lab Sib` ; Do → dièses par défaut.
- Rendu toujours en français : `Do, Do#/Réb, Ré, … Si`.

### Robustesse

- Un jeton entre crochets non reconnu comme accord est affiché tel quel (jamais perdu) et signalé en orange dans l'aperçu de l'éditeur.

### Conversion « deux lignes »

Fonction qui prend un texte alternant ligne d'accords / ligne de paroles (format des grilles copiées d'internet ou tapées comme sur papier) et produit le format crochets, en alignant chaque accord sur la colonne du caractère où il commence. Une ligne est considérée « ligne d'accords » si tous ses jetons non vides sont des accords reconnus.

## 6. Écrans

### Liste des chants
- Recherche par titre (filtre en direct), tri alphabétique.
- Boutons : Nouveau chant, Modifier, Supprimer (avec confirmation), Exporter le recueil, Importer.

### Éditeur
- Champs : titre (obligatoire), auteur, référence, tonalité d'origine (liste des 12 tonalités en français).
- Zone de texte du corps au format crochets + **aperçu en direct** du rendu final.
- Bouton « Coller une grille » : zone de collage au format deux lignes → conversion automatique en crochets insérée dans le corps.
- Accords non reconnus surlignés en orange dans l'aperçu.

### Affichage d'un chant
- Titre, auteur, référence en tête (mise en forme sobre inspirée de la capture : titre gras, crédits violets/petits).
- Accords en **gras bleu** au-dessus des paroles, alignés sur la syllabe ; refrain avec bordure gauche rouge et texte rouge foncé.
- Barre d'outils : sélecteur de tonalité (12 tonalités françaises, l'originale marquée), boutons ♭ (−1 demi-ton) et ♯ (+1 demi-ton), boutons A− / A+ (taille du texte).
- La tonalité choisie est enregistrée dans le chant (`tonaliteAffichage`).

## 7. Sauvegarde, export, import

- Persistance automatique dans localStorage à chaque modification.
- **Export** : télécharge `mes-cantiques.json` (tous les chants).
- **Import** : sélection d'un fichier JSON ; les chants sont ajoutés au recueil. Doublons exacts (même titre + même corps) ignorés ; en cas de même titre mais contenu différent, le chant importé est ajouté avec le suffixe « (importé) ».
- Erreurs d'import (fichier invalide) : message clair, aucun chant existant modifié.

## 8. PWA

- `manifest.webmanifest` : nom, couleurs, icônes (192 et 512 px, générées).
- `sw.js` : cache statique « cache-first » de tous les fichiers de l'app → fonctionne hors ligne après la première visite.
- Hébergement cible : GitHub Pages (gratuit) — mise en place à la fin du développement.

## 9. Tests

Le moteur `chords.js` est développé en TDD (tests Node sans dépendance, `node tests/chords.test.js`) :

- reconnaissance des accords dans les deux notations (avec suffixes et basses) ;
- rejet des jetons non-accords (« Bonjour », « X7 ») ;
- transposition dans les 12 tonalités, montée et descente ;
- choix dièses/bémols selon la tonalité cible ;
- rendu français ;
- conversion deux-lignes → crochets (alignement des colonnes, lignes d'accords détectées correctement).

L'interface (`app.js`) est vérifiée manuellement dans le navigateur (scénarios : créer, afficher, transposer, exporter, importer).

## 10. Hors périmètre (volontairement)

- Génération automatique d'accords à partir d'une mélodie.
- Base de données partagée en ligne / comptes utilisateurs.
- Impression PDF, playlists de culte, capodastre — envisageables plus tard.
