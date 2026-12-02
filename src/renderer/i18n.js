// NovaTerm — traduction de l'interface (français → anglais)
//
// Le code de l'interface est écrit en français. Ce module traduit à l'affichage :
//  - un dictionnaire de phrases exactes (EN) et des modèles pour les phrases avec des valeurs (PATTERNS) ;
//  - un observateur traduit automatiquement tout texte, info-bulle et champ affiché ;
//  - le terminal, les noms de serveurs, de fichiers et les chemins ne sont JAMAIS traduits (SKIP).
// Repasser en français restaure le texte d'origine.

const I18N = { lang: 'fr' };

const EN = {
  // ---------- Général ----------
  'Annuler': 'Cancel', 'Valider': 'OK', 'Fermer': 'Close', 'Enregistrer': 'Save', 'Créer': 'Create', 'Supprimer': 'Delete',
  'Modifier': 'Edit', 'Réessayer': 'Retry', 'Envoyer': 'Send', 'Coller': 'Paste', 'Insérer': 'Insert', 'Exécuter': 'Run',
  'Renommer': 'Rename', 'Parcourir': 'Browse', 'Générer': 'Generate', 'Se connecter': 'Connect', 'Chargement…': 'Loading…',
  'Rien à afficher': 'Nothing to show', 'Réglages': 'Settings', 'Sécurité': 'Security', 'Sécurité et réglages': 'Security & settings',
  'Thème': 'Theme', 'Tout': 'All', 'Ctrl': 'Ctrl', 'Shift': 'Shift', 'Maj': 'Shift', 'Entrée': 'Enter', 'Échap': 'Esc', 'Suppr': 'Del',
  'Clic droit': 'Right-click', 'Général': 'General', 'Refusé': 'Denied', 'Données invalides': 'Invalid data', 'Requête invalide': 'Invalid request',
  'NovaTerm — erreur inattendue': 'NovaTerm — unexpected error',

  // ---------- Barre du haut / accueil / barre d'état ----------
  'Connexion rapide : utilisateur@hôte:port': 'Quick connect: user@host:port',
  'Palette de commandes (Ctrl+K)': 'Command palette (Ctrl+K)', 'Palette de commandes': 'Command palette',
  'Verrouiller (Ctrl+Shift+L)': 'Lock (Ctrl+Shift+L)', 'Verrouiller': 'Lock', 'Réglages ': 'Settings',
  'Rechercher…': 'Search…', 'Nouvelle session': 'New session', 'Double-clic pour se connecter': 'Double-click to connect',
  'Bienvenue sur NovaTerm': 'Welcome to NovaTerm', 'Choisis une session à gauche, ou tape': 'Pick a session on the left, or type',
  'dans la barre du haut.': 'in the top bar.', 'Palette : serveurs, commandes, actions': 'Palette: servers, commands, actions',
  'Fichiers du serveur (SFTP)': 'Server files (SFTP)', 'Copier / coller': 'Copy / paste', 'Coller (comme PuTTY)': 'Paste (like PuTTY)',
  "Fermer l'onglet": 'Close tab', 'Onglet suivant': 'Next tab', 'Taille du texte': 'Text size',
  'Aucune connexion': 'No connection', 'Connecté': 'Connected', 'Connectée': 'Connected', 'Déconnecté': 'Disconnected', 'Connexion…': 'Connecting…',
  'Fichiers': 'Files', 'Navigateur de fichiers SFTP (Ctrl+Shift+E)': 'SFTP file browser (Ctrl+Shift+E)',
  'Aucune session': 'No sessions', "Enregistre tes serveurs pour t'y connecter en un double-clic.": 'Save your servers to connect with a double-click.',
  '+ Créer une session': '+ Create a session', 'ou tape utilisateur@hôte dans la barre du haut': 'or type user@host in the top bar',
  'Session enregistrée': 'Session saved', 'Session supprimée': 'Session deleted', 'Session introuvable': 'Session not found', 'Session introuvable.': 'Session not found.',
  'Format attendu : utilisateur@hôte[:port]': 'Expected format: user@host[:port]',

  // ---------- Formulaire de session ----------
  'Modifier la session': 'Edit session', 'Nom': 'Name', 'Groupe': 'Group', 'Hôte': 'Host', 'Port': 'Port', 'Utilisateur': 'User',
  'Authentification': 'Authentication', 'Mot de passe': 'Password', 'Clé privée': 'Private key', 'Agent SSH': 'SSH agent',
  'Fichier de clé (OpenSSH / PEM)': 'Key file (OpenSSH / PEM)', 'Passphrase': 'Passphrase', 'Couleur': 'Color',
  'Enregistrer & connecter': 'Save & connect', 'Serveur web prod': 'Production web server', '192.168.1.10 ou srv.exemple.ma': '192.168.1.10 or srv.example.com',
  'Créer une nouvelle clé ed25519 protégée': 'Create a new protected ed25519 key',
  'Mémoriser le mot de passe dans le coffre': 'Remember the password in the vault', 'Mémoriser la passphrase dans le coffre': 'Remember the passphrase in the vault',
  'Sinon, il te sera demandé à chaque connexion.': 'Otherwise, you will be asked at each connection.',
  'Chiffré dans le coffre : plus besoin de le retaper.': 'Encrypted in the vault: no need to type it again.',
  'Il te sera demandé à chaque connexion (le plus sûr).': 'You will be asked at each connection (safest).',
  'Non mémorisé — demandé à chaque connexion': 'Not saved — asked at each connection', 'Non mémorisée — demandée à chaque connexion': 'Not saved — asked at each connection',
  'Saisis le mot de passe à mémoriser': 'Enter the password to remember', 'Passphrase de la clé (si elle en a une)': 'Key passphrase (if any)',
  '•••••••• (inchangé)': '•••••••• (unchanged)', '•••••••• (inchangée)': '•••••••• (unchanged)', 'Optionnelle': 'Optional',
  'Laisser vide pour le demander à chaque fois': 'Leave empty to be asked every time',
  'Plus sûr : utilise une': 'Safer: use an', 'clé SSH': 'SSH key', "protégée par passphrase plutôt qu'un mot de passe.": 'protected by a passphrase rather than a password.',
  'Choisis un fichier de clé': 'Choose a key file', 'Supprimer la session ?': 'Delete session?',
  'Hôte invalide': 'Invalid host', "Nom d'utilisateur invalide": 'Invalid username', 'Port invalide (1 à 65535)': 'Invalid port (1 to 65535)', 'Port invalide': 'Invalid port',
  'Se connecter ': 'Connect', 'Dupliquer': 'Duplicate', '(copie)': '(copy)',

  // ---------- Mot de passe / 2FA / collage ----------
  'Coller plusieurs lignes ?': 'Paste multiple lines?', 'Passphrase de la clé': 'Key passphrase', 'Déverrouiller la clé': 'Unlock key',
  'Remplis les champs de la commande :': 'Fill in the command fields:',

  // ---------- Empreinte du serveur ----------
  "NovaTerm ne connaît pas encore ce serveur. Si possible, compare cette empreinte avec celle fournie par l'administrateur du serveur.":
    "NovaTerm doesn't know this server yet. If possible, compare this fingerprint with the one provided by the server administrator.",
  'Une seule fois': 'Just once', 'Faire confiance et mémoriser': 'Trust and remember', 'Remplacer la clé': 'Replace the key', 'Annuler (recommandé)': 'Cancel (recommended)',
  "Cela peut signifier qu'une personne intercepte ta connexion (attaque « man-in-the-middle »), ou simplement que le serveur a été réinstallé. Ne continue que si tu es SÛR que le changement est légitime.":
    'This may mean someone is intercepting your connection (a "man-in-the-middle" attack), or simply that the server was reinstalled. Only continue if you are SURE the change is legitimate.',
  'Connexion annulée : hôte non approuvé.': 'Connection cancelled: host not trusted.', 'Connexion refusée.': 'Connection refused.',
  'Identifiants refusés.': 'Credentials rejected.', 'Passphrase incorrecte.': 'Wrong passphrase.',
  '[Appuie sur Entrée pour réessayer]': '[Press Enter to retry]', '[Session fermée — appuie sur Entrée pour reconnecter]': '[Session closed — press Enter to reconnect]',
  'La clé privée est protégée.': 'The private key is protected.',

  // ---------- Coffre / verrouillage ----------
  'NovaTerm est verrouillé': 'NovaTerm is locked', 'Crée ton mot de passe maître': 'Create your master password',
  "Il chiffre tes sessions, mots de passe et empreintes de serveurs. Il n'est enregistré nulle part : ne l'oublie pas.":
    "It encrypts your sessions, passwords and server fingerprints. It is stored nowhere: don't forget it.",
  'Entre ton mot de passe maître pour continuer.': 'Enter your master password to continue.',
  'Mot de passe maître': 'Master password', 'Confirmer le mot de passe maître': 'Confirm master password',
  "J'ai compris : si j'oublie ce mot de passe, mes sessions enregistrées seront perdues.": 'I understand: if I forget this password, my saved sessions will be lost.',
  'Déverrouiller': 'Unlock', 'Créer le coffre': 'Create vault', 'Mot de passe oublié ?': 'Forgot password?',
  'Afficher le mot de passe': 'Show password', 'Masquer le mot de passe': 'Hide password', '⇪ Verr. Maj est activé': '⇪ Caps Lock is on',
  'Au moins 10 caractères.': 'At least 10 characters.', 'Trop faible : mélange majuscules, minuscules, chiffres et symboles.': 'Too weak: mix upper and lower case, digits and symbols.',
  'Les deux mots de passe ne correspondent pas.': "The two passwords don't match.", 'Coche la case pour confirmer.': 'Tick the box to confirm.',
  'Création du coffre…': 'Creating vault…', 'Vérification…': 'Checking…', 'Mot de passe incorrect.': 'Wrong password.', 'Coffre créé': 'Vault created',
  'Réinitialiser NovaTerm ?': 'Reset NovaTerm?', 'Tout effacer': 'Erase everything', "Confirmation incorrecte : rien n'a été effacé": 'Wrong confirmation: nothing was erased',
  'NovaTerm a été réinitialisé': 'NovaTerm has been reset', 'Confirmation invalide': 'Invalid confirmation',
  'Le mot de passe maître doit faire au moins 10 caractères.': 'The master password must be at least 10 characters.', 'Mot de passe trop long.': 'Password too long.',
  'Un coffre existe déjà.': 'A vault already exists.', 'Coffre introuvable ou endommagé.': 'Vault missing or damaged.', 'Format de coffre inconnu': 'Unknown vault format',
  'Ce coffre a été créé sur un autre compte Windows : il ne peut pas être ouvert ici.': 'This vault was created on another Windows account: it cannot be opened here.',
  'Mot de passe maître actuel incorrect.': 'Current master password is wrong.', 'Mot de passe maître changé': 'Master password changed',
  'Tes connexions ouvertes restent actives en arrière-plan.': 'Your open connections stay active in the background.',
  '⚠ Le chiffrement Windows est indisponible : seul le mot de passe maître protégera tes données. Il n\'est enregistré nulle part : ne l\'oublie pas.':
    "⚠ Windows encryption is unavailable: only the master password will protect your data. It is stored nowhere: don't forget it.",
  'manuel': 'manual', 'inactivité': 'inactivity', 'session Windows verrouillée': 'Windows session locked', 'mise en veille': 'sleep', 'fermeture': 'closing', 'mise à jour': 'update',

  // ---------- Réglages ----------
  'Verrouillage automatique': 'Auto-lock', "Après une période d'inactivité sur l'ordinateur": 'After a period of inactivity on the computer',
  '5 minutes': '5 minutes', '15 minutes': '15 minutes', '30 minutes': '30 minutes', '1 heure': '1 hour', 'Jamais (déconseillé)': 'Never (not recommended)',
  'Verrouiller avec Windows': 'Lock with Windows', 'Quand tu fais Win+L ou que le PC se met en veille': 'When you press Win+L or the PC goes to sleep',
  'Mémoriser les mots de passe par défaut': 'Remember passwords by default',
  'Choix proposé pour chaque nouvelle session (modifiable dans la session). Le plus sûr : clé SSH + passphrase non mémorisée.':
    'Default for new sessions (can be changed per session). Safest: SSH key + passphrase not saved.',
  'Changer le mot de passe maître': 'Change master password', 'Générer une clé SSH': 'Generate an SSH key',
  'Pour protéger aussi les serveurs (2FA, root interdit, IP autorisées…), consulte le guide': 'To protect your servers too (2FA, no root login, allowed IPs…), see the guide',
  'Langue': 'Language', 'Langue de l\'interface': 'Interface language', 'Automatique (langue de Windows)': 'Automatic (Windows language)',
  'Verrouillage automatique désactivé': 'Auto-lock disabled', 'Verrouillage avec Windows activé': 'Lock with Windows enabled', 'Verrouillage avec Windows désactivé': 'Lock with Windows disabled',
  'Nouvelles sessions : mot de passe mémorisé par défaut': 'New sessions: password remembered by default',
  'Nouvelles sessions : mot de passe demandé à chaque connexion par défaut': 'New sessions: password asked at each connection by default',
  'Délai invalide': 'Invalid delay', 'Mot de passe actuel': 'Current password', 'Nouveau mot de passe (10 caractères min.)': 'New password (10 characters min.)',
  'Confirmer le nouveau': 'Confirm new password', 'Les nouveaux mots de passe ne correspondent pas': "The new passwords don't match", 'Nouveau mot de passe trop faible': 'New password too weak',
  'Changer': 'Change',

  // ---------- Clés SSH ----------
  'Crée une clé ed25519 dans ton dossier .ssh, protégée par une passphrase. Sans la passphrase, un voleur ne peut pas utiliser la clé.':
    'Creates an ed25519 key in your .ssh folder, protected by a passphrase. Without the passphrase, a thief cannot use the key.',
  'Nom de la clé': 'Key name', 'Passphrase (8 caractères min.)': 'Passphrase (8 characters min.)', 'Confirmer la passphrase': 'Confirm passphrase',
  'Les passphrases ne correspondent pas': "The passphrases don't match", 'Clé créée ✔': 'Key created ✔', 'Copier la commande': 'Copy command', 'Commande copiée': 'Command copied',
  'La passphrase doit faire au moins 8 caractères.': 'The passphrase must be at least 8 characters.', 'Nom invalide (lettres, chiffres, - et _ uniquement)': 'Invalid name (letters, digits, - and _ only)',
  'Choisir une clé privée': 'Choose a private key', 'Clés': 'Keys',

  // ---------- Palette ----------
  'Rechercher un serveur, une commande, une action…': 'Search a server, a command, an action…', 'Serveurs': 'Servers', 'Commandes': 'Commands', 'Actions': 'Actions',
  'Onglets ouverts': 'Open tabs', 'Commandes enregistrées': 'Saved commands', 'actif': 'active', 'ouvert': 'open', '✓ actuel': '✓ current',
  'naviguer': 'navigate', 'insérer': 'insert', 'copier': 'copy', 'exécuter': 'run', 'modifier': 'edit', 'supprimer': 'delete', 'ouvrir': 'open', 'fermer': 'close',
  "aller à l'onglet": 'go to tab', 'se connecter': 'connect', 'nouvel onglet': 'new tab',
  'Connexion rapide…': 'Quick connect…', 'Enregistrer une nouvelle commande': 'Save a new command', 'Enregistrer la sélection comme commande': 'Save selection as a command',
  "Effacer l'écran du terminal": 'Clear terminal screen', 'Verrouiller NovaTerm': 'Lock NovaTerm', 'Agrandir le texte': 'Larger text', 'Réduire le texte': 'Smaller text',
  'Taille du texte par défaut': 'Default text size', 'Fermer le navigateur de fichiers': 'Close file browser', 'Rechercher des mises à jour': 'Check for updates',
  'Enregistrer une commande': 'Save a command', 'Modifier la commande': 'Edit command', 'Commande modifiée': 'Command edited', 'Commande supprimée': 'Command deleted',
  "Commande enregistrée — Ctrl+K pour l'utiliser": 'Command saved — Ctrl+K to use it', 'Supprimer la commande ?': 'Delete command?',
  "Astuce : écris {{nom}} pour un champ à remplir au moment de l'utiliser, ex. systemctl restart {{service}}":
    'Tip: write {{name}} for a field to fill in when you use it, e.g. systemctl restart {{service}}',
  'Commande': 'Command', 'Donne un nom à la commande': 'Give the command a name', 'La commande est vide': 'The command is empty',
  'Aucun terminal connecté : commande copiée dans le presse-papier': 'No connected terminal: command copied to the clipboard',
  'Paper (clair)': 'Paper (light)',
  // Commandes fournies par défaut
  'Espace disque': 'Disk usage', 'Mémoire': 'Memory', 'Processus les plus gourmands': 'Top processes', 'Ports en écoute': 'Listening ports',
  'Taille des dossiers': 'Folder sizes', 'Infos système': 'System info', "Statut d'un service": 'Service status', 'Redémarrer un service': 'Restart a service',
  "Journaux d'un service": 'Service logs', 'Suivre un fichier de log': 'Follow a log file', 'Mises à jour (Debian/Ubuntu)': 'Updates (Debian/Ubuntu)', 'Conteneurs Docker': 'Docker containers',

  // ---------- SFTP ----------
  'Glisser pour redimensionner': 'Drag to resize', 'Fermer (Ctrl+Shift+E)': 'Close (Ctrl+Shift+E)', 'Dossier parent (Retour arrière)': 'Parent folder (Backspace)',
  'Dossier personnel': 'Home folder', 'Actualiser (F5)': 'Refresh (F5)', 'Nouveau dossier': 'New folder', 'Envoyer des fichiers': 'Upload files',
  'Afficher les fichiers cachés': 'Show hidden files', 'Filtrer ce dossier…': 'Filter this folder…', 'Taille': 'Size', 'Modifié': 'Modified',
  'Déposer pour envoyer': 'Drop to upload', 'Dossier vide — glisse des fichiers ici pour les envoyer': 'Empty folder — drop files here to upload them',
  "Connexion fermée — reconnecte l'onglet pour voir les fichiers.": 'Connection closed — reconnect the tab to see the files.',
  "Connecte-toi d'abord au serveur": 'Connect to the server first',
  'Ouvrir': 'Open', 'Télécharger…': 'Download…', 'Télécharger le dossier…': 'Download folder…', 'Ouvrir dans le terminal': 'Open in terminal',
  'Modifier (édition directe)': 'Edit (live editing)', 'Renommer… (F2)': 'Rename… (F2)', 'Copier le chemin': 'Copy path', 'Supprimer… (Suppr)': 'Delete… (Del)',
  'Nouveau dossier…': 'New folder…', 'Envoyer des fichiers…': 'Upload files…', 'Envoyer un dossier…': 'Upload a folder…', 'Envoyer un dossier': 'Upload a folder',
  'Ouvrir ce dossier dans le terminal': 'Open this folder in the terminal', 'Chemin copié': 'Path copied', 'Nom du dossier': 'Folder name', 'Nouveau nom': 'New name',
  'Supprimer le dossier ?': 'Delete folder?', 'Supprimer le fichier ?': 'Delete file?', "Cette action est définitive : il n'y a pas de corbeille sur le serveur.": 'This cannot be undone: there is no recycle bin on the server.',
  "Le dossier n'est pas vide": 'The folder is not empty', 'Supprimer le dossier ET TOUT SON CONTENU (sous-dossiers compris) ?': 'Delete the folder AND ALL ITS CONTENT (including subfolders)?',
  'Tout supprimer': 'Delete everything', 'Remplacer des fichiers ?': 'Replace files?', 'Remplacer': 'Replace',
  'Envoyé': 'Uploaded', 'Téléchargé': 'Downloaded', 'Enregistré sur le serveur': 'Saved to the server',
  'Fichier ou dossier introuvable': 'File or folder not found', 'Permission refusée': 'Permission denied',
  'Opération refusée par le serveur (dossier non vide ?)': 'Operation refused by the server (folder not empty?)', 'Opération non prise en charge par le serveur': 'Operation not supported by the server',
  "La connexion SSH n'est pas prête": 'The SSH connection is not ready', 'Chemin invalide': 'Invalid path', 'Nom invalide': 'Invalid name',
  'Suppression refusée pour ce chemin': 'Deletion refused for this path', 'Trop de fichiers à supprimer (plus de 20 000)': 'Too many files to delete (more than 20,000)',
  'Liste de fichiers invalide': 'Invalid file list', 'Chemin distant invalide': 'Invalid remote path', 'Impossible de trouver un nom libre': 'Could not find a free name',
  'Impossible de modifier un dossier': 'Cannot edit a folder', "Fichier trop gros pour l'édition directe (20 Mo maximum)": 'File too large for live editing (20 MB maximum)',

  // ---------- Mises à jour ----------
  'Les mises à jour automatiques fonctionnent uniquement dans la version installée.': 'Automatic updates only work in the installed version.',
  "Recherche d'une nouvelle version…": 'Looking for a new version…', 'NovaTerm est à jour.': 'NovaTerm is up to date.', 'NovaTerm est à jour': 'NovaTerm is up to date',
  'Vérification automatique au démarrage, puis toutes les 4 heures.': 'Checked automatically at startup, then every 4 hours.',
  'NovaTerm va se fermer, installer la mise à jour puis se rouvrir tout seul. Tes sessions et ton coffre sont conservés.':
    'NovaTerm will close, install the update and reopen on its own. Your sessions and vault are kept.',
  'Redémarrer et mettre à jour': 'Restart and update', 'Mises à jour disponibles uniquement dans la version installée': 'Updates are only available in the installed version',
  'erreur inconnue': 'unknown error',
};

