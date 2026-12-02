// NovaTerm — navigateur de fichiers SFTP (panneau à droite du terminal)
// Réutilise la connexion SSH de l'onglet : aucun nouveau mot de passe à saisir.

const sico = (d) => `<svg class="ico" viewBox="0 0 24 24">${d}</svg>`;
const SI = {
  folder: sico('<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>'),
  file: sico('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>'),
  link: sico('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
  up: sico('<path d="m18 15-6-6-6 6"/>'),
  home: sico('<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .71-1.53l7-6a2 2 0 0 1 2.58 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  refresh: sico('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>'),
  newFolder: sico('<path d="M12 10v6M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>'),
  upload: sico('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>'),
  download: sico('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>'),
  eye: sico('<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>'),
  close: sico('<path d="M18 6 6 18M6 6l12 12"/>'),
  ok: sico('<path d="M20 6 9 17l-5-5"/>'),
  edit: sico('<path d="M12 20h9"/><path d="M16.38 3.62a1 1 0 0 1 3 3L7.37 18.64a2 2 0 0 1-.86.5l-2.87.84a.5.5 0 0 1-.62-.62l.84-2.87a2 2 0 0 1 .5-.86z"/>'),
  err: sico('<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>'),
};

const transfers = new Map(); // id -> infos du transfert (progression)
const sftpW = () => { const w = Number(localStorage.getItem('sftpWidth')); return w >= 280 && w <= 1000 ? w : 400; };

// ---------- Utilitaires ----------
function humanSize(n) {
  if (n == null) return '';
  const u = ['o', 'Ko', 'Mo', 'Go', 'To'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (i ? n.toFixed(n < 10 ? 1 : 0) : n) + ' ' + u[i];
}
function fmtDate(t) {
  if (!t) return '';
  const d = new Date(t * 1000);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(dateLocale(), { day: '2-digit', month: '2-digit', year: '2-digit' });
}
const pjoin = (dir, name) => (dir === '/' ? '' : dir.replace(/\/+$/, '')) + '/' + name;
function pparent(p) {
  const s = p.replace(/\/+$/, '');
  const i = s.lastIndexOf('/');
  return i <= 0 ? '/' : s.slice(0, i);
}
const isWinPath = (p) => /^\/[A-Za-z]:/.test(p);
// Commande « cd » adaptée au serveur (shell Unix ou cmd Windows)
function cdCommand(p) {
  if (isWinPath(p)) return `cd /d "${p.slice(1).replace(/\//g, '\\')}"`;
  return `cd '${p.replace(/'/g, "'\\''")}'`;
}
const isDirEntry = (e) => e.type === 'dir' || (e.type === 'link' && e.target === 'dir');

// ---------- Construction du panneau ----------
function ensurePanel(tab) {
  if (tab.sftp?.el) return tab.sftp;
  const sf = (tab.sftp = { open: false, path: null, home: null, entries: [], showHidden: localStorage.getItem('sftpHidden') === '1', filter: '', sel: null, loading: false, error: null });
  const p = el('div', { class: 'sftp hidden' });
  // Gabarit statique (aucune donnée du serveur n'est insérée en HTML)
  p.innerHTML = `
    <div class="sftp-resize" title="Glisser pour redimensionner"></div>
    <div class="sftp-head">
      <span class="sftp-title">${SI.folder}<b>Fichiers</b></span>
      <span class="sftp-host"></span>
      <button class="sbtn" data-a="close" title="Fermer (Ctrl+Shift+E)">${SI.close}</button>
    </div>
    <div class="sftp-bar">
      <button class="sbtn" data-a="up" title="Dossier parent (Retour arrière)">${SI.up}</button>
      <button class="sbtn" data-a="home" title="Dossier personnel">${SI.home}</button>
      <button class="sbtn" data-a="refresh" title="Actualiser (F5)">${SI.refresh}</button>
      <span class="sep"></span>
      <button class="sbtn" data-a="mkdir" title="Nouveau dossier">${SI.newFolder}</button>
      <button class="sbtn" data-a="upload" title="Envoyer des fichiers">${SI.upload}</button>
      <span class="spacer"></span>
      <button class="sbtn" data-a="hidden" title="Afficher les fichiers cachés">${SI.eye}</button>
    </div>
    <div class="sftp-crumbs"></div>
    <input class="sftp-path hidden" spellcheck="false" />
    <div class="sftp-filterbox"><input class="sftp-filter" placeholder="Filtrer ce dossier…" spellcheck="false" /></div>
    <div class="sftp-cols"><span>Nom</span><span>Taille</span><span>Modifié</span></div>
    <div class="sftp-list" tabindex="0"></div>
    <div class="sftp-foot"></div>
    <div class="sftp-transfers"></div>
    <div class="sftp-drop hidden"><div>${SI.upload}<b>Déposer pour envoyer</b><span class="sftp-drop-path"></span></div></div>`;
  sf.el = p;
  tab.pane.append(p);
  const q = (s) => p.querySelector(s);

  // Barre d'outils
  p.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'close') toggleSftp(tab, false);
    else if (a === 'up') sftpGo(tab, pparent(sf.path || '/'));
    else if (a === 'home') sftpGo(tab, sf.home || '.');
    else if (a === 'refresh') sftpGo(tab, sf.path || '.');
    else if (a === 'mkdir') sftpMkdir(tab);
    else if (a === 'upload') sftpUploadPick(tab);
    else if (a === 'hidden') { sf.showHidden = !sf.showHidden; localStorage.setItem('sftpHidden', sf.showHidden ? '1' : '0'); renderSftp(tab); }
  });

  // Fil d'Ariane : clic sur un dossier ; double-clic dans le vide → saisir un chemin
  q('.sftp-crumbs').addEventListener('dblclick', (e) => {
    if (e.target.closest('button')) return;
    const inp = q('.sftp-path');
    inp.value = sf.path || '';
    q('.sftp-crumbs').classList.add('hidden');
    inp.classList.remove('hidden');
    inp.focus(); inp.select();
  });
  q('.sftp-path').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); const v = e.target.value.trim(); hidePathInput(); if (v) sftpGo(tab, v); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hidePathInput(); }
  });
  q('.sftp-path').addEventListener('blur', () => hidePathInput());
  function hidePathInput() { q('.sftp-path').classList.add('hidden'); q('.sftp-crumbs').classList.remove('hidden'); }

  q('.sftp-filter').addEventListener('input', (e) => { sf.filter = e.target.value; renderSftp(tab); });
  q('.sftp-filter').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); e.target.value = ''; sf.filter = ''; renderSftp(tab); q('.sftp-list').focus(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); q('.sftp-list').focus(); moveSel(tab, 1); }
  });

  // Liste : sélection, ouverture, menu clic droit
  const list = q('.sftp-list');
  const rowEntry = (e) => { const r = e.target.closest('.sftp-row'); return r ? sf.view[Number(r.dataset.i)] : null; };
  list.addEventListener('click', (e) => { const en = rowEntry(e); sf.sel = en ? en.name : null; markSel(tab); });
  list.addEventListener('dblclick', (e) => { const en = rowEntry(e); if (en) openEntry(tab, en); });
  list.addEventListener('contextmenu', (e) => {
    e.preventDefault(); e.stopPropagation();
    const en = rowEntry(e);
    if (en) { sf.sel = en.name; markSel(tab); }
    showCtx(e.clientX, e.clientY, en ? entryMenu(tab, en) : folderMenu(tab));
  });
  list.addEventListener('keydown', (e) => {
    const en = sf.view?.find((x) => x.name === sf.sel);
    if (e.key === 'ArrowDown') { e.preventDefault(); moveSel(tab, 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(tab, -1); }
    else if (e.key === 'Enter' && en) { e.preventDefault(); openEntry(tab, en); }
    else if (e.key === 'Backspace') { e.preventDefault(); sftpGo(tab, pparent(sf.path || '/')); }
    else if (e.key === 'Delete' && en) { e.preventDefault(); sftpDelete(tab, en); }
    else if (e.key === 'F2' && en) { e.preventDefault(); sftpRename(tab, en); }
    else if (e.key === 'F5') { e.preventDefault(); sftpGo(tab, sf.path || '.'); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.altKey) { q('.sftp-filter').focus(); }
  });

  // Glisser-déposer depuis Windows → envoi dans le dossier affiché
  let depth = 0;
  const drop = q('.sftp-drop');
  p.addEventListener('dragenter', (e) => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); depth++; q('.sftp-drop-path').textContent = sf.path || ''; drop.classList.remove('hidden'); });
  p.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  p.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; drop.classList.add('hidden'); } });
  p.addEventListener('drop', async (e) => {
    e.preventDefault(); depth = 0; drop.classList.add('hidden');
    const paths = [...(e.dataTransfer?.files || [])].map((f) => api.pathForFile(f)).filter(Boolean);
    if (paths.length && sf.path) uploadResult(tab, sf.path, await api.sftpUpload(tab.connId, sf.path, paths, false).catch((x) => { toast(cleanErr(x), 'error'); return null; }));
  });

  // Redimensionnement (bord gauche)
  q('.sftp-resize').addEventListener('mousedown', (e) => {
    e.preventDefault();
    const right = tab.pane.getBoundingClientRect().right;
    const move = (ev) => { const w = Math.max(280, Math.min(1000, right - ev.clientX)); tab.pane.style.setProperty('--sftp-w', w + 'px'); };
    const up = () => {
      document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up);
      document.body.classList.remove('resizing');
      localStorage.setItem('sftpWidth', parseInt(getComputedStyle(tab.pane).getPropertyValue('--sftp-w')) || 400);
      safeFit(tab);
    };
    document.body.classList.add('resizing');
    document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
  });
  return sf;
}

