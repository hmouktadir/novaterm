// Publie une nouvelle version de NovaTerm sur GitHub Releases :  npm run release
//
// 1. Vérifie que tout le code est enregistré (commit) et envoyé sur GitHub
// 2. Vérifie que la version n'a pas déjà été publiée (il faut l'augmenter dans package.json)
// 3. Lance tous les tests
// 4. Fabrique l'installateur et le publie avec latest.yml (utilisé par les mises à jour automatiques)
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

// 4. Fabrication + publication
step('Fabrication et envoi de l\'installateur…');
const r = spawnSync('npx', ['electron-builder', '--win', 'nsis', '--publish', 'always'], {
  cwd: ROOT, stdio: 'inherit', shell: true, env: { ...process.env, GH_TOKEN: token },
});
if (r.status !== 0) fail('La fabrication ou l\'envoi a échoué.');

console.log(`\n✔ NovaTerm ${version} publié : https://github.com/${owner}/${repo}/releases/tag/${tag}`);
console.log('  Les NovaTerm installés le téléchargeront automatiquement (au démarrage, puis toutes les 4 h).\n');
