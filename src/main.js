// NovaTerm — processus principal (Electron)
const { app, BrowserWindow, ipcMain, dialog, safeStorage, clipboard, Menu, session, powerMonitor, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { Client, utils: sshUtils } = require('ssh2');
const { deriveKey, newKdf, seal, unseal, checkMaster, fingerprint, keyType } = require('./lib/vault-crypto');
const { isStr, cleanText, validHost, validUser, validPort, clampInt, AUTHS } = require('./lib/validate');
// Version de NovaTerm (package.json) — app.getVersion() renvoie celle d'Electron quand l'app est lancée par un script
const APP_VERSION = require('../package.json').version;

let win;
const conns = new Map(); // connId -> { client, stream, cols, rows, asks:Set }
const asks = new Map();  // askId  -> resolve()

// ---------- Fichiers ----------
const file = (n) => path.join(app.getPath('userData'), n);
const VAULT = () => file('novaterm.vault');
const SETTINGS = () => file('settings.json');
const LEGACY = () => [file('sessions.json'), file('known_hosts.json')];

function readJSON(f, def) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; }
}
function writeJSON(f, data) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  // Écriture atomique : fichier temporaire puis renommage (pas de fichier corrompu en cas de crash)
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, f);
}
function shred(f) {
  try { const n = fs.statSync(f).size; fs.writeFileSync(f, crypto.randomBytes(Math.max(n, 1))); fs.unlinkSync(f); } catch {}
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Journal de diagnostic (%APPDATA%\novaterm\novaterm.log) ----------
// Événements techniques uniquement : JAMAIS de mot de passe, passphrase ni contenu du coffre.
function logLine(...a) {
  try {
    const f = file('novaterm.log');
    if (fs.existsSync(f) && fs.statSync(f).size > 1_000_000) fs.renameSync(f, f + '.old');
    const txt = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ').replace(/[\r\n]+/g, ' ⏎ ');
    fs.appendFileSync(f, `${new Date().toISOString()} ${txt}\n`);
  } catch {}
}
process.on('uncaughtException', (e) => {
  logLine('[ERREUR NON GÉRÉE]', e?.stack || String(e));
  try { dialog.showErrorBox(tm('NovaTerm — erreur inattendue'), `${e?.message || e}\n\n${tm('Détails dans novaterm.log')}`); } catch {}
});
process.on('unhandledRejection', (e) => logLine('[PROMESSE REJETÉE]', e?.stack || String(e)));
app.on('render-process-gone', (_e, _wc, d) => logLine('[interface arrêtée]', d));
app.on('child-process-gone', (_e, d) => logLine('[processus arrêté]', d));
app.on('before-quit', () => logLine('[fermeture demandée]'));
app.on('quit', (_e, code) => logLine('[fin]', `code ${code}`));
try { require('electron').crashReporter.start({ uploadToServer: false }); } catch {} // rapports de plantage gardés en local

// ---------- Réglages ----------
const LOCK_CHOICES = [0, 5, 15, 30, 60];
const DEFAULT_SETTINGS = { autoLockMinutes: 15, lockOnScreenLock: true, saveSecrets: false, lang: 'auto' };
const LANGS = ['auto', 'fr', 'en'];
// Langue effective : choix de l'utilisateur, sinon celle de Windows (français → fr, sinon anglais)
function uiLang() {
  if (settings.lang === 'fr' || settings.lang === 'en') return settings.lang;
  try { return /^fr/i.test(app.getLocale()) ? 'fr' : 'en'; } catch { return 'fr'; }
}
// Textes affichés directement par le moteur (fenêtres de Windows, commandes par défaut)
const MAIN_EN = {
  'NovaTerm — erreur inattendue': 'NovaTerm — unexpected error', 'Détails dans novaterm.log': 'Details in novaterm.log',
  'Choisir une clé privée': 'Choose a private key', 'Clés': 'Keys', 'Envoyer un dossier': 'Upload a folder', 'Envoyer des fichiers': 'Upload files',
  'Télécharger « {0} »': 'Download “{0}”', 'Télécharger le dossier « {0} » dans…': 'Download folder “{0}” to…',
  'Espace disque': 'Disk usage', 'Mémoire': 'Memory', 'Processus les plus gourmands': 'Top processes', 'Ports en écoute': 'Listening ports',
  'Taille des dossiers': 'Folder sizes', 'Infos système': 'System info', "Statut d'un service": 'Service status', 'Redémarrer un service': 'Restart a service',
  "Journaux d'un service": 'Service logs', 'Suivre un fichier de log': 'Follow a log file', 'Mises à jour (Debian/Ubuntu)': 'Updates (Debian/Ubuntu)', 'Conteneurs Docker': 'Docker containers',
};
const tm = (fr, ...v) => (uiLang() === 'en' && MAIN_EN[fr] ? MAIN_EN[fr] : fr).replace(/\{(\d)\}/g, (_m, i) => v[i]);
let settings = { ...DEFAULT_SETTINGS, ...readJSON(SETTINGS(), {}) };
const saveSettings = () => writeJSON(SETTINGS(), settings);

// =====================================================================
//  COFFRE CHIFFRÉ (mot de passe maître)
//  - clé = scrypt(mot de passe maître, sel)  → jamais stockée sur disque
//  - contenu (sessions + secrets + empreintes + commandes) chiffré en AES-256-GCM
//  - le tout enveloppé une 2e fois par le coffre de Windows (DPAPI, via safeStorage)
// =====================================================================
let vkey = null;   // Buffer(32) — uniquement en mémoire, uniquement déverrouillé
let vdata = null;  // { sessions: [], known: {}, snippets: [] }
let vmeta = null;  // { v, kdf }
let fails = 0;

// Chiffrement du système (API asynchrone d'Electron — les versions synchrones sont dépréciées)
let osEncCache = null;
async function canEncrypt() {
  if (osEncCache === null) {
    try { osEncCache = await safeStorage.isAsyncEncryptionAvailable(); } catch { osEncCache = false; }
  }
  return osEncCache;
}
async function wrapOS(s) {
  if (!(await canEncrypt())) return 'raw:' + s;
  return 'dpapi:' + (await safeStorage.encryptStringAsync(s)).toString('base64');
}
// → { text, reEncrypt } ; reEncrypt = Windows conseille de rechiffrer (clé système renouvelée)
async function unwrapOS(s) {
  if (s.startsWith('raw:')) return { text: s.slice(4), reEncrypt: false };
  if (s.startsWith('dpapi:')) {
    const r = await safeStorage.decryptStringAsync(Buffer.from(s.slice(6), 'base64'));
    return { text: r.result, reEncrypt: !!r.shouldReEncrypt };
  }
  throw new Error('Format de coffre inconnu');
}

const vaultExists = () => fs.existsSync(VAULT());
const unlocked = () => !!vkey;

// Sauvegarde : le contenu est scellé tout de suite (instantané de l'état actuel),
// puis les écritures sont faites une par une, dans l'ordre → jamais d'ancienne version écrite en dernier.
let saveChain = Promise.resolve();
function saveVault() {
  if (!vkey) return Promise.reject(new Error('LOCKED'));
  const sealed = seal(vkey, vdata);
  const meta = { ...vmeta };
  const job = saveChain.then(async () => writeJSON(VAULT(), { ...meta, data: await wrapOS(sealed) }));
  saveChain = job.catch(() => {});
  return job;
}

// Ancien format (avant le coffre) : secrets DPAPI "enc:" ou base64 "b64:"
async function legacyDec(s) {
  if (!s) return '';
  try {
    if (s.startsWith('enc:')) return (await safeStorage.decryptStringAsync(Buffer.from(s.slice(4), 'base64'))).result;
    if (s.startsWith('b64:')) return Buffer.from(s.slice(4), 'base64').toString();
  } catch {}
  return '';
}

async function vaultCreate(pw) {
  if (vaultExists()) throw new Error('Un coffre existe déjà.');
  checkMaster(pw);
  const { salt, kdf } = newKdf();
  const key = await deriveKey(pw, salt, kdf);

  // Migration des anciennes données en clair / DPAPI seul
  const [oldS, oldK] = LEGACY();
  const sessions = await Promise.all(readJSON(oldS, []).map(async (s) => ({ ...s, password: await legacyDec(s.password), passphrase: await legacyDec(s.passphrase) })));
  const known = {};
  for (const [h, v] of Object.entries(readJSON(oldK, {}))) known[h] = typeof v === 'string' ? { fp: v, type: '?' } : v;
  const hadSecrets = sessions.some((s) => s.password || s.passphrase);
  if (!('saveSecrets' in readJSON(SETTINGS(), {}))) { settings.saveSecrets = hadSecrets; saveSettings(); }
  if (!settings.saveSecrets) for (const s of sessions) s.password = s.passphrase = '';

  vmeta = { v: 1, kdf };
  vkey = key;
  vdata = { sessions, known, snippets: defaultSnippets() };
  await saveVault();
  for (const f of LEGACY()) shred(f); // les anciens fichiers sont écrasés puis supprimés
  fails = 0;
  return { migrated: sessions.length, hadSecrets };
}

async function vaultUnlock(pw) {
  if (unlocked()) return true;
  if (typeof pw !== 'string' || !pw) return false;
  const f = readJSON(VAULT(), null);
  if (!f || !f.kdf || !f.data) throw new Error('Coffre introuvable ou endommagé.');
  // Anti-force brute : délai croissant après chaque échec
  if (fails) await sleep(Math.min(500 * 2 ** (fails - 1), 30000));
  let inner;
  try { inner = await unwrapOS(f.data); }
  catch { throw new Error("Ce coffre a été créé sur un autre compte Windows : il ne peut pas être ouvert ici."); }
  const key = await deriveKey(pw, Buffer.from(f.kdf.salt, 'base64'), f.kdf);
  let data;
  try { data = unseal(key, inner.text); }
  catch { key.fill(0); fails++; return false; }
  fails = 0;
  vkey = key;
  vmeta = { v: f.v, kdf: f.kdf };
  vdata = { sessions: Array.isArray(data.sessions) ? data.sessions : [], known: data.known || {}, snippets: Array.isArray(data.snippets) ? data.snippets : defaultSnippets() };
  // Windows a renouvelé sa clé : on rechiffre le coffre avec la nouvelle
  if (inner.reEncrypt) await saveVault().catch(() => {});
  return true;
}

function vaultLock(reason = 'manuel') {
  if (!vkey) return;
  vkey.fill(0);
  vkey = null;
  // On écrase les secrets en mémoire avant de lâcher les références
  for (const s of vdata?.sessions || []) { s.password = ''; s.passphrase = ''; }
  vdata = null;
  if (win && !win.isDestroyed()) win.webContents.send('vault:locked', reason);
}

async function vaultChange(oldPw, newPw) {
  if (!unlocked()) throw new Error('LOCKED');
  checkMaster(newPw);
  const oldKey = await deriveKey(String(oldPw || ''), Buffer.from(vmeta.kdf.salt, 'base64'), vmeta.kdf);
  const ok = crypto.timingSafeEqual(oldKey, vkey);
  oldKey.fill(0);
  if (!ok) { await sleep(1000); throw new Error('Mot de passe maître actuel incorrect.'); }
  const { salt, kdf } = newKdf();
  const key = await deriveKey(newPw, salt, kdf);
  vkey.fill(0);
  vkey = key;
  vmeta = { v: 1, kdf };
  await saveVault();
  return true;
}

function vaultReset() {
  if (vkey) vkey.fill(0);
  vkey = null; vdata = null; vmeta = null; fails = 0;
  shred(VAULT());
  for (const f of LEGACY()) shred(f);
  return true;
}

// ---------- Verrouillage automatique ----------
setInterval(() => {
  if (unlocked() && settings.autoLockMinutes > 0 && powerMonitor.getSystemIdleTime() >= settings.autoLockMinutes * 60) {
    vaultLock('inactivité');
  }
}, 10000);

// Seule notre propre page peut appeler le processus principal
function trusted(e) {
  return !!win && e.sender === win.webContents && !!e.senderFrame && e.senderFrame.url.startsWith('file://');
}
const handle = (ch, fn) => ipcMain.handle(ch, (e, ...a) => { if (!trusted(e)) throw new Error('Refusé'); return fn(e, ...a); });
// Variante qui exige le coffre déverrouillé
const handleU = (ch, fn) => handle(ch, (e, ...a) => { if (!unlocked()) throw new Error('LOCKED'); return fn(e, ...a); });
const on = (ch, fn) => ipcMain.on(ch, (e, ...a) => { if (trusted(e)) fn(e, ...a); });

// ---------- Fenêtre ----------
function createWindow() {
  win = new BrowserWindow({
    width: 1300,
    height: 820,
    minWidth: 820,
    minHeight: 520,
    backgroundColor: '#0b0f17',
    title: 'NovaTerm',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: process.platform === 'darwin' ? undefined : { color: '#00000000', symbolColor: '#9aa4b2', height: 42 },
    trafficLightPosition: { x: 14, y: 14 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
      spellcheck: false,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  logLine('[démarrage]', `v${APP_VERSION}`, app.isPackaged ? 'installée' : 'développement', `Electron ${process.versions.electron}`);
  win.on('close', () => logLine('[fenêtre fermée]'));
  win.on('unresponsive', () => logLine('[fenêtre ne répond plus]'));
  // Erreurs JavaScript de l'interface
  win.webContents.on('console-message', (e) => { if (e.level === 'error') logLine('[interface]', e.message, `${e.sourceId?.split('/').pop()}:${e.lineNumber}`); });
}

// Durcissement : aucune navigation, aucune nouvelle fenêtre, aucune webview
app.on('web-contents-created', (_e, wc) => {
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (e) => e.preventDefault());
  wc.on('will-redirect', (e) => e.preventDefault());
  wc.on('will-attach-webview', (e) => e.preventDefault());
});

// Une seule instance de l'application
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  if (!gotLock) return;
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  // Aucune permission web (caméra, micro, notifications, géolocalisation…)
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  // Verrouillage quand Windows se verrouille ou se met en veille
  powerMonitor.on('lock-screen', () => { if (settings.lockOnScreenLock) vaultLock('session Windows verrouillée'); });
  powerMonitor.on('suspend', () => { if (settings.lockOnScreenLock) vaultLock('mise en veille'); });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  initUpdater();
});
app.on('window-all-closed', () => {
  for (const c of conns.values()) try { c.client.end(); } catch {}
  vaultLock('fermeture');
  if (process.platform !== 'darwin') app.quit();
});

// =====================================================================
//  MISES À JOUR AUTOMATIQUES (GitHub Releases, via electron-updater)
//  Vérification au démarrage puis toutes les 4 h ; téléchargement en arrière-plan ;
//  installation quand l'utilisateur clique « Redémarrer », ou à la fermeture de l'application.
//  Chaque fichier téléchargé est vérifié (empreinte SHA-512 publiée avec la version).
// =====================================================================
const update = { state: 'idle', version: null, percent: 0, error: null }; // idle | checking | downloading | ready | latest | error | dev
let updater = null;
function pushUpdate(patch) {
  Object.assign(update, patch);
  if (win && !win.isDestroyed()) win.webContents.send('update:status', { ...update, current: APP_VERSION });
}
function initUpdater() {
  if (!app.isPackaged) { update.state = 'dev'; return; } // en développement (npm start) : pas de mise à jour
  try { ({ autoUpdater: updater } = require('electron-updater')); } catch (e) { logLine('[maj] indisponible', e.message); return; }
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.allowPrerelease = false;
  updater.disableWebInstaller = true; // on publie un installateur complet, pas un « web installer »
  updater.logger = { info: (m) => logLine('[maj]', String(m)), warn: (m) => logLine('[maj] attention', String(m)), error: (m) => logLine('[maj] erreur', String(m)), debug() {} };
  updater.on('checking-for-update', () => pushUpdate({ state: 'checking', error: null }));
  updater.on('update-available', (i) => pushUpdate({ state: 'downloading', version: i.version, percent: 0 }));
  updater.on('update-not-available', () => pushUpdate({ state: 'latest' }));
  updater.on('download-progress', (p) => pushUpdate({ state: 'downloading', percent: Math.round(p.percent || 0) }));
  updater.on('update-downloaded', (i) => pushUpdate({ state: 'ready', version: i.version, percent: 100 }));
  updater.on('error', (e) => pushUpdate({ state: 'error', error: String(e?.message || e).split('\n')[0].slice(0, 200) }));
  const check = () => updater.checkForUpdates().catch(() => {});
  setTimeout(check, 8000);              // quelques secondes après le démarrage
  setInterval(check, 4 * 60 * 60 * 1000); // puis toutes les 4 heures
}
handle('update:status', () => ({ ...update, current: APP_VERSION }));
handle('update:check', async () => {
  if (!updater) return { ...update, current: APP_VERSION };
  try { await updater.checkForUpdates(); } catch {}
  return { ...update, current: APP_VERSION };
});
handle('update:install', () => {
  if (!updater || update.state !== 'ready') return false;
  logLine('[maj] installation de la version', update.version);
  for (const c of conns.values()) try { c.client.end(); } catch {}
  vaultLock('mise à jour');
  setImmediate(() => updater.quitAndInstall(true, true)); // installation silencieuse puis redémarrage de NovaTerm
  return true;
});

// ---------- Coffre (IPC) ----------
handle('vault:status', async () => ({ exists: vaultExists(), unlocked: unlocked(), osEncryption: await canEncrypt(), fails }));
handle('vault:create', (_e, pw) => vaultCreate(pw));
handle('vault:unlock', (_e, pw) => vaultUnlock(pw));
handle('vault:lock', () => { vaultLock('manuel'); return true; });
handle('vault:change', (_e, oldPw, newPw) => vaultChange(oldPw, newPw));
handle('vault:reset', (_e, confirm) => { if (confirm !== 'EFFACER') throw new Error('Confirmation invalide'); return vaultReset(); });

// ---------- Réglages (IPC) ----------
handle('settings:get', () => ({ ...settings, langResolved: uiLang() }));
handle('settings:lang', (_e, lang) => {
  if (!LANGS.includes(lang)) throw new Error('Langue invalide');
  settings.lang = lang;
  saveSettings();
  return { ...settings, langResolved: uiLang() };
});
handleU('settings:set', async (_e, s) => {
  if (!s || typeof s !== 'object') throw new Error('Données invalides');
  if ('autoLockMinutes' in s) {
    const n = Number(s.autoLockMinutes);
    if (!LOCK_CHOICES.includes(n)) throw new Error('Délai invalide');
    settings.autoLockMinutes = n;
  }
  if ('lockOnScreenLock' in s) settings.lockOnScreenLock = !!s.lockOnScreenLock;
  if ('lang' in s && LANGS.includes(s.lang)) settings.lang = s.lang;
  // Choix par défaut des nouvelles sessions (chaque session garde ensuite son propre choix)
  if ('saveSecrets' in s) settings.saveSecrets = !!s.saveSecrets;
  saveSettings();
  return { ...settings, langResolved: uiLang() };
});

// ---------- Sessions ----------
const publicSession = (s) => {
  const { password, passphrase, ...rest } = s;
  return { ...rest, hasPassword: !!password, hasPassphrase: !!passphrase };
};
handleU('sessions:list', () => vdata.sessions.map(publicSession));

handleU('sessions:save', async (_e, s) => {
  if (!s || typeof s !== 'object') throw new Error('Données invalides');
  const host = cleanText(s.host, 255);
  const username = cleanText(s.username, 128);
  const port = validPort(s.port || 22);
  if (!validHost(host)) throw new Error('Hôte invalide');
  if (!validUser(username)) throw new Error("Nom d'utilisateur invalide");
  if (!port) throw new Error('Port invalide (1 à 65535)');
  const auth = AUTHS.includes(s.auth) ? s.auth : 'password';

  const all = vdata.sessions;
  const idx = isStr(s.id, 64) && s.id ? all.findIndex((x) => x.id === s.id) : -1;
  const prev = idx >= 0 ? all[idx] : {};

  // Mémoriser ou non le mot de passe / la passphrase : choix propre à chaque session
  const remember = 'remember' in s ? !!s.remember : prev.remember ?? settings.saveSecrets;
  // champ vide = on garde l'ancien secret ; "__clear__" = on l'efface ; non mémorisé = rien n'est gardé
  const secret = (v, old) => (!remember || v === '__clear__' ? '' : isStr(v, 4096) && v ? v : old || '');
  const warning = null;

  const rec = {
    id: idx >= 0 ? prev.id : crypto.randomUUID(),
    name: cleanText(s.name, 100) || `${username}@${host}`,
    group: cleanText(s.group, 60) || 'Général',
    color: /^#[0-9a-fA-F]{6}$/.test(s.color) ? s.color : '#7c5cff',
    host,
    port,
    username,
    auth,
    remember,
    // On ne garde que ce qui sert à la méthode choisie : pas de secret orphelin
    keyPath: auth === 'key' ? cleanText(s.keyPath, 1024) : '',
    password: auth === 'password' ? secret(s.password, prev.password) : '',
    passphrase: auth === 'key' ? secret(s.passphrase, prev.passphrase) : '',
  };
  if (idx >= 0) all[idx] = rec; else all.push(rec);
  await saveVault();
  return { ...publicSession(rec), warning };
});

// ---------- Commandes enregistrées (snippets) — stockées dans le coffre ----------
function defaultSnippets() {
  const d = [
    ['Espace disque', 'df -h'],
    ['Mémoire', 'free -h'],
    ['Processus les plus gourmands', 'ps aux --sort=-%cpu | head -15'],
    ['Ports en écoute', 'sudo ss -tulpn'],
    ['Taille des dossiers', 'du -sh * | sort -h'],
    ['Infos système', 'uname -a && uptime'],
    ['Statut d\'un service', 'systemctl status {{service}}'],
    ['Redémarrer un service', 'sudo systemctl restart {{service}}'],
    ['Journaux d\'un service', 'journalctl -u {{service}} -n 100 --no-pager'],
    ['Suivre un fichier de log', 'tail -f {{fichier}}'],
    ['Mises à jour (Debian/Ubuntu)', 'sudo apt update && sudo apt upgrade'],
    ['Conteneurs Docker', 'docker ps -a'],
  ];
  return d.map(([name, command]) => ({ id: crypto.randomUUID(), name: tm(name), command }));
}
handleU('snippets:list', () => vdata.snippets);
handleU('snippets:save', async (_e, s) => {
  const name = cleanText(s?.name, 80);
  const command = isStr(s?.command, 4000) ? s.command.replace(/\r\n?/g, '\n').trim() : '';
  if (!name) throw new Error('Donne un nom à la commande');
  if (!command) throw new Error('La commande est vide');
  const idx = isStr(s.id, 64) && s.id ? vdata.snippets.findIndex((x) => x.id === s.id) : -1;
  const rec = { id: idx >= 0 ? vdata.snippets[idx].id : crypto.randomUUID(), name, command };
  if (idx >= 0) vdata.snippets[idx] = rec; else vdata.snippets.push(rec);
  await saveVault();
  return rec;
});
handleU('snippets:delete', async (_e, id) => {
  if (!isStr(id, 64)) return false;
  vdata.snippets = vdata.snippets.filter((x) => x.id !== id);
  await saveVault();
  return true;
});

handleU('sessions:delete', async (_e, id) => {
  if (!isStr(id, 64)) return false;
  vdata.sessions = vdata.sessions.filter((x) => x.id !== id);
  await saveVault();
  return true;
});

handle('dialog:pickKey', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: tm('Choisir une clé privée'),
    defaultPath: path.join(os.homedir(), '.ssh'),
    properties: ['openFile', 'showHiddenFiles'],
    filters: [{ name: tm('Clés'), extensions: ['*'] }],
  });
  return r.canceled ? null : r.filePaths[0];
});

