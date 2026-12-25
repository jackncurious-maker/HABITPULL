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

Les tests de compte simulent les réponses de Supabase. L’export vérifie la compilation Android. Pour contrôler le parcours réel, tester la connexion, la réouverture de la session et la déconnexion sur téléphone.

## Retrouver une version

| Repère Git | Contenu |
| --- | --- |
| `expo-etape-1` | Projet Expo vide |
| `expo-etape-2` | Inscription, connexion, profil et navigation. Quêtes et boutique en aperçu |

Pour consulter une ancienne version dans un dossier séparé sans toucher au travail en cours, choisir un nom de dossier libre et le repère souhaité.

```powershell
git tag --list 'expo-etape-*'
git worktree add --detach ../habit-pull-etape-2 expo-etape-2
```

Pour annuler un changement publié, partir d’une branche `expo` propre, identifier le commit avec `git log --oneline` et utiliser `git revert <identifiant>`. Tester le résultat avant publication. Le retour en arrière concerne les fichiers versionnés. Il ne restaure ni les données Supabase, ni les fichiers locaux de configuration.
