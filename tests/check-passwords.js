// Fails when the password rules or the password hashes of server/passwords.js break. Checks: a password needs 10
// characters, counted as characters and not bytes, and at most 256; it has no composition rules; a password from the
// bundled common list is refused in any case, and the list holds the 10,001 passwords of SecLists; a new hash is
// Argon2id with 19 MiB, 2 passes and 1 lane in PHC format, and two hashes of one password differ; a hash verifies its
// own password only, and a hash made with other parameters still verifies with the parameters stored in it.
// Run: pnpm exec node tests/check-passwords.js
import assert from 'node:assert/strict';
import { argon2Sync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { hashPassword, passwordProblem, verifyPassword } from '../server/passwords.js';

test('a password needs at least 10 characters and at most 256', () => {
  assert.equal(passwordProblem('nine char'), 'passwordLength');
  assert.equal(passwordProblem('ten chars!'), null);
  assert.equal(passwordProblem('x'.repeat(256)), null);
  assert.equal(passwordProblem('x'.repeat(257)), 'passwordLength');
  assert.equal(passwordProblem(undefined), 'passwordLength');
});

test('the length counts characters, so ten emoji are a valid password', () => {
  assert.equal(passwordProblem('🌸🌼🌻🌷🌹🌺🍀🌿🍁🍂'), null);
  assert.equal(passwordProblem('ăîșțâăîșț'), 'passwordLength');
});

test('a password has no composition rules', () => {
  assert.equal(passwordProblem('only lower case words'), null);
  assert.equal(passwordProblem('48291736501'), null);
});

test('a password from the common list is refused in any case', () => {
  assert.equal(passwordProblem('qwertyuiop'), 'commonPassword');
  assert.equal(passwordProblem('QwertyUIOP'), 'commonPassword');
  assert.equal(passwordProblem('1234567890'), 'commonPassword');
});

// The list is SecLists' 10k-most-common.txt, which holds 10,001 passwords.
test('the bundled common list holds the 10,000 most common passwords', () => {
  const list = readFileSync(new URL('../server/common-passwords.txt', import.meta.url), 'utf8').split('\n');
  assert.equal(new Set(list.filter(Boolean)).size, 10001);
});

test('a new hash is Argon2id with 19 MiB, 2 passes and 1 lane, and a random salt', async () => {
  const first = await hashPassword('lilac envelope');
  const second = await hashPassword('lilac envelope');
  assert.match(first, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
  assert.notEqual(first, second);
});

test('a hash verifies its own password and no other', async () => {
  const stored = await hashPassword('lilac envelope');
  assert.equal(await verifyPassword('lilac envelope', stored), true);
  assert.equal(await verifyPassword('Lilac envelope', stored), false);
});

test('a hash made with other parameters verifies with the parameters stored in it', async () => {
  const salt = Buffer.from('a fixed salt 16b');
  const key = argon2Sync('argon2id', {
    message: 'older hash',
    nonce: salt,
    memory: 8192,
    passes: 3,
    parallelism: 1,
    tagLength: 32,
  });
  const b64 = (bytes) => bytes.toString('base64').replace(/=+$/, '');
  const stored = `$argon2id$v=19$m=8192,t=3,p=1$${b64(salt)}$${b64(key)}`;
  assert.equal(await verifyPassword('older hash', stored), true);
  assert.equal(await verifyPassword('newer hash', stored), false);
});