// ---------- Génération de clé SSH (ed25519, protégée par passphrase) ----------
handleU('keys:generate', (_e, o) => {
  const name = isStr(o?.name, 40) && /^[A-Za-z0-9_-]+$/.test(o.name) ? o.name : null;
  if (!name) throw new Error('Nom invalide (lettres, chiffres, - et _ uniquement)');
  if (!isStr(o.passphrase, 1024) || o.passphrase.length < 8) throw new Error('La passphrase doit faire au moins 8 caractères.');
  const dir = path.join(os.homedir(), '.ssh');
  const priv = path.join(dir, `novaterm_${name}_ed25519`);
  if (fs.existsSync(priv) || fs.existsSync(priv + '.pub')) throw new Error(`Le fichier ${priv} existe déjà.`);
  const comment = `novaterm-${name}@${os.hostname()}`;
  const kp = sshUtils.generateKeyPairSync('ed25519', { passphrase: o.passphrase, cipher: 'aes256-ctr', rounds: 64, comment });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(priv, kp.private, { mode: 0o600, flag: 'wx' });
  fs.writeFileSync(priv + '.pub', kp.public + '\n', { mode: 0o644, flag: 'wx' });
  return { path: priv, publicKey: kp.public.trim() };
});

handle('clipboard:read', () => (unlocked() ? clipboard.readText() : ''));
on('clipboard:write', (_e, t) => { if (isStr(t, 10_000_000)) clipboard.writeText(t); });

