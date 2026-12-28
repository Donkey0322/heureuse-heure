import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { afterEach, expect, it, vi } from "vitest";

import type { AddressInfo } from "node:net";

import { createDatabase, waitForDatabase } from "@/api/db/database.ts";

import { startProxy } from "../cluster/proxy.ts";

import { createTestDatabase } from "./harness.ts";

afterEach(() => vi.restoreAllMocks());

it("gives up on a database that accepts connections but never answers", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const silent = createServer((socket) => socket.on("error", () => undefined));
  await once(silent.listen(0), "listening");
  const { port } = silent.address() as AddressInfo;
  const database = createDatabase(
    `postgres://nobody@127.0.0.1:${port}/none`,
    undefined,
    100
  );
  await expect(
    waitForDatabase(database, { attempts: 2, pauseMs: 10 })
  ).rejects.toThrow("Gave up");
  expect(log.mock.calls.map(([line]) => line as string)).toEqual([
    "No answer from the database (attempt 1 of 2):",
    "No answer from the database (attempt 2 of 2):",
  ]);
  await database.pool.end();
  silent.close();
});

it("starts as soon as the database can be reached, and logs every step", async () => {
  const test = await createTestDatabase();
  const url = new URL(test.url);
  const databasePort = Number(url.port || 5432);
  const proxy = await startProxy(() => [databasePort]);
  proxy.cut();
  url.hostname = "127.0.0.1";
  url.port = String(proxy.port);
  const server = spawn("node", ["--import", "tsx", "src/api/main.ts"], {
    env: { ...process.env, DATABASE_URL: url.href, REDIS_URL: "", PORT: "0" },
  });
  let output = "";
  for (const stream of [server.stdout, server.stderr]) {
    stream.on("data", (chunk: Buffer) => (output += chunk.toString()));
  }
  try {
    await expect.poll(() => output, { timeout: 10_000 }).toContain("attempt 1");
    proxy.restore();
    await expect
      .poll(() => output, { timeout: 15_000 })
      .toMatch(
        /Connecting[^]*attempt 1 of 5\): \S[^]*Updating[^]*Up to date[^]*listening on port \d/
      );
    // The password must never reach the log.
    expect(output).not.toContain(url.href);
  } finally {
    const exited = once(server, "exit");
    server.kill();
    await exited;
    await proxy.close();
    await test.drop();
  }
});
