// NovaTerm — mises à jour automatiques (affichage)
// Le moteur vérifie GitHub au démarrage puis toutes les 4 h et télécharge en arrière-plan.
// Ici : indicateur dans la barre d'état, bouton « Redémarrer », infos dans les réglages.

const upd = { s: null };

function describeUpdate(s) {
  switch (s?.state) {
    case 'dev': return 'Les mises à jour automatiques fonctionnent uniquement dans la version installée.';
    case 'checking': return 'Recherche d\'une nouvelle version…';
    case 'latest': return 'NovaTerm est à jour.';
    case 'downloading': return `Téléchargement de la version ${s.version} en arrière-plan… ${s.percent || 0} %`;
    case 'ready': return `La version ${s.version} est prête : redémarre NovaTerm pour l'installer.`;
    case 'error': return `Vérification impossible pour le moment (${s.error || 'erreur inconnue'}).`;
    default: return 'Vérification automatique au démarrage, puis toutes les 4 heures.';
  }
}

function renderUpdate(s) {
  if (!s) return;
  upd.s = s;
  const b = $('#btn-update');
  const show = s.state === 'downloading' || s.state === 'ready';
  b.classList.toggle('hidden', !show);
  b.classList.toggle('ready', s.state === 'ready');
  b.disabled = s.state !== 'ready';
  b.querySelector('span').textContent = s.state === 'ready'
    ? `Mise à jour ${s.version} prête — Redémarrer`
    : `Mise à jour ${s.version || ''} · ${s.percent || 0} %`;
  b.title = describeUpdate(s);
  $('#app-version').textContent = s.current ? `version ${s.current}` : '';
  $('#upd-info').textContent = describeUpdate(s);
  $('#btn-check-update').disabled = s.state === 'checking' || s.state === 'downloading';
}

async function installUpdate() {
  const s = upd.s;
  if (s?.state !== 'ready') return;
  const open = [...state.tabs.values()].filter((t) => t.status === 'ready').length;
  const ok = await askUser({
    title: `Installer NovaTerm ${s.version} ?`,
    text: 'NovaTerm va se fermer, installer la mise à jour puis se rouvrir tout seul. Tes sessions et ton coffre sont conservés.'
      + (open ? `\n\n${open} connexion${open > 1 ? 's' : ''} ouverte${open > 1 ? 's' : ''} ser${open > 1 ? 'ont' : 'a'} fermée${open > 1 ? 's' : ''}.` : ''),
    ok: 'Redémarrer et mettre à jour',
  });
  if (ok) api.updateInstall();
}

async function checkUpdate() {
  $('#upd-info').textContent = describeUpdate({ state: 'checking' });
  const s = await api.updateCheck().catch(() => null);
  renderUpdate(s);
  if (s?.state === 'latest') toast('NovaTerm est à jour', 'ok');
  else if (s?.state === 'dev') toast('Mises à jour disponibles uniquement dans la version installée');
}

api.onUpdate((s) => {
  const prev = upd.s?.state;
  renderUpdate(s);
  if (s.state === 'ready' && prev !== 'ready') toast(`Mise à jour ${s.version} téléchargée — clique en bas à droite pour l'installer`, 'ok');
});
api.updateStatus().then(renderUpdate).catch(() => {});
$('#btn-update').addEventListener('click', installUpdate);
$('#btn-check-update').addEventListener('click', checkUpdate);
