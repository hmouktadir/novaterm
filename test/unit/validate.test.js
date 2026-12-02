// Tests de validation des données — lancés avec : npm run test:unit
const test = require('node:test');
const assert = require('node:assert/strict');
const { isStr, cleanText, validHost, validUser, validPort, clampInt } = require('../../src/lib/validate');

test('hôtes acceptés : nom DNS, IPv4, IPv6', () => {
  for (const h of ['srv.exemple.ma', 'localhost', '192.168.1.10', '::1', '[fe80::1%eth0]', 'mon-serveur_01']) {
    assert.ok(validHost(h), h);
  }
});

test('hôtes refusés : vide, espaces, injection de commande, trop long', () => {
  for (const h of ['', ' ', 'evil host', 'a;rm -rf /', 'srv$(id)', 'srv\n', 'x'.repeat(256), null, 42]) {
    assert.ok(!validHost(h), JSON.stringify(h));
  }
});

test('utilisateurs : refus des espaces, @ et caractères de contrôle', () => {
  assert.ok(validUser('root'));
  assert.ok(validUser('jean.dupont'));
  for (const u of ['', 'a b', 'a@b', 'a\u0000', 'x'.repeat(129), undefined]) assert.ok(!validUser(u), JSON.stringify(u));
});

test('ports : 1 à 65535 uniquement', () => {
  assert.equal(validPort(22), 22);
  assert.equal(validPort('2222'), 2222);
  for (const p of [0, -1, 65536, 99999, 22.5, 'abc', null]) assert.equal(validPort(p), null, String(p));
});

test('texte : caractères de contrôle refusés, espaces retirés', () => {
  assert.equal(cleanText('  Prod  ', 100), 'Prod');
  assert.equal(cleanText('Pr\u001bod', 100, 'défaut'), 'défaut');
  assert.equal(cleanText('x'.repeat(200), 100, ''), '');
});

test('taille du terminal bornée', () => {
  assert.equal(clampInt(120, 80), 120);
  assert.equal(clampInt(0, 80), 80);
  assert.equal(clampInt(5000, 80), 80);
  assert.equal(clampInt('abc', 24), 24);
});

test('isStr vérifie type et longueur', () => {
  assert.ok(isStr('abc', 3));
  assert.ok(!isStr('abcd', 3));
  assert.ok(!isStr(123));
});