// Phrases contenant des valeurs. Les valeurs « utilisateur » (noms, chemins…) ne sont pas traduites.
const q = (s) => `“${s}”`;
const PATTERNS = [
  [/^(\d+) sessions?$/, (m) => `${m[1]} session${m[1] === '1' ? '' : 's'}`],
  [/^Aucun résultat pour « (.*) »$/s, (m) => `No results for ${q(m[1])}`],
  [/^Aucun fichier ne correspond à « (.*) »$/s, (m) => `No file matches ${q(m[1])}`],
  [/^(\d+) dossiers?, (\d+) fichiers?$/, (m) => `${m[1]} folder${m[1] === '1' ? '' : 's'}, ${m[2]} file${m[2] === '1' ? '' : 's'}`],
  [/^(\d+) fichiers$/, (m) => `${m[1]} files`],
  [/^chargement…$/, () => 'loading…'],
  [/^(\d+) élément\(s\) supprimé\(s\)$/, (m) => `${m[1]} item(s) deleted`],
  [/^(\d+) fichier\(s\) existent déjà dans (.+) :$/s, (m) => `${m[1]} file(s) already exist in ${m[2]}:`],
  [/^Mise à jour (.+) prête — Redémarrer$/, (m) => `Update ${m[1]} ready — Restart`],
  [/^Mise à jour (.+) téléchargée — clique en bas à droite pour l'installer$/, (m) => `Update ${m[1]} downloaded — click bottom right to install it`],
  [/^Mise à jour ?(.*)$/, (m) => `Update ${m[1]}`.trim()],
  [/^Installer NovaTerm (.+) \?$/, (m) => `Install NovaTerm ${m[1]}?`],
  [/^Installer la mise à jour (.+)$/, (m) => `Install update ${m[1]}`],
  [/^La version (.+) est prête : redémarre NovaTerm pour l'installer\.$/, (m) => `Version ${m[1]} is ready: restart NovaTerm to install it.`],
  [/^Téléchargement de la version (.+) en arrière-plan… (\d+) %$/, (m) => `Downloading version ${m[1]} in the background… ${m[2]}%`],
  [/^Vérification impossible pour le moment \((.*)\)\.$/s, (m) => `Cannot check right now (${tr(m[1])}).`],
  [/^(\d+) connexions? ouvertes? (?:sera|seront) fermées?\.$/, (m) => `${m[1]} open connection${m[1] === '1' ? '' : 's'} will be closed.`],
  [/^Reconnecter « (.+) »$/, (m) => `Reconnect ${q(m[1])}`],
  [/^Thème : (.+)$/, (m) => `Theme: ${tr(m[1])}`],
  [/^Taille du texte : (\d+)px$/, (m) => `Text size: ${m[1]}px`],
  [/^Verrouillage après (\d+) min d'inactivité$/, (m) => `Lock after ${m[1]} min of inactivity`],
  [/^Verrouillé \((.+?)\)\.(.*)$/s, (m) => `Locked (${tr(m[1])}).${m[2] ? ' ' + tr(m[2].trim()) : ''}`],
  [/^Coffre créé — (\d+) session\(s\) importée\(s\) et chiffrée\(s\)$/, (m) => `Vault created — ${m[1]} session(s) imported and encrypted`],
  [/^« (.+) » \((.+)\) sera supprimée définitivement, avec ses secrets mémorisés\.$/s, (m) => `${q(m[1])} (${m[2]}) will be permanently deleted, along with its saved secrets.`],
  [/^« (.+) » existe déjà$/, (m) => `${q(m[1])} already exists`],
  [/^« (.+) » est déjà ouvert dans l'éditeur$/, (m) => `${q(m[1])} is already open in the editor`],
  [/^« (.+) » ouvert dans (le Bloc-notes|ton éditeur) — chaque enregistrement est renvoyé sur le serveur$/, (m) => `${q(m[1])} opened in ${m[2] === 'le Bloc-notes' ? 'Notepad' : 'your editor'} — every save is sent back to the server`],
  [/^« (.+) »$/s, (m) => q(m[1])],
  [/^(Enregistré sur le serveur|Envoyé|Téléchargé) : (.+)$/, (m) => `${EN[m[1]]}: ${m[2]}`],
  [/^Échec : (.+?) — (.+)$/, (m) => `Failed: ${m[1]} — ${tr(m[2])}`],
  [/^Ignoré \(élément illisible\) : (.+)$/, (m) => `Skipped (unreadable item): ${m[1]}`],
  [/^Dans (.+)$/s, (m) => `In ${m[1]}`],
  [/^Première connexion à (.+)$/, (m) => `First connection to ${m[1]}`],
  [/^⚠ L'identité de (.+) a changé$/, (m) => `⚠ The identity of ${m[1]} has changed`],
  [/^Le serveur (.+) demande des informations supplémentaires\.$/, (m) => `Server ${m[1]} is asking for more information.`],
  [/^Tu vas coller (\d+) ligne\(s\) dans (.+)\. Chaque ligne peut être exécutée comme une commande\.$/s, (m) => `You are about to paste ${m[1]} line(s) into ${m[2]}. Each line may run as a command.`],
  [/^… \(\+(\d+) lignes\)$/, (m) => `… (+${m[1]} lines)`],
  [/^Fichier : (.+)$/, (m) => `File: ${m[1]}`],
  [/^La clé publique est copiée dans le presse-papier\. Pour l'installer sur un serveur Linux, connecte-toi une dernière fois avec le mot de passe et exécute :$/,
    () => 'The public key is copied to the clipboard. To install it on a Linux server, log in one last time with the password and run:'],
  [/^Hôte mémorisé — (.+)$/, (m) => `Host remembered — ${m[1]}`],
  [/^Nouvelle empreinte enregistrée — (.+)$/, (m) => `New fingerprint saved — ${m[1]}`],
  [/^ATTENTION : l'empreinte de (.+) a changé !$/, (m) => `WARNING: the fingerprint of ${m[1]} has changed!`],
  [/^attendue : (.+)$/, (m) => `expected: ${m[1]}`], [/^reçue {4}: (.+)$/, (m) => `received: ${m[1]}`],
  [/^Type de clé : (.+)$/, (m) => `Key type   : ${m[1]}`], [/^Empreinte {3}: (.+)$/, (m) => `Fingerprint: ${m[1]}`],
  [/^Attendue : (.+)$/, (m) => `Expected: ${m[1]}`], [/^Reçue {4}: (.+)$/, (m) => `Received: ${m[1]}`],
  [/^→ Connexion à (.+)…$/, (m) => `→ Connecting to ${m[1]}…`],
  [/^Clé illisible : (.+)$/, (m) => `Unreadable key: ${m[1]}`],
  [/^Impossible de lire la clé : (.+)$/, (m) => `Cannot read key: ${m[1]}`],
  [/^SFTP indisponible sur ce serveur : (.+)$/, (m) => `SFTP unavailable on this server: ${m[1]}`],
  [/^Le fichier (.+) existe déjà\.$/, (m) => `File ${m[1]} already exists.`],
  [/^La version (v?[\d.]+) existe déjà/, (m) => `Version ${m[1]} already exists`],
  [/^Dossier trop volumineux \(plus de (\d+) fichiers\)$/, (m) => `Folder too large (more than ${m[1]} files)`],
  [/^version (.+)$/, (m) => `version ${m[1]}`],
  [/^(\d+) %$/, (m) => `${m[1]}%`],
];

// Unités de taille (Ko → KB…) et pourcentages
const UNITS = { o: 'B', Ko: 'KB', Mo: 'MB', Go: 'GB', To: 'TB' };
const units = (s) => s.replace(/(\d(?:\.\d+)?) (o|Ko|Mo|Go|To)(?![\wà-ÿ])/g, (_m, n, u) => `${n} ${UNITS[u]}`).replace(/(\d) %/g, '$1%');

function trOne(s) {
  if (Object.prototype.hasOwnProperty.call(EN, s)) return EN[s];
  for (const [re, fn] of PATTERNS) { const m = s.match(re); if (m) return fn(m); }
  return null;
}
// Traduit un texte (renvoie le texte d'origine si aucune traduction n'existe)
function tr(s) {
  if (I18N.lang === 'fr' || typeof s !== 'string' || !s.trim()) return s;
  const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
  const core = s.slice(lead.length, s.length - trail.length);
  let r = trOne(core) ?? trOne(core.replace(/\s+/g, ' '));
  // Texte sur plusieurs lignes, ou composé de morceaux séparés par « · » / « — » : on traduit chaque morceau
  for (const sep of ['\r\n', '\n', ' · ', ' — ']) {
    if (r != null || !core.includes(sep)) continue;
    const parts = core.split(sep), t = parts.map((p) => (p.trim() ? (trOne(p.trim()) != null ? p.replace(p.trim(), trOne(p.trim())) : units(p)) : p));
    if (t.some((x, i) => x !== parts[i])) r = t.join(sep);
  }
  return lead + (r ?? units(core)) + trail;
}

// ---------- Traduction automatique de l'affichage ----------
// Jamais traduits : terminal, noms de sessions, de fichiers, chemins, champs de saisie
const SKIP = '.term-host, .xterm, [data-noi18n], .session .meta, .sftp-name, .sftp-crumbs, .sftp-host, .tr-name, .tab-title, .pal-sub, #pw-target, script, style, textarea';
const ATTRS = ['title', 'placeholder', 'aria-label'];

function trText(n) {
  if (n.__out !== n.nodeValue) n.__fr = n.nodeValue; // texte modifié par le code depuis la dernière traduction
  const out = I18N.lang === 'fr' ? n.__fr : tr(n.__fr);
  n.__out = out;
  if (out !== n.nodeValue) n.nodeValue = out;
}
function trAttr(el, a) {
  const cur = el.getAttribute(a);
  if (cur == null) return;
  el.__fra ||= {}; el.__outa ||= {};
  if (el.__outa[a] !== cur) el.__fra[a] = cur;
  const out = I18N.lang === 'fr' ? el.__fra[a] : tr(el.__fra[a]);
  el.__outa[a] = out;
  if (out !== cur) el.setAttribute(a, out);
}
function trTree(n) {
  if (n.nodeType === 3) { if (n.parentElement && !n.parentElement.closest(SKIP)) trText(n); return; }
  if (n.nodeType !== 1 || n.closest(SKIP)) return;
  for (const a of ATTRS) if (n.hasAttribute(a)) trAttr(n, a);
  for (const c of n.childNodes) trTree(c);
}
const observer = new MutationObserver((muts) => {
  for (const m of muts) {
    const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
    if (!t || t.closest('.term-host')) continue; // le terminal change très souvent : on l'ignore tout de suite
    if (m.type === 'childList') m.addedNodes.forEach(trTree);
    else if (m.type === 'characterData') { if (!t.closest(SKIP)) trText(m.target); }
    else if (m.type === 'attributes' && !t.closest(SKIP)) trAttr(m.target, m.attributeName);
  }
});
observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });

// Change la langue de toute l'interface ('fr' ou 'en')
function setLang(lang) {
  I18N.lang = lang === 'en' ? 'en' : 'fr';
  document.documentElement.lang = I18N.lang;
  trTree(document.body);
  if (typeof onLangChange === 'function') onLangChange();
}
const dateLocale = () => (I18N.lang === 'en' ? 'en-GB' : 'fr-FR');