// ---------- Affichage ----------
function renderSftp(tab) {
  const sf = tab.sftp;
  if (!sf?.el) return;
  const q = (s) => sf.el.querySelector(s);
  q('.sftp-host').textContent = tab.title;
  q('[data-a="hidden"]').classList.toggle('on', sf.showHidden);

  // Fil d'Ariane
  const crumbs = q('.sftp-crumbs');
  crumbs.innerHTML = '';
  if (sf.path) {
    const parts = sf.path.split('/').filter(Boolean);
    const root = el('button', { type: 'button', title: '/' }, '/');
    root.onclick = () => sftpGo(tab, '/');
    crumbs.append(root);
    parts.forEach((part, i) => {
      const target = '/' + parts.slice(0, i + 1).join('/');
      const b = el('button', { type: 'button', title: target, class: i === parts.length - 1 ? 'cur' : '' }, part);
      b.onclick = () => sftpGo(tab, target);
      if (i) crumbs.append(el('span', { class: 'crumb-sep' }, '/'));
      crumbs.append(b);
    });
    crumbs.scrollLeft = crumbs.scrollWidth;
  }

  // Liste
  const list = q('.sftp-list');
  list.innerHTML = '';
  const f = sf.filter.trim().toLowerCase();
  sf.view = sf.entries
    .filter((e) => (sf.showHidden || !e.name.startsWith('.')) && (!f || e.name.toLowerCase().includes(f)))
    .sort((a, b) => (isDirEntry(b) - isDirEntry(a)) || a.name.localeCompare(b.name, 'fr', { numeric: true, sensitivity: 'base' }));
  if (sf.error) {
    const retry = el('button', { class: 'btn', type: 'button' }, 'Réessayer');
    retry.onclick = () => sftpGo(tab, sf.path || '.');
    list.append(el('div', { class: 'sftp-msg err' }, sf.error, el('br'), retry));
  } else if (sf.loading && !sf.entries.length) {
    list.append(el('div', { class: 'sftp-msg' }, 'Chargement…'));
  } else if (!sf.view.length) {
    list.append(el('div', { class: 'sftp-msg' }, f ? `Aucun fichier ne correspond à « ${sf.filter} »` : 'Dossier vide — glisse des fichiers ici pour les envoyer'));
  }
  sf.view.forEach((e, i) => {
    const kind = isDirEntry(e) ? 'folder' : e.type === 'link' ? 'link' : 'file';
    const ico = el('span', { class: 'sftp-ico ' + kind });
    ico.innerHTML = SI[kind];
    const row = el('div', { class: 'sftp-row' + (e.name === sf.sel ? ' sel' : '') + (e.name.startsWith('.') ? ' dim' : ''), 'data-i': String(i), title: `${e.name}${e.perms ? '\n' + e.perms : ''}` },
      el('span', { class: 'sftp-name' }, ico, el('span', { class: 'nm' }, e.name), e.type === 'link' ? el('span', { class: 'lnk' }, '↗') : null),
      el('span', { class: 'sftp-size' }, isDirEntry(e) ? '' : humanSize(e.size)),
      el('span', { class: 'sftp-date' }, fmtDate(e.mtime)));
    list.append(row);
  });
  const nd = sf.view.filter(isDirEntry).length;
  q('.sftp-foot').textContent = sf.path ? `${nd} dossier${nd > 1 ? 's' : ''}, ${sf.view.length - nd} fichier${sf.view.length - nd > 1 ? 's' : ''}${sf.loading ? ' · chargement…' : ''}` : '';
  renderTransfers(tab);
}
function markSel(tab) {
  const sf = tab.sftp;
  sf.el.querySelectorAll('.sftp-row').forEach((r) => r.classList.toggle('sel', sf.view[Number(r.dataset.i)]?.name === sf.sel));
  sf.el.querySelector('.sftp-row.sel')?.scrollIntoView({ block: 'nearest' });
}
function moveSel(tab, d) {
  const sf = tab.sftp;
  if (!sf.view?.length) return;
  const i = sf.view.findIndex((x) => x.name === sf.sel);
  sf.sel = sf.view[Math.max(0, Math.min(sf.view.length - 1, i < 0 ? 0 : i + d))].name;
  markSel(tab);
}