// ---------- Questions posées à l'utilisateur (2FA, etc.) ----------
function ask(connId, payload) {
  const conn = conns.get(connId);
  if (!conn || !win || win.isDestroyed() || !unlocked()) return Promise.resolve(null);
  const askId = crypto.randomUUID();
  return new Promise((resolve) => {
    const done = (v) => { asks.delete(askId); conn.asks.delete(done); resolve(v); };
    asks.set(askId, done);
    conn.asks.add(done);
    win.webContents.send('ssh:ask', connId, askId, payload);
  });
}
on('ssh:answer', (_e, askId, answers) => {
  const done = asks.get(askId);
  if (!done) return;
  done(Array.isArray(answers) && answers.every((a) => isStr(a, 4096)) ? answers : null);
});

// ---------- Empreinte du serveur (stockée DANS le coffre : impossible à falsifier) ----------
// Question à choix (affichée dans une fenêtre NovaTerm) → index du bouton, ou `cancelIndex` si fermée
async function choose(connId, payload, cancelIndex) {
  const r = await ask(connId, payload);
  const n = r ? Number(r[0]) : NaN;
  return Number.isInteger(n) && n >= 0 && n < payload.choices.length ? n : cancelIndex;
}
async function verifyHost(connId, hostId, key, send) {
  if (!unlocked()) return false;
  const fp = fingerprint(key);
  const type = keyType(key);
  const saved = vdata.known[hostId]?.fp;

  if (saved === fp) return true;

  if (!saved) {
    const response = await choose(connId, {
      title: `Première connexion à ${hostId}`,
      text: "NovaTerm ne connaît pas encore ce serveur. Si possible, compare cette empreinte avec celle fournie par l'administrateur du serveur.",
      preview: `Type de clé : ${type}\nEmpreinte   : ${fp}`,
      tone: 'info',
      choices: [{ label: 'Annuler' }, { label: 'Une seule fois' }, { label: 'Faire confiance et mémoriser', kind: 'primary' }],
      defaultIndex: 2,
    }, 0);
    if (response === 0 || !unlocked()) { send('ssh:status', 'error', 'Connexion annulée : hôte non approuvé.'); return false; }
    if (response === 2) {
      vdata.known[hostId] = { fp, type, added: new Date().toISOString() };
      await saveVault();
      send('ssh:status', 'info', `Hôte mémorisé — ${type} ${fp}`);
    }
    return true;
  }

  send('ssh:status', 'error', `ATTENTION : l'empreinte de ${hostId} a changé !\r\n  attendue : ${saved}\r\n  reçue    : ${fp}`);
  const response = await choose(connId, {
    title: `⚠ L'identité de ${hostId} a changé`,
    text: "Cela peut signifier qu'une personne intercepte ta connexion (attaque « man-in-the-middle »), ou simplement que le serveur a été réinstallé. " +
      "Ne continue que si tu es SÛR que le changement est légitime.",
    preview: `Attendue : ${saved}\nReçue    : ${fp} (${type})`,
    tone: 'danger',
    choices: [{ label: 'Remplacer la clé', kind: 'danger' }, { label: 'Annuler (recommandé)', kind: 'primary' }],
    defaultIndex: 1,
  }, 1);
  if (response !== 0 || !unlocked()) { send('ssh:status', 'error', 'Connexion refusée.'); return false; }
  vdata.known[hostId] = { fp, type, added: new Date().toISOString() };
  await saveVault();
  send('ssh:status', 'info', `Nouvelle empreinte enregistrée — ${type} ${fp}`);
  return true;
}

