// Account passwords: the password rules and Argon2id hashing with node:crypto.
// passwordProblem(password) names the apiMessages code that refuses a password, or gives null for an allowed one. A
// password has PASSWORD_LIMITS.min to PASSWORD_LIMITS.max characters, no composition rules, and is not in
// common-passwords.txt, the 10,000 most common passwords from SecLists, compared without case. The file stays
// byte-for-byte as published, and its license is in public/THIRD_PARTY_NOTICES.txt.
// hashPassword gives a PHC string, $argon2id$v=19$m=<KiB>,t=<passes>,p=<lanes>$<salt>$<hash> in unpadded base64, so
// each hash keeps the parameters it was made with and verifyPassword reads them back. A new hash uses 19 MiB, 2 passes,
// 1 lane and a random 16-byte salt.
import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const PASSWORD_LIMITS = { min: 10, max: 256 };
const PARAMETERS = { memory: 19 * 1024, passes: 2, parallelism: 1 };
const TAG_LENGTH = 32;

const COMMON = new Set(
  readFileSync(new URL('./common-passwords.txt', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((p) => p.toLowerCase()),
);

/** @param {unknown} password */
export function passwordProblem(password) {
  if (typeof password !== 'string') return 'passwordLength';
  const length = [...password].length;
  if (length < PASSWORD_LIMITS.min || length > PASSWORD_LIMITS.max) return 'passwordLength';
  if (COMMON.has(password.toLowerCase())) return 'commonPassword';
  return null;
}

const derive = (password, salt, { memory, passes, parallelism }, tagLength = TAG_LENGTH) =>
  new Promise((resolve, reject) =>
    argon2('argon2id', { message: password, nonce: salt, memory, passes, parallelism, tagLength }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );

const b64 = (bytes) => Buffer.from(bytes).toString('base64').replace(/=+$/, '');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, PARAMETERS);
  const { memory, passes, parallelism } = PARAMETERS;
  return `$argon2id$v=19$m=${memory},t=${passes},p=${parallelism}$${b64(salt)}$${b64(key)}`;
}

const PHC = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

// Whether password matches the stored PHC string, with the parameters stored in it.
export async function verifyPassword(password, stored) {
  const [, memory, passes, parallelism, salt, expected] = stored.match(PHC);
  const want = Buffer.from(expected, 'base64');
  const parameters = { memory: Number(memory), passes: Number(passes), parallelism: Number(parallelism) };
  const key = await derive(password, Buffer.from(salt, 'base64'), parameters, want.length);
  return timingSafeEqual(key, want);
}