function renderTransfers(tab) {
  const box = tab.sftp?.el?.querySelector('.sftp-transfers');
  if (!box) return;
  const mine = [...transfers.values()].filter((t) => t.connId === tab.connId);
  box.innerHTML = '';
  box.classList.toggle('hidden', !mine.length);
  for (const t of mine.slice(-6)) {
    const pct = t.total ? Math.round((t.transferred / t.total) * 100) : t.state === 'done' ? 100 : 0;
    const ico = el('span', { class: 'tr-ico ' + t.state });
    ico.innerHTML = t.state === 'done' ? SI.ok : t.state === 'error' ? SI.err : t.edit ? SI.edit : t.kind === 'up' ? SI.upload : SI.download;
    const bar = el('div', { class: 'tr-bar' }, el('i', { style: `width:${pct}%` }));
    const files = t.count > 1 ? ` · ${t.count} fichiers` : '';
    const info = t.state === 'error' ? t.error : t.state === 'done' ? (t.edit ? 'Enregistré sur le serveur' : t.kind === 'up' ? 'Envoyé' : 'Téléchargé') + ` · ${humanSize(t.total || t.transferred)}${files}` : `${pct} % · ${humanSize(t.transferred)} / ${humanSize(t.total)}${files}`;
    box.append(el('div', { class: 'tr ' + t.state, title: t.kind === 'up' ? `${t.local} → ${t.remote}` : `${t.remote} → ${t.local}` },
      ico, el('div', { class: 'tr-main' }, el('div', { class: 'tr-name' }, t.name), bar, el('div', { class: 'tr-info' }, info))));
  }
}

