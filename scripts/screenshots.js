// Génère les captures d'écran du README (npm run screenshots) avec la vraie application + le faux serveur de test.
// Données d'exemple uniquement (domaines exemple.ma) — aucune donnée réelle.
const { app } = require('electron');
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
// Langue des captures : NOVATERM_LANG=en npm run screenshots → docs/screenshots/en/
const LANG = process.env.NOVATERM_LANG === 'en' ? 'en' : 'fr';
const OUT = path.join(ROOT, 'docs', 'screenshots', ...(LANG === 'en' ? ['en'] : []));
const G = (fr, en) => (LANG === 'en' ? en : fr);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'novaterm-shots-'));
app.setPath('userData', path.join(TMP, 'ud'));
fs.mkdirSync(path.join(TMP, 'ud'), { recursive: true });
fs.writeFileSync(path.join(TMP, 'ud', 'settings.json'), JSON.stringify({ lang: LANG }));
const { startServer } = require(path.join(ROOT, 'test/e2e/ssh-server.js'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Arborescence SFTP d'exemple
const SR = path.join(TMP, 'sftp');
for (const d of ['app/public', 'backups', 'logs', 'scripts', '.config']) fs.mkdirSync(path.join(SR, d), { recursive: true });
const files = { 'docker-compose.yml': 2140, 'README.md': 4810, 'deploy.sh': 1320, '.env.example': 410, 'nginx.conf': 3020, 'backup-2026-11-30.tar.gz': 48_500_000 };
for (const [f, n] of Object.entries(files)) fs.writeFileSync(path.join(SR, f), Buffer.alloc(n, 120));

const E = '\x1b[';
const prompt = (u, h) => `${E}1;32m${u}@${h}${E}0m:${E}1;34m~${E}0m$ `;
function webOutput() {
  const p = prompt('deploy', 'web-prod-01');
  return [
    `${E}90mWelcome to Ubuntu 24.04.1 LTS (GNU/Linux 6.8.0-49-generic x86_64)${E}0m`,
    '',
    `${p}uptime`,
    ' 11:42:07 up 23 days,  4:12,  1 user,  load average: 0.08, 0.12, 0.10',
    `${p}df -h /`,
    `${E}1mFilesystem      Size  Used Avail Use% Mounted on${E}0m`,
    '/dev/sda1        80G   31G   46G  41% /',
    `${p}systemctl status nginx --no-pager`,
    `${E}1;32m●${E}0m nginx.service - A high performance web server and a reverse proxy server`,
    '     Loaded: loaded (/lib/systemd/system/nginx.service; enabled; preset: enabled)',
    `     Active: ${E}1;32mactive (running)${E}0m since Mon 2026-11-09 07:30:12 UTC; 3 weeks 2 days ago`,
    '   Main PID: 812 (nginx)',
    '      Tasks: 5 (limit: 9406)',
    '     Memory: 14.2M',
    `${p}docker ps --format "table {{.Names}}\\t{{.Status}}"`,
    `${E}1mNAMES          STATUS${E}0m`,
    `app-web-1      Up 3 weeks ${E}32m(healthy)${E}0m`,
    `app-worker-1   Up 3 weeks ${E}32m(healthy)${E}0m`,
    `app-redis-1    Up 3 weeks`,
    `${p}ls`,
    `${E}1;34mapp${E}0m  ${E}1;34mbackups${E}0m  ${E}31mbackup-2026-11-30.tar.gz${E}0m  docker-compose.yml  ${E}1;32mdeploy.sh${E}0m  ${E}1;34mlogs${E}0m  README.md`,
    p,
  ].join('\r\n');
}
function dbOutput() {
  const p = prompt('postgres', 'db-prod');
  return [`${p}psql -c "select count(*) from orders;"`, ' count', '-------', ' 18342', '(1 row)', '', p].join('\r\n');
}

app.on('browser-window-created', (_e, w) => {
  const wc = w.webContents;
  wc.on('console-message', (e) => { if (e.level === 'error') console.log('[console]', e.message); });
  const js = (s) => wc.executeJavaScript(s);
  const shot = async (name) => {
    await sleep(350);
    const img = await wc.capturePage();
    fs.writeFileSync(path.join(OUT, name), img.resize({ width: 1280, quality: 'best' }).toPNG());
    console.log('✔', name);
  };
  const waitFor = async (expr, t = 8000) => { const end = Date.now() + t; while (Date.now() < end) { if (await js(`!!(${expr})`).catch(() => false)) return; await sleep(80); } throw new Error('attente : ' + expr); };

  wc.once('did-finish-load', async () => {
    try {
      fs.mkdirSync(OUT, { recursive: true });
      w.setContentSize(1280, 780);
      const srv = await startServer({ sftpRoot: SR });
      await sleep(500);

      // 1. Écran de création du mot de passe maître
      await js(`document.querySelector('#lock-pw').value = 'Maitre#Nova2026'; document.querySelector('#lock-pw').dispatchEvent(new Event('input')); document.querySelector('#lock-pw2').value = 'Maitre#Nova2026'; document.querySelector('#lock-ack-cb').checked = true; 0`);
      await shot('01-coffre.png');

      await js(`api.vaultCreate('Maitre#Nova2026').then(() => api.setSettings({ saveSecrets: true })).then(() => afterUnlock())`);
      const sessions = [
        ['web-prod-01', 'deploy', 'web-prod-01.exemple.ma', 'Production', '#f87171'],
        ['web-prod-02', 'deploy', 'web-prod-02.exemple.ma', 'Production', '#f87171'],
        ['db-prod', 'postgres', 'db-prod.interne', 'Production', '#fbbf24'],
        ['staging', 'deploy', 'staging.exemple.ma', G('Préproduction', 'Staging'), '#22d3ee'],
        ['ci-runner', 'gitlab', '10.0.4.12', G('Préproduction', 'Staging'), '#34d399'],
        ['Raspberry Pi', 'pi', '192.168.1.50', G('Maison', 'Home'), '#c084fc'],
        ['NAS', 'admin', 'nas.local', G('Maison', 'Home'), '#94a3b8'],
      ];
      for (const [name, user, host, group, color] of sessions) {
        await js(`api.saveSession(${JSON.stringify({ name, username: user, host, group, color, auth: user === 'gitlab' ? 'key' : 'password', keyPath: user === 'gitlab' ? 'C:/Users/exemple/.ssh/id_ed25519' : '' })})`);
      }
      await js(`loadSessions()`);

      // 2. Connexion réelle au faux serveur → question sur l'empreinte
      await js(`(() => { const q = document.querySelector('#quick'); q.value = 'alice@127.0.0.1:${srv.port}'; q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(); 0`);
      await waitFor(`!document.querySelector('#modal-pw').classList.contains('hidden')`);
      await js(`(() => { const f = document.querySelector('#form-pw'); f.pw.value = 'secret'; f.requestSubmit(); })(); 0`);
      await waitFor(`!document.querySelector('#modal-ask').classList.contains('hidden')`);
      await js(`(() => {
        const t = state.tabs.get(state.active); t.title = 'web-prod-01'; t.tabEl.querySelector('.tab-title').textContent = 'web-prod-01'; t.tabEl.querySelector('.tab-color').style.background = '#f87171';
        document.querySelector('#ask-title').textContent = '${G('Première connexion à', 'First connection to')} web-prod-01.exemple.ma:22';
      })(); 0`);
      await shot('05-empreinte.png');
      await js(`[...document.querySelectorAll('#ask-choices button')].pop().click(); 0`);
      await waitFor(`state.tabs.get(state.active)?.status === 'ready'`);
      const ids = await js(`JSON.stringify(Object.fromEntries(state.sessions.map(s => [s.name, s.id])))`).then(JSON.parse);
      await js(`(() => { const t = state.tabs.get(state.active); t.target = { sessionId: '${ids['web-prod-01']}' }; t.term.reset(); t.term.write(${JSON.stringify(webOutput())}); state.selected = '${ids['web-prod-01']}'; renderSessions(); updateStatusbar(); })(); 0`);
      const firstTab = await js(`state.active`);

      // 2e onglet (db-prod)
      await js(`(() => { const q = document.querySelector('#quick'); q.value = 'alice@127.0.0.1:${srv.port}'; q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(); 0`);
      await waitFor(`!document.querySelector('#modal-pw').classList.contains('hidden')`);
      await js(`(() => { const f = document.querySelector('#form-pw'); f.pw.value = 'secret'; f.requestSubmit(); })(); 0`);
      await waitFor(`state.tabs.get(state.active)?.status === 'ready'`);
      await js(`(() => { const t = state.tabs.get(state.active); t.title = 'db-prod'; t.tabEl.querySelector('.tab-title').textContent = 'db-prod'; t.tabEl.querySelector('.tab-color').style.background = '#fbbf24'; t.target = { sessionId: '${ids['db-prod']}' }; t.term.reset(); t.term.write(${JSON.stringify(dbOutput())}); })(); 0`);
      await js(`activate('${firstTab}'); renderSessions(); 0`);
      await sleep(300);

      // 3. Vue principale (thème Midnight) puis thème clair
      await shot('02-principal.png');
      await js(`applyTheme('paper'); 0`);
      await shot('08-theme-clair.png');
      await js(`applyTheme('aurora'); 0`);
      await shot('09-theme-aurora.png');
      await js(`applyTheme('midnight'); 0`);

      // 4. Palette Ctrl+K
      await js(`openPalette(); 0`);
      await sleep(300);
      await shot('03-palette.png');
      await js(`(() => { const i = document.querySelector('#pal-input'); i.value = '!serv'; i.dispatchEvent(new Event('input')); })(); 0`);
      await shot('03b-palette-commandes.png');
      await js(`closePalette(); 0`);

      // 5. Navigateur SFTP
      await js(`toggleSftp(state.tabs.get('${firstTab}'), true); 0`);
      await waitFor(`state.tabs.get('${firstTab}').sftp.entries.length > 0`);
      await js(`(() => {
        const t = state.tabs.get('${firstTab}'); t.sftp.sel = 'docker-compose.yml'; markSel(t);
        transfers.set('a', { id: 'a', kind: 'up', connId: t.connId, name: 'release-2026.12.02.tar.gz', transferred: 31457280, total: 52428800, state: 'running' });
        transfers.set('b', { id: 'b', kind: 'down', connId: t.connId, name: 'access.log', transferred: 2048000, total: 2048000, state: 'done' });
        t.sftp.el.querySelector('.sftp-host').textContent = 'web-prod-01';
        renderTransfers(t);
      })(); 0`);
      await shot('04-sftp.png');
      await js(`transfers.clear(); toggleSftp(state.tabs.get('${firstTab}'), false); 0`);

      // 6. Formulaire de session
      await js(`openSessionModal(); 0`);
      await js(`(() => { const f = document.querySelector('#form-session'); f.name.value = 'web-prod-03'; f.group.value = 'Production'; f.host.value = 'web-prod-03.exemple.ma'; f.username.value = 'deploy'; setColor('#f87171'); })(); 0`);
      await shot('06-session.png');
      await js(`closeModals(); 0`);

      // 7. Réglages de sécurité
      await js(`openSettings(); 0`);
      await shot('07-securite.png');
      await js(`closeModals(); 0`);

      // 8. Écran verrouillé
      await js(`api.vaultLock(); 0`);
      await waitFor(`!document.querySelector('#lock').classList.contains('hidden')`);
      await shot('10-verrouille.png');

      srv.close();
      app.exit(0);
    } catch (e) {
      console.error('ÉCHEC', e);
      app.exit(1);
    }
  });
});
require(path.join(ROOT, 'src/main.js'));
