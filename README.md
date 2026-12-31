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
- Choisir les points de chaque chanson dans l’éditeur parmi 10, 20, 30, 40 ou 50 : ils sont utilisés par le mode jeu, sans être modifiables pendant la partie (10 points = 2 mots, 50 points = 10 mots)
- Sélectionner les mots à masquer directement dans l’éditeur de paroles ; sans sélection, le calcul par points est conservé
- Afficher un tiret par lettre masquée dans les paroles
- Révéler les mots un par un ou toutes les paroles d’un coup
- Sauvegarder la bibliothèque dans le stockage local du navigateur
- Exporter et importer la bibliothèque et le présentateur courant dans un fichier JSON, 100 % local sans backend ; l'import remplace les données après confirmation

## Lancer l’application

```bash
npm start
```

Puis ouvrir [http://127.0.0.1:3000](http://127.0.0.1:3000).

## Tests

```bash
npm test
```