// ---------- Actions ----------
async function sftpGo(tab, dir) {
  const sf = tab.sftp;
  if (!tab.connId || tab.status !== 'ready') { sf.error = 'Connexion fermée — reconnecte l\'onglet pour voir les fichiers.'; return renderSftp(tab); }
  sf.loading = true;
  renderSftp(tab);
  try {
    const r = await api.sftpList(tab.connId, dir);
    if (r.path !== sf.path) { sf.sel = null; sf.filter = ''; sf.el.querySelector('.sftp-filter').value = ''; }
    sf.path = r.path; sf.entries = r.entries; sf.error = null;
    if (!sf.home) sf.home = r.path;
  } catch (e) {
    if (sf.path) toast(cleanErr(e), 'error'); else sf.error = cleanErr(e);
  }
  sf.loading = false;
  renderSftp(tab);
}
function openEntry(tab, en) {
  const p = pjoin(tab.sftp.path, en.name);
  if (isDirEntry(en)) sftpGo(tab, p); else sftpDownload(tab, p);
}
async function sftpDownload(tab, remote) {
  try { await api.sftpDownload(tab.connId, remote); } catch (e) { toast(cleanErr(e), 'error'); }
}
async function sftpUploadPick(tab, folders = false) {
  const sf = tab.sftp;
  if (!sf.path) return;
  try { uploadResult(tab, sf.path, await api.sftpUploadPick(tab.connId, sf.path, folders)); } catch (e) { toast(cleanErr(e), 'error'); }
}
// Édition directe : ouvre le fichier dans l'éditeur de Windows, chaque enregistrement est renvoyé
async function sftpEdit(tab, en) {
  const p = pjoin(tab.sftp.path, en.name);
  try {
    const r = await api.sftpEdit(tab.connId, p);
    toast(r.already ? `« ${en.name} » est déjà ouvert dans l'éditeur`
      : `« ${en.name} » ouvert dans ${r.editor === 'notepad' ? 'le Bloc-notes' : 'ton éditeur'} — chaque enregistrement est renvoyé sur le serveur`, 'ok');
  } catch (e) { toast(cleanErr(e), 'error'); }
}
async function uploadResult(tab, dir, r) {
  if (!r) return;
  if (r.skipped?.length) toast(`Ignoré (élément illisible) : ${r.skipped.join(', ')}`, 'error');
  if (r.conflicts?.length) {
    const shown = r.conflicts.slice(0, 12).join('\n') + (r.conflicts.length > 12 ? `\n… (+${r.conflicts.length - 12})` : '');
    const ok = await askUser({ title: 'Remplacer des fichiers ?', text: `${r.conflicts.length} fichier(s) existent déjà dans ${dir} :`, preview: shown, ok: 'Remplacer', danger: true });
    if (!ok) return;
    try { await api.sftpUpload(tab.connId, dir, r.files, true); } catch (e) { toast(cleanErr(e), 'error'); }
  }
}
async function sftpMkdir(tab) {
  const sf = tab.sftp;
  const r = await askUser({ title: 'Nouveau dossier', text: `Dans ${sf.path}`, prompts: [{ prompt: 'Nom du dossier', echo: true }], ok: 'Créer' });
  if (!r || !r[0].trim()) return;
  try { await api.sftpMkdir(tab.connId, sf.path, r[0].trim()); sf.sel = r[0].trim(); await sftpGo(tab, sf.path); }
  catch (e) { toast(cleanErr(e), 'error'); }
}
async function sftpRename(tab, en) {
  const sf = tab.sftp;
  const r = await askUser({ title: 'Renommer', prompts: [{ prompt: 'Nouveau nom', echo: true, value: en.name }], ok: 'Renommer' });
  if (!r || !r[0].trim() || r[0].trim() === en.name) return;
  try { await api.sftpRename(tab.connId, pjoin(sf.path, en.name), r[0].trim()); sf.sel = r[0].trim(); await sftpGo(tab, sf.path); }
  catch (e) { toast(cleanErr(e), 'error'); }
}
async function sftpDelete(tab, en) {
  const sf = tab.sftp;
  const p = pjoin(sf.path, en.name);
  const dir = en.type === 'dir';
  const ok = await askUser({ title: dir ? 'Supprimer le dossier ?' : 'Supprimer le fichier ?', text: 'Cette action est définitive : il n\'y a pas de corbeille sur le serveur.', preview: p, ok: 'Supprimer', danger: true, tone: 'danger' });
  if (!ok) return;
  try {
    await api.sftpDelete(tab.connId, p, false);
  } catch (e) {
    const msg = cleanErr(e);
    if (!dir || !/non vide|refusée par le serveur/.test(msg)) return toast(msg, 'error');
    const again = await askUser({ title: 'Le dossier n\'est pas vide', text: 'Supprimer le dossier ET TOUT SON CONTENU (sous-dossiers compris) ?', preview: p, ok: 'Tout supprimer', danger: true, tone: 'danger' });
    if (!again) return;
    try { const n = await api.sftpDelete(tab.connId, p, true); toast(`${n} élément(s) supprimé(s)`); }
    catch (x) { toast(cleanErr(x), 'error'); }
  }
  sf.sel = null;
  await sftpGo(tab, sf.path);
}
function sendCd(tab, p) {
  if (!tab.connId || tab.status !== 'ready') return;
  tab.term.paste(cdCommand(p));
  api.write(tab.connId, '\r');
  tab.term.focus();
}
function entryMenu(tab, en) {
  const p = pjoin(tab.sftp.path, en.name);
  const dir = isDirEntry(en);
  return [
    [dir ? 'Ouvrir' : 'Télécharger…', () => openEntry(tab, en)],
    ...(dir ? [['Télécharger le dossier…', () => sftpDownload(tab, p)], ['Ouvrir dans le terminal', () => sendCd(tab, p)]]
      : [['Modifier (édition directe)', () => sftpEdit(tab, en)]]),
    ['Renommer… (F2)', () => sftpRename(tab, en)],
    ['Copier le chemin', () => { api.writeClipboard(p); toast('Chemin copié'); }],
    ['—'],
    ['Supprimer… (Suppr)', () => sftpDelete(tab, en), 'danger'],
  ];
}
function folderMenu(tab) {
  const p = tab.sftp.path;
  return [
    ['Nouveau dossier…', () => sftpMkdir(tab)],
    ['Envoyer des fichiers…', () => sftpUploadPick(tab)],
    ['Envoyer un dossier…', () => sftpUploadPick(tab, true)],
    ['Actualiser (F5)', () => sftpGo(tab, p || '.')],
    ['—'],
    ['Ouvrir ce dossier dans le terminal', () => sendCd(tab, p)],
    ['Copier le chemin', () => { api.writeClipboard(p); toast('Chemin copié'); }],
  ];
}

