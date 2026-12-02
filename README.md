<div align="center">

<img src="build/icon.png" width="110" alt="Logo NovaTerm" />

# NovaTerm

**Le client SSH moderne pour Windows, dans l'esprit de PuTTY.**
Sessions chiffrées, onglets, palette de commandes, navigateur de fichiers SFTP.

🇫🇷 Français · [🇬🇧 English](README.en.md)

[![Dernière version](https://img.shields.io/github/v/release/hmouktadir/novaterm?label=version&color=7c5cff)](https://github.com/hmouktadir/novaterm/releases/latest)
[![Téléchargements](https://img.shields.io/github/downloads/hmouktadir/novaterm/total?color=22d3ee&label=t%C3%A9l%C3%A9chargements)](https://github.com/hmouktadir/novaterm/releases)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)
[![Tests](https://github.com/hmouktadir/novaterm/actions/workflows/tests.yml/badge.svg)](https://github.com/hmouktadir/novaterm/actions/workflows/tests.yml)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-94a3b8)](LICENSE)

### [⬇️ Télécharger l'installateur Windows](https://github.com/hmouktadir/novaterm/releases/latest)

<img src="docs/screenshots/02-principal.png" alt="Fenêtre principale de NovaTerm : sessions groupées à gauche, onglets et terminal" width="900" />

</div>

---

## Sommaire
- [Pourquoi NovaTerm ?](#pourquoi-novaterm-)
- [Fonctionnalités](#fonctionnalités)
- [Installation](#installation)
- [Prise en main](#prise-en-main)
- [Raccourcis clavier](#raccourcis-clavier)
- [Sécurité](#sécurité)
- [Développement](#développement)
- [Licence](#licence)

## Pourquoi NovaTerm ?

| | PuTTY | NovaTerm |
|---|:---:|:---:|
| Onglets | ❌ | ✅ |
| Mots de passe chiffrés par un mot de passe maître | ❌ | ✅ |
| Verrouillage automatique | ❌ | ✅ |
| Navigateur de fichiers intégré (SFTP) | ❌ (WinSCP à part) | ✅ |
| Palette de commandes & commandes enregistrées | ❌ | ✅ |
| Mises à jour automatiques | ❌ | ✅ |
| Double authentification (2FA) | ✅ | ✅ |
| Sélection = copie, clic droit = collage | ✅ | ✅ |
| Thèmes modernes (clair / sombre) | ❌ | ✅ |
| Interface en français et en anglais | ❌ | ✅ |

## Fonctionnalités

### 🗂️ Sessions et onglets
Range tes serveurs par **groupes** et par **couleurs**, retrouve-les avec la recherche, connecte-toi en un **double-clic**.
Plusieurs connexions s'ouvrent dans des **onglets**, et un point vert indique les sessions connectées.
Pour un serveur ponctuel, tape simplement `utilisateur@hôte:port` dans la barre du haut.

<p align="center"><img src="docs/screenshots/06-session.png" alt="Formulaire de création d'une session" width="760" /></p>

Pour chaque session, tu choisis de **mémoriser le mot de passe** dans le coffre chiffré, ou de le saisir à chaque connexion.
Méthodes de connexion : **mot de passe**, **clé privée** (avec passphrase) ou **agent SSH** de Windows.

### ⌨️ Palette de commandes — `Ctrl+K`
Une seule touche pour tout faire : **changer de serveur**, lancer une **commande enregistrée**, changer de thème, verrouiller…
La recherche tolère les approximations (« bdd » trouve « Base de données »).

<p align="center">
  <img src="docs/screenshots/03-palette.png" alt="Palette de commandes : onglets ouverts et serveurs" width="440" />
  <img src="docs/screenshots/03b-palette-commandes.png" alt="Palette de commandes filtrée sur les commandes enregistrées" width="440" />
</p>

- **Commandes enregistrées** : `Entrée` insère la commande dans le terminal, `Ctrl+Entrée` l'exécute.
- **Champs à remplir** : `systemctl restart {{service}}` demande la valeur au moment de l'utiliser.
- **Filtres** : `@` serveurs · `!` commandes · `>` actions (ou la touche `Tab`).
- 12 commandes utiles fournies (disque, mémoire, services, journaux, Docker…), modifiables.

### 📁 Navigateur de fichiers SFTP — `Ctrl+Shift+E`
Un panneau s'ouvre à droite du terminal, **sur la même connexion** : aucun nouveau mot de passe.

<p align="center"><img src="docs/screenshots/04-sftp.png" alt="Panneau SFTP à droite du terminal avec liste de fichiers et transferts" width="900" /></p>

- **Glisser-déposer** depuis l'Explorateur Windows pour envoyer des fichiers **ou des dossiers entiers** (sous-dossiers compris).
- Double-clic pour **télécharger** un fichier ; clic droit → « Télécharger le dossier… » pour un dossier complet. Barres de progression.
- ✏️ **Édition directe** : clic droit → « Modifier » ouvre le fichier dans ton éditeur ; **chaque enregistrement est renvoyé automatiquement** sur le serveur.
  Les fichiers qui s'exécuteraient au lieu de s'ouvrir (`.js`, `.bat`, `.ps1`…) sont ouverts dans le Bloc-notes, par sécurité.
- Nouveau dossier, **renommer** (`F2`), **supprimer** (`Suppr`, avec confirmation), copier le chemin.
- « Ouvrir dans le terminal » : fait un `cd` vers le dossier affiché.

### 🔐 Coffre chiffré et verrouillage
Au premier lancement, tu choisis un **mot de passe maître**. Il protège tes sessions, mots de passe, empreintes de serveurs et commandes,
et il n'est **enregistré nulle part**.

<p align="center">
  <img src="docs/screenshots/01-coffre.png" alt="Création du mot de passe maître" width="440" />
  <img src="docs/screenshots/10-verrouille.png" alt="Écran de verrouillage" width="440" />
</p>

NovaTerm se **verrouille** avec le bouton 🔒 ou `Ctrl+Shift+L`, après une période d'inactivité, et quand Windows se verrouille (`Win+L`) ou se met en veille.
Une fois verrouillé, les secrets sont effacés de la mémoire et le clavier n'atteint plus les serveurs.

<p align="center"><img src="docs/screenshots/07-securite.png" alt="Réglages" width="760" /></p>

### 🛡️ Protection des connexions
- **Empreinte du serveur** vérifiée à chaque connexion. À la première connexion, NovaTerm te la montre ; si elle change, il **bloque** et t'avertit (possible attaque « man-in-the-middle »).
- **Double authentification** : les codes demandés par le serveur (OTP…) te sont réellement posés.
- **Collage sécurisé** : confirmation avant de coller plusieurs lignes, caractères de contrôle invisibles supprimés.
- **Génération de clés SSH** ed25519 protégées par passphrase, avec la commande pour les installer sur le serveur.

<p align="center"><img src="docs/screenshots/05-empreinte.png" alt="Demande de confirmation de l'empreinte d'un nouveau serveur" width="760" /></p>

### 🎨 Thèmes et langue
Quatre thèmes : **Midnight**, **Aurora**, **Ember** et **Paper** (clair).
Interface en **français** ou en **anglais** : automatique (langue de Windows) ou au choix dans **⚙ Réglages** — même depuis l'écran de verrouillage.

<p align="center">
  <img src="docs/screenshots/09-theme-aurora.png" alt="Thème Aurora" width="440" />
  <img src="docs/screenshots/08-theme-clair.png" alt="Thème clair Paper" width="440" />
</p>

## Installation

1. Télécharge **`NovaTerm-Setup-x.y.z.exe`** depuis la [page des versions](https://github.com/hmouktadir/novaterm/releases/latest).
2. Lance-le : NovaTerm s'installe **en un clic**, en quelques secondes, puis s'ouvre (aucun droit administrateur nécessaire).
   L'installateur n'est pas signé numériquement : si Windows SmartScreen s'affiche, clique sur **Informations complémentaires → Exécuter quand même**.
3. Au premier lancement, crée ton **mot de passe maître**.

> ⚠️ **Mot de passe maître oublié = sessions perdues.** Personne ne peut le récupérer, pas même NovaTerm.
> Le lien « Mot de passe oublié ? » permet seulement de tout effacer et de recommencer.

Pour vérifier que le fichier n'a pas été modifié, compare son empreinte avec celle indiquée dans la version :
```powershell
Get-FileHash .\NovaTerm-Setup-0.3.1.exe -Algorithm SHA256
```

### 🔄 Mises à jour automatiques
À partir de la version **0.2.0**, NovaTerm se met à jour tout seul :
1. Au démarrage, puis toutes les 4 heures, il vérifie s'il existe une nouvelle version sur GitHub.
2. Si oui, il la télécharge **en arrière-plan** (progression visible en bas à droite).
3. Le bouton **« Mise à jour prête — Redémarrer »** apparaît : un clic, et NovaTerm se ferme, s'installe et se rouvre.
   Sinon, la mise à jour s'installe simplement à la prochaine fermeture de NovaTerm.

Tes sessions et ton coffre sont conservés. Chaque fichier téléchargé est vérifié (empreinte SHA-512) avant d'être installé.
Tu peux aussi vérifier à la main : **⚙ Réglages → Rechercher des mises à jour**, ou `Ctrl+K` → « Rechercher des mises à jour ».

> La version **0.1.0** ne contient pas encore ce système : installe une fois la 0.2.0 à la main, les suivantes arriveront toutes seules.

## Prise en main

1. Clique sur **+** pour créer une session (ou tape `utilisateur@hôte` dans la barre du haut).
2. Double-clique sur la session pour t'y connecter. À la première connexion, vérifie puis accepte l'**empreinte** du serveur.
3. Ouvre la **palette** avec `Ctrl+K` pour passer d'un serveur à l'autre ou lancer une commande enregistrée.
4. Ouvre les **fichiers** du serveur avec `Ctrl+Shift+E`.

Comme dans PuTTY : **sélectionner du texte le copie**, **clic droit colle**. Après une déconnexion, appuie sur `Entrée` pour te reconnecter.

## Raccourcis clavier

| Raccourci | Action |
|---|---|
| `Ctrl+K` / `Ctrl+Shift+P` | Palette de commandes |
| `Ctrl+Shift+E` | Navigateur de fichiers SFTP |
| `Ctrl+Shift+N` | Nouvelle session |
| `Ctrl+Shift+L` | Verrouiller NovaTerm |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Onglet suivant / précédent |
| `Ctrl+Shift+W` · clic molette | Fermer l'onglet |
| `Ctrl+Shift+C` / `Ctrl+Shift+V` | Copier / coller |
| `Ctrl+=` · `Ctrl+-` · `Ctrl+0` | Agrandir · réduire · réinitialiser le texte |
| `Entrée` (session fermée) | Se reconnecter |

## Sécurité

| Protection | Détail |
|---|---|
| Coffre | Clé dérivée du mot de passe maître par **scrypt** (N = 2¹⁷), contenu chiffré et authentifié en **AES-256-GCM**, puis protégé par Windows (**DPAPI**) |
| Contenu du coffre | Sessions, mots de passe, passphrases, empreintes des serveurs, commandes enregistrées |
| Force brute | Délai croissant après chaque mauvais mot de passe maître |
| Empreintes | Stockées **dans** le coffre : un programme malveillant ne peut pas les modifier pour faire accepter un faux serveur |
| Electron | Isolation du contexte, bac à sable, navigation et nouvelles fenêtres bloquées, permissions web refusées, politique de sécurité du contenu (CSP) stricte |
| Messages internes | Seule l'interface de NovaTerm peut piloter le moteur SSH ; toutes les données reçues sont validées |
| Mises à jour | Téléchargées depuis GitHub Releases en HTTPS, empreinte SHA-512 vérifiée avant l'installation |
| Journal | `%APPDATA%\novaterm\novaterm.log` : événements techniques uniquement, **jamais** de mot de passe |

Pour protéger aussi tes **serveurs** (clés uniquement, 2FA, `root` interdit, pare-feu, fail2ban…), consulte le guide
**[Sécuriser ses serveurs SSH](docs/securiser-serveurs.md)**.

**Données locales :** `%APPDATA%\novaterm\novaterm.vault` (coffre chiffré) et `settings.json` (réglages, non sensibles).

## Développement

Prérequis : [Node.js](https://nodejs.org/) 20 ou plus récent.

```bash
git clone https://github.com/hmouktadir/novaterm.git
cd novaterm
npm install
npm start               # lancer l'application
npm test                # tous les tests (≈ 20 s)
npm run dist            # générer l'installateur Windows dans dist/
npm run screenshots     # régénérer les captures (NOVATERM_LANG=en pour l'anglais)
```

### Publier une nouvelle version
1. Augmente `"version"` dans `package.json` (ex. `0.2.0` → `0.2.1`), puis fais un commit et un `git push`.
2. Lance :
   ```bash
   npm run release
   ```
   Le script vérifie que tout est enregistré et que la version est nouvelle, lance les tests, fabrique l'installateur
   et le publie sur GitHub Releases avec `latest.yml`. Les NovaTerm installés le récupèrent automatiquement.

Prérequis : l'outil [GitHub CLI](https://cli.github.com/) connecté (`gh auth login`). Le jeton n'est jamais affiché ni enregistré dans le projet.

### Tests
| Commande | Contenu |
|---|---|
| `npm run test:unit` | Chiffrement du coffre et validation des données (< 1 s) |
| `npm run test:e2e` | L'**application réelle**, pilotée automatiquement, avec un **faux serveur SSH/SFTP** local |

Les tests tournent aussi sur **GitHub Actions** à chaque push (Windows), voir le badge en haut.
Les tests de bout en bout couvrent le coffre (création, import, verrouillage, mauvais mot de passe, changement, réinitialisation),
les connexions SSH (empreinte nouvelle / mémorisée / modifiée, mot de passe, clé + passphrase, 2FA), le SFTP (navigation, envoi et
téléchargement de fichiers et de dossiers, édition directe, suppression), le collage sécurisé, les commandes enregistrées,
la palette et les deux langues.
Ils utilisent un profil temporaire : ton coffre et ton dossier `.ssh` ne sont jamais touchés.

### Structure du projet
```
src/
├── main.js              Moteur : SSH (ssh2), SFTP, coffre chiffré, mises à jour, messages internes
├── preload.js           Pont sécurisé entre le moteur et l'interface
├── lib/
│   ├── vault-crypto.js  Chiffrement du coffre (scrypt, AES-256-GCM)
│   └── validate.js      Validation des données reçues
├── renderer/            Interface (xterm.js)
│   ├── renderer.js      Sessions, onglets, coffre, réglages
│   ├── i18n.js          Traduction anglaise de l'interface
│   ├── palette.js       Palette Ctrl+K et commandes enregistrées
│   ├── sftp.js          Navigateur de fichiers
│   └── update.js        Mises à jour automatiques (affichage)
└── assets/              Logo et icône
test/
├── unit/                Tests unitaires (Node)
└── e2e/                 Tests de bout en bout + faux serveur SSH/SFTP
docs/                    Guide de sécurité des serveurs, captures d'écran
```

## Licence

[MIT](LICENSE) © 2026 Houssam MOUKTADIR
