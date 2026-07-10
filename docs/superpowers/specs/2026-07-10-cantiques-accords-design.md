# PianoChords — Document de conception

**Date :** 2026-07-10 (v2 — mise à jour après présentation du prototype Base44 de l'utilisateur)
**Statut :** validé par l'utilisateur

## 1. Objectif

Application web pour les pianistes d'une église, reproduisant le prototype « PianoChords » réalisé par l'utilisateur sur Base44 — mais en version locale, gratuite, sans serveur et installable. Chaque pianiste peut :

- saisir ses propres cantiques (paroles + accords) ;
- afficher les accords **en notation française** (Do, Ré, Sol7, Lam, Solsus4…) au-dessus des paroles ;
- **changer la tonalité** d'un morceau (sélecteur + compteur de demi-tons ±) — tous les accords sont recalculés instantanément ;
- **voir comment jouer chaque accord au piano** : diagramme de clavier avec position fondamentale, renversements et doigtés ;
- consulter un **dictionnaire d'accords** indépendant des chants (page « Accords ») ;
- partager son recueil avec les autres pianistes via un fichier d'export.

**Référence visuelle : les 3 captures du prototype Base44** — liste « Mes Partitions » en cartes, accords surlignés en orange au-dessus des paroles en police monospace, diagrammes de clavier avec touches orange et doigtés 1-2-3. Thème clair, accent orange/ambre.

## 2. Décisions actées

| Sujet | Décision |
|---|---|
| Source des accords | Saisis manuellement par l'utilisateur (aucune génération automatique) |
| Stockage | Local au navigateur (localStorage) + export/import par fichier JSON |
| Notation en saisie | Française **et** internationale acceptées (`Sol` ou `G`, `Lam` ou `Am`) |
| Notation à l'affichage | Toujours française |
| Architecture | Fichiers statiques sans build ni framework, transformée en PWA installable |
| Saisie des accords | Format crochets (canonique) + collage « deux lignes » converti automatiquement |
| Modèle visuel | Prototype Base44 PianoChords (thème clair, accent orange, monospace pour les grilles) |
| Diagrammes clavier | Oui : position fondamentale + renversements + doigtés main droite |
| Métadonnées chant | BPM, catégorie, tags en plus du titre/auteur/référence |
| Page « Accords » | Oui : dictionnaire d'accords indépendant des chants |

## 3. Structure technique

Aucun framework, aucun outil de build. Fichiers :

| Fichier | Rôle |
|---|---|
| `index.html` | Page unique de l'app : structure des 4 vues et styles |
| `chords.js` | Moteur d'accords : analyse (2 notations), transposition, rendu français, conversion deux-lignes, notes/renversements/doigtés (fonctions pures, testables, utilisables en Node et navigateur) |
| `keyboard.js` | Rendu SVG d'un clavier de piano avec touches surlignées, noms de notes et doigtés |
| `app.js` | Interface : navigation, liste, éditeur, affichage chant, page Accords, import/export, persistance |
| `tests/chords.test.js` | Tests unitaires du moteur (Node, sans dépendance) |
| `tests/keyboard.test.js` | Tests unitaires du rendu clavier (Node, sans dépendance) |
| `manifest.webmanifest`, `sw.js`, `icons/` | Installation PWA + fonctionnement hors ligne |
| `tools/make-icons.ps1` | Génération des icônes PNG (PowerShell/System.Drawing, exécuté une fois) |

L'app reste entièrement fonctionnelle en ouvrant `index.html` sans hébergement ; la partie PWA (installation, cache hors ligne) s'active quand l'app est servie en HTTPS (cible : GitHub Pages).

## 4. Modèle de données

Clé localStorage : `cantiques.songs` (tableau JSON). Un chant :

```json
{
  "id": "uuid",
  "titre": "1/ Vous, qui sur la terre habitez",
  "auteur": "Louis Bourgeois, Théodore De Bèze",
  "reference": "JEM 841",
  "categorie": "Hymnes & Louanges",
  "bpm": 80,
  "tags": ["classique", "français"],
  "tonaliteOrigine": 4,
  "tonaliteAffichage": 4,
  "corps": "[Mi]Vous qui sur la [Mi]terre habi[Si]tez,[Mi]\n…\n{refrain}\n[Do#m]Réjouissez-vous…\n{fin}"
}
```

- Les tonalités sont stockées en **classe de hauteur** (0–11, Do = 0) ; l'affichage est toujours en français.
- `corps` : texte au format crochets. `[Accord]` placé immédiatement avant la syllabe concernée.
- `{refrain}` … `{fin}` : délimite un bloc stylé différemment (bordure gauche accentuée).
- `tonaliteAffichage` : dernière tonalité choisie pour ce chant, mémorisée par appareil.
- `bpm` : nombre optionnel ; `tags` : liste de chaînes ; `categorie` : chaîne libre optionnelle.

## 5. Moteur d'accords (`chords.js`)

### Reconnaissance

- Fondamentales : `Do Ré/Re Mi Fa Sol La Si` et `C D E F G A B` (insensible à la casse), suivies éventuellement de `#` ou `b`.
- Suffixes reconnus (liste blanche) : `(vide)`, `m`, `2`, `4`, `5`, `6`, `7`, `9`, `11`, `13`, `m6`, `m7`, `m9`, `maj7`, `M7`, `7M`, `sus2`, `sus4`, `7sus4`, `dim`, `dim7`, `aug`, `+`, `add9`, `m7b5`. Tout autre suffixe → le jeton n'est pas un accord.
- Basse optionnelle : `Sol/Si`, `G/B` — note seule après `/`, transposée elle aussi.
- Représentation interne : `{ root: 0–11, suffix: string, bass: 0–11|null }`.

### Transposition et orthographe

- Transposition par demi-tons (delta = tonalité cible − tonalité d'origine, modulo 12).
- Choix dièses/bémols selon la tonalité cible : tonalités bémolisées {Fa, Sib, Mib, Lab, Réb} → noms bémols (`Réb Mib Solb Lab Sib`) ; toutes les autres (dont Do et Fa#) → noms dièses (`Do# Ré# Fa# Sol# La#`).
- Rendu toujours en français : `Do, Do#/Réb, Ré, … Si`. Le suffixe saisi est conservé tel quel.
- Liste des 12 tonalités pour l'interface : Do, Réb, Ré, Mib, Mi, Fa, Fa#, Sol, Lab, La, Sib, Si.

### Notes, renversements, doigtés

- Table suffixe → intervalles (demi-tons depuis la fondamentale) : majeur `[0,4,7]`, `m [0,3,7]`, `7 [0,4,7,10]`, `m7 [0,3,7,10]`, `maj7/M7/7M [0,4,7,11]`, `sus4/4 [0,5,7]`, `sus2/2 [0,2,7]`, `7sus4 [0,5,7,10]`, `dim [0,3,6]`, `dim7 [0,3,6,9]`, `aug/+ [0,4,8]`, `add9 [0,4,7,14]`, `5 [0,7]`, `6 [0,4,7,9]`, `m6 [0,3,7,9]`, `9 [0,4,7,10,14]`, `m9 [0,3,7,10,14]`, `m7b5 [0,3,6,10]`, `11 [0,5,7,10]`, `13 [0,4,7,10,21]`.
- Positions : fondamentale + renversements pour les accords de 3 sons (2 renversements) et 4 sons (3 renversements). Accords de 2 ou ≥ 5 sons : fondamentale seule.
- Doigtés main droite : triades → fondamentale `1-3-5`, 1er renversement `1-2-5`, 2e renversement `1-3-5` ; accords de 4 sons → fondamentale `1-2-3-5`, renversements sans doigté ; 2 sons → `1-5`.
- Suffixe hors table (ne devrait pas arriver, la liste blanche couvre la table) → pas de diagramme, jamais d'erreur.

### Robustesse

- Un jeton entre crochets non reconnu comme accord est affiché tel quel (jamais perdu) et signalé en orange vif dans l'aperçu de l'éditeur.

### Conversion « deux lignes »

Fonction qui prend un texte alternant ligne d'accords / ligne de paroles et produit le format crochets, en insérant chaque accord à la colonne du caractère où il commence (insertion de droite à gauche pour ne pas décaler les colonnes). Une ligne est « ligne d'accords » si tous ses jetons non vides sont des accords reconnus. Ligne d'accords sans ligne de paroles à suivre → accords sur leur propre ligne (`[Do] [Sol]`).

## 6. Écrans (4 vues dans `index.html`)

En-tête permanent : logo + nom « PianoChords », onglets **Partitions** / **Accords**.

### Vue 1 — Liste « Mes Partitions »
- Titre « Mes Partitions », sous-titre « Gérez vos morceaux et accords de piano ».
- Recherche par titre/auteur (filtre en direct), tri alphabétique par titre.
- Bouton « + Nouveau morceau ».
- Cartes : titre, auteur, badge de tonalité d'origine (en français), BPM, chips catégorie et tags, boutons Modifier / Supprimer (avec confirmation).
- Boutons Exporter / Importer le recueil.

### Vue 2 — Éditeur
- Champs : titre (obligatoire), auteur, référence, catégorie, BPM, tags (séparés par des virgules), tonalité d'origine (12 tonalités françaises).
- Zone de texte du corps au format crochets + **aperçu en direct** du rendu final.
- Bouton « Coller une grille » : zone de collage au format deux lignes → conversion automatique insérée à la position du curseur.
- Accords non reconnus surlignés en orange vif dans l'aperçu.
- Boutons Enregistrer / Annuler.

### Vue 3 — Affichage d'un chant (SongView)
- Titre, auteur, chip catégorie, badge tonalité.
- Barre d'outils : sélecteur de tonalité (12 tonalités françaises, l'originale marquée), compteur de transposition « ▼ n ▲ » (n = écart en demi-tons vs origine, boutons ±1), boutons A− / A+ (taille du texte).
- Corps : accords en jetons orange (fond ambre clair, texte orange foncé, monospace) au-dessus des paroles monospace, alignés sur la syllabe ; blocs `{refrain}` avec bordure gauche accentuée.
- **Clic sur un accord** → panneau des diagrammes : nom de l'accord (dans la tonalité affichée), clavier SVG pour la position fondamentale + chaque renversement, avec doigtés et noms des notes (ex. « Mi - Sol# - Si »).
- La tonalité choisie est enregistrée dans le chant (`tonaliteAffichage`).

### Vue 4 — Page « Accords » (dictionnaire)
- Choix d'une fondamentale (12 boutons français) et d'un type d'accord (majeur, m, 7, m7, maj7, sus4, sus2, dim, aug, 6, m6, add9, 9…).
- Affichage identique au panneau de diagrammes : fondamentale + renversements + doigtés + noms de notes.

## 7. Sauvegarde, export, import

- Persistance automatique dans localStorage à chaque modification.
- **Export** : télécharge `mes-cantiques.json` (`{"version":1,"songs":[…]}`).
- **Import** : sélection d'un fichier JSON ; chants ajoutés au recueil. Doublons exacts (même titre + même corps) ignorés ; même titre mais contenu différent → ajouté avec le suffixe « (importé) ». Fichier invalide → message clair, aucun chant existant modifié.

## 8. PWA

- `manifest.webmanifest` : nom « PianoChords », thème orange, icônes 192/512 px PNG + SVG.
- `sw.js` : cache statique « cache-first » de tous les fichiers de l'app → fonctionne hors ligne après la première visite.
- Hébergement cible : GitHub Pages (gratuit) — mise en place à la fin du développement.

## 9. Tests

Moteur et clavier développés en TDD (tests Node sans dépendance) :

- reconnaissance des accords dans les deux notations, casse variable, suffixes, basses ;
- rejet des jetons non-accords (« Bonjour », « X7 », « Solx ») ;
- transposition dans les 12 tonalités, montée et descente, modulo ;
- choix dièses/bémols selon la tonalité cible ;
- rendu français ;
- conversion deux-lignes → crochets (alignement des colonnes, détection des lignes d'accords, accords orphelins) ;
- intervalles, renversements et doigtés des accords ;
- rendu SVG du clavier (nombre de touches surlignées, étiquettes).

L'interface (`app.js`) est vérifiée manuellement dans le navigateur (scénarios : créer, coller une grille, afficher, transposer, cliquer un accord, page Accords, exporter, importer).

## 10. Hors périmètre (volontairement)

- Génération automatique d'accords à partir d'une mélodie.
- Base de données partagée en ligne / comptes utilisateurs.
- Lecture audio des accords, métronome.
- Impression PDF, playlists de culte, capodastre — envisageables plus tard.
