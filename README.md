# Paroles

Une petite application web pour gérer tes chansons et leurs paroles.

## Fonctionnalités

- Ajouter, modifier et supprimer une chanson
- Associer un lien YouTube à une chanson et lancer la vidéo dans le mode entraînement
- Associer un présentateur à chaque chanson, filtrer la bibliothèque par présentateur et trier par titre ou artiste
- Filtrer le mode jeu sur le présentateur courant
- Rechercher dans les titres, les artistes, les présentateurs et les paroles
- Paginer la bibliothèque à 10 chansons par page lorsque la liste est plus longue
- S’entraîner avec des mots masqués à différents niveaux de difficulté et naviguer entre toutes les chansons avec Précédent/Suivant
- Passer les modes entraînement et jeu en plein écran pour les utiliser sur une télé
- Jouer à plusieurs avec des participants, un classement, deux chansons par joueur et un passage automatique au joueur suivant
- Choisir la chanson et les points avant chaque tour, faire valider la sélection par le présentateur et revenir en arrière si nécessaire
- Valider globalement les paroles, attribuer les points ou zéro, puis annuler la validation si le présentateur se trompe
- Choisir un mode de saisie au clavier pour écrire les mots manquants et les faire valider, avec signalement des réponses incorrectes
- Afficher en direct un aperçu vert/rouge et un résumé pour le présentateur pendant la saisie, sans révéler les mots attendus
- Choisir les points de chaque chanson dans l’éditeur parmi 10, 20, 30, 40 ou 50 : ils servent de valeur par défaut au mode jeu (10 points = 2 mots, 50 points = 10 mots)
- Sélectionner les mots à masquer directement dans l’éditeur de paroles ; sans sélection, le calcul par points est conservé
- Afficher un tiret par lettre masquée dans les paroles
- Garder les passages entre crochets ou parenthèses visibles en entier, sans les masquer
- Révéler les mots un par un dans le jeu ou toutes les paroles d’un coup dans l’entraînement
- Servir l’application avec Node.js et persister la bibliothèque dans une base JSON locale via `GET`/`PUT /api/library`
- Configurer deux WLED depuis l’interface et synchroniser une animation bleue de 2 secondes, puis vert ou rouge pendant 3 secondes avant de restaurer leur état
- Simuler la séquence de couleurs à l’écran ou lancer un test confirmé des WLED configurés depuis la configuration
- Garder les contrôles visibles pendant la lecture et afficher les réponses après validation, avec la même teinte bleu/vert/rouge à l’écran que sur les WLED
- Conserver une copie dans le stockage local du navigateur et utiliser ce fallback si le serveur est indisponible
- Exporter et importer la bibliothèque et le présentateur courant dans un fichier JSON pour les transférer ; l'import remplace les données après confirmation

## Lancer l’application

```bash
npm start
```

Puis ouvrir [http://127.0.0.1:3000](http://127.0.0.1:3000).

La base JSON est créée dans `data/library.json`. Pour la stocker ailleurs :

```bash
DATA_FILE=/chemin/vers/library.json npm start
```

Le serveur écoute uniquement sur `127.0.0.1`.

## WLED

La configuration des deux appareils est enregistrée dans `data/wled.json` (modifiable avec `WLED_DATA_FILE`). L’animation bleue utilise par défaut l’effet `Breathe`, configurable pour chaque WLED. Le serveur utilise l’API JSON WLED (`/json/state`, `/json/eff` et `/json/pal`) et restaure l’état initial après le feedback.

Si l’authentification HTTP est activée sur un WLED, renseigne les identifiants côté serveur avec `WLED_USERNAME_1`, `WLED_PASSWORD_1`, `WLED_USERNAME_2` et `WLED_PASSWORD_2`, sans les écrire dans la configuration JSON.

## Tests

```bash
npm test
```
