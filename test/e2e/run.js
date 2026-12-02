// Tests de bout en bout de NovaTerm — lancés avec : npm run test:e2e
// Démarre la VRAIE application dans un profil temporaire, la pilote comme un utilisateur
// et se connecte à un faux serveur SSH local. Tes données et ton dossier .ssh ne sont jamais touchés.
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('node:assert/strict');

// ---------- Profil isolé (avant de charger l'application) ----------
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'novaterm-test-'));
const USERDATA = path.join(TMP, 'userData');
const HOME = path.join(TMP, 'home');
fs.mkdirSync(USERDATA, { recursive: true });
fs.mkdirSync(HOME, { recursive: true });
process.env.USERPROFILE = HOME; // la génération de clé écrit dans HOME\.ssh
process.env.HOME = HOME;

// Anciennes données (format d'avant le coffre) → doivent être importées puis effacées
fs.writeFileSync(path.join(USERDATA, 'sessions.json'), JSON.stringify([{
  id: 'legacy1', name: 'Ancienne prod', group: 'Général', color: '#7c5cff', host: 'prod.exemple.ma', port: 22,
  username: 'admin', auth: 'password', keyPath: '', password: 'b64:' + Buffer.from('secret-legacy').toString('base64'), passphrase: '',
}]));
fs.writeFileSync(path.join(USERDATA, 'known_hosts.json'), JSON.stringify({ 'prod.exemple.ma:22': 'SHA256:ancien' }));
// Interface en français pour les tests (sinon un Windows en anglais, comme celui de GitHub Actions, la passerait en anglais)
fs.writeFileSync(path.join(USERDATA, 'settings.json'), JSON.stringify({ lang: 'fr' }));

// Dossier servi par le faux serveur SFTP
const SFTP_ROOT = path.join(TMP, 'sftp-root');
fs.mkdirSync(path.join(SFTP_ROOT, 'dossier'), { recursive: true });
fs.mkdirSync(path.join(SFTP_ROOT, '.cache'));
fs.writeFileSync(path.join(SFTP_ROOT, 'bonjour.txt'), 'Salut NovaTerm');
fs.writeFileSync(path.join(SFTP_ROOT, 'dossier', 'a.txt'), 'a');
const DOWNLOAD_TO = path.join(TMP, 'telecharge.txt');

const { app, dialog } = require('electron');
app.setPath('userData', USERDATA);
// Les fenêtres de choix de Windows sont remplacées par des chemins fixes pendant les tests
dialog.showSaveDialog = async () => ({ canceled: false, filePath: DOWNLOAD_TO });
const DOWNLOAD_DIR = path.join(TMP, 'telechargements');
fs.mkdirSync(DOWNLOAD_DIR);
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [DOWNLOAD_DIR] });
// L'éditeur n'est pas réellement ouvert pendant les tests
const { shell } = require('electron');
const opened = [];
shell.openPath = async (p) => { opened.push(p); return ''; };
const { utils } = require('ssh2');
const { startServer } = require('./ssh-server');

const MASTER = 'Maitre#Nova2026';
const NEW_MASTER = 'Nouveau#Maitre99';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Mini moteur de tests ----------
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
let wc;
const js = (code) => wc.executeJavaScript(code);
async function waitFor(expr, timeout = 10000, label = expr) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (await js(`!!(${expr})`)) return; } catch {}
    await sleep(80);
  }
  throw new Error(`Délai dépassé en attendant : ${label}`);
}
const visible = (sel) => `!document.querySelector('${sel}').classList.contains('hidden')`;
const termText = () => js(`(() => { const t = state.tabs.get(state.active); if (!t) return ''; const b = t.term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\\n'; return s; })()`);
const closeAllTabs = () => js(`[...state.tabs.keys()].forEach(closeTab); 0`);
const clickChoice = (label) => js(`[...document.querySelectorAll('#ask-choices button')].find(b => b.textContent.includes(${JSON.stringify(label)})).click(); 0`);
const submitAsk = (values) => js(`(() => { const ins = [...document.querySelectorAll('#ask-fields input')]; ${JSON.stringify(values)}.forEach((v, i) => ins[i].value = v); document.querySelector('#ask-ok').click(); })(); 0`);
const askTitle = () => js(`document.querySelector('#ask-title').textContent`);

