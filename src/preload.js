const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  platform: process.platform,
  // Coffre / mot de passe maître
  vaultStatus: () => ipcRenderer.invoke('vault:status'),
  vaultCreate: (pw) => ipcRenderer.invoke('vault:create', pw),
  vaultUnlock: (pw) => ipcRenderer.invoke('vault:unlock', pw),
  vaultLock: () => ipcRenderer.invoke('vault:lock'),
  vaultChange: (o, n) => ipcRenderer.invoke('vault:change', o, n),
  vaultReset: (confirm) => ipcRenderer.invoke('vault:reset', confirm),
  onLocked: (cb) => ipcRenderer.on('vault:locked', (_e, reason) => cb(reason)),
  // Réglages
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (s) => ipcRenderer.invoke('settings:set', s),
  setLanguage: (lang) => ipcRenderer.invoke('settings:lang', lang),
  // Sessions
  listSessions: () => ipcRenderer.invoke('sessions:list'),
  saveSession: (s) => ipcRenderer.invoke('sessions:save', s),
  deleteSession: (id) => ipcRenderer.invoke('sessions:delete', id),
  pickKey: () => ipcRenderer.invoke('dialog:pickKey'),
  listSnippets: () => ipcRenderer.invoke('snippets:list'),
  saveSnippet: (s) => ipcRenderer.invoke('snippets:save', s),
  deleteSnippet: (id) => ipcRenderer.invoke('snippets:delete', id),
  generateKey: (o) => ipcRenderer.invoke('keys:generate', o),
  readClipboard: () => ipcRenderer.invoke('clipboard:read'),
  writeClipboard: (t) => ipcRenderer.send('clipboard:write', t),
  // SSH
  connect: (o) => ipcRenderer.invoke('ssh:connect', o),
  write: (id, d) => ipcRenderer.send('ssh:write', id, d),
  resize: (id, c, r) => ipcRenderer.send('ssh:resize', id, c, r),
  close: (id) => ipcRenderer.send('ssh:close', id),
  answer: (askId, answers) => ipcRenderer.send('ssh:answer', askId, answers),
  onData: (cb) => ipcRenderer.on('ssh:data', (_e, id, d) => cb(id, d)),
  onStatus: (cb) => ipcRenderer.on('ssh:status', (_e, id, st, msg) => cb(id, st, msg)),
  onClosed: (cb) => ipcRenderer.on('ssh:closed', (_e, id) => cb(id)),
  // Mises à jour automatiques
  updateStatus: () => ipcRenderer.invoke('update:status'),
  updateCheck: () => ipcRenderer.invoke('update:check'),
  updateInstall: () => ipcRenderer.invoke('update:install'),
  onUpdate: (cb) => ipcRenderer.on('update:status', (_e, s) => cb(s)),
  // SFTP
  sftpList: (id, dir) => ipcRenderer.invoke('sftp:list', id, dir),
  sftpMkdir: (id, dir, name) => ipcRenderer.invoke('sftp:mkdir', id, dir, name),
  sftpRename: (id, from, name) => ipcRenderer.invoke('sftp:rename', id, from, name),
  sftpDelete: (id, p, recursive) => ipcRenderer.invoke('sftp:delete', id, p, recursive),
  sftpDownload: (id, remote) => ipcRenderer.invoke('sftp:download', id, remote),
  sftpUpload: (id, dir, paths, overwrite) => ipcRenderer.invoke('sftp:upload', id, dir, paths, overwrite),
  sftpUploadPick: (id, dir, folders) => ipcRenderer.invoke('sftp:uploadPick', id, dir, !!folders),
  sftpEdit: (id, remote) => ipcRenderer.invoke('sftp:edit', id, remote),
  onTransfer: (cb) => ipcRenderer.on('sftp:transfer', (_e, t) => cb(t)),
  // Chemin local d'un fichier glissé depuis Windows
  pathForFile: (f) => { try { return webUtils.getPathForFile(f); } catch { return ''; } },
  onAsk: (cb) => ipcRenderer.on('ssh:ask', (_e, id, askId, payload) => cb(id, askId, payload)),
});