// ---------- SSH ----------
handleU('ssh:connect', (_e, opts) => {
  if (!opts || !isStr(opts.id, 64)) throw new Error('Requête invalide');
  const id = opts.id;
  const send = (ch, ...a) => { if (win && !win.isDestroyed()) win.webContents.send(ch, id, ...a); };
  const given = (v) => (isStr(v, 4096) ? v : '');

  let cfg;
  if (opts.sessionId) {
    const s = vdata.sessions.find((x) => x.id === opts.sessionId);
    if (!s) throw new Error('Session introuvable');
    cfg = { ...s, password: given(opts.password) || s.password, passphrase: given(opts.passphrase) || s.passphrase };
  } else {
    // Connexion rapide : seuls ces champs sont acceptés
    cfg = { host: opts.host, port: opts.port, username: opts.username, auth: 'password', password: given(opts.password) };
  }
  const port = validPort(cfg.port || 22);
  if (!validHost(cfg.host)) throw new Error('Hôte invalide');
  if (!validUser(cfg.username)) throw new Error("Nom d'utilisateur invalide");
  if (!port) throw new Error('Port invalide');

  const c = {
    host: cfg.host,
    port,
    username: cfg.username,
    readyTimeout: 60000, // laisse le temps de valider l'empreinte / saisir un code 2FA
    keepaliveInterval: 15000,
    tryKeyboard: true,
  };

  if (cfg.auth === 'key') {
    let keyData;
    try { keyData = fs.readFileSync(cfg.keyPath); }
    catch (err) { throw new Error(`Impossible de lire la clé : ${err.message}`); }
    // Clé protégée : on demande la passphrase si elle manque ou est fausse
    const parsed = sshUtils.parseKey(keyData, cfg.passphrase || undefined);
    if (parsed instanceof Error) {
      if (/no passphrase given/i.test(parsed.message)) throw new Error('NEED_PASSPHRASE');
      if (/bad passphrase|decrypt/i.test(parsed.message)) throw new Error('BAD_PASSPHRASE');
      throw new Error(`Clé illisible : ${parsed.message}`);
    }
    c.privateKey = keyData;
    if (cfg.passphrase) c.passphrase = cfg.passphrase;
  } else if (cfg.auth === 'agent') {
    c.agent = process.platform === 'win32' ? '\\\\.\\pipe\\openssh-ssh-agent' : process.env.SSH_AUTH_SOCK;
  } else {
    c.password = cfg.password;
  }

  const hostId = `${cfg.host}:${port}`;
  c.hostVerifier = (key, cb) => { verifyHost(id, hostId, key, send).then(cb, () => cb(false)); };

  const client = new Client();
  const conn = { client, stream: null, cols: clampInt(opts.cols, 80), rows: clampInt(opts.rows, 24), asks: new Set() };
  conns.set(id, conn);

  // Keyboard-interactive (2FA, OTP…) : on pose les VRAIES questions du serveur.
  // Seule exception : une unique invite "mot de passe" reçoit le mot de passe déjà fourni (une seule fois).
  let pwUsed = false;
  client.on('keyboard-interactive', async (name, instructions, _lang, prompts, finish) => {
    if (!prompts.length) return finish([]);
    if (!pwUsed && cfg.password && prompts.length === 1 && !prompts[0].echo && /pass|mot de passe/i.test(prompts[0].prompt)) {
      pwUsed = true;
      return finish([cfg.password]);
    }
    const answers = await ask(id, {
      title: name || 'Authentification',
      text: instructions || `Le serveur ${hostId} demande des informations supplémentaires.`,
      prompts: prompts.map((p) => ({ prompt: String(p.prompt).slice(0, 200), echo: !!p.echo })),
    });
    finish(answers || prompts.map(() => ''));
  });

  client.on('ready', () => {
    // Les secrets ne servent plus : on les efface de la mémoire de cette connexion
    cfg.password = cfg.passphrase = c.password = c.passphrase = undefined;
    conn.ready = true;
    logLine('[ssh connecté]', hostId);
    send('ssh:status', 'ready');
    client.shell({ term: 'xterm-256color', cols: conn.cols, rows: conn.rows }, (err, stream) => {
      if (err) { send('ssh:status', 'error', err.message); return client.end(); }
      conn.stream = stream;
      stream.on('data', (d) => send('ssh:data', new Uint8Array(d)));
      stream.stderr.on('data', (d) => send('ssh:data', new Uint8Array(d)));
      stream.on('close', () => client.end());
    });
  });
  client.on('error', (err) => { logLine('[ssh erreur]', hostId, err.message); send('ssh:status', 'error', err.message); });
  client.on('close', () => {
    stopEditing(id);
    for (const done of [...conn.asks]) done(null);
    conns.delete(id);
    cfg.password = cfg.passphrase = c.password = c.passphrase = undefined;
    send('ssh:closed');
  });

  logLine('[ssh connexion]', `${cfg.username}@${hostId}`, `méthode=${cfg.auth || 'password'}`);
  client.on('close', () => logLine('[ssh fermé]', hostId));
  client.connect(c);
  return true;
});

