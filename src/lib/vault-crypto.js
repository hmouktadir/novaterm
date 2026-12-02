// NovaTerm — fonctions de chiffrement du coffre (sans dépendance à Electron → testables)
//  - clé = scrypt(mot de passe maître, sel)  → jamais stockée sur disque
//  - contenu chiffré et authentifié en AES-256-GCM
const crypto = require('crypto');

const KDF = { name: 'scrypt', N: 2 ** 17, r: 8, p: 1 };
const AAD = Buffer.from('novaterm-vault-v1');
const MIN_MASTER = 10;

function deriveKey(pw, salt, k = KDF) {
  return new Promise((res, rej) =>
    crypto.scrypt(String(pw).normalize('NFC'), salt, 32, { N: k.N, r: k.r, p: k.p, maxmem: 512 * 1024 * 1024 }, (e, key) => (e ? rej(e) : res(key))));
}

function newKdf() {
  const salt = crypto.randomBytes(16);
  return { salt, kdf: { ...KDF, salt: salt.toString('base64') } };
}

// Chiffre un objet → base64(iv[12] | tag[16] | données)
function seal(key, obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(AAD);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
}

// Déchiffre ; lève une erreur si la clé est fausse ou si les données ont été modifiées
function unseal(key, b64) {
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 29) throw new Error('Données trop courtes');
  const d = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
  d.setAAD(AAD);
  d.setAuthTag(buf.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8'));
}

function checkMaster(pw) {
  if (typeof pw !== 'string' || pw.length < MIN_MASTER) throw new Error(`Le mot de passe maître doit faire au moins ${MIN_MASTER} caractères.`);
  if (pw.length > 1024) throw new Error('Mot de passe trop long.');
}

// Empreinte SHA256 au format OpenSSH (SHA256:xxxx sans "=")
function fingerprint(key) {
  return 'SHA256:' + crypto.createHash('sha256').update(key).digest('base64').replace(/=+$/, '');
}
// Type de clé lu dans le blob SSH (ssh-ed25519, ecdsa-sha2-nistp256…)
function keyType(key) {
  try {
    const n = key.readUInt32BE(0);
    if (n <= 0 || n > 64 || key.length < 4 + n) return 'inconnu';
    return key.subarray(4, 4 + n).toString('ascii');
  } catch { return 'inconnu'; }
}

module.exports = { KDF, MIN_MASTER, deriveKey, newKdf, seal, unseal, checkMaster, fingerprint, keyType };
