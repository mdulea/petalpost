import { readdir, readFile } from 'node:fs/promises';
import { connect } from './postgres.js';

const DIR = new URL('./migrations/', import.meta.url);

async function pendingMigrations(db, dir) {
  const names = (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort();
  const numbers = new Set();
  for (const name of names) {
    const number = name.match(/^(\d+)_/)?.[1];
    if (!number) throw new Error(`Migration filename must start with a number and underscore: ${name}`);
    const key = Number(number);
    if (numbers.has(key)) throw new Error(`Duplicate migration number ${number}: ${name}`);
    numbers.add(key);
  }
  const { rows } = await db.query("select to_regclass('schema_migrations') is not null as present", []);
  if (!rows[0].present) return names;
  const { rows: applied } = await db.query('select name from schema_migrations', []);
  const done = new Set(applied.map(({ name }) => name));
  return names.filter((name) => !done.has(name));
}

export async function migrationPlan(db, endpoint, dir = DIR) {
  const { rows } = await db.query('select current_database() as name', []);
  return { target: `${endpoint}/${encodeURIComponent(rows[0].name)}`, pending: await pendingMigrations(db, dir) };
}

async function applyFile(tx, dir, name) {
  const statements = (await readFile(new URL(name, dir), 'utf8')).split(/;\s*$/m).filter((s) => s.trim());
  for (const sql of statements) await tx.query(sql, []);
  await tx.query('insert into schema_migrations (name) values ($1)', [name]);
}

const createLedger = (db) => db.query('create table if not exists schema_migrations (name text primary key)', []);

export async function migrate(db, dir = DIR, approval = null) {
  if (approval) {
    return db.transaction(async (tx) => {
      await tx.query('select pg_advisory_xact_lock(167343833)', []);
      const { target, pending } = await migrationPlan(tx, approval.endpoint, dir);
      if (target !== approval.plan.target) throw new Error('Migration target changed. Run pnpm migrate --plan again.');
      if (JSON.stringify(pending) !== JSON.stringify(approval.plan.pending)) {
        throw new Error('The pending migration files changed. Run pnpm migrate --plan again.');
      }
      if (!pending.length) return pending;
      await createLedger(tx);
      for (const name of pending) await applyFile(tx, dir, name);
      return pending;
    });
  }
  const names = await pendingMigrations(db, dir);
  if (names.length) await createLedger(db);
  for (const name of names) {
    await db.transaction((tx) => applyFile(tx, dir, name));
  }
  return names;
}

function directConnection(value) {
  const url = URL.parse(value ?? '');
  if (
    !url ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !/^(?:[a-z0-9.-]+|\[[a-f0-9:]+\])$/i.test(url.hostname) ||
    !url.pathname.slice(1) ||
    ['host', 'hostaddr', 'port', 'database', 'dbname', 'options'].some((key) => url.searchParams.has(key))
  ) {
    throw new Error('Set DATABASE_URL_UNPOOLED to a direct Postgres URL with a host and database in the URL.');
  }
  url.port ||= '5432';
  return { connection: url.href, endpoint: url.host };
}

async function run(args) {
  const [mode, target, ...pending] = args;
  if (!((mode === '--plan' && target === undefined) || (mode === '--apply' && target))) {
    throw new Error('Usage: pnpm migrate --plan | pnpm migrate --apply <target> <pending filenames>');
  }
  const { connection, endpoint } = directConnection(process.env.DATABASE_URL_UNPOOLED);
  const db = connect(connection);
  try {
    if (mode === '--plan') {
      console.log(JSON.stringify(await migrationPlan(db, endpoint), null, 2));
    } else {
      const applied = await migrate(db, DIR, { endpoint, plan: { target, pending } });
      console.log(applied.length ? `Applied ${applied.join(', ')}` : 'Nothing to apply');
    }
  } finally {
    await db.close();
  }
}

if (import.meta.main) {
  await run(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
