# Habit Pull

## Suivi des versions

- Vérifier la branche et `git status` avant de travailler. La version Expo reste sur `expo`. Préserver le travail en cours et la branche Flutter `main`.
- Avant une modification importante, vérifier qu’un commit permet de retrouver la dernière version fonctionnelle. À la fin de chaque changement cohérent, vérifier le diff et créer un commit précis, sans embarquer de fichiers étrangers au changement.
- Pour les changements applicatifs, lancer les tests et TypeScript. Avant un jalon, vérifier aussi l’export Android. Distinguer les contrôles automatiques d’une validation sur téléphone.
- Poser un tag annoté `expo-etape-N` à chaque étape terminée. Pour une correction importante, ajouter un nouveau repère au lieu de déplacer un tag publié.
- Le dépôt distant est public. Avant tout envoi autorisé, vérifier les fichiers inclus et exclure les clés, les enregistrements de téléphone, les QR codes et les données personnelles. Publier uniquement la branche et les repères concernés.
- Pour revenir en arrière, examiner le repère dans un dossier séparé ou annuler un commit avec `git revert`. Conserver l’historique partagé.
