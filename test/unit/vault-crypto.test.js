// Tests du chiffrement du coffre — lancés avec : npm run test:unit
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { deriveKey, newKdf, seal, unseal, checkMaster, fingerprint, keyType, KDF } = require('../../src/lib/vault-crypto');

// Paramètres scrypt allégés pour que les tests restent rapides (la vraie app utilise KDF)
const FAST = { ...KDF, N: 2 ** 12 };

test('la même phrase + le même sel donnent la même clé', async () => {
  const salt = crypto.randomBytes(16);
  const a = await deriveKey('Maitre#Nova2026', salt, FAST);
  const b = await deriveKey('Maitre#Nova2026', salt, FAST);
  assert.equal(a.length, 32);
  assert.ok(a.equals(b));
});

test('un sel différent donne une clé différente', async () => {
  const a = await deriveKey('Maitre#Nova2026', crypto.randomBytes(16), FAST);
  const b = await deriveKey('Maitre#Nova2026', crypto.randomBytes(16), FAST);
  assert.ok(!a.equals(b));
});

test('les accents sont normalisés (é composé = é décomposé)', async () => {
  const salt = crypto.randomBytes(16);
  const a = await deriveKey('Café-Maitre#2026', salt, FAST);
  const b = await deriveKey('Café-Maitre#2026', salt, FAST);
  assert.ok(a.equals(b));
});

test('chiffrer puis déchiffrer redonne les données', () => {
  const key = crypto.randomBytes(32);
  const data = { sessions: [{ host: 'srv.exemple.ma', password: 's3cret' }], known: {}, snippets: [] };
  assert.deepEqual(unseal(key, seal(key, data)), data);
});

test('le texte chiffré ne contient rien de lisible', () => {
  const key = crypto.randomBytes(32);
  const sealed = seal(key, { host: 'srv.exemple.ma', password: 'motdepasse-tres-secret' });
  const raw = Buffer.from(sealed, 'base64').toString('latin1');
  assert.ok(!raw.includes('srv.exemple.ma'));
  assert.ok(!raw.includes('motdepasse-tres-secret'));
});

test('deux chiffrements du même contenu sont différents (IV aléatoire)', () => {
  const key = crypto.randomBytes(32);
  assert.notEqual(seal(key, { a: 1 }), seal(key, { a: 1 }));
});

test('une mauvaise clé est refusée', () => {
  const sealed = seal(crypto.randomBytes(32), { a: 1 });
  assert.throws(() => unseal(crypto.randomBytes(32), sealed));
});

test('un coffre modifié (1 octet) est refusé', () => {
  const key = crypto.randomBytes(32);
  const buf = Buffer.from(seal(key, { sessions: [] }), 'base64');
  buf[buf.length - 1] ^= 0x01;
  assert.throws(() => unseal(key, buf.toString('base64')));
});

test('des données tronquées sont refusées', () => {
  assert.throws(() => unseal(crypto.randomBytes(32), Buffer.alloc(10).toString('base64')));
});

test('newKdf fournit un sel aléatoire de 16 octets et les paramètres scrypt', () => {
  const a = newKdf(), b = newKdf();
  assert.equal(a.salt.length, 16);
  assert.notEqual(a.kdf.salt, b.kdf.salt);
  assert.equal(a.kdf.N, 2 ** 17);
  assert.equal(a.kdf.name, 'scrypt');
});

test('mot de passe maître : longueur minimale et maximale', () => {
  assert.throws(() => checkMaster('court'), /au moins 10/);
  assert.throws(() => checkMaster(undefined));
  assert.throws(() => checkMaster('x'.repeat(2000)), /trop long/);
  assert.doesNotThrow(() => checkMaster('Maitre#Nova2026'));
});

test('empreinte au format OpenSSH (SHA256:… sans =)', () => {
  const fp = fingerprint(Buffer.from('cle-de-test'));
  assert.match(fp, /^SHA256:[A-Za-z0-9+/]+$/);
  assert.equal(fp, fingerprint(Buffer.from('cle-de-test')));
  assert.notEqual(fp, fingerprint(Buffer.from('autre-cle')));
});

test('type de clé lu dans le blob SSH', () => {
  const type = Buffer.from('ssh-ed25519');
  const len = Buffer.alloc(4); len.writeUInt32BE(type.length);
  assert.equal(keyType(Buffer.concat([len, type, Buffer.alloc(36)])), 'ssh-ed25519');
  assert.equal(keyType(Buffer.alloc(2)), 'inconnu');
  assert.equal(keyType(Buffer.from([0xff, 0xff, 0xff, 0xff, 1, 2])), 'inconnu');
});
