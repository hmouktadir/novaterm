// NovaTerm — palette de commandes (Ctrl+K)
// Serveurs, onglets, commandes enregistrées (snippets) et actions, avec recherche approximative.
// Préfixes : @ serveurs · ! commandes · > actions

const svg = (d) => `<svg class="ico" viewBox="0 0 24 24">${d}</svg>`;
const PAL_ICONS = {
  server: svg('<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/>'),
  tab: svg('<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>'),
  cmd: svg('<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>'),
  plus: svg('<path d="M5 12h14M12 5v14"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  save: svg('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>'),
  lock: svg('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  key: svg('<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>'),
  theme: svg('<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>'),
  text: svg('<path d="M4 7V4h16v3M9 20h6M12 4v16"/>'),
  close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  refresh: svg('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>'),
  clear: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m6 6 1 14h10l1-14"/>'),
  next: svg('<path d="m9 18 6-6-6-6"/>'),
  folder: svg('<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>'),
};

const pal = { open: false, flat: [], sel: 0, snippets: [], lastVals: {}, prev: null };
const PREFIXES = { '@': 'Serveurs', '!': 'Commandes', '>': 'Actions' };

// ---------- Recherche approximative ----------
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function fuzzy(q, text) {
  if (!q) return { score: 0, idx: [] };
  const t = norm(text), n = norm(q);
  const sub = t.indexOf(n);
  if (sub >= 0) {
    const idx = [...Array(n.length).keys()].map((i) => i + sub);
    return { score: 100 - sub + (sub === 0 || /[\s@._\-/]/.test(t[sub - 1]) ? 40 : 0) + n.length * 2, idx };
  }
  let ti = 0, score = 0, prev = -2; const idx = [];
  for (const ch of n) {
    if (ch === ' ') continue;
    ti = t.indexOf(ch, ti);
    if (ti < 0) return null;
    score += ti === prev + 1 ? 6 : 1;
    if (ti === 0 || /[\s@._\-/]/.test(t[ti - 1])) score += 4;
    idx.push(ti); prev = ti; ti++;
  }
  return { score, idx };
}

// ---------- Construction des éléments ----------
function palItems() {
  const items = [];
  const tab = state.tabs.get(state.active);
  const labels = { connecting: tr('Connexion…'), ready: tr('Connecté'), closed: tr('Déconnecté') };

  for (const t of state.tabs.values()) {
    items.push({ group: tr('Onglets ouverts'), type: '@', icon: 'tab', color: t.color, title: t.title, sub: labels[t.status],
      hint: t.id === state.active ? tr('actif') : '', run: () => activate(t.id) });
  }
  for (const s of state.sessions) {
    const open = [...state.tabs.values()].find((t) => t.target.sessionId === s.id && t.status !== 'closed');
    items.push({ group: tr('Serveurs'), type: '@', kind: 'session', icon: 'server', color: s.color, title: s.name,
      sub: `${s.username}@${s.host}${s.port !== 22 ? ':' + s.port : ''} · ${s.group}`,
      search: `${s.name} ${s.username}@${s.host} ${s.group}`, hint: open ? tr('ouvert') : '',
      run: (m) => (open && !m.shift ? activate(open.id) : openTab({ sessionId: s.id }, s.name, s.color)) });
  }
  for (const sn of pal.snippets) {
    items.push({ group: tr('Commandes enregistrées'), type: '!', kind: 'snippet', snippet: sn, icon: 'cmd', title: tr(sn.name),
      sub: sn.command.split('\n')[0] + (sn.command.includes('\n') ? ' …' : ''), search: `${tr(sn.name)} ${sn.name} ${sn.command}`,
      run: (m) => runSnippet(sn, m.ctrl) });
  }

  const A = (title, icon, run, hint = '') => items.push({ group: tr('Actions'), type: '>', icon, title: tr(title), run, hint: tr(hint) });
  A('Nouvelle session', 'plus', () => openSessionModal(), 'Ctrl+Shift+N');
  A('Connexion rapide…', 'arrow', () => $('#quick').focus());
  A('Enregistrer une nouvelle commande', 'save', () => saveSnippetFlow());
  const selection = tab?.term.getSelection().trim();
  if (selection) A('Enregistrer la sélection comme commande', 'save', () => saveSnippetFlow(null, selection));
  if (tab?.status === 'ready') A(tab.sftp?.open ? 'Fermer le navigateur de fichiers' : 'Fichiers du serveur (SFTP)', 'folder', () => toggleSftp(tab), 'Ctrl+Shift+E');
  if (tab) {
    if (tab.status === 'closed') A(`Reconnecter « ${tab.title} »`, 'refresh', () => connect(tab));
    A("Effacer l'écran du terminal", 'clear', () => { tab.term.clear(); tab.term.focus(); });
    A("Fermer l'onglet", 'close', () => closeTab(tab.id), 'Ctrl+Shift+W');
  }
  if (state.tabs.size > 1) A('Onglet suivant', 'next', () => cycleTab(1), 'Ctrl+Tab');
  if (upd.s?.state === 'ready') A(`Installer la mise à jour ${upd.s.version}`, 'refresh', () => installUpdate());
  else A('Rechercher des mises à jour', 'refresh', () => checkUpdate());
  A('Verrouiller NovaTerm', 'lock', () => api.vaultLock(), 'Ctrl+Shift+L');
  A('Sécurité et réglages', 'gear', () => openSettings());
  A('Générer une clé SSH', 'key', () => generateKeyFlow());
  for (const [k, t] of Object.entries(THEMES)) A(`Thème : ${t.label}`, 'theme', () => applyTheme(k), state.theme === k ? '✓ actuel' : '');
  A('Agrandir le texte', 'text', () => setFont(state.fontSize + 1), 'Ctrl+=');
  A('Réduire le texte', 'text', () => setFont(state.fontSize - 1), 'Ctrl+-');
  A('Taille du texte par défaut', 'text', () => setFont(14), 'Ctrl+0');
  return items;
}

// ---------- Affichage ----------
function palParse() {
  const v = $('#pal-input').value;
  const p = PREFIXES[v[0]] ? v[0] : '';
  return { prefix: p, q: (p ? v.slice(1) : v).trim() };
}
function highlight(text, idx) {
  const frag = document.createDocumentFragment();
  const set = new Set(idx);
  let buf = '', inMark = false;
  const flush = () => { if (!buf) return; frag.append(inMark ? el('mark', {}, buf) : document.createTextNode(buf)); buf = ''; };
  [...text].forEach((ch, i) => { const m = set.has(i); if (m !== inMark) { flush(); inMark = m; } buf += ch; });
  flush();
  return frag;
}
function palRender() {
  const { prefix, q } = palParse();
  $('#pal-mode').textContent = prefix ? tr(PREFIXES[prefix]) : '';
  $('#pal-mode').classList.toggle('hidden', !prefix);
  document.querySelectorAll('#pal-filters button').forEach((b) => b.classList.toggle('on', b.dataset.p === prefix));

  const groups = new Map();
  for (const it of palItems()) {
    if (prefix && it.type !== prefix) continue;
    const mt = fuzzy(q, it.title), ms = q ? fuzzy(q, it.search || it.sub || '') : null;
    if (q && !mt && !ms) continue;
    it.score = Math.max(mt ? mt.score + 10 : 0, ms ? ms.score : 0);
    it.idx = mt ? mt.idx : [];
    if (!groups.has(it.group)) groups.set(it.group, []);
    groups.get(it.group).push(it);
  }
  let ordered = [...groups.entries()];
  if (q) {
    for (const [, arr] of ordered) arr.sort((a, b) => b.score - a.score);
    ordered.sort((a, b) => b[1][0].score - a[1][0].score);
  }

  const list = $('#pal-list');
  list.innerHTML = '';
  pal.flat = [];
  for (const [g, arr] of ordered) {
    list.append(el('div', { class: 'pal-sec' }, g));
    for (const it of arr) {
      const i = pal.flat.length;
      const ico = el('div', { class: 'pal-ico' + (it.color ? ' dot' : ''), style: it.color ? `--c:${it.color}` : '' });
      ico.innerHTML = PAL_ICONS[it.icon] || '';
      const row = el('div', { class: 'pal-item', 'data-i': String(i) },
        ico,
        el('div', { class: 'pal-txt' }, el('div', { class: 'pal-title' }, highlight(it.title, it.idx)), it.sub ? el('div', { class: 'pal-sub' }, it.sub) : null),
        it.hint ? el('span', { class: 'pal-hint' }, it.hint) : null);
      row.addEventListener('mousemove', (e) => {
        // Ignore les « mousemove » sans vrai déplacement (ex. la palette s'ouvre sous le curseur)
        if (pal.mx === e.screenX && pal.my === e.screenY) return;
        pal.mx = e.screenX; pal.my = e.screenY;
        if (pal.sel !== i) palSelect(i, false);
      });
      row.addEventListener('click', (e) => palRun(i, { ctrl: e.ctrlKey, shift: e.shiftKey }));
      list.append(row);
      pal.flat.push(it);
    }
  }
  if (!pal.flat.length) list.append(el('div', { class: 'pal-empty' }, q ? `Aucun résultat pour « ${q} »` : 'Rien à afficher'));
  palSelect(0, true);
}
function palSelect(i, scroll) {
  if (!pal.flat.length) { pal.sel = 0; palFoot(); return; }
  pal.sel = (i + pal.flat.length) % pal.flat.length;
  document.querySelectorAll('#pal-list .pal-item').forEach((r) => r.classList.toggle('sel', Number(r.dataset.i) === pal.sel));
  if (scroll) document.querySelector(`#pal-list .pal-item[data-i="${pal.sel}"]`)?.scrollIntoView({ block: 'nearest' });
  palFoot();
}
function palFoot() {
  const it = pal.flat[pal.sel];
  const k = (keys, label) => el('span', {}, ...keys.map((x) => el('kbd', {}, x)), label);
  const foot = $('#pal-foot');
  foot.innerHTML = '';
  foot.append(k(['↑', '↓'], 'naviguer'));
  if (it?.kind === 'snippet') {
    const live = state.tabs.get(state.active)?.status === 'ready';
    foot.append(k(['Entrée'], live ? 'insérer' : 'copier'));
    if (live) foot.append(k(['Ctrl', 'Entrée'], 'exécuter'));
    foot.append(k(['Ctrl', 'E'], 'modifier'), k(['Suppr'], 'supprimer'));
  } else if (it?.kind === 'session') {
    foot.append(k(['Entrée'], it.hint ? 'aller à l\'onglet' : 'se connecter'), k(['Maj', 'Entrée'], 'nouvel onglet'));
  } else {
    foot.append(k(['Entrée'], 'ouvrir'));
  }
  foot.append(k(['Échap'], 'fermer'));
}

// ---------- Ouverture / exécution ----------
async function openPalette(prefix = '') {
  if (state.locked) return;
  pal.prev = document.activeElement;
  try { pal.snippets = await api.listSnippets(); } catch { pal.snippets = []; }
  hideCtx();
  pal.open = true;
  pal.mx = pal.cx; pal.my = pal.cy; // position du curseur à l'ouverture
  $('#palette').classList.remove('hidden');
  $('#pal-input').value = prefix;
  palRender();
  setTimeout(() => $('#pal-input').focus(), 10);
}
function closePalette(restoreFocus = true) {
  if (!pal.open) return;
  pal.open = false;
  $('#palette').classList.add('hidden');
  if (restoreFocus) {
    const t = state.tabs.get(state.active);
    if (t) t.term.focus(); else pal.prev?.focus?.();
  }
}
function palRun(i, mods) {
  const it = pal.flat[i];
  if (!it) return;
  closePalette(true);
  setTimeout(() => it.run(mods), 0);
}

// ---------- Commandes enregistrées ----------
async function runSnippet(sn, execute) {
  let cmd = sn.command;
  const vars = [...new Set([...cmd.matchAll(/\{\{\s*([\w-]+)\s*\}\}/g)].map((m) => m[1]))];
  if (vars.length) {
    const r = await askUser({
      title: sn.name, text: 'Remplis les champs de la commande :', preview: cmd,
      prompts: vars.map((v) => ({ prompt: v, echo: true, value: pal.lastVals[v] || '' })),
      ok: execute ? 'Exécuter' : 'Insérer',
    });
    if (!r) return state.tabs.get(state.active)?.term.focus();
    vars.forEach((v, i) => { pal.lastVals[v] = r[i]; cmd = cmd.replace(new RegExp(`\\{\\{\\s*${v}\\s*\\}\\}`, 'g'), r[i]); });
  }
  const tab = state.tabs.get(state.active);
  if (!tab || tab.status !== 'ready' || !tab.connId) {
    api.writeClipboard(cmd);
    return toast('Aucun terminal connecté : commande copiée dans le presse-papier');
  }
  tab.term.paste(sanitizePaste(cmd));
  if (execute) api.write(tab.connId, '\r');
  tab.term.focus();
}
async function saveSnippetFlow(existing = null, preset = '') {
  const r = await askUser({
    title: existing ? 'Modifier la commande' : 'Enregistrer une commande',
    text: 'Astuce : écris {{nom}} pour un champ à remplir au moment de l\'utiliser, ex. systemctl restart {{service}}',
    prompts: [
      { prompt: 'Nom', echo: true, value: existing?.name || '' },
      { prompt: 'Commande', echo: true, value: existing?.command || preset },
    ],
    ok: 'Enregistrer',
  });
  if (!r) return;
  try {
    await api.saveSnippet({ id: existing?.id, name: r[0], command: r[1] });
    toast(existing ? 'Commande modifiée' : 'Commande enregistrée — Ctrl+K pour l\'utiliser', 'ok');
  } catch (e) { toast(cleanErr(e), 'error'); }
}
async function deleteSnippetFlow(sn) {
  const ok = await askUser({ title: 'Supprimer la commande ?', text: `« ${sn.name} »`, preview: sn.command, ok: 'Supprimer', danger: true, tone: 'danger' });
  if (!ok) return;
  await api.deleteSnippet(sn.id);
  toast('Commande supprimée');
}

// ---------- Événements ----------
function initPalette() {
  document.addEventListener('mousemove', (e) => { pal.cx = e.screenX; pal.cy = e.screenY; }, true);
  const input = $('#pal-input');
  input.addEventListener('input', palRender);
  input.addEventListener('keydown', (e) => {
    const it = pal.flat[pal.sel];
    if (e.key === 'ArrowDown') { e.preventDefault(); palSelect(pal.sel + 1, true); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); palSelect(pal.sel - 1, true); }
    else if (e.key === 'PageDown') { e.preventDefault(); palSelect(Math.min(pal.sel + 8, pal.flat.length - 1), true); }
    else if (e.key === 'PageUp') { e.preventDefault(); palSelect(Math.max(pal.sel - 8, 0), true); }
    else if (e.key === 'Enter') { e.preventDefault(); palRun(pal.sel, { ctrl: e.ctrlKey, shift: e.shiftKey }); }
    else if (e.key === 'Tab') {
      // Tab : passer au filtre suivant
      e.preventDefault();
      const order = ['', '@', '!', '>'];
      const { prefix, q } = palParse();
      const next = order[(order.indexOf(prefix) + (e.shiftKey ? 3 : 1)) % 4];
      input.value = next + q;
      palRender();
    }
    else if (it?.kind === 'snippet' && e.key === 'Delete') { e.preventDefault(); closePalette(false); deleteSnippetFlow(it.snippet); }
    else if (it?.kind === 'snippet' && e.ctrlKey && e.code === 'KeyE') { e.preventDefault(); closePalette(false); saveSnippetFlow(it.snippet); }
  });
  document.querySelectorAll('#pal-filters button').forEach((b) => b.addEventListener('click', () => {
    input.value = b.dataset.p + palParse().q;
    palRender();
    input.focus();
  }));
  $('#palette').addEventListener('mousedown', (e) => { if (e.target.id === 'palette') closePalette(); });
  $('#btn-palette').addEventListener('click', () => openPalette());
  api.onLocked(() => closePalette(false));

  // Raccourcis globaux (phase de capture : passe avant le terminal)
  document.addEventListener('keydown', (e) => {
    if (state.locked) return;
    if (pal.open && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return closePalette(); }
    const k = e.ctrlKey && !e.altKey && !e.shiftKey && e.code === 'KeyK';
    const p = e.ctrlKey && e.shiftKey && e.code === 'KeyP';
    if (k || p) {
      e.preventDefault(); e.stopPropagation();
      if (document.querySelector('.modal:not(.hidden)')) return; // une fenêtre est déjà ouverte
      if (pal.open) closePalette(); else openPalette();
    }
  }, true);
}
initPalette();
