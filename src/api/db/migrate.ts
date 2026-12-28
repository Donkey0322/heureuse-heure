import { readdir, readFile } from "node:fs/promises";

import type { Database } from "./database.ts";

import { createDatabase, transaction } from "./database.ts";

const directory = new URL("./migrations/", import.meta.url);

/** Applies pending migrations in name order. Safe to run concurrently. */
export async function migrate(database: Database): Promise<string[]> {
  const names = (await readdir(directory))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  return transaction(database, async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('migrate'))");
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migration (
         name text PRIMARY KEY,
         applied_at timestamptz NOT NULL DEFAULT now()
       )`
    );
    const { rows } = await client.query<{ name: string }>(
      "SELECT name FROM schema_migration"
    );
    const applied = new Set(rows.map(({ name }) => name));
    const pending = names.filter((name) => !applied.has(name));
    for (const name of pending) {
      await client.query(await readFile(new URL(name, directory), "utf8"));
      await client.query("INSERT INTO schema_migration (name) VALUES ($1)", [
        name,
      ]);
    }
    return pending;
  });
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL to the database to migrate.");
  const database = createDatabase(url);
  try {
    const applied = await migrate(database);
    console.log(
      applied.length ? `Applied ${applied.join(", ")}` : "Up to date"
    );
  } finally {
    await database.pool.end();
  }
}
