/*
 * A fresh, migrated Postgres database for tests, wired into api/_db.js.
 * Needs a local Postgres you can create databases on:
 *
 *   TEST_DATABASE_URL=postgres://postgres@127.0.0.1:5432/postgres
 *
 * (CI starts one as a service.) Each call makes its own database and drops it
 * on close(), so runs don't see each other's data.
 */
import pg from 'pg';
import { migrate } from '../../scripts/migrate.mjs';
import { setQueryRunner } from '../../api/_db.js';

export const hasTestDb = () => Boolean(process.env.TEST_DATABASE_URL);

export async function testDb() {
  const admin = new URL(process.env.TEST_DATABASE_URL);
  const name = `portfolio_t_${process.pid}_${Date.now()}`;
  const root = new pg.Client({ connectionString: admin.href });
  await root.connect();
  await root.query(`create database ${name}`);
  await root.end();
  const url = new URL(admin.href);
  url.pathname = `/${name}`;
  await migrate(url.href, { log: () => {} });
  const pool = new pg.Pool({ connectionString: url.href, max: 4 });
  // Same contract as the Neon driver: run one statement, return its rows.
  setQueryRunner(async (text, params) => (await pool.query(text, params)).rows);
  return {
    url: url.href,
    query: async (text, params) => (await pool.query(text, params)).rows,
    async close() {
      await pool.end();
      const c = new pg.Client({ connectionString: admin.href });
      await c.connect();
      await c.query(`drop database if exists ${name} with (force)`);
      await c.end();
    },
  };
}