// Verrouillé : le clavier n'atteint plus les serveurs
on('ssh:write', (_e, id, data) => { if (unlocked() && isStr(data, 10_000_000)) conns.get(id)?.stream?.write(data); });
on('ssh:resize', (_e, id, cols, rows) => {
  const c = conns.get(id);
  if (!c) return;
  c.cols = clampInt(cols, c.cols); c.rows = clampInt(rows, c.rows);
  c.stream?.setWindow(c.rows, c.cols, 0, 0);
});
on('ssh:close', (_e, id) => { try { conns.get(id)?.client.end(); } catch {} });

// =====================================================================
//  SFTP — navigateur de fichiers (réutilise la connexion SSH déjà ouverte)
// =====================================================================
const P = path.posix;
const sftpCall = (s, fn, ...a) => new Promise((res, rej) => s[fn](...a, (e, r) => (e ? rej(e) : res(r))));

function sftpError(e) {
  const map = { 2: 'Fichier ou dossier introuvable', 3: 'Permission refusée', 4: "Opération refusée par le serveur (dossier non vide ?)", 8: 'Opération non prise en charge par le serveur' };
  return new Error(map[e?.code] || e?.message || String(e));
}
// Gestionnaire SFTP : coffre déverrouillé + messages d'erreur en français
const handleS = (ch, fn) => handleU(ch, async (...a) => { try { return await fn(...a); } catch (e) { throw sftpError(e); } });

