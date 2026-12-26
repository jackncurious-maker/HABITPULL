# Habit Pull

Application mobile Expo et TypeScript pour Android. Le développement se fait sur la branche `expo`. La branche `main` de GitHub conserve le projet Flutter.

## Lancer le projet

Utiliser Node.js 24 et npm. Depuis le dossier du projet, dans PowerShell, exécuter les commandes suivantes pour une première installation.

```powershell
npm.cmd ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Renseigner `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_ANON_KEY` dans `.env.local` avec l’URL et la clé publique du projet Supabase. L’application attend le schéma Habit Pull et la création automatique du profil à l’inscription. Toute valeur `EXPO_PUBLIC_*` est lisible dans l’application. Ne jamais utiliser de clé d’administration.

Lancer `npm.cmd start` et scanner le QR avec Expo Go sur le même réseau. Si le réseau isole les appareils, un tunnel Expo temporaire peut servir pour le test. Garder son lien privé et arrêter le serveur après le test.

## Vérifier une version

```powershell
npm.cmd test
npx.cmd tsc --noEmit
npx.cmd expo export --platform android --output-dir .expo/android-check
```

Les tests simulent les réponses de Supabase et les appels au système de notifications. L’export vérifie la compilation Android. Pour contrôler le parcours réel, tester la connexion, la réouverture de la session et la déconnexion sur téléphone.

## Vérifier les quêtes sur Android

1. Utiliser le bouton central pour créer une quête. Choisir une catégorie et, si souhaité, une carte libre. Quand les deux catégories correspondent, les deux champs sont dorés et le récapitulatif indique le bonus.
2. Choisir la date, l’heure et la fréquence. Autoriser les notifications sur le téléphone. Pour un essai, choisir un horaire dans quelques minutes, puis laisser l’application en arrière-plan.
3. Toucher le nom de la quête pour modifier ou supprimer son rappel. Vérifier que l’ancien horaire est annulé. Le message de précision apparaît si Android limite les alarmes exactes.
4. Appuyer sur **Complete**. Une quête rapporte 50 XP et 50 coins avant bonus. Une carte en synergie reçoit aussi 50 XP. Une quête quotidienne redevient disponible à minuit local, une hebdomadaire sept jours après validation. Les récurrences en attente restent modifiables dans **Other quests**.

Les dates sont enregistrées en UTC et affichées à l’heure locale du téléphone. Lorsqu’une répétition native démarrerait trop tôt, l’application programme jusqu’à 28 occurrences datées. Elle actualise cette liste à la réouverture et utilise la répétition native dès que possible.

La migration `supabase/migrations/20261225190013_habit_pull_expo_quests.sql` suppose le schéma historique Habit Pull. Elle a déjà été appliquée sur le projet existant. Les quêtes Expo sont dans `habit_quests`. La copie ponctuelle des anciennes quêtes est indépendante de la migration et aucune donnée personnelle ne figure dans le dépôt. La fonction de validation s’exécute avec des droits élevés pour attribuer les gains en une transaction. Elle vérifie le joueur connecté, la propriété, la révision et la disponibilité de la quête.

## Retrouver une version

| Repère Git | Contenu |
| --- | --- |
| `expo-etape-1` | Projet Expo vide |
| `expo-etape-2` | Inscription, connexion, profil et navigation. Quêtes et boutique en aperçu |
| `expo-etape-3` | Quêtes, récurrences, rappels locaux Android, synergies et gains |

Pour consulter une ancienne version dans un dossier séparé sans toucher au travail en cours, choisir un nom de dossier libre et le repère souhaité.

```powershell
git tag --list 'expo-etape-*'
git worktree add --detach ../habit-pull-etape-2 expo-etape-2
```

Pour annuler un changement publié, partir d’une branche `expo` propre, identifier le commit avec `git log --oneline` et utiliser `git revert <identifiant>`. Tester le résultat avant publication. Le retour en arrière concerne les fichiers versionnés. Il ne restaure ni les données Supabase, ni les fichiers locaux de configuration.