let srv, port, bobKeyPath, hostKey1;
async function quickConnect(user, password) {
  await js(`(() => { const q = document.querySelector('#quick'); q.value = '${user}@127.0.0.1:${port}'; q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(); 0`);
  await waitFor(visible('#modal-pw'), 5000, 'fenêtre mot de passe');
  await js(`(() => { const f = document.querySelector('#form-pw'); f.pw.value = ${JSON.stringify(password)}; f.requestSubmit(); })(); 0`);
}
const activeStatus = () => js(`state.tabs.get(state.active)?.status`);

// =====================================================================
//  COFFRE
// =====================================================================
test('coffre — au premier lancement, demande de créer un mot de passe maître', async () => {
  await waitFor(visible('#lock'));
  assert.match(await js(`document.querySelector('#lock-title').textContent`), /Crée ton mot de passe maître/);
});

test('coffre — un mot de passe maître faible est refusé', async () => {
  await js(`(() => { document.querySelector('#lock-pw').value = 'abcdefghij'; document.querySelector('#lock-pw2').value = 'abcdefghij'; document.querySelector('#lock-ack-cb').checked = true; document.querySelector('#form-lock').requestSubmit(); })(); 0`);
  await sleep(150);
  assert.match(await js(`document.querySelector('#lock-err').textContent`), /Trop faible/);
  assert.equal(await js(visible('#lock')), true);
});

test('coffre — création + import des anciennes données', async () => {
  await js(`(() => { document.querySelector('#lock-pw').value = '${MASTER}'; document.querySelector('#lock-pw2').value = '${MASTER}'; document.querySelector('#form-lock').requestSubmit(); })(); 0`);
  await waitFor(`!(${visible('#lock')})`, 15000, 'déverrouillage');
  const s = await js(`JSON.stringify(state.sessions.map(s => [s.name, s.hasPassword]))`);
  assert.equal(s, JSON.stringify([['Ancienne prod', true]]));
});

test('coffre — les anciens fichiers en clair sont supprimés', () => {
  assert.ok(!fs.existsSync(path.join(USERDATA, 'sessions.json')));
  assert.ok(!fs.existsSync(path.join(USERDATA, 'known_hosts.json')));
});

test('coffre — le fichier ne contient rien de lisible', () => {
  const raw = fs.readFileSync(path.join(USERDATA, 'novaterm.vault'), 'utf8');
  for (const s of ['prod.exemple.ma', 'secret-legacy', 'Ancienne prod', 'admin']) assert.ok(!raw.includes(s), `trouvé en clair : ${s}`);
  const v = JSON.parse(raw);
  assert.equal(v.kdf.name, 'scrypt');
  assert.match(v.data, /^(dpapi|raw):/);
});

test('coffre — chiffrement Windows (nouvelle API) actif', () => {
  const v = JSON.parse(fs.readFileSync(path.join(USERDATA, 'novaterm.vault'), 'utf8'));
  assert.ok(v.data.startsWith('dpapi:'), 'le coffre devrait être protégé par Windows');
});

test('coffre — verrouillé, plus aucun accès aux sessions', async () => {
  await js(`api.vaultLock(); 0`);
  await waitFor(visible('#lock'));
  assert.equal(await js(`api.listSessions().then(() => 'LISIBLE', e => cleanErr(e))`), 'LOCKED');
  assert.equal(await js(`state.sessions.length`), 0);
});

test('coffre — mauvais mot de passe refusé, avec délai croissant', async () => {
  assert.equal(await js(`api.vaultUnlock('Faux#Mot2026xx')`), false);
  const t = Date.now();
  assert.equal(await js(`api.vaultUnlock('Faux#Mot2026yy')`), false);
  assert.ok(Date.now() - t >= 450, 'le 2e essai devrait être retardé');
});

test('coffre — le bon mot de passe déverrouille', async () => {
  await js(`(() => { document.querySelector('#lock-pw').value = '${MASTER}'; document.querySelector('#form-lock').requestSubmit(); })(); 0`);
  await waitFor(`!(${visible('#lock')})`, 15000, 'déverrouillage');
  assert.equal(await js(`state.sessions.length`), 1);
});

test('coffre — changer le mot de passe maître', async () => {
  assert.match(await js(`api.vaultChange('mauvais', '${NEW_MASTER}').then(() => 'OK', e => cleanErr(e))`), /incorrect/);
  assert.equal(await js(`api.vaultChange('${MASTER}', '${NEW_MASTER}').then(() => 'OK', e => cleanErr(e))`), 'OK');
  await js(`api.vaultLock(); 0`);
  await waitFor(visible('#lock'));
  assert.equal(await js(`api.vaultUnlock('${MASTER}')`), false);
  assert.equal(await js(`api.vaultUnlock('${NEW_MASTER}')`), true);
  await js(`afterUnlock()`);
});