function getSftp(connId) {
  const c = conns.get(connId);
  if (!c || !c.ready) return Promise.reject(new Error("La connexion SSH n'est pas prête"));
  if (!c.sftp) {
    c.sftp = new Promise((res, rej) => c.client.sftp((err, s) => {
      if (err) { c.sftp = null; return rej(new Error(`SFTP indisponible sur ce serveur : ${err.message}`)); }
      s.on('close', () => { c.sftp = null; });
      res(s);
    }));
  }
  return c.sftp;
}

const validRemote = (p) => isStr(p, 4096) && p.length > 0 && !p.includes('\0');
function validName(n) {
  if (!isStr(n, 255) || !n.trim() || n === '.' || n === '..' || /[\/\0]/.test(n)) throw new Error('Nom invalide');
  return n;
}
const S_IFMT = 0o170000, S_IFDIR = 0o040000, S_IFLNK = 0o120000;
const kindOf = (mode) => ((mode & S_IFMT) === S_IFDIR ? 'dir' : (mode & S_IFMT) === S_IFLNK ? 'link' : 'file');

handleS('sftp:list', async (_e, connId, dir) => {
  const s = await getSftp(connId);
  const real = await sftpCall(s, 'realpath', validRemote(dir) ? dir : '.');
  const items = await sftpCall(s, 'readdir', real);
  const entries = await Promise.all(items.filter((it) => it.filename !== '.' && it.filename !== '..').map(async (it) => {
    const a = it.attrs;
    const type = kindOf(a.mode);
    let target = null;
    if (type === 'link') { try { target = kindOf((await sftpCall(s, 'stat', P.join(real, it.filename))).mode); } catch { target = 'broken'; } }
    return { name: it.filename, type, target, size: a.size, mtime: a.mtime, perms: String(it.longname || '').split(/\s+/)[0] || '' };
  }));
  return { path: real, entries };
});

handleS('sftp:mkdir', async (_e, connId, dir, name) => {
  const s = await getSftp(connId);
  if (!validRemote(dir)) throw new Error('Chemin invalide');
  await sftpCall(s, 'mkdir', P.join(dir, validName(name)));
  return true;
});

handleS('sftp:rename', async (_e, connId, from, newName) => {
  const s = await getSftp(connId);
  if (!validRemote(from)) throw new Error('Chemin invalide');
  const to = P.join(P.dirname(from), validName(newName));
  try { await sftpCall(s, 'stat', to); throw Object.assign(new Error(`« ${newName} » existe déjà`), { exists: true }); }
  catch (e) { if (e.exists) throw e; }
  await sftpCall(s, 'rename', from, to);
  return true;
});

