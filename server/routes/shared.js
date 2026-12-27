import { createHash, timingSafeEqual } from 'node:crypto';
import { API_BODY_LIMIT, SECRET_PATTERN } from '../../public/js/rsvp.js';

export class Refusal extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const json = (status, body) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

export const hash = (text) => createHash('sha256').update(text).digest('hex');
export const matches = (secret, secretHash) => timingSafeEqual(Buffer.from(hash(secret)), Buffer.from(secretHash));
const isVersion = (v) => Number.isInteger(v) && v > 0;
export const today = "(now() at time zone 'utc')::date";

export async function addCount(tx, action, lang) {
  await tx.query(
    `insert into action_counts (day, action, lang, count) values (${today}, $1, $2, 1)
     on conflict (day, action, lang) do update set count = action_counts.count + 1`,
    [action, lang],
  );
}

export function bearer(request) {
  const secret = (request.headers.get('authorization') || '').match(/^Bearer (\S+)$/)?.[1];
  if (!secret || !SECRET_PATTERN.test(secret)) throw new Refusal(401, 'unauthorized');
  return secret;
}

export async function readBody(request) {
  if (Number(request.headers.get('content-length')) > API_BODY_LIMIT) throw new Refusal(413, 'tooLarge');
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > API_BODY_LIMIT) throw new Refusal(413, 'tooLarge');
  let body;
  try {
    body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new Refusal(400, 'body');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Refusal(400, 'body');
  if (body.version !== undefined && !isVersion(body.version)) throw new Refusal(400, 'version');
  return body;
}
