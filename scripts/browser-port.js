import { createHash } from 'node:crypto';
import { statSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const PORT_ENV = 'BROWSER_CHECK_PORT';

export const DEFAULT_PORT = 4321;

export const WORKTREE_PORTS = { first: 4400, last: 4999 };

export function browserCheckPort(root, env = process.env) {
  if (env[PORT_ENV]) {
    const port = Number(env[PORT_ENV]);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`${PORT_ENV} must be a port number from 1 to 65535, not "${env[PORT_ENV]}".`);
    }
    return port;
  }
  if (!statSync(join(root, '.git'), { throwIfNoEntry: false })?.isFile()) return DEFAULT_PORT;
  const path = process.platform === 'win32' ? resolve(root).toLowerCase() : resolve(root);
  const hash = createHash('sha256').update(path).digest().readUInt32BE(0);
  return WORKTREE_PORTS.first + (hash % (WORKTREE_PORTS.last - WORKTREE_PORTS.first + 1));
}
