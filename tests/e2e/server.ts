import { createServer } from "node:http";

import { startCluster } from "../cluster/cluster.ts";
import { recreateDatabase } from "../cluster/database.ts";

/**
 * Serves the browser tests from two replicas and a database of their own, so
 * that they leave the development database alone. POST to the control port
 * kills one replica, alternately, and replaces it a moment later. A second
 * request waits for that replacement, so one replica is always left.
 */
const { PORT, CONTROL_PORT } = process.env;
const cluster = await startCluster(
  await recreateDatabase("heureuse_e2e"),
  Number(PORT)
);

let kills = 0;
let replaced: Promise<unknown> = Promise.resolve();
createServer((_request, response) => {
  const replica = cluster.replicas[kills++ % 2]!;
  replaced = replaced.then(async () => {
    await replica.kill();
    response.end();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    // Closing the cluster may interrupt this.
    await replica.start().catch(() => undefined);
  });
}).listen(Number(CONTROL_PORT));

process.once("SIGTERM", () => void cluster.close().then(() => process.exit()));
