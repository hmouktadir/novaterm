// Publie une nouvelle version de NovaTerm sur GitHub Releases :  npm run release
//
// 1. Vérifie que tout le code est enregistré (commit) et envoyé sur GitHub
// 2. Vérifie que la version n'a pas déjà été publiée (il faut l'augmenter dans package.json)
// 3. Lance tous les tests
// 4. Fabrique l'installateur et vérifie latest.yml (utilisé par les mises à jour automatiques)
// 5. Publie la Release avec l'installateur, son blockmap et latest.yml
//
// Le jeton GitHub est lu depuis l'outil `gh` (gh auth login) et n'est jamais affiché.
const { execSync, spawnSync } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const run = (cmd) => execSync(cmd, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const fail = (msg) => { console.error(`\n✖ ${msg}\n`); process.exit(1); };
const step = (msg) => console.log(`\n▶ ${msg}`);

const { version, build } = require(path.join(ROOT, 'package.json'));
const { owner, repo } = build.publish[0];
const tag = `v${version}`;

step(`Publication de NovaTerm ${version} sur github.com/${owner}/${repo}`);

// 1. Code enregistré et envoyé
if (run('git status --porcelain')) fail('Des modifications ne sont pas enregistrées : fais un commit avant de publier.');
run('git fetch -q origin');
if (run('git rev-parse HEAD') !== run('git rev-parse @{u}')) fail('Le code local et GitHub sont différents : fais `git push` (ou `git pull`) avant de publier.');

// 2. Version pas encore publiée
let token;
try { token = run('gh auth token'); } catch { fail('Outil gh non connecté : lance `gh auth login`.'); }
const exists = spawnSync('gh', ['release', 'view', tag, '--repo', `${owner}/${repo}`], { cwd: ROOT, stdio: 'ignore', shell: true }).status === 0;
if (exists) fail(`La version ${tag} existe déjà. Augmente "version" dans package.json (ex. 0.2.1), fais un commit, puis relance.`);

// 3. Tests
step('Tests (npm test)…');
if (spawnSync('npm', ['test'], { cwd: ROOT, stdio: 'inherit', shell: true }).status !== 0) fail('Des tests échouent : publication annulée.');

// 4. Fabrication (sans envoi : electron-builder peut lancer deux envois en parallèle et échouer)
step('Fabrication de l\'installateur…');
const fs = require('fs');
const dist = path.join(ROOT, 'dist');
const exe = path.join(dist, `NovaTerm-Setup-${version}.exe`);
const files = [exe, `${exe}.blockmap`, path.join(dist, 'latest.yml')];
for (const f of files) fs.rmSync(f, { force: true }); // pas de fichier d'une fabrication précédente
const b = spawnSync('npx', ['electron-builder', '--win', 'nsis', '--publish', 'never'], { cwd: ROOT, stdio: 'inherit', shell: true });
if (b.status !== 0) fail('La fabrication a échoué.');
for (const f of files) if (!fs.existsSync(f)) fail(`Fichier manquant après la fabrication : ${path.basename(f)}`);

// latest.yml doit décrire exactement cet installateur (c'est ce que lisent les NovaTerm installés)
const sha512 = require('crypto').createHash('sha512').update(fs.readFileSync(exe)).digest('base64');
const yml = fs.readFileSync(files[2], 'utf8');
if (!yml.includes(`version: ${version}`) || !yml.includes(sha512)) fail('latest.yml ne correspond pas à l\'installateur fabriqué.');
const sha256 = require('crypto').createHash('sha256').update(fs.readFileSync(exe)).digest('hex');

// 5. Publication en une seule fois (Release + 3 fichiers), notes générées depuis les commits
step('Publication sur GitHub…');
const notes = [
  `## Installation`,
  `Télécharger **NovaTerm-Setup-${version}.exe** ci-dessous et le lancer (SmartScreen : *Informations complémentaires → Exécuter quand même*).`,
  `Les NovaTerm déjà installés (0.2.0 ou plus) se mettent à jour automatiquement.`,
  ``,
  `SHA-256 : \`${sha256}\``,
].join('\n');
const notesFile = path.join(require('os').tmpdir(), `novaterm-notes-${version}.md`);
fs.writeFileSync(notesFile, notes);
// Sans shell : chaque argument est transmis tel quel (chemins avec espaces, retours à la ligne…)
const p = spawnSync('gh', ['release', 'create', tag, ...files, '--repo', `${owner}/${repo}`,
  '--title', `NovaTerm ${version}`, '--notes-file', notesFile, '--generate-notes', '--latest'],
{ cwd: ROOT, stdio: 'inherit' });
fs.rmSync(notesFile, { force: true });
if (p.status !== 0) fail('L\'envoi sur GitHub a échoué.');

console.log(`\n✔ NovaTerm ${version} publié : https://github.com/${owner}/${repo}/releases/tag/${tag}`);
console.log('  Les NovaTerm installés le téléchargeront automatiquement (au démarrage, puis toutes les 4 h).\n');