// =====================================================================
//  SESSIONS
// =====================================================================
test('sessions — adresse, port et utilisateur invalides refusés', async () => {
  const save = (o) => js(`api.saveSession(${JSON.stringify(o)}).then(() => 'ACCEPTÉ', e => cleanErr(e))`);
  assert.equal(await save({ host: 'evil host; rm -rf /', username: 'a' }), 'Hôte invalide');
  assert.equal(await save({ host: 'srv', username: 'a', port: 99999 }), 'Port invalide (1 à 65535)');
  assert.equal(await save({ host: 'srv', username: 'a b' }), "Nom d'utilisateur invalide");
});

test("sessions — passer du mot de passe à la clé efface l'ancien mot de passe", async () => {
  const r = await js(`api.listSessions().then(l => api.saveSession({ ...l[0], auth: 'key', keyPath: 'C:/inexistant' })).then(s => JSON.stringify([s.auth, s.hasPassword]))`);
  assert.equal(r, JSON.stringify(['key', false]));
});

// =====================================================================
//  CONNEXIONS SSH (faux serveur local)
// =====================================================================
test('ssh — nouvel hôte : NovaTerm demande confirmation avant de se connecter', async () => {
  await quickConnect('alice', 'secret');
  await waitFor(`${visible('#modal-ask')} && document.querySelector('#ask-title').textContent.includes('Première connexion')`, 10000, "question sur l'empreinte");
  assert.match(await js(`document.querySelector('#ask-pre').textContent`), /SHA256:/);
  await clickChoice('Faire confiance');
  await waitFor(`state.tabs.get(state.active)?.status === 'ready'`, 10000, 'connexion');
});

test('ssh — la sortie du serveur s\'affiche dans le terminal', async () => {
  await waitFor(`(() => { const b = state.tabs.get(state.active).term.buffer.active; for (let i = 0; i < b.length; i++) if (b.getLine(i).translateToString().includes('NOVATERM-OK')) return true; })()`, 5000, 'texte du serveur');
  assert.match(await termText(), /NOVATERM-OK/);
});

test('ssh — la saisie clavier arrive au serveur', async () => {
  await js(`api.write(state.tabs.get(state.active).connId, 'echo bonjour\\r'); 0`);
  await waitFor(`true`, 100);
  const end = Date.now() + 5000;
  while (!srv.received.includes('echo bonjour') && Date.now() < end) await sleep(50);
  assert.ok(srv.received.includes('echo bonjour'));
});

test('ssh — commande enregistrée : Ctrl+Entrée l\'insère et l\'exécute', async () => {
  await js(`runSnippet({ name: 'Espace disque', command: 'df -h' }, true); 0`);
  const end = Date.now() + 5000;
  while (!srv.received.includes('df -h') && Date.now() < end) await sleep(50);
  assert.ok(srv.received.includes('df -h'));
});

test('ssh — commande avec champ {{service}} : la valeur est demandée', async () => {
  await js(`runSnippet({ name: 'Statut', command: 'systemctl status {{service}}' }, true); 0`);
  await waitFor(visible('#modal-ask'));
  await submitAsk(['nginx']);
  const end = Date.now() + 5000;
  while (!srv.received.includes('systemctl status nginx') && Date.now() < end) await sleep(50);
  assert.ok(srv.received.includes('systemctl status nginx'));
});

test('ssh — coller plusieurs lignes demande une confirmation', async () => {
  const before = srv.received.length;
  await js(`pasteInto(state.tabs.get(state.active), 'ligne1\\nligne2\\n'); 0`);
  await waitFor(`${visible('#modal-ask')} && document.querySelector('#ask-title').textContent.includes('Coller')`);
  await js(`closeTopModal(); 0`); // on annule
  await sleep(300);
  assert.equal(srv.received.length, before, 'rien ne doit être envoyé après annulation');
});

test('ssh — collage : les caractères de contrôle sont retirés', async () => {
  assert.equal(await js(`sanitizePaste('ls\\x1b[201~; rm\\x07')`), 'ls[201~; rm');
});

test('ssh — hôte mémorisé : pas de question à la 2e connexion', async () => {
  await closeAllTabs();
  await quickConnect('alice', 'secret');
  await waitFor(`state.tabs.get(state.active)?.status === 'ready'`, 10000, 'connexion');
  assert.equal(await js(visible('#modal-ask')), false);
});

