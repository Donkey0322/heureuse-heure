import pg from "pg";

/**
 * Starts the API on an empty database of its own. Sharing the development
 * database would let a running `pnpm dev` take this server's notifications.
 */
const url = new URL(
  process.env.TEST_DATABASE_URL ??
    "postgres://heureuse:heureuse@localhost:54329/heureuse"
);
const admin = new pg.Client({ connectionString: url.href });
await admin.connect();
await admin.query("DROP DATABASE IF EXISTS heureuse_e2e WITH (FORCE)");
await admin.query("CREATE DATABASE heureuse_e2e");
await admin.end();

url.pathname = "/heureuse_e2e";
process.env.DATABASE_URL = url.href;
await import("../../src/api/main.ts");
