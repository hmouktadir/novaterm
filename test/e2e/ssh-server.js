// Faux serveur SSH pour les tests — tourne en local (127.0.0.1), aucun vrai serveur n'est contacté.
//  alice / secret          → mot de passe
//  bob   / clé publique    → clé (avec passphrase côté client)
//  carol / secret + 123456 → keyboard-interactive : mot de passe puis code 2FA
const { Server, utils } = require('ssh2');
const fs = require('fs');
const path = require('path');
const { STATUS_CODE, flagsToString } = utils.sftp;

// ---------- SFTP : sert un dossier local (sftpRoot) comme s'il était la racine « / » du serveur ----------
function attachSftp(sftp, root) {
  const handles = new Map();
  let next = 0;
  const local = (p) => path.join(root, ...path.posix.resolve('/', p).split('/').filter(Boolean)); // impossible de sortir de root
  const attrs = (st) => ({ mode: st.mode, uid: 0, gid: 0, size: st.size, atime: Math.floor(st.atimeMs / 1000), mtime: Math.floor(st.mtimeMs / 1000) });
  const longname = (name, st) => `${st.isDirectory() ? 'd' : '-'}rw-r--r-- 1 test test ${st.size} jan 01 00:00 ${name}`;
  const newHandle = (v) => { const h = Buffer.alloc(4); h.writeUInt32BE(next++); handles.set(h.toString('hex'), v); return h; };
  const get = (h) => handles.get(h.toString('hex'));
  const fail = (id, e) => sftp.status(id, e?.code === 'ENOENT' ? STATUS_CODE.NO_SUCH_FILE : e?.code === 'ENOTEMPTY' ? STATUS_CODE.FAILURE : STATUS_CODE.FAILURE);
  const tryDo = (id, fn) => { try { fn(); } catch (e) { fail(id, e); } };

  sftp.on('REALPATH', (id, p) => { const v = path.posix.resolve('/', p); sftp.name(id, [{ filename: v, longname: v, attrs: {} }]); });
  sftp.on('STAT', (id, p) => tryDo(id, () => sftp.attrs(id, attrs(fs.statSync(local(p))))));
  sftp.on('LSTAT', (id, p) => tryDo(id, () => sftp.attrs(id, attrs(fs.lstatSync(local(p))))));
  sftp.on('OPENDIR', (id, p) => tryDo(id, () => {
    const dir = local(p);
    if (!fs.statSync(dir).isDirectory()) throw Object.assign(new Error(), { code: 'ENOTDIR' });
    sftp.handle(id, newHandle({ dir, done: false }));
  }));
  sftp.on('READDIR', (id, h) => {
    const d = get(h);
    if (!d || d.done) return sftp.status(id, STATUS_CODE.EOF);
    d.done = true;
    const names = fs.readdirSync(d.dir).map((n) => { const st = fs.lstatSync(path.join(d.dir, n)); return { filename: n, longname: longname(n, st), attrs: attrs(st) }; });
    sftp.name(id, names);
  });
  sftp.on('OPEN', (id, p, flags) => tryDo(id, () => sftp.handle(id, newHandle({ fd: fs.openSync(local(p), flagsToString(flags)) }))));
  sftp.on('READ', (id, h, offset, len) => tryDo(id, () => {
    const buf = Buffer.alloc(len);
    const n = fs.readSync(get(h).fd, buf, 0, len, offset);
    if (!n) return sftp.status(id, STATUS_CODE.EOF);
    sftp.data(id, buf.subarray(0, n));
  }));
  sftp.on('WRITE', (id, h, offset, data) => tryDo(id, () => { fs.writeSync(get(h).fd, data, 0, data.length, offset); sftp.status(id, STATUS_CODE.OK); }));
  sftp.on('FSTAT', (id, h) => tryDo(id, () => sftp.attrs(id, attrs(fs.fstatSync(get(h).fd)))));
  sftp.on('FSETSTAT', (id) => sftp.status(id, STATUS_CODE.OK));
  sftp.on('SETSTAT', (id) => sftp.status(id, STATUS_CODE.OK));
  sftp.on('CLOSE', (id, h) => { const v = get(h); if (v?.fd != null) try { fs.closeSync(v.fd); } catch {} handles.delete(h.toString('hex')); sftp.status(id, STATUS_CODE.OK); });
  sftp.on('MKDIR', (id, p) => tryDo(id, () => { fs.mkdirSync(local(p)); sftp.status(id, STATUS_CODE.OK); }));
  sftp.on('RMDIR', (id, p) => tryDo(id, () => { fs.rmdirSync(local(p)); sftp.status(id, STATUS_CODE.OK); }));
  sftp.on('REMOVE', (id, p) => tryDo(id, () => { fs.unlinkSync(local(p)); sftp.status(id, STATUS_CODE.OK); }));
  sftp.on('RENAME', (id, a, b) => tryDo(id, () => { fs.renameSync(local(a), local(b)); sftp.status(id, STATUS_CODE.OK); }));
}

function startServer({ port = 0, hostKey = utils.generateKeyPairSync('ed25519').private, bobPublicKey = null, sftpRoot = null } = {}) {
  const received = []; // lignes reçues par le shell (pour vérifier les commandes exécutées)
  const allowedBob = bobPublicKey ? utils.parseKey(bobPublicKey) : null;

  const server = new Server({ hostKeys: [hostKey] }, (client) => {
    client.on('authentication', (ctx) => {
      if (ctx.username === 'alice' && ctx.method === 'password') {
        return ctx.password === 'secret' ? ctx.accept() : ctx.reject();
      }
      if (ctx.username === 'bob' && ctx.method === 'publickey' && allowedBob) {
        const same = ctx.key.algo === allowedBob.type && ctx.key.data.equals(allowedBob.getPublicSSH());
        if (!same) return ctx.reject();
        if (!ctx.signature) return ctx.accept(); // la clé est connue : le client doit maintenant signer
        return allowedBob.verify(ctx.blob, ctx.signature, ctx.hashAlgo) ? ctx.accept() : ctx.reject();
      }
      if (ctx.username === 'carol' && ctx.method === 'keyboard-interactive') {
        return ctx.prompt([{ prompt: 'Password: ', echo: false }], (a1) => {
          if (a1[0] !== 'secret') return ctx.reject();
          ctx.prompt([{ prompt: 'Verification code: ', echo: true }], 'Double authentification', (a2) => (a2[0] === '123456' ? ctx.accept() : ctx.reject()));
        });
      }
      return ctx.reject(['password', 'publickey', 'keyboard-interactive']);
    });
    client.on('ready', () => {
      client.on('session', (accept) => {
        const session = accept();
        session.on('pty', (ok) => ok && ok());
        session.on('window-change', (ok) => ok && ok());
        session.on('sftp', (ok, reject) => (sftpRoot ? attachSftp(ok(), sftpRoot) : reject()));
        session.on('shell', (ok) => {
          const stream = ok();
          stream.write('NOVATERM-OK\r\n$ ');
          let line = '';
          stream.on('data', (d) => {
            for (const ch of d.toString('utf8')) {
              if (ch === '\r') { received.push(line); stream.write(`\r\nRECU:${line}\r\n$ `); line = ''; }
              else { line += ch; stream.write(ch); }
            }
          });
        });
      });
    });
    client.on('error', () => {});
  });

  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port, received, close: () => new Promise((r) => server.close(() => r())) }));
  });
}

module.exports = { startServer };