// =====================================================================
//  SFTP (le faux serveur sert le dossier SFTP_ROOT comme « / »)
// =====================================================================
const rowNames = () => js(`[...document.querySelectorAll('.term-pane.active .sftp-row .nm')].map(n => n.textContent).join(',')`);

test('sftp — Ctrl+Shift+E ouvre le panneau et liste les fichiers', async () => {
  await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'E', code: 'KeyE', ctrlKey: true, shiftKey: true, bubbles: true })); 0`);
  await waitFor(`state.tabs.get(state.active).sftp?.open && state.tabs.get(state.active).sftp.entries.length > 0`, 10000, 'liste SFTP');
  assert.equal(await js(`state.tabs.get(state.active).sftp.path`), '/');
  assert.equal(await rowNames(), 'dossier,bonjour.txt'); // dossiers d'abord ; .cache caché par défaut
});

test('sftp — le terminal laisse la place au panneau', async () => {
  assert.equal(await js(`document.querySelector('.term-pane.active').classList.contains('with-sftp')`), true);
  assert.equal(await js(`state.tabs.get(state.active).term.cols < 200`), true);
});

test('sftp — afficher les fichiers cachés', async () => {
  await js(`document.querySelector('.term-pane.active [data-a="hidden"]').click(); 0`);
  assert.match(await rowNames(), /\.cache/);
  await js(`document.querySelector('.term-pane.active [data-a="hidden"]').click(); 0`);
});

test('sftp — ouvrir un dossier, puis revenir au parent', async () => {
  await js(`openEntry(state.tabs.get(state.active), { name: 'dossier', type: 'dir' }); 0`);
  await waitFor(`state.tabs.get(state.active).sftp.path === '/dossier' && !state.tabs.get(state.active).sftp.loading`);
  assert.equal(await rowNames(), 'a.txt');
  assert.match(await js(`document.querySelector('.term-pane.active .sftp-crumbs').textContent`), /dossier/);
  await js(`document.querySelector('.term-pane.active [data-a="up"]').click(); 0`);
  await waitFor(`state.tabs.get(state.active).sftp.path === '/' && !state.tabs.get(state.active).sftp.loading`);
});

test('sftp — créer, renommer et supprimer un dossier', async () => {
  const cid = await js(`state.tabs.get(state.active).connId`);
  await js(`api.sftpMkdir('${cid}', '/', 'nouveau')`);
  assert.ok(fs.statSync(path.join(SFTP_ROOT, 'nouveau')).isDirectory());
  await js(`api.sftpRename('${cid}', '/nouveau', 'renomme')`);
  assert.ok(fs.existsSync(path.join(SFTP_ROOT, 'renomme')) && !fs.existsSync(path.join(SFTP_ROOT, 'nouveau')));
  assert.match(await js(`api.sftpRename('${cid}', '/renomme', 'bonjour.txt').then(() => 'OK', e => cleanErr(e))`), /existe déjà/);
  await js(`api.sftpDelete('${cid}', '/renomme', false)`);
  assert.ok(!fs.existsSync(path.join(SFTP_ROOT, 'renomme')));
});

test('sftp — noms et chemins dangereux refusés', async () => {
  const cid = await js(`state.tabs.get(state.active).connId`);
  assert.match(await js(`api.sftpMkdir('${cid}', '/', '../evasion').then(() => 'OK', e => cleanErr(e))`), /Nom invalide/);
  assert.match(await js(`api.sftpDelete('${cid}', '/', true).then(() => 'OK', e => cleanErr(e))`), /refusée/);
});

test('sftp — dossier non vide : suppression complète seulement sur demande', async () => {
  const cid = await js(`state.tabs.get(state.active).connId`);
  fs.mkdirSync(path.join(SFTP_ROOT, 'plein', 'sous'), { recursive: true });
  fs.writeFileSync(path.join(SFTP_ROOT, 'plein', 'sous', 'f.txt'), 'x');
  assert.notEqual(await js(`api.sftpDelete('${cid}', '/plein', false).then(() => 'OK', e => cleanErr(e))`), 'OK');
  assert.ok(fs.existsSync(path.join(SFTP_ROOT, 'plein')), 'ne doit pas être supprimé sans confirmation');
  assert.equal(await js(`api.sftpDelete('${cid}', '/plein', true)`), 3);
  assert.ok(!fs.existsSync(path.join(SFTP_ROOT, 'plein')));
});

test('sftp — envoyer un fichier (avec détection des doublons)', async () => {
  const cid = await js(`state.tabs.get(state.active).connId`);
  const local = path.join(TMP, 'envoi.bin');
  const data = require('crypto').randomBytes(300 * 1024);
  fs.writeFileSync(local, data);
  const r = await js(`api.sftpUpload('${cid}', '/', [${JSON.stringify(local)}], false)`);
  assert.equal(r.started, 1);
  await waitFor(`state.tabs.get(state.active).sftp.entries.some(e => e.name === 'envoi.bin')`, 10000, 'fichier envoyé visible');
  assert.ok(fs.readFileSync(path.join(SFTP_ROOT, 'envoi.bin')).equals(data), 'contenu identique');
  const again = await js(`api.sftpUpload('${cid}', '/', [${JSON.stringify(local)}], false)`);
  assert.deepEqual(again.conflicts, ['envoi.bin']);
});

test('sftp — télécharger un fichier', async () => {
  const cid = await js(`state.tabs.get(state.active).connId`);
  const before = await js(`[...document.querySelectorAll('.term-pane.active .tr')].length`);
  await js(`api.sftpDownload('${cid}', '/bonjour.txt')`);
  const end = Date.now() + 10000;
  while (!(fs.existsSync(DOWNLOAD_TO) && fs.readFileSync(DOWNLOAD_TO, 'utf8') === 'Salut NovaTerm') && Date.now() < end) await sleep(50);
  assert.equal(fs.readFileSync(DOWNLOAD_TO, 'utf8'), 'Salut NovaTerm');
  await waitFor(`[...document.querySelectorAll('.term-pane.active .tr.done')].length > 0`, 5000, 'transfert affiché');
  assert.ok(before >= 0);
});

const waitFile = async (f, content, t = 10000) => {
  const end = Date.now() + t;
  while (Date.now() < end) { try { if (fs.readFileSync(f, 'utf8') === content) return; } catch {} await sleep(80); }
  throw new Error(`Fichier attendu non obtenu : ${f}`);
};

test('sftp — envoyer un dossier complet (avec sous-dossiers)', async () => {
  const cid = await js(`state.tabs.get(state.active).connId`);
  const local = path.join(TMP, 'projet');
  fs.mkdirSync(path.join(local, 'src', 'lib'), { recursive: true });
  fs.mkdirSync(path.join(local, 'vide'));
  fs.writeFileSync(path.join(local, 'index.html'), '<h1>ok</h1>');
  fs.writeFileSync(path.join(local, 'src', 'app.js'), 'console.log(1)');
  fs.writeFileSync(path.join(local, 'src', 'lib', 'util.js'), 'module.exports = 2');
  const r = await js(`api.sftpUpload('${cid}', '/', [${JSON.stringify(local)}], false)`);
  assert.equal(r.started, 1);
  await waitFile(path.join(SFTP_ROOT, 'projet', 'src', 'lib', 'util.js'), 'module.exports = 2');
  assert.equal(fs.readFileSync(path.join(SFTP_ROOT, 'projet', 'index.html'), 'utf8'), '<h1>ok</h1>');
  assert.ok(fs.statSync(path.join(SFTP_ROOT, 'projet', 'vide')).isDirectory(), 'les dossiers vides sont aussi créés');
  await waitFor(`[...transfers.values()].some(t => t.name === 'projet/' && t.state === 'done' && t.count === 3)`, 5000, 'transfert du dossier terminé');
  assert.deepEqual((await js(`api.sftpUpload('${cid}', '/', [${JSON.stringify(local)}], false)`)).conflicts, ['projet']);
});

test('sftp — télécharger un dossier complet', async () => {
  const cid = await js(`state.tabs.get(state.active).connId`);
  await js(`api.sftpDownload('${cid}', '/projet')`);
  await waitFile(path.join(DOWNLOAD_DIR, 'projet', 'src', 'app.js'), 'console.log(1)');
  assert.equal(fs.readFileSync(path.join(DOWNLOAD_DIR, 'projet', 'src', 'lib', 'util.js'), 'utf8'), 'module.exports = 2');
  // Deuxième téléchargement : un nouveau nom, rien n'est écrasé
  await js(`api.sftpDownload('${cid}', '/projet')`);
  await waitFile(path.join(DOWNLOAD_DIR, 'projet (2)', 'index.html'), '<h1>ok</h1>');
});

test('sftp — édition directe : chaque enregistrement est renvoyé sur le serveur', async () => {
  const cid = await js(`state.tabs.get(state.active).connId`);
  const r = await js(`api.sftpEdit('${cid}', '/bonjour.txt')`);
  assert.equal(r.editor, 'default');
  assert.ok(opened.includes(r.local), "le fichier doit être ouvert dans l'éditeur");
  assert.equal(fs.readFileSync(r.local, 'utf8'), 'Salut NovaTerm');
  await sleep(800);
  fs.writeFileSync(r.local, 'Modifié dans mon éditeur');
  await waitFile(path.join(SFTP_ROOT, 'bonjour.txt'), 'Modifié dans mon éditeur');
  await sleep(900);
  fs.writeFileSync(r.local, 'Deuxième enregistrement');
  await waitFile(path.join(SFTP_ROOT, 'bonjour.txt'), 'Deuxième enregistrement');
});

test('sftp — édition directe : un fichier exécutable ne s\'ouvre jamais directement', async () => {
  fs.writeFileSync(path.join(SFTP_ROOT, 'piege.js'), 'WScript.Echo(1)');
  const cid = await js(`state.tabs.get(state.active).connId`);
  const before = opened.length;
  // On intercepte le lancement du Bloc-notes (rien ne s'ouvre réellement)
  const cp = require('child_process');
  const realSpawn = cp.spawn;
  const spawned = [];
  cp.spawn = (cmd, args) => { spawned.push([cmd, ...args]); return { unref() {} }; };
  try {
    const r = await js(`api.sftpEdit('${cid}', '/piege.js')`);
    assert.equal(r.editor, 'notepad');
    assert.equal(opened.length, before, "ne doit pas passer par l'ouverture par défaut de Windows");
    assert.equal(spawned[0]?.[0], 'notepad.exe');
  } finally { cp.spawn = realSpawn; }
});

test('sftp — fermer le panneau rend toute la place au terminal', async () => {
  await js(`toggleSftp(state.tabs.get(state.active), false); 0`);
  assert.equal(await js(`document.querySelector('.term-pane.active').classList.contains('with-sftp')`), false);
});

test('ssh — mauvais mot de passe : connexion refusée', async () => {
  await closeAllTabs();
  await quickConnect('alice', 'faux');
  await waitFor(`state.tabs.get(state.active)?.status === 'closed'`, 15000, 'refus');
  assert.match(await termText(), /authentication|Identifiants refusés/i);
});

test('ssh — clé protégée : la passphrase est demandée puis la connexion réussit', async () => {
  await closeAllTabs();
  const id = await js(`api.saveSession({ host: '127.0.0.1', port: ${port}, username: 'bob', name: 'Bob', auth: 'key', keyPath: ${JSON.stringify(bobKeyPath)} }).then(s => s.id)`);
  await js(`loadSessions().then(() => openTab({ sessionId: '${id}' }, 'Bob', '#22d3ee')); 0`);
  await waitFor(`${visible('#modal-ask')} && document.querySelector('#ask-title').textContent.includes('Passphrase')`, 10000, 'demande de passphrase');
  await submitAsk(['mauvaise']);
  await waitFor(`${visible('#modal-ask')} && document.querySelector('#ask-title').textContent.includes('Passphrase')`, 10000, 'nouvelle demande');
  assert.match(await termText(), /Passphrase incorrecte/);
  await submitAsk(['passphrase-de-bob']);
  await waitFor(`state.tabs.get(state.active)?.status === 'ready'`, 10000, 'connexion par clé');
});

test('ssh — double authentification : le code est demandé à l\'utilisateur', async () => {
  await closeAllTabs();
  await quickConnect('carol', 'secret');
  await waitFor(`${visible('#modal-ask')} && document.querySelector('#ask-fields').textContent.includes('Verification code')`, 10000, 'question 2FA');
  await submitAsk(['123456']);
  await waitFor(`state.tabs.get(state.active)?.status === 'ready'`, 10000, 'connexion 2FA');
});

test("ssh — empreinte modifiée : avertissement, et refus par défaut", async () => {
  await closeAllTabs();
  srv.close(); // même adresse, mais un « autre » serveur
  srv = await startServer({ port, hostKey: utils.generateKeyPairSync('ed25519').private });
  await quickConnect('alice', 'secret');
  await waitFor(`${visible('#modal-ask')} && document.querySelector('#ask-title').textContent.includes('a changé')`, 10000, 'avertissement');
  assert.equal(await js(`document.querySelector('#form-ask').classList.contains('tone-danger')`), true);
  await clickChoice('Annuler');
  await waitFor(`state.tabs.get(state.active)?.status === 'closed'`, 10000, 'refus');
  assert.match(await termText(), /refusée/);
});

// =====================================================================
//  INTERFACE
// =====================================================================
test('palette — Ctrl+K ouvre la palette et la recherche filtre', async () => {
  await closeAllTabs();
  await js(`document.body.focus(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); 0`);
  await waitFor(`pal.open && pal.flat.length > 0`);
  await js(`(() => { const i = document.querySelector('#pal-input'); i.value = '!disque'; i.dispatchEvent(new Event('input')); })(); 0`);
  assert.equal(await js(`pal.flat[0]?.title`), 'Espace disque');
  await js(`closePalette(); 0`);
});

test('sécurité — la page ne peut pas naviguer vers un site externe', async () => {
  await js(`location.href = 'https://example.com'; 0`);
  await sleep(400);
  assert.ok(wc.getURL().startsWith('file://'));
});

test('sessions — le mot de passe est mémorisé seulement si la case est cochée', async () => {
  const save = (o) => js(`api.saveSession(${JSON.stringify(o)}).then(s => JSON.stringify([s.id, s.hasPassword, s.remember]))`).then(JSON.parse);
  const [, kept0] = await save({ host: 'h.ma', username: 'u', auth: 'password', password: 'pw', remember: false });
  assert.equal(kept0, false, 'case décochée : rien ne doit être gardé');
  const [id, kept1, rem1] = await save({ host: 'h2.ma', username: 'u', auth: 'password', password: 'pw', remember: true });
  assert.equal(kept1, true);
  assert.equal(rem1, true);
  const [, kept2] = await save({ id, host: 'h2.ma', username: 'u', auth: 'password', remember: false });
  assert.equal(kept2, false, 'décocher ensuite efface le mot de passe mémorisé');
});

test('sessions — le formulaire : décocher « Mémoriser » désactive le champ mot de passe', async () => {
  await js(`openSessionModal(); 0`);
  await js(`(() => { const f = document.querySelector('#form-session'); f.remember.checked = true; f.remember.dispatchEvent(new Event('change')); })(); 0`);
  assert.equal(await js(`document.querySelector('#form-session').password.disabled`), false);
  await js(`(() => { const f = document.querySelector('#form-session'); f.remember.checked = false; f.remember.dispatchEvent(new Event('change')); })(); 0`);
  assert.equal(await js(`document.querySelector('#form-session').password.disabled`), true);
  await js(`closeModals(); 0`);
});

test('réglages — « mémoriser par défaut » ne touche pas aux mots de passe existants', async () => {
  const before = await js(`api.saveSession({ host: 'h3.ma', username: 'u', auth: 'password', password: 'pw', remember: true }).then(s => s.hasPassword)`);
  assert.equal(before, true);
  await js(`api.setSettings({ saveSecrets: false })`);
  assert.equal(await js(`api.listSessions().then(l => l.find(s => s.host === 'h3.ma').hasPassword)`), true);
});

test('journal de diagnostic — événements notés, aucun mot de passe', () => {
  const log = fs.readFileSync(path.join(USERDATA, 'novaterm.log'), 'utf8');
  assert.match(log, /\[démarrage\]/);
  assert.match(log, /\[ssh connecté\] 127\.0\.0\.1/);
  for (const secret of ['secret-legacy', 'passphrase-de-bob', 'pw"', MASTER, NEW_MASTER, '123456']) assert.ok(!log.includes(secret), `secret trouvé dans le journal : ${secret}`);
});

// =====================================================================
//  LANGUE
// =====================================================================
test('langue — passer en anglais traduit toute l\'interface', async () => {
  await js(`changeLang('en')`);
  assert.equal(await js(`document.documentElement.lang`), 'en');
  assert.match(await js(`document.querySelector('#btn-sftp').textContent`), /Files/);
  assert.equal(await js(`document.querySelector('#quick').placeholder`), 'Quick connect: user@host:port');
  assert.match(await js(`document.querySelector('#count').textContent`), /^\d+ sessions?$/);
  await js(`openSessionModal(); 0`);
  assert.equal(await js(`document.querySelector('#ms-title').textContent`), 'New session');
  assert.equal(await js(`document.querySelector('#btn-save-connect').textContent`), 'Save & connect');
  await js(`closeModals(); 0`);
});

test('langue — les messages du moteur et de la palette sont traduits', async () => {
  await js(`api.saveSession({ host: 'mauvais hôte', username: 'a' }).catch(e => toast(cleanErr(e), 'error')); 0`);
  await sleep(150);
  assert.equal(await js(`document.querySelector('#toast').textContent`), 'Invalid host');
  await js(`openPalette(); 0`);
  await waitFor(`pal.open`);
  await js(`(() => { const i = document.querySelector('#pal-input'); i.value = '!disk'; i.dispatchEvent(new Event('input')); })(); 0`);
  assert.equal(await js(`pal.flat[0]?.title`), 'Disk usage', 'la recherche fonctionne avec les noms anglais');
  await js(`closePalette(); 0`);
});

test('langue — écran de verrouillage en anglais, données jamais traduites', async () => {
  await js(`api.saveSession({ host: 'srv.exemple.ma', username: 'u', name: 'Général', group: 'Mémoire' }).then(() => loadSessions())`);
  assert.match(await js(`[...document.querySelectorAll('.session .name')].map(n => n.textContent).join(',')`), /Général/, 'un nom de session reste tel quel');
  await js(`api.vaultLock(); 0`);
  await waitFor(visible('#lock'));
  assert.equal(await js(`document.querySelector('#lock-title').textContent`), 'NovaTerm is locked');
  assert.equal(await js(`document.querySelector('#lock-btn').textContent`), 'Unlock');
  assert.equal(await js(`api.vaultUnlock('${NEW_MASTER}')`), true);
  await js(`afterUnlock()`);
});

test('langue — revenir au français restaure les textes d\'origine', async () => {
  await js(`changeLang('fr')`);
  assert.equal(await js(`document.documentElement.lang`), 'fr');
  assert.match(await js(`document.querySelector('#btn-sftp').textContent`), /Fichiers/);
  assert.equal(await js(`document.querySelector('#quick').placeholder`), 'Connexion rapide : utilisateur@hôte:port');
  assert.equal(JSON.parse(fs.readFileSync(path.join(USERDATA, 'settings.json'), 'utf8')).lang, 'fr', 'le choix est enregistré');
});

test('coffre — réinitialisation : exige la confirmation EFFACER', async () => {
  assert.equal(await js(`api.vaultReset('oui').then(() => 'EFFACÉ', () => 'refusé')`), 'refusé');
  assert.equal(await js(`api.vaultReset('EFFACER')`), true);
  assert.ok(!fs.existsSync(path.join(USERDATA, 'novaterm.vault')));
});

// =====================================================================
//  Exécution
// =====================================================================
async function run() {
  // Clé de Bob (protégée par passphrase) et faux serveur
  const bob = utils.generateKeyPairSync('ed25519', { passphrase: 'passphrase-de-bob', cipher: 'aes256-ctr', rounds: 16 });
  bobKeyPath = path.join(TMP, 'bob_ed25519');
  fs.writeFileSync(bobKeyPath, bob.private);
  hostKey1 = utils.generateKeyPairSync('ed25519').private;
  srv = await startServer({ hostKey: hostKey1, bobPublicKey: bob.public, sftpRoot: SFTP_ROOT });
  port = srv.port;

  let failed = 0;
  const t0 = Date.now();
  console.log(`\nNovaTerm — tests de bout en bout (faux serveur SSH sur 127.0.0.1:${port})\n`);
  for (const t of tests) {
    const start = Date.now();
    try {
      await Promise.race([t.fn(), sleep(30000).then(() => { throw new Error('Délai de 30 s dépassé'); })]);
      console.log(`  ✔ ${t.name} (${Date.now() - start} ms)`);
    } catch (e) {
      failed++;
      console.log(`  ✖ ${t.name}\n      → ${String(e.message || e).split('\n').join('\n        ')}`);
    }
  }
  console.log(`\n${tests.length - failed}/${tests.length} tests réussis en ${((Date.now() - t0) / 1000).toFixed(1)} s${failed ? ` — ${failed} ÉCHEC(S)` : ''}\n`);
  finished = true;
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch {}
  app.exit(failed ? 1 : 0);
}

// Si l'application se ferme avant la fin des tests, c'est un ÉCHEC (et pas un succès silencieux)
let finished = false;
app.on('before-quit', (e) => {
  if (finished) return;
  e.preventDefault();
  console.log('\n  ✖ L\'application s\'est fermée AVANT la fin des tests (fenêtre fermée ou plantage)\n');
  app.exit(1);
});

app.on('browser-window-created', (_e, w) => {
  w.on('closed', () => { if (!finished) console.log('  ✖ La fenêtre de test a été fermée pendant les tests'); });
  wc = w.webContents;
  wc.once('did-finish-load', () => setTimeout(() => run().catch((e) => { console.error(e); app.exit(1); }), 500));
});

require('../../src/main.js');
