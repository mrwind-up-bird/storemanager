import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { recordHash } from '@/db/hash';
import { runMigrations } from '@/db/migrate';

const LAST_BEFORE = '0017_old_sauron';

let container: StartedPostgreSqlContainer;
let pool: Pool;
let partial: string;

/** The hash as it was stored before the medium became part of it. */
function legacyHash(artist: string, title: string): string {
  return createHash('sha256')
    .update([artist, title, 'de', '1991', 'müller'].join('|').toLowerCase())
    .digest('hex');
}

beforeAll(async () => {
  container = await new PostgreSqlContainer('pgvector/pgvector:pg17').start();
  pool = new Pool({ connectionString: container.getConnectionUri(), max: 2 });
  await pool.query('CREATE ROLE qr_app; CREATE EXTENSION IF NOT EXISTS vector');

  partial = mkdtempSync(path.join(tmpdir(), 'qr-migrations-'));
  cpSync(path.resolve('drizzle'), partial, { recursive: true });
  const journalPath = path.join(partial, 'meta/_journal.json');
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { tag: string }[] };
  const cut = journal.entries.findIndex((e) => e.tag === LAST_BEFORE);
  journal.entries = journal.entries.slice(0, cut + 1);
  writeFileSync(journalPath, JSON.stringify(journal));
  await migrate(drizzle(pool), { migrationsFolder: partial });
}, 120_000);

afterAll(async () => {
  await pool?.end();
  await container?.stop();
  if (partial) rmSync(partial, { recursive: true, force: true });
});

describe('hash migration', () => {
  it('leaves every stored hash equal to what recordHash() computes', async () => {
    const formats = [
      'Vinyl', 'LP', '12"', "7'", ' lp ', 'CD', 'CDr', 'Kassette', 'Cassette', 'MC',
      'DVD', 'Box Set', 'File', '-', '', null,
    ];
    const { rows } = await pool.query<{ id: number }>(
      "INSERT INTO tenants (slug, name) VALUES ('hash', 'Hash') RETURNING id",
    );
    const tenantId = rows[0]!.id;
    for (const [i, format] of formats.entries()) {
      await pool.query(
        `INSERT INTO records (tenant_id, title, artist, country, release_year, label, format, hash)
         VALUES ($1, $2, 'Björk', 'DE', 1991, ARRAY['Müller'], $3, $4)`,
        [tenantId, `Titel ${i}`, format, legacyHash('Björk', `Titel ${i}`)],
      );
    }

    await runMigrations(container.getConnectionUri());

    const after = await pool.query<{ title: string; format: string | null; hash: string }>(
      'SELECT title, format, hash FROM records ORDER BY id',
    );
    expect(after.rows).toHaveLength(formats.length);
    for (const r of after.rows) {
      expect(r.hash, `format ${JSON.stringify(r.format)}`).toBe(
        recordHash({
          title: r.title, artist: 'Björk', country: 'DE', year: 1991, label: ['Müller'], format: r.format,
        }),
      );
    }
  });
});