// Suppression : fichier, dossier vide, ou dossier complet si `recursive` (confirmé par l'utilisateur)
async function removeTree(s, p, budget) {
  const st = await sftpCall(s, 'lstat', p);
  if (kindOf(st.mode) !== 'dir') { await sftpCall(s, 'unlink', p); return 1; }
  let n = 0;
  for (const it of await sftpCall(s, 'readdir', p)) {
    if (it.filename === '.' || it.filename === '..') continue;
    if (++budget.count > 20000) throw new Error('Trop de fichiers à supprimer (plus de 20 000)');
    n += await removeTree(s, P.join(p, it.filename), budget);
  }
  await sftpCall(s, 'rmdir', p);
  return n + 1;
}
handleS('sftp:delete', async (_e, connId, p, recursive) => {
  const s = await getSftp(connId);
  if (!validRemote(p) || P.normalize(p) === '/' || /^\/?[A-Za-z]:\/?$/.test(p)) throw new Error('Suppression refusée pour ce chemin');
  if (recursive) return removeTree(s, p, { count: 0 });
  const st = await sftpCall(s, 'lstat', p);
  if (kindOf(st.mode) === 'dir') await sftpCall(s, 'rmdir', p); else await sftpCall(s, 'unlink', p);
  return 1;
});

// ---------- Transferts (progression envoyée à l'interface) ----------
function startTransfer({ kind, connId, name, remote, local, run, cleanupOnError, count = 1, edit = false }) {
  const id = crypto.randomUUID();
  const info = { id, kind, connId, name, remote, local, count, edit, transferred: 0, total: 0, state: 'running', error: null };
  const push = () => { if (win && !win.isDestroyed()) win.webContents.send('sftp:transfer', { ...info }); };
  let last = 0;
  push();
  run((transferred, _chunk, total) => {
    info.transferred = transferred; info.total = total;
    const now = Date.now();
    if (now - last > 120) { last = now; push(); }
  }).then(() => { info.state = 'done'; info.transferred = info.total || info.transferred; push(); },
    (e) => { info.state = 'error'; info.error = sftpError(e).message; logLine('[sftp erreur]', name, info.error); if (cleanupOnError) cleanupOnError(); push(); });
  return id;
}

const MAX_TREE_FILES = 10000;
let dlDirCache = null;
function downloadsDir() {
  if (!dlDirCache) { try { dlDirCache = app.getPath('downloads'); } catch { dlDirCache = os.homedir(); } } // dossier Téléchargements absent
  return dlDirCache;
}
// Nom de fichier distant → nom valide sous Windows (et jamais « .. »)
function safeLocalName(n) {
  const s = String(n).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '');
  return !s || s === '.' || s === '..' ? '_' : s;
}
function uniqueLocalPath(p) {
  if (!fs.existsSync(p)) return p;
  const ext = path.extname(p), base = p.slice(0, p.length - ext.length);
  for (let i = 2; i < 1000; i++) { const c = `${base} (${i})${ext}`; if (!fs.existsSync(c)) return c; }
  throw new Error('Impossible de trouver un nom libre');
}

// Parcours d'un dossier local (liens symboliques ignorés)
function walkLocal(root) {
  const files = [], dirs = [];
  let bytes = 0;
  (function rec(dir, rel) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.isSymbolicLink()) continue;
      const abs = path.join(dir, ent.name), r = rel ? `${rel}/${ent.name}` : ent.name;
      if (ent.isDirectory()) { dirs.push(r); rec(abs, r); }
      else if (ent.isFile()) {
        const size = fs.statSync(abs).size;
        files.push({ abs, rel: r, size }); bytes += size;
        if (files.length > MAX_TREE_FILES) throw new Error(`Dossier trop volumineux (plus de ${MAX_TREE_FILES} fichiers)`);
      }
    }
  })(root, '');
  return { files, dirs, bytes };
}
// Parcours d'un dossier distant (liens symboliques ignorés)
async function walkRemote(s, root) {
  const files = [], dirs = [];
  let bytes = 0;
  async function rec(dir, rel) {
    for (const it of await sftpCall(s, 'readdir', dir)) {
      if (it.filename === '.' || it.filename === '..') continue;
      const k = kindOf(it.attrs.mode), r = rel ? `${rel}/${it.filename}` : it.filename;
      if (k === 'dir') { dirs.push(r); await rec(P.join(dir, it.filename), r); }
      else if (k === 'file') {
        files.push({ abs: P.join(dir, it.filename), rel: r, size: it.attrs.size || 0 }); bytes += it.attrs.size || 0;
        if (files.length > MAX_TREE_FILES) throw new Error(`Dossier trop volumineux (plus de ${MAX_TREE_FILES} fichiers)`);
      }
    }
  }
  await rec(root, '');
  return { files, dirs, bytes };
}
async function ensureRemoteDir(s, p) {
  try { await sftpCall(s, 'mkdir', p); }
  catch (e) { const st = await sftpCall(s, 'stat', p).catch(() => null); if (!st || kindOf(st.mode) !== 'dir') throw e; }
}

