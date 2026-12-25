import pg from "pg";

/** Creates an empty database, replacing one left by an earlier run. */
export async function recreateDatabase(name: string): Promise<string> {
  const url = new URL(
    process.env.TEST_DATABASE_URL ??
      "postgres://heureuse:heureuse@localhost:54329/heureuse"
  );
  const admin = new pg.Client({ connectionString: url.href });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.end();
  url.pathname = `/${name}`;
  return url.href;
}
