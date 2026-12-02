# NovaTerm — client SSH moderne (dans l'esprit de PuTTY)

<p align="center"><img src="build/icon.png" width="120" alt="NovaTerm" /></p>

Client SSH pour Windows : sessions dans un **coffre chiffré** (mot de passe maître), onglets, **palette Ctrl+K**,
**navigateur de fichiers SFTP**, commandes enregistrées, 2FA et vérification de l'empreinte des serveurs.

## Télécharger
➡️ **[Dernière version (installateur Windows)](https://github.com/hmouktadir/novaterm/releases/latest)**

L'installateur n'est pas signé numériquement : Windows SmartScreen peut afficher un avertissement.
Cliquer sur **Informations complémentaires → Exécuter quand même**.

## Lancer en dev
```bash
npm install
npm start
```

## Générer l'installeur Windows (.exe)
```bash
npm run dist
```
→ l'installeur sort dans `dist/`.

## Fonctions
| Fonction | Détail |
|---|---|
| Sessions enregistrées | Groupes, couleurs, recherche, dupliquer, clic droit |
| Authentification | Mot de passe, clé privée (+ passphrase), agent SSH (OpenSSH Windows / SSH_AUTH_SOCK) |
| Coffre chiffré | Mot de passe maître (scrypt) → AES-256-GCM, puis DPAPI Windows. Sessions, secrets et empreintes illisibles sans lui |
| Verrouillage | Bouton 🔒 / Ctrl+Shift+L, automatique après inactivité, au verrouillage de Windows et à la mise en veille |
| Secrets | Mémorisation désactivable : mots de passe et passphrases demandés à chaque connexion |
| Clés SSH | Génération ed25519 protégée par passphrase, avec la commande d'installation sur le serveur |
| 2FA | Les questions du serveur (OTP…) sont posées à l'utilisateur |
| Collage | Confirmation avant de coller plusieurs lignes, caractères de contrôle supprimés |
| Fichiers (SFTP) | Panneau à droite du terminal (Ctrl+Shift+E) : navigation, envoi par glisser-déposer, téléchargement, renommer, supprimer, nouveau dossier, ouvrir dans le terminal |
| Palette | Ctrl+K : serveurs, onglets, commandes enregistrées (avec champs {{…}}), actions |
| Empreinte serveur | Mémorisée à la 1re connexion, connexion bloquée si elle change |
| Onglets | Plusieurs connexions, Ctrl+Tab, Ctrl+Shift+W, clic molette pour fermer |
| Comportement PuTTY | Sélection = copie, clic droit = collage |
| Reconnexion | Entrée après une déconnexion |
| Thèmes | Midnight, Aurora, Ember, Paper (clair) |
| Police | Ctrl + = / - / 0 |

## Fichiers de données
`%APPDATA%\novaterm\novaterm.vault` (coffre chiffré) et `settings.json` (réglages, non sensibles).
Les anciens `sessions.json` / `known_hosts.json` sont importés dans le coffre puis effacés.

⚠️ Mot de passe maître oublié = coffre irrécupérable (réinitialisation possible, mais les sessions sont perdues).

## Sécuriser les serveurs
Voir [docs/securiser-serveurs.md](docs/securiser-serveurs.md).

## Tests
```bash
npm test            # tout (≈ 15 s)
npm run test:unit   # chiffrement et validation (Node, < 1 s)
npm run test:e2e    # l'application réelle + un faux serveur SSH local
```
Les tests de bout en bout utilisent un profil temporaire : tes sessions, ton coffre et ton dossier `.ssh` ne sont jamais touchés.
Ils couvrent le coffre (création, import, verrouillage, mauvais mot de passe, changement, réinitialisation), les sessions,
les connexions SSH (empreinte nouvelle / mémorisée / modifiée, mot de passe, clé + passphrase, 2FA), le collage sécurisé,
les commandes enregistrées et la palette Ctrl+K.

## Structure
```
src/main.js          → SSH (ssh2), coffre, IPC
src/lib/             → chiffrement et validation (testables sans Electron)
src/preload.js       → pont sécurisé
src/renderer/        → interface (xterm.js)
```