// ---------- Téléchargement (fichier ou dossier complet) ----------
async function downloadDir(s, connId, remote) {
  const name = P.basename(remote);
  const r = await dialog.showOpenDialog(win, { title: tm('Télécharger le dossier « {0} » dans…', name), defaultPath: downloadsDir(), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths?.length) return null;
  const dest = uniqueLocalPath(path.join(r.filePaths[0], safeLocalName(name)));
  const tree = await walkRemote(s, remote);
  // Chaque chemin local doit rester DANS le dossier de destination
  const target = (rel) => {
    const p = path.join(dest, ...rel.split('/').map(safeLocalName));
    if (!p.startsWith(dest + path.sep) && p !== dest) throw new Error('Chemin distant invalide');
    return p;
  };
  return startTransfer({
    kind: 'down', connId, name: `${name}/`, remote, local: dest, count: tree.files.length,
    run: async (step) => {
      fs.mkdirSync(dest, { recursive: true });
      for (const d of tree.dirs) fs.mkdirSync(target(d), { recursive: true });
      let done = 0;
      for (const f of tree.files) {
        await sftpCall(s, 'fastGet', f.abs, target(f.rel), { step: (t) => step(done + t, 0, tree.bytes) });
        done += f.size; step(done, 0, tree.bytes);
      }
    },
  });
}
handleS('sftp:download', async (_e, connId, remote) => {
  const s = await getSftp(connId);
  if (!validRemote(remote)) throw new Error('Chemin invalide');
  const st = await sftpCall(s, 'stat', remote);
  if (kindOf(st.mode) === 'dir') return downloadDir(s, connId, remote);
  const name = P.basename(remote);
  const r = await dialog.showSaveDialog(win, { title: tm('Télécharger « {0} »', name), defaultPath: path.join(downloadsDir(), safeLocalName(name)) });
  if (r.canceled || !r.filePath) return null;
  const local = r.filePath;
  return startTransfer({
    kind: 'down', connId, name, remote, local,
    run: (step) => sftpCall(s, 'fastGet', remote, local, { step }),
    cleanupOnError: () => { try { fs.unlinkSync(local); } catch {} },
  });
});

// ---------- Envoi (fichiers et dossiers) ----------
// Les chemins locaux viennent soit d'une fenêtre de choix (ouverte ici), soit d'un glisser-déposer
async function uploadFiles(connId, dir, localPaths, overwrite) {
  const s = await getSftp(connId);
  if (!validRemote(dir)) throw new Error('Chemin invalide');
  if (!Array.isArray(localPaths) || localPaths.length > 200) throw new Error('Liste de fichiers invalide');
  const files = [], folders = [], skipped = [];
  for (const p of localPaths) {
    if (!isStr(p, 4096) || !path.isAbsolute(p)) continue;
    try {
      const st = fs.statSync(p);
      if (st.isFile()) files.push(p); else if (st.isDirectory()) folders.push(p); else skipped.push(path.basename(p));
    } catch { skipped.push(path.basename(p)); }
  }
  if (!overwrite) {
    const conflicts = [];
    for (const p of [...files, ...folders]) { try { await sftpCall(s, 'stat', P.join(dir, path.basename(p))); conflicts.push(path.basename(p)); } catch {} }
    if (conflicts.length) return { conflicts, files: [...files, ...folders], skipped };
  }
  let started = 0;
  for (const local of files) {
    const name = path.basename(local), remote = P.join(dir, name);
    startTransfer({ kind: 'up', connId, name, remote, local, run: (step) => sftpCall(s, 'fastPut', local, remote, { step }) });
    started++;
  }
  for (const local of folders) {
    const tree = walkLocal(local);
    const name = path.basename(local), root = P.join(dir, name);
    startTransfer({
      kind: 'up', connId, name: `${name}/`, remote: root, local, count: tree.files.length,
      run: async (step) => {
        await ensureRemoteDir(s, root);
        for (const d of tree.dirs) await ensureRemoteDir(s, P.join(root, d));
        let done = 0;
        for (const f of tree.files) {
          await sftpCall(s, 'fastPut', f.abs, P.join(root, f.rel), { step: (t) => step(done + t, 0, tree.bytes) });
          done += f.size; step(done, 0, tree.bytes);
        }
      },
    });
    started++;
  }
  return { started, skipped };
}
handleS('sftp:upload', (_e, connId, dir, localPaths, overwrite) => uploadFiles(connId, dir, localPaths, !!overwrite));
handleS('sftp:uploadPick', async (_e, connId, dir, folders) => {
  const r = await dialog.showOpenDialog(win, folders
    ? { title: tm('Envoyer un dossier'), properties: ['openDirectory', 'multiSelections'] }
    : { title: tm('Envoyer des fichiers'), properties: ['openFile', 'multiSelections'] });
  if (r.canceled || !r.filePaths.length) return null;
  return uploadFiles(connId, dir, r.filePaths, false);
});

// ---------- Édition directe ----------
// Le fichier est copié dans un dossier temporaire et ouvert dans l'éditeur de Windows ;
// chaque enregistrement est renvoyé automatiquement sur le serveur.
const editing = new Map(); // chemin local -> { connId, remote, timer }
const EDIT_ROOT = () => path.join(app.getPath('temp'), 'novaterm-edit');
const EDIT_MAX = 20 * 1024 * 1024;
// Extensions qui s'EXÉCUTERAIENT au lieu de s'ouvrir : on les ouvre dans le Bloc-notes
const RISKY_EXT = /\.(exe|com|bat|cmd|scr|pif|msi|msp|js|jse|vbs|vbe|wsf|wsh|ps1|psm1|hta|cpl|jar|lnk|reg|url|scf|msc|vb|ws|appref-ms|application|gadget|sh|py|pl|rb)$/i;

function stopEditing(connId) {
  for (const [local, e] of editing) {
    if (connId && e.connId !== connId) continue;
    fs.unwatchFile(local);
    clearTimeout(e.timer);
    editing.delete(local);
    try { fs.rmSync(path.dirname(local), { recursive: true, force: true }); } catch {}
  }
}
app.on('will-quit', () => { stopEditing(null); try { fs.rmSync(EDIT_ROOT(), { recursive: true, force: true }); } catch {} });

handleS('sftp:edit', async (_e, connId, remote) => {
  const s = await getSftp(connId);
  if (!validRemote(remote)) throw new Error('Chemin invalide');
  const st = await sftpCall(s, 'stat', remote);
  if (kindOf(st.mode) === 'dir') throw new Error('Impossible de modifier un dossier');
  if (st.size > EDIT_MAX) throw new Error('Fichier trop gros pour l\'édition directe (20 Mo maximum)');
  for (const [l, e] of editing) if (e.connId === connId && e.remote === remote) { await openInEditor(l); return { local: l, already: true }; }

  const name = safeLocalName(P.basename(remote));
  const dir = path.join(EDIT_ROOT(), crypto.randomUUID());
  fs.mkdirSync(dir, { recursive: true });
  const local = path.join(dir, name);
  await sftpCall(s, 'fastGet', remote, local);
  const entry = { connId, remote, timer: null };
  editing.set(local, entry);
  // Surveillance : à chaque enregistrement (date ou taille modifiée), renvoi sur le serveur
  fs.watchFile(local, { interval: 700 }, (cur, prev) => {
    if (cur.mtimeMs === prev.mtimeMs && cur.size === prev.size) return;
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      if (!conns.get(connId)) return stopEditing(connId);
      logLine('[sftp édition] renvoi', remote);
      startTransfer({ kind: 'up', connId, name: P.basename(remote), remote, local, edit: true, run: (step) => sftpCall(s, 'fastPut', local, remote, { step }) });
    }, 400);
  });
  const editor = await openInEditor(local);
  logLine('[sftp édition] ouvert', remote, editor);
  return { local, editor };
});
async function openInEditor(local) {
  if (!RISKY_EXT.test(local)) {
    const err = await shell.openPath(local);
    if (!err) return 'default';
  }
  require('child_process').spawn('notepad.exe', [local], { detached: true, stdio: 'ignore' }).unref();
  return 'notepad';
}
