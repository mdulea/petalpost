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

export async function verifyPassword(password, stored) {
  const [, memory, passes, parallelism, salt, expected] = stored.match(PHC);
  const want = Buffer.from(expected, 'base64');
  const parameters = { memory: Number(memory), passes: Number(passes), parallelism: Number(parallelism) };
  const key = await derive(password, Buffer.from(salt, 'base64'), parameters, want.length);
  return timingSafeEqual(key, want);
}
