// NovaTerm — interface
const $ = (s, r = document) => r.querySelector(s);
// `api` est déjà exposé en global par preload.js (contextBridge) — ne pas le redéclarer
const COLORS = ['#7c5cff', '#22d3ee', '#34d399', '#fbbf24', '#f97316', '#f87171', '#ec4899', '#94a3b8'];
const FONT = '"Cascadia Code", "JetBrains Mono", "Fira Code", Menlo, Consolas, monospace';

const state = {
  sessions: [],
  tabs: new Map(),   // tabId -> tab
  byConn: new Map(), // connId -> tab
  active: null,
  selected: null,
  theme: localStorage.getItem('theme') || 'midnight',
  fontSize: Number(localStorage.getItem('fontSize')) || 14,
};

// ---------- Utilitaires ----------
function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v);
  }
  for (const c of children) if (c != null) e.append(c);
  return e;
}
let toastTimer;
function toast(msg, type = '') {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `toast ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
}
const termTheme = () => THEMES[state.theme].term;

// ---------- Thèmes ----------
function applyTheme(name) {
  if (!THEMES[name]) name = 'midnight';
  state.theme = name;
  localStorage.setItem('theme', name);
  const ui = THEMES[name].ui;
  for (const [k, v] of Object.entries(ui)) document.documentElement.style.setProperty(`--${k}`, v);
  document.body.classList.toggle('light', name === 'paper');
  for (const t of state.tabs.values()) t.term.options.theme = termTheme();
  $('#theme').value = name;
}
function initThemes() {
  for (const [k, t] of Object.entries(THEMES)) $('#theme').append(el('option', { value: k }, t.label));
  $('#theme').addEventListener('change', (e) => applyTheme(e.target.value));
  applyTheme(state.theme);
}

// ---------- Sessions ----------
async function loadSessions() {
  try { state.sessions = await api.listSessions(); }
  catch { state.sessions = []; } // coffre verrouillé
  renderSessions();
}
function renderSessions() {
  const q = $('#search').value.trim().toLowerCase();
  const list = $('#session-list');
  list.innerHTML = '';
  const groups = {};
  state.sessions
    .filter((s) => [s.name, s.host, s.username, s.group].join(' ').toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((s) => (groups[s.group || 'Général'] ||= []).push(s));

  const names = Object.keys(groups).sort();
  if (!names.length) {
    if (q) {
      list.append(el('div', { class: 'side-empty' }, `Aucun résultat pour « ${q} »`));
    } else {
      const ico = el('div', { class: 'se-ico' });
      ico.innerHTML = '<svg class="ico" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/></svg>';
      list.append(el('div', { class: 'side-empty welcome' },
        ico,
        el('b', {}, 'Aucune session'),
        el('p', {}, 'Enregistre tes serveurs pour t\'y connecter en un double-clic.'),
        el('button', { class: 'btn primary', type: 'button', onclick: () => openSessionModal() }, '+ Créer une session'),
        el('p', { class: 'se-or' }, 'ou tape utilisateur@hôte dans la barre du haut')));
    }
  }
  for (const g of names) {
    const collapsed = localStorage.getItem('collapsed:' + g) === '1';
    const head = el('div', { class: 'group' + (collapsed ? ' collapsed' : '') },
      el('span', { class: 'chev' }, '▾'), g, el('span', { class: 'badge' }, String(groups[g].length)));
    const box = el('div', { class: 'group-items' + (collapsed ? ' hidden' : '') });
    head.addEventListener('click', () => {
      const c = !box.classList.contains('hidden');
      box.classList.toggle('hidden', c);
      head.classList.toggle('collapsed', c);
      localStorage.setItem('collapsed:' + g, c ? '1' : '0');
    });
    for (const s of groups[g]) box.append(sessionItem(s));
    list.append(head, box);
  }
  const n = state.sessions.length;
  $('#count').textContent = `${n} session${n > 1 ? 's' : ''}`;
  $('#groups').innerHTML = '';
  [...new Set(state.sessions.map((s) => s.group))].forEach((g) => $('#groups').append(el('option', { value: g })));
}
function sessionItem(s) {
  const live = [...state.tabs.values()].some((t) => t.target.sessionId === s.id && t.status === 'ready');
  const item = el('div', { class: 'session' + (state.selected === s.id ? ' selected' : ''), tabindex: '0' },
    el('span', { class: 'dot', style: `background:${s.color}` }),
    el('div', { class: 'meta' },
      el('div', { class: 'name' }, s.name),
      el('div', { class: 'sub' }, `${s.username}@${s.host}${s.port !== 22 ? ':' + s.port : ''}`)),
    live ? el('span', { class: 'live', title: 'Connectée' }) : null,
    el('div', { class: 'acts' },
      el('button', { class: 'icon', title: 'Modifier', onclick: (e) => { e.stopPropagation(); openSessionModal(s); } }, '✎'),
      el('button', { class: 'icon danger', title: 'Supprimer', onclick: (e) => { e.stopPropagation(); removeSession(s); } }, '✕')));
  item.addEventListener('click', () => { state.selected = s.id; renderSessions(); });
  item.addEventListener('dblclick', () => openTab({ sessionId: s.id }, s.name, s.color));
  item.addEventListener('keydown', (e) => { if (e.key === 'Enter') openTab({ sessionId: s.id }, s.name, s.color); });
  item.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    showCtx(e.clientX, e.clientY, [
      ['Se connecter', () => openTab({ sessionId: s.id }, s.name, s.color)],
      ['Modifier', () => openSessionModal(s)],
      ['Dupliquer', async () => { await api.saveSession({ ...s, id: undefined, name: s.name + ' (copie)' }); loadSessions(); }],
      ['—'],
      ['Supprimer', () => removeSession(s), 'danger'],
    ]);
  });
  return item;
}
async function removeSession(s) {
  const ok = await askUser({
    title: 'Supprimer la session ?',
    text: `« ${s.name} » (${s.username}@${s.host}) sera supprimée définitivement, avec ses secrets mémorisés.`,
    ok: 'Supprimer', danger: true, tone: 'danger',
  });
  if (!ok) return;
  await api.deleteSession(s.id);
  loadSessions();
  toast('Session supprimée');
}

// ---------- Modale session ----------
const form = $('#form-session');
function setAuth(v) {
  form.auth.value = v;
  document.querySelectorAll('#auth-seg button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  document.querySelectorAll('.a-password').forEach((x) => x.classList.toggle('hidden', v !== 'password'));
  document.querySelectorAll('.a-key').forEach((x) => x.classList.toggle('hidden', v !== 'key'));
  document.querySelectorAll('.a-secret').forEach((x) => x.classList.toggle('hidden', v === 'agent'));
  updateRemember();
}
// Champ mot de passe / passphrase actif seulement si on choisit de le mémoriser
function updateRemember() {
  const on = form.remember.checked, s = form._editing;
  const key = form.auth.value === 'key';
  form.password.disabled = form.passphrase.disabled = !on;
  if (!on) { form.password.value = ''; form.passphrase.value = ''; }
  form.password.placeholder = !on ? 'Non mémorisé — demandé à chaque connexion' : s?.hasPassword ? '•••••••• (inchangé)' : 'Saisis le mot de passe à mémoriser';
  form.passphrase.placeholder = !on ? 'Non mémorisée — demandée à chaque connexion' : s?.hasPassphrase ? '•••••••• (inchangée)' : 'Passphrase de la clé (si elle en a une)';
  $('#remember-label').textContent = key ? 'Mémoriser la passphrase dans le coffre' : 'Mémoriser le mot de passe dans le coffre';
  $('#remember-hint').textContent = on ? 'Chiffré dans le coffre : plus besoin de le retaper.' : 'Il te sera demandé à chaque connexion (le plus sûr).';
}
function setColor(c) {
  form.color.value = c;
  document.querySelectorAll('#colors button').forEach((b) => b.classList.toggle('on', b.dataset.c === c));
}
function openSessionModal(s = null) {
  form.reset();
  $('#ms-title').textContent = s ? 'Modifier la session' : 'Nouvelle session';
  form.id.value = s?.id || '';
  form.name.value = s?.name || '';
  form.group.value = s?.group || '';
  form.host.value = s?.host || '';
  form.port.value = s?.port || 22;
  form.username.value = s?.username || '';
  form.keyPath.value = s?.keyPath || '';
  // Mémoriser : choix de la session, sinon le réglage par défaut (Sécurité)
  form.remember.checked = s?.remember ?? !!state.settings?.saveSecrets;
  form._editing = s;
  updateRemember();
  setAuth(s?.auth || 'password');
  setColor(s?.color || COLORS[0]);
  $('#modal-session').classList.remove('hidden');
  setTimeout(() => (s ? form.name : form.host).focus(), 30);
}
async function submitSession(connectAfter) {
  if (!form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form));
  data.remember = form.remember.checked;
  if (data.auth === 'key' && !data.keyPath) return toast('Choisis un fichier de clé', 'error');
  let saved;
  try { saved = await api.saveSession(data); }
  catch (e) { return toast(cleanErr(e), 'error'); }
  closeModals();
  await loadSessions();
  if (saved.warning) toast(saved.warning, 'error'); else toast('Session enregistrée', 'ok');
  if (connectAfter) openTab({ sessionId: saved.id }, saved.name, saved.color);
}
function initSessionModal() {
  COLORS.forEach((c) => $('#colors').append(el('button', { type: 'button', 'data-c': c, style: `background:${c}`, onclick: () => setColor(c) })));
  document.querySelectorAll('#auth-seg button').forEach((b) => b.addEventListener('click', () => setAuth(b.dataset.v)));
  form.remember.addEventListener('change', () => { updateRemember(); if (form.remember.checked) (form.auth.value === 'key' ? form.passphrase : form.password).focus(); });
  $('#btn-key').addEventListener('click', async () => { const p = await api.pickKey(); if (p) form.keyPath.value = p; });
  $('#btn-genkey').addEventListener('click', async () => { const k = await generateKeyFlow(form.username.value || form.name.value); if (k) form.keyPath.value = k.path; });
  form.addEventListener('submit', (e) => { e.preventDefault(); submitSession(false); });
  $('#btn-save-connect').addEventListener('click', () => submitSession(true));
  $('#btn-new').addEventListener('click', () => openSessionModal());
}

// ---------- Modale mot de passe ----------
function promptPassword(label) {
  return new Promise((resolve) => {
    const m = $('#modal-pw'), f = $('#form-pw');
    f.reset();
    $('#pw-target').textContent = label;
    m.classList.remove('hidden');
    setTimeout(() => f.pw.focus(), 30);
    const done = (v) => { m.classList.add('hidden'); f.onsubmit = null; m._cancel = null; resolve(v); };
    f.onsubmit = (e) => { e.preventDefault(); done(f.pw.value); };
    m._cancel = () => done(null);
  });
}
const cleanErr = (e) => String(e?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

// ---------- Modale générique (2FA, confirmation de collage) ----------
// Renvoie un tableau de réponses (ou [] s'il n'y a pas de champ), ou null si annulé.
// Avec `choices` : affiche un bouton par choix et renvoie l'index cliqué (ou null si fermé).
function askUser({ title, text = '', preview = null, prompts = [], ok = 'Valider', danger = false, choices = null, defaultIndex = 0, tone = '' }) {
  return new Promise((resolve) => {
    const m = $('#modal-ask'), f = $('#form-ask');
    f.className = 'card' + (tone ? ' tone-' + tone : '');
    const defaults = $('#ask-defaults'), extra = $('#ask-choices');
    extra.innerHTML = '';
    defaults.classList.toggle('hidden', !!choices);
    let firstChoice = null;
    if (choices) {
      choices.forEach((c, i) => {
        const b = el('button', { type: 'button', class: 'btn' + (c.kind ? ' ' + c.kind : '') + (c.kind === 'danger' ? ' outline-danger' : ''), onclick: () => done(i) }, c.label);
        if (i === defaultIndex) firstChoice = b;
        extra.append(b);
      });
    }
    $('#ask-title').textContent = title;
    $('#ask-text').textContent = text;
    $('#ask-pre').textContent = preview ?? '';
    $('#ask-pre').classList.toggle('hidden', preview == null);
    $('#ask-ok').textContent = ok;
    $('#ask-ok').classList.toggle('danger', danger);
    const fields = $('#ask-fields');
    fields.innerHTML = '';
    const inputs = prompts.map((p) => {
      const i = el('input', { type: p.echo ? 'text' : 'password', autocomplete: 'off', spellcheck: 'false' });
      if (p.value) i.value = p.value;
      fields.append(el('label', {}, p.prompt.replace(/:\s*$/, ''), i));
      return i;
    });
    m.classList.remove('hidden');
    setTimeout(() => (inputs[0] || firstChoice || $('#ask-ok')).focus(), 30);
    function done(v) { m.classList.add('hidden'); f.onsubmit = null; m._cancel = null; fields.innerHTML = ''; extra.innerHTML = ''; resolve(v); }
    f.onsubmit = (e) => { e.preventDefault(); done(choices ? defaultIndex : inputs.map((i) => i.value)); };
    m._cancel = () => done(null);
  });
}

// ---------- Collage sécurisé ----------
// Supprime les caractères de contrôle (dont ESC, qui permettrait de sortir du « bracketed paste »)
const sanitizePaste = (t) => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u0080-\u009f]/g, '');
async function pasteInto(tab, raw) {
  if (!raw || !tab.connId || tab.status !== 'ready') return;
  const t = sanitizePaste(raw);
  const lines = t.replace(/\r?\n$/, '').split(/\r?\n|\r/);
  if (lines.length > 1 || t.length > 5000) {
    const shown = lines.slice(0, 15).join('\n') + (lines.length > 15 ? `\n… (+${lines.length - 15} lignes)` : '');
    const r = await askUser({
      title: 'Coller plusieurs lignes ?',
      text: `Tu vas coller ${lines.length} ligne(s) dans ${tab.title}. Chaque ligne peut être exécutée comme une commande.`,
      preview: shown, ok: 'Coller', danger: true,
    });
    if (!r) return tab.term.focus();
  }
  tab.term.paste(t); // gère le « bracketed paste » si le shell le supporte
  tab.term.focus();
}

function closeModal(m) {
  if (!m || m.classList.contains('hidden')) return;
  if (m._cancel) m._cancel();
  m.classList.add('hidden');
}
// Ferme toutes les modales (verrouillage, fin d'enregistrement…)
function closeModals() { document.querySelectorAll('.modal').forEach(closeModal); }
// Ferme seulement celle du dessus (Échap)
function closeTopModal() { const open = [...document.querySelectorAll('.modal:not(.hidden)')]; closeModal(open.pop()); }

// ---------- Onglets / terminaux ----------
function openTab(target, title, color = '#7c5cff') {
  $('#empty').classList.add('hidden');
  const id = crypto.randomUUID();
  const pane = el('div', { class: 'term-pane' });
  $('#terminals').append(pane);

  const term = new Terminal({
    fontFamily: FONT,
    fontSize: state.fontSize,
    lineHeight: 1.15,
    cursorBlink: true,
    cursorStyle: 'bar',
    scrollback: 10000,
    allowTransparency: true,
    theme: termTheme(),
  });
  const fit = new FitAddon.FitAddon();
  term.loadAddon(fit);
  const host = el('div', { class: 'term-host' });
  pane.append(host);
  term.open(host);

  const tabEl = el('div', { class: 'tab', title },
    el('span', { class: 'tab-color', style: `background:${color}` }),
    el('span', { class: 'status-dot connecting' }),
    el('span', { class: 'tab-title' }, title),
    el('button', { class: 'tab-close', title: 'Fermer', onclick: (e) => { e.stopPropagation(); closeTab(id); } }, '×'));
  tabEl.addEventListener('click', () => activate(id));
  tabEl.addEventListener('auxclick', (e) => { if (e.button === 1) closeTab(id); });
  $('#tabs').append(tabEl);

  const tab = { id, target, title, color, term, fit, pane, tabEl, status: 'connecting', connId: null, pw: null, forcePrompt: false };
  state.tabs.set(id, tab);

  term.onData((d) => {
    if (tab.status === 'closed') { if (d === '\r') connect(tab); return; }
    if (tab.connId) api.write(tab.connId, d);
  });
  term.onResize(({ cols, rows }) => { if (tab.connId) api.resize(tab.connId, cols, rows); updateStatusbar(); });

  // Comportement PuTTY : sélection = copie, clic droit = collage
  term.onSelectionChange(() => { const s = term.getSelection(); if (s) api.writeClipboard(s); });
  host.addEventListener('contextmenu', async (e) => {
    e.preventDefault();
    pasteInto(tab, await api.readClipboard());
  });
  term.attachCustomKeyEventHandler((e) => {
    if (e.type !== 'keydown') return true;
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyC') { api.writeClipboard(term.getSelection()); return false; }
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyV') { api.readClipboard().then((t) => pasteInto(tab, t)); return false; }
    if (e.ctrlKey && (e.key === '=' || e.key === '+')) { setFont(state.fontSize + 1); return false; }
    if (e.ctrlKey && e.key === '-') { setFont(state.fontSize - 1); return false; }
    if (e.ctrlKey && e.key === '0') { setFont(14); return false; }
    return true;
  });

  new ResizeObserver(() => { if (state.active === id) safeFit(tab); }).observe(host);
  activate(id);
  connect(tab);
}
function safeFit(tab) { try { tab.fit.fit(); } catch {} }

async function connect(tab) {
  const t = { ...tab.target };
  const s = t.sessionId ? state.sessions.find((x) => x.id === t.sessionId) : null;
  if (t.sessionId && !s) { tab.term.writeln(`\x1b[31m${tr('Session introuvable.')}\x1b[0m`); return setStatus(tab, 'closed'); }
  const host = s ? s.host : t.host, user = s ? s.username : t.username;
  const auth = (s ? s.auth : t.auth) || 'password';

  const needPw = auth === 'password' && (tab.forcePrompt || (!tab.pw && !(s && s.hasPassword)));
  if (needPw) {
    const pw = await promptPassword(`${user}@${host}`);
    if (pw == null) { if (tab.status === 'connecting' && !tab.connId) closeTab(tab.id); return; }
    tab.pw = pw;
    tab.forcePrompt = false;
  }
  if (tab.pw) t.password = tab.pw;
  if (tab.passphrase) t.passphrase = tab.passphrase;

  tab.connId = crypto.randomUUID();
  state.byConn.set(tab.connId, tab);
  setStatus(tab, 'connecting');
  tab.term.writeln(`\x1b[90m${tr(`→ Connexion à ${user}@${host}…`)}\x1b[0m`);
  safeFit(tab);
  try {
    await api.connect({ ...t, id: tab.connId, cols: tab.term.cols, rows: tab.term.rows });
  } catch (e) {
    const msg = cleanErr(e);
    state.byConn.delete(tab.connId);
    tab.connId = null;
    if (msg === 'LOCKED') return setStatus(tab, 'closed');
    // Clé protégée : on demande la passphrase (jamais mémorisée si l'option est désactivée)
    if (msg === 'NEED_PASSPHRASE' || msg === 'BAD_PASSPHRASE') {
      if (msg === 'BAD_PASSPHRASE') tab.term.writeln(`\x1b[33m  ${tr('Passphrase incorrecte.')}\x1b[0m`);
      const r = await askUser({ title: 'Passphrase de la clé', text: `${user}@${host}\nLa clé privée est protégée.`, prompts: [{ prompt: 'Passphrase', echo: false }], ok: 'Déverrouiller la clé' });
      if (r && r[0]) { tab.passphrase = r[0]; return connect(tab); }
      tab.passphrase = null;
    } else {
      tab.term.writeln(`\x1b[31m✖ ${tr(msg)}\x1b[0m`);
    }
    setStatus(tab, 'closed');
    tab.term.writeln(`\x1b[90m${tr('[Appuie sur Entrée pour réessayer]')}\x1b[0m`);
  }
}

function setStatus(tab, st) {
  tab.status = st;
  const dot = tab.tabEl.querySelector('.status-dot');
  dot.className = 'status-dot ' + st;
  updateStatusbar();
  renderSessions();
  if (typeof onTabStatusSftp === 'function') onTabStatusSftp(tab);
}
function activate(id) {
  state.active = id;
  for (const t of state.tabs.values()) {
    const on = t.id === id;
    t.pane.classList.toggle('active', on);
    t.tabEl.classList.toggle('active', on);
  }
  const tab = state.tabs.get(id);
  if (tab) requestAnimationFrame(() => { safeFit(tab); tab.term.focus(); });
  updateStatusbar();
}
function closeTab(id) {
  const tab = state.tabs.get(id);
  if (!tab) return;
  if (tab.connId) { api.close(tab.connId); state.byConn.delete(tab.connId); }
  tab.term.dispose();
  tab.pane.remove();
  tab.tabEl.remove();
  state.tabs.delete(id);
  if (state.active === id) {
    const next = [...state.tabs.keys()].pop();
    if (next) activate(next); else { state.active = null; $('#empty').classList.remove('hidden'); updateStatusbar(); }
  }
  renderSessions();
}
function cycleTab(dir = 1) {
  const ids = [...state.tabs.keys()];
  if (ids.length < 2) return;
  const i = ids.indexOf(state.active);
  activate(ids[(i + dir + ids.length) % ids.length]);
}
function setFont(size) {
  state.fontSize = Math.max(9, Math.min(28, size));
  localStorage.setItem('fontSize', state.fontSize);
  for (const t of state.tabs.values()) { t.term.options.fontSize = state.fontSize; safeFit(t); }
  toast(`Taille du texte : ${state.fontSize}px`);
}
function updateStatusbar() {
  const tab = state.tabs.get(state.active);
  const labels = { connecting: 'Connexion…', ready: 'Connecté', closed: 'Déconnecté' };
  const sb = $('#btn-sftp');
  sb.disabled = !(tab && tab.status === 'ready');
  sb.classList.toggle('on', !!tab?.sftp?.open);
  if (!tab) { $('#st-conn').textContent = 'Aucune connexion'; $('#st-size').textContent = ''; return; }
  $('#st-conn').innerHTML = '';
  $('#st-conn').append(el('span', { class: 'status-dot ' + tab.status }), ` ${tab.title} — ${labels[tab.status]}`);
  $('#st-size').textContent = `${tab.term.cols}×${tab.term.rows}`;
}

// ---------- Événements SSH ----------
api.onData((connId, data) => state.byConn.get(connId)?.term.write(data));
api.onStatus((connId, st, msg) => {
  const tab = state.byConn.get(connId);
  if (!tab) return;
  if (st === 'ready') { setStatus(tab, 'ready'); tab.term.focus(); }
  else if (st === 'info') tab.term.writeln(`\x1b[36mℹ ${tr(msg)}\x1b[0m`);
  else if (st === 'error') {
    tab.term.writeln(`\r\n\x1b[31m✖ ${tr(msg)}\x1b[0m`);
    if (/authentication|auth/i.test(msg)) { tab.forcePrompt = true; tab.term.writeln(`\x1b[33m  ${tr('Identifiants refusés.')}\x1b[0m`); }
  }
});
// Questions du serveur (2FA / OTP…) — traitées une par une
let askChain = Promise.resolve();
api.onAsk((connId, askId, p) => {
  askChain = askChain.then(async () => {
    const tab = state.byConn.get(connId);
    if (tab) activate(tab.id);
    if (Array.isArray(p.choices)) {
      // Question à choix (ex. empreinte du serveur)
      const idx = await askUser({ title: p.title, text: p.text || '', preview: p.preview ?? null, choices: p.choices, defaultIndex: p.defaultIndex ?? 0, tone: p.tone || '' });
      return api.answer(askId, idx == null ? null : [String(idx)]);
    }
    const answers = await askUser({
      title: p.title || 'Authentification',
      text: (tab ? `${tab.title} — ` : '') + (p.text || ''),
      prompts: p.prompts || [],
      ok: 'Envoyer',
    });
    api.answer(askId, answers);
  });
});
api.onClosed((connId) => {
  const tab = state.byConn.get(connId);
  state.byConn.delete(connId);
  if (!tab || tab.connId !== connId) return;
  tab.connId = null;
  setStatus(tab, 'closed');
  tab.term.writeln(`\r\n\x1b[90m${tr('[Session fermée — appuie sur Entrée pour reconnecter]')}\x1b[0m`);
});

// ---------- Connexion rapide ----------
function quickConnect(str) {
  const m = str.trim().match(/^(?:ssh\s+)?([^@\s]+)@([^:\s]+)(?::(\d+))?$/);
  if (!m) return toast('Format attendu : utilisateur@hôte[:port]', 'error');
  const [, username, host, port] = m;
  openTab({ host, port: Number(port) || 22, username, auth: 'password' }, `${username}@${host}`, '#94a3b8');
  $('#quick').value = '';
}

// ---------- Menu contextuel ----------
function showCtx(x, y, items) {
  const c = $('#ctx');
  c.innerHTML = '';
  for (const [label, fn, cls] of items) {
    if (label === '—') { c.append(el('div', { class: 'sep' })); continue; }
    c.append(el('div', { class: 'item ' + (cls || ''), onclick: () => { hideCtx(); fn(); } }, label));
  }
  c.style.left = Math.min(x, innerWidth - 200) + 'px';
  c.style.top = Math.min(y, innerHeight - 200) + 'px';
  c.classList.remove('hidden');
}
const hideCtx = () => $('#ctx').classList.add('hidden');

// =====================================================================
//  COFFRE : écran de verrouillage / création du mot de passe maître
// =====================================================================
const lockEl = $('#lock'), lockForm = $('#form-lock');
let lockMode = 'unlock';
state.locked = true;

function strength(pw) {
  let s = 0;
  if (pw.length >= 10) s++;
  if (pw.length >= 14) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}
function showLock(mode, sub = '') {
  lockMode = mode;
  state.locked = true;
  closeModals(); hideCtx();
  document.activeElement?.blur?.();
  const create = mode === 'create';
  $('#lock-title').textContent = create ? 'Crée ton mot de passe maître' : 'NovaTerm est verrouillé';
  $('#lock-sub').textContent = sub || (create
    ? "Il chiffre tes sessions, mots de passe et empreintes de serveurs. Il n'est enregistré nulle part : ne l'oublie pas."
    : 'Entre ton mot de passe maître pour continuer.');
  for (const id of ['#lock-pw2', '#lock-meter', '#lock-ack']) $(id).classList.toggle('hidden', !create);
  $('#lock-forgot').classList.toggle('hidden', create);
  $('#lock-btn').textContent = create ? 'Créer le coffre' : 'Déverrouiller';
  $('#lock-err').textContent = '';
  lockForm.reset();
  setPwVisible(false);
  $('#lock-meter i').style.width = '0';
  lockEl.classList.remove('hidden');
  setTimeout(() => $('#lock-pw').focus(), 50);
}
async function afterUnlock() {
  // On charge d'abord les données, puis on retire l'écran : pas de liste vide visible un instant
  state.settings = await api.getSettings();
  await loadSessions();
  state.locked = false;
  lockEl.classList.add('hidden');
  lockForm.reset();
  const t = state.tabs.get(state.active);
  if (t) t.term.focus();
}
function onLocked(reason) {
  // On oublie les secrets gardés par les onglets (connexion rapide, passphrase saisie…)
  for (const t of state.tabs.values()) { t.pw = null; t.passphrase = null; }
  state.sessions = [];
  renderSessions();
  const open = [...state.tabs.values()].some((t) => t.status === 'ready');
  showLock('unlock', `Verrouillé (${reason}).` + (open ? ' Tes connexions ouvertes restent actives en arrière-plan.' : ''));
}
// Bouton 👁 : afficher / masquer le mot de passe maître
function setPwVisible(on) {
  for (const id of ['#lock-pw', '#lock-pw2']) $(id).type = on ? 'text' : 'password';
  $('#lock-eye .eye-on').classList.toggle('hidden', on);
  $('#lock-eye .eye-off').classList.toggle('hidden', !on);
  $('#lock-eye').title = on ? 'Masquer le mot de passe' : 'Afficher le mot de passe';
}
function initLock() {
  $('#lock-eye').addEventListener('click', () => { setPwVisible($('#lock-pw').type === 'password'); $('#lock-pw').focus(); });
  // Avertissement Verr. Maj
  const caps = (e) => { if (e.getModifierState) $('#lock-caps').classList.toggle('hidden', !e.getModifierState('CapsLock')); };
  for (const id of ['#lock-pw', '#lock-pw2']) { $(id).addEventListener('keydown', caps); $(id).addEventListener('keyup', caps); }
  $('#lock-pw').addEventListener('input', (e) => {
    if (lockMode !== 'create') return;
    const s = strength(e.target.value), bar = $('#lock-meter i');
    bar.style.width = s * 20 + '%';
    bar.style.background = s < 3 ? 'var(--danger)' : s < 4 ? 'var(--warn)' : 'var(--ok)';
  });
  lockForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = $('#lock-pw').value, err = $('#lock-err');
    if (lockMode === 'create') {
      if (pw.length < 10) return (err.textContent = 'Au moins 10 caractères.');
      if (strength(pw) < 3) return (err.textContent = 'Trop faible : mélange majuscules, minuscules, chiffres et symboles.');
      if (pw !== $('#lock-pw2').value) return (err.textContent = 'Les deux mots de passe ne correspondent pas.');
      if (!$('#lock-ack-cb').checked) return (err.textContent = 'Coche la case pour confirmer.');
    } else if (!pw) return;
    lockForm.classList.add('busy');
    err.textContent = lockMode === 'create' ? 'Création du coffre…' : 'Vérification…';
    try {
      if (lockMode === 'create') {
        const r = await api.vaultCreate(pw);
        await afterUnlock();
        toast(r.migrated ? `Coffre créé — ${r.migrated} session(s) importée(s) et chiffrée(s)` : 'Coffre créé', 'ok');
      } else if (await api.vaultUnlock(pw)) {
        await afterUnlock();
      } else {
        err.textContent = 'Mot de passe incorrect.';
      }
    } catch (x) {
      err.textContent = cleanErr(x);
    } finally {
      lockForm.classList.remove('busy');
      if (state.locked) { $('#lock-pw').value = ''; $('#lock-pw').focus(); }
    }
  });
  $('#lock-forgot').addEventListener('click', async () => {
    const r = await askUser({
      title: 'Réinitialiser NovaTerm ?',
      text: "Sans le mot de passe maître, personne ne peut ouvrir le coffre — pas même NovaTerm.\n\n" +
        'La réinitialisation EFFACE définitivement toutes les sessions, mots de passe et empreintes enregistrés.\nTape EFFACER pour confirmer.',
      prompts: [{ prompt: 'Confirmation', echo: true }], ok: 'Tout effacer', danger: true,
    });
    if (!r) return $('#lock-pw').focus();
    if (r[0] !== 'EFFACER') { toast('Confirmation incorrecte : rien n\'a été effacé', 'error'); return $('#lock-pw').focus(); }
    await api.vaultReset('EFFACER');
    for (const id of [...state.tabs.keys()]) closeTab(id);
    showLock('create');
    toast('NovaTerm a été réinitialisé');
  });
  $('#btn-lock').addEventListener('click', () => api.vaultLock());
}

// =====================================================================
//  Réglages de sécurité
// =====================================================================
async function openSettings() {
  state.settings = await api.getSettings();
  $('#set-autolock').value = String(state.settings.autoLockMinutes);
  $('#set-lang').value = state.settings.lang || 'auto';
  $('#set-screenlock').checked = state.settings.lockOnScreenLock;
  $('#set-secrets').checked = state.settings.saveSecrets;
  $('#modal-settings').classList.remove('hidden');
}
async function updateSetting(patch, okMsg) {
  try { state.settings = await api.setSettings(patch); toast(okMsg, 'ok'); }
  catch (e) { toast(cleanErr(e), 'error'); }
}
function initSettings() {
  $('#btn-settings').addEventListener('click', openSettings);
  $('#set-autolock').addEventListener('change', (e) => {
    const n = Number(e.target.value);
    updateSetting({ autoLockMinutes: n }, n ? `Verrouillage après ${n} min d'inactivité` : 'Verrouillage automatique désactivé');
  });
  $('#set-screenlock').addEventListener('change', (e) => updateSetting({ lockOnScreenLock: e.target.checked }, e.target.checked ? 'Verrouillage avec Windows activé' : 'Verrouillage avec Windows désactivé'));
  $('#set-secrets').addEventListener('change', (e) => updateSetting({ saveSecrets: e.target.checked },
    e.target.checked ? 'Nouvelles sessions : mot de passe mémorisé par défaut' : 'Nouvelles sessions : mot de passe demandé à chaque connexion par défaut'));
  $('#btn-change-master').addEventListener('click', async () => {
    const r = await askUser({
      title: 'Changer le mot de passe maître',
      prompts: [{ prompt: 'Mot de passe actuel' }, { prompt: 'Nouveau mot de passe (10 caractères min.)' }, { prompt: 'Confirmer le nouveau' }],
      ok: 'Changer',
    });
    if (!r) return;
    if (r[1] !== r[2]) return toast('Les nouveaux mots de passe ne correspondent pas', 'error');
    if (strength(r[1]) < 3) return toast('Nouveau mot de passe trop faible', 'error');
    try { await api.vaultChange(r[0], r[1]); toast('Mot de passe maître changé', 'ok'); }
    catch (e) { toast(cleanErr(e), 'error'); }
  });
  $('#btn-genkey2').addEventListener('click', () => generateKeyFlow());
}

// ---------- Génération d'une clé SSH ----------
async function generateKeyFlow(defaultName = '') {
  const name = (defaultName || 'serveur').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || 'serveur';
  const r = await askUser({
    title: 'Générer une clé SSH',
    text: "Crée une clé ed25519 dans ton dossier .ssh, protégée par une passphrase. Sans la passphrase, un voleur ne peut pas utiliser la clé.",
    prompts: [{ prompt: 'Nom de la clé', echo: true, value: name }, { prompt: 'Passphrase (8 caractères min.)' }, { prompt: 'Confirmer la passphrase' }],
    ok: 'Générer',
  });
  if (!r) return null;
  if (r[1] !== r[2]) { toast('Les passphrases ne correspondent pas', 'error'); return null; }
  let k;
  try { k = await api.generateKey({ name: r[0], passphrase: r[1] }); }
  catch (e) { toast(cleanErr(e), 'error'); return null; }
  api.writeClipboard(k.publicKey);
  const cmd = `mkdir -p ~/.ssh && chmod 700 ~/.ssh && echo '${k.publicKey}' >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys`;
  const ok = await askUser({
    title: 'Clé créée ✔',
    text: `Fichier : ${k.path}\n\nLa clé publique est copiée dans le presse-papier. Pour l'installer sur un serveur Linux, connecte-toi une dernière fois avec le mot de passe et exécute :`,
    preview: cmd, ok: 'Copier la commande',
  });
  if (ok) { api.writeClipboard(cmd); toast('Commande copiée', 'ok'); }
  return k;
}

// ---------- Police du terminal ----------
// xterm met en cache le dessin de chaque lettre. Si une police (ex. Cascadia Code en gras) se charge
// après coup, les lettres déjà en cache gardent la police de secours → texte espacé. On précharge
// donc la police, et on vide le cache dès qu'une police finit de se charger.
function preloadTerminalFont() {
  if (!document.fonts?.load) return Promise.resolve();
  const loads = ['', 'bold ', 'italic ', 'bold italic '].map((s) => document.fonts.load(`${s}14px "Cascadia Code"`).catch(() => {}));
  return Promise.race([Promise.all(loads), new Promise((r) => setTimeout(r, 1500))]);
}
function redrawTerminals() {
  for (const t of state.tabs.values()) {
    try { t.term.clearTextureAtlas(); t.term.refresh(0, t.term.rows - 1); safeFit(t); } catch {}
  }
}
document.fonts?.addEventListener?.('loadingdone', redrawTerminals);

// ---------- Init ----------
// ---------- Langue ----------
// Après un changement de langue : on redessine ce qui est construit par le code
function onLangChange() {
  renderSessions();
  updateStatusbar();
  if (typeof upd !== 'undefined' && upd.s) renderUpdate(upd.s);
  for (const t of state.tabs.values()) if (t.sftp?.open) renderSftp(t);
  document.querySelectorAll('.lang-switch button').forEach((b) => b.classList.toggle('on', b.dataset.lang === I18N.lang));
  const sel = $('#set-lang');
  if (sel && state.settings) sel.value = state.settings.lang || 'auto';
}
async function changeLang(lang) {
  try { state.settings = await api.setLanguage(lang); setLang(state.settings.langResolved); }
  catch (e) { toast(cleanErr(e), 'error'); }
}

async function init() {
  document.body.classList.add('os-' + api.platform);
  // Langue appliquée avant d'afficher quoi que ce soit
  try { state.settings = await api.getSettings(); setLang(state.settings.langResolved); } catch {}
  document.querySelectorAll('.lang-switch button').forEach((b) => b.addEventListener('click', () => changeLang(b.dataset.lang)));
  $('#set-lang').addEventListener('change', (e) => changeLang(e.target.value));
  preloadTerminalFont().then(redrawTerminals);
  initThemes();
  initSessionModal();
  initLock();
  initSettings();
  api.onLocked(onLocked);
  $('#search').addEventListener('input', renderSessions);
  $('#quick').addEventListener('keydown', (e) => { if (e.key === 'Enter') quickConnect(e.target.value); });
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.closest('.modal'))));
  document.querySelectorAll('.modal').forEach((m) => m.addEventListener('mousedown', (e) => { if (e.target === m) closeModal(m); }));
  document.addEventListener('click', hideCtx);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeTopModal(); hideCtx(); }
    if (state.locked) return; // aucun raccourci tant que c'est verrouillé
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyL') { e.preventDefault(); e.stopPropagation(); api.vaultLock(); }
    if (e.ctrlKey && e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); cycleTab(e.shiftKey ? -1 : 1); }
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyW') { e.preventDefault(); e.stopPropagation(); if (state.active) closeTab(state.active); }
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyN') { e.preventDefault(); e.stopPropagation(); openSessionModal(); }
  }, true);
  window.addEventListener('beforeunload', () => { for (const t of state.tabs.values()) if (t.connId) api.close(t.connId); });

  const st = await api.vaultStatus();
  if (!st.exists) showLock('create', st.osEncryption ? '' : "⚠ Le chiffrement Windows est indisponible : seul le mot de passe maître protégera tes données. Il n'est enregistré nulle part : ne l'oublie pas.");
  else if (!st.unlocked) showLock('unlock');
  else afterUnlock();
}
init();
