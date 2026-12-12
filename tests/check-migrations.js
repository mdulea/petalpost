// Covers migration planning and approval, schema upgrades, and guest-list data constraints.
// Each test runs in its own in-memory PGlite database.
// Run: pnpm exec node tests/check-migrations.js
import assert from 'node:assert/strict';
import { copyFile, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createClient } from '../public/js/api-client.js';
import { getTemplate } from '../public/js/templates.js';
import { makeInviteData } from '../public/js/invite.js';
import { newId, newSecret } from '../public/js/rsvp.js';
import { createApi } from '../server/api.js';
import { migrate, migrationPlan } from '../server/migrate.js';
import { hash } from '../server/routes/shared.js';
import { setup } from './api-setup.js';

const MIGRATIONS = new URL('../server/migrations/', import.meta.url);
const GUEST_LISTS = '005_guest_lists.sql';

test('a read-only migration plan requires the same target and pending filenames when applied', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const dir = await mkdtemp(join(tmpdir(), 'petalpost-migrations-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const files = pathToFileURL(`${dir}/`);
  const name = '001_example.sql';
  await copyFile(new URL('001_rsvp.sql', MIGRATIONS), new URL(name, files));
  const endpoint = 'preview.example.test:5432';
  const plan = await migrationPlan(db, endpoint, files);
  assert.deepEqual(plan, { target: 'preview.example.test:5432/postgres', pending: [name] });
  assert.equal((await db.query("select to_regclass('schema_migrations') as ledger")).rows[0].ledger, null);
  await assert.rejects(
    migrate(db, files, { endpoint, plan: { ...plan, target: 'production.example.test' } }),
    /target/,
  );
  await assert.rejects(migrate(db, files, { endpoint, plan: { ...plan, pending: [] } }), /pending/);
  assert.deepEqual(await migrationPlan(db, endpoint, files), plan);
  assert.deepEqual(await migrate(db, files, { endpoint, plan }), [name]);
  await assert.rejects(migrate(db, files, { endpoint, plan }), /pending/);
});

test('duplicate migration numbers fail before a migration can write', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const dir = await mkdtemp(join(tmpdir(), 'petalpost-migrations-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const files = pathToFileURL(`${dir}/`);
  const source = new URL('001_rsvp.sql', MIGRATIONS);
  await copyFile(source, new URL('001_first.sql', files));
  await copyFile(source, new URL('001_second.sql', files));
  await assert.rejects(migrate(db, files), /Duplicate migration number 001/);
  assert.equal((await db.query("select to_regclass('schema_migrations') as ledger")).rows[0].ledger, null);
});

// A database with the migrations before the guest-list one applied, as production holds before this change.
async function earlierSchema(t) {
  const dir = await mkdtemp(join(tmpdir(), 'petalpost-migrations-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const name of await readdir(MIGRATIONS)) {
    if (name < GUEST_LISTS) await copyFile(new URL(name, MIGRATIONS), join(dir, name));
  }
  const db = new PGlite();
  t.after(() => db.close());
  await migrate(db, pathToFileURL(`${dir}/`));
  return db;
}

async function migrated(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await migrate(db);
  return db;
}

const ORIGIN = 'http://petalpost.test';
const client = (db) =>
  createClient((path, init) =>
    createApi(db)(new Request(new URL(path, ORIGIN), { ...init, headers: { ...init.headers, origin: ORIGIN } })),
  );
const record = { t: 'wedding', d: makeInviteData(getTemplate('wedding'), { title: 'Ana and Lee' }) };
const reply = { name: 'Sam', attending: true, partySize: 3, note: 'No nuts' };

// Publishes from the signed-in browser of a host of tests/api-setup.js, and returns the credential and that browser.
async function publish(db) {
  const cred = { id: newId(), secret: newSecret(), version: null };
  const owner = (await setup(db)).client();
  assert.equal((await owner.publish(cred, record)).status, 201);
  return { cred, owner };
}

const insertParty = (db, eventId, id, tableId = null) =>
  db.query(
    `insert into parties (id, event_id, name, lang, default_seats, secret_hash, view_hash, table_id)
     values ($1, $2, 'Familia Popescu', 'ro', 4, 'personal', 'view', $3)`,
    [id, eventId, tableId],
  );
// A reply row with a party and no edit secret hash, or with an edit secret hash and no party. 0 people declines.
const insertReply = (db, eventId, { partyId = null, secretHash = partyId ? null : 'edit', partySize = 0 }) =>
  db.query(
    `insert into responses (id, event_id, party_id, secret_hash, name, attending, party_size)
     values ($1, $2, $3, $4, 'Ana', $5, $6)`,
    [newId(), eventId, partyId, secretHash, partySize > 0, partySize],
  );

test('all migrations apply to an empty database, and a second run applies nothing', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const names = (await readdir(MIGRATIONS)).filter((name) => name.endsWith('.sql')).sort();
  assert.deepEqual({ first: await migrate(db), second: await migrate(db) }, { first: names, second: [] });
});

test('the guest-list migration keeps an earlier invitation and reply and their reads', async (t) => {
  const db = await earlierSchema(t);
  const cred = { id: newId(), secret: newSecret(), version: null };
  const { mode, photoY, ...d } = record.d;
  await db.query('insert into events (id, secret_hash, t, d) values ($1, $2, $3, $4::text::jsonb)', [
    cred.id,
    hash(cred.secret),
    record.t,
    JSON.stringify(d),
  ]);
  // The current code reads the answers column of the guest-list migration, so the reply is written as the code
  // before that migration wrote it.
  const edit = { id: newId(), secret: newSecret(), version: null };
  await db.query(
    `insert into responses (id, event_id, secret_hash, name, attending, party_size, note)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [edit.id, cred.id, hash(edit.secret), reply.name, reply.attending, reply.partySize, reply.note],
  );
  assert.deepEqual(await migrate(db), [
    GUEST_LISTS,
    '006_party_link_generation.sql',
    '007_ended_events.sql',
    '008_accounts.sql',
    '009_invitation_owners.sql',
    '010_account_settings.sql',
    '011_question_answers.sql',
    '012_invitation_drafts.sql',
    '013_co_hosts.sql',
    '014_wishes.sql',
  ]);
  const owner = (await setup(db)).client();
  const claimed = await owner.claimInvitation(cred);
  const responses = (await owner.loadResponses(cred)).data;
  assert.deepEqual(
    {
      claimed: claimed.status,
      event: (await client(db).loadEvent(cred.id)).data,
      responses: responses.responses.map(({ createdAt, updatedAt, ...r }) => r),
      totals: responses.totals,
      reply: (await client(db).loadReply(cred.id, edit)).data,
    },
    {
      claimed: 204,
      event: { t: record.t, d },
      responses: [reply],
      totals: { responses: 1, yes: 1, no: 0, attending: 3 },
      reply: { ...reply, version: 1 },
    },
  );
});

test('deleting an invitation deletes its guest-list rows and keeps those of another invitation', async (t) => {
  const db = await migrated(t);
  const counts = async (eventId) =>
    (
      await db.query(
        `select (select count(*)::int from parties where event_id = $1) as parties,
                (select count(*)::int from responses where event_id = $1) as replies,
                (select count(*)::int from seating_tables where event_id = $1) as tables,
                (select count(*)::int from passkeys where event_id = $1) as passkeys,
                (select count(*)::int from passkey_challenges where event_id = $1) as challenges,
                (select count(*)::int from access_tokens where event_id = $1) as tokens`,
        [eventId],
      )
    ).rows[0];
  const fill = async (eventId) => {
    const tableId = newId();
    const partyId = newId();
    await db.query(`insert into seating_tables (id, event_id, name, capacity) values ($1, $2, 'Table 1', 8)`, [
      tableId,
      eventId,
    ]);
    await insertParty(db, eventId, partyId, tableId);
    await insertReply(db, eventId, { partyId, partySize: 4 });
    await insertReply(db, eventId, { partySize: 2 });
    await db.query(`insert into passkeys (id, event_id, public_key) values ($1, $2, 'key')`, [newId(), eventId]);
    await db.query(
      `insert into passkey_challenges (challenge, event_id, expires_at) values ($1, $2, now() + interval '5 minutes')`,
      [newId(), eventId],
    );
    await db.query(
      `insert into access_tokens (token_hash, event_id, expires_at) values ($1, $2, now() + interval '1 hour')`,
      [newId(), eventId],
    );
  };
  const { cred: deleted, owner } = await publish(db);
  const { cred: kept } = await publish(db);
  await fill(deleted.id);
  await fill(kept.id);
  const filled = { parties: 1, replies: 2, tables: 1, passkeys: 1, challenges: 1, tokens: 1 };
  assert.deepEqual(await counts(deleted.id), filled);
  assert.equal((await owner.deleteEvent(deleted)).status, 204);
  assert.deepEqual(
    { deleted: await counts(deleted.id), kept: await counts(kept.id) },
    { deleted: { parties: 0, replies: 0, tables: 0, passkeys: 0, challenges: 0, tokens: 0 }, kept: filled },
  );
});

test('deleting a table unassigns its parties', async (t) => {
  const db = await migrated(t);
  const {
    cred: { id: eventId },
  } = await publish(db);
  const tableId = newId();
  const partyId = newId();
  await db.query(`insert into seating_tables (id, event_id, name, capacity) values ($1, $2, '7', 10)`, [
    tableId,
    eventId,
  ]);
  await insertParty(db, eventId, partyId, tableId);
  await db.query('delete from seating_tables where id = $1', [tableId]);
  assert.deepEqual((await db.query('select table_id from parties where id = $1', [partyId])).rows, [
    { table_id: null },
  ]);
});

test('an open reply allows up to 10 people and a party reply up to 20', async (t) => {
  const db = await migrated(t);
  const {
    cred: { id: eventId },
  } = await publish(db);
  const [twenty, twentyOne] = [newId(), newId()];
  await insertParty(db, eventId, twenty);
  await insertParty(db, eventId, twentyOne);
  await insertReply(db, eventId, { partySize: 10 });
  await assert.rejects(insertReply(db, eventId, { partySize: 11 }), /responses_party_size/);
  await insertReply(db, eventId, { partyId: twenty, partySize: 20 });
  await assert.rejects(insertReply(db, eventId, { partyId: twentyOne, partySize: 21 }), /responses_party_size/);
});

test('a reply has an edit secret hash exactly when it has no party', async (t) => {
  const db = await migrated(t);
  const {
    cred: { id: eventId },
  } = await publish(db);
  const partyId = newId();
  await insertParty(db, eventId, partyId);
  await assert.rejects(insertReply(db, eventId, { partyId, secretHash: 'edit' }), /responses_link/);
  await assert.rejects(insertReply(db, eventId, { secretHash: null }), /responses_link/);
});