// ---------- Ouverture / fermeture ----------
function toggleSftp(tab = state.tabs.get(state.active), force) {
  if (!tab) return;
  const sf = ensurePanel(tab);
  const open = force ?? !sf.open;
  if (open && tab.status !== 'ready') return toast('Connecte-toi d\'abord au serveur', 'error');
  sf.open = open;
  tab.pane.style.setProperty('--sftp-w', sftpW() + 'px');
  tab.pane.classList.toggle('with-sftp', open);
  sf.el.classList.toggle('hidden', !open);
  updateStatusbar();
  requestAnimationFrame(() => safeFit(tab));
  if (open) {
    if (!sf.path) sftpGo(tab, '.'); else renderSftp(tab);
    setTimeout(() => sf.el.querySelector('.sftp-list').focus(), 30);
  } else {
    tab.term.focus();
  }
}
// Appelé par setStatus() : connexion perdue / rétablie
function onTabStatusSftp(tab) {
  if (!tab.sftp?.open) return;
  if (tab.status === 'ready') sftpGo(tab, tab.sftp.path || '.');
  else if (tab.status === 'closed') { tab.sftp.error = 'Connexion fermée — reconnecte l\'onglet pour voir les fichiers.'; renderSftp(tab); }
}

// ---------- Transferts ----------
let refreshTimer = null;
api.onTransfer((t) => {
  const prev = transfers.get(t.id);
  transfers.set(t.id, t);
  const tab = state.byConn.get(t.connId);
  if (tab?.sftp?.open) renderTransfers(tab);
  if (prev?.state === 'running' || !prev) {
    if (t.state === 'done') {
      toast(`${t.edit ? 'Enregistré sur le serveur' : t.kind === 'up' ? 'Envoyé' : 'Téléchargé'} : ${t.name}`, 'ok');
      // Fichier envoyé dans le dossier affiché → on actualise la liste
      if (t.kind === 'up' && !t.edit && tab?.sftp?.open && pparent(t.remote) === tab.sftp.path) {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => sftpGo(tab, tab.sftp.path), 300);
      }
    } else if (t.state === 'error') {
      toast(`Échec : ${t.name} — ${t.error}`, 'error');
    }
  }
  if (t.state !== 'running') setTimeout(() => { transfers.delete(t.id); const tb = state.byConn.get(t.connId); if (tb?.sftp?.open) renderTransfers(tb); }, 8000);
});

// ---------- Raccourcis ----------
$('#btn-sftp').addEventListener('click', () => toggleSftp());
document.addEventListener('keydown', (e) => {
  if (state.locked || !(e.ctrlKey && e.shiftKey && e.code === 'KeyE')) return;
  e.preventDefault(); e.stopPropagation();
  if (document.querySelector('.modal:not(.hidden)')) return;
  toggleSftp();
}, true);
// Un fichier lâché ailleurs que sur le panneau ne doit rien faire
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => e.preventDefault());
