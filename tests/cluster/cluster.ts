import { fork } from "node:child_process";
import { once } from "node:events";

import type { Fault, Instruction } from "./replica.ts";
import type { ChildProcess } from "node:child_process";

import { createDatabase, migrate } from "@/api/index.ts";

import { startProxy } from "./proxy.ts";

const REDIS_PORT = Number(process.env.TEST_REDIS_PORT ?? 56379);

/** One API process, which can be replaced after it dies. */
class Replica {
  port = 0;
  private child: ChildProcess | undefined;
  private readonly env: NodeJS.ProcessEnv;

  constructor(env: NodeJS.ProcessEnv) {
    this.env = env;
  }

  async start() {
    const child = fork(new URL("./replica.ts", import.meta.url), {
      env: { ...process.env, ...this.env },
      execArgv: ["--import", "tsx"],
      stdio: ["ignore", "ignore", "inherit", "ipc"],
    });
    this.child = child;
    const [message] = (await Promise.race([
      once(child, "message"),
      once(child, "exit").then(() => {
        throw new Error("The replica did not start");
      }),
    ])) as [{ port: number }];
    this.port = message.port;
    return this;
  }

  private async instruct(instruction: Instruction) {
    this.child!.send(instruction);
    await once(this.child!, "message");
  }
  dieAt = (fault: Fault) => this.instruct({ fault });
  setIdle = (idle: boolean) => this.instruct({ idle });
  setClockOffset = (clockOffsetMs: number) => this.instruct({ clockOffsetMs });

  get alive() {
    return this.child?.exitCode === null && this.child.signalCode === null;
  }

  async died() {
    if (this.alive) await once(this.child!, "exit");
  }

  async kill() {
    if (this.alive) this.child!.kill("SIGKILL");
    await this.died();
  }

  async health() {
    const response = await fetch(`http://127.0.0.1:${this.port}/api/health`);
    return (await response.json()) as { status: string; sync: string };
  }
}

/** Two replicas behind a load balancer, sharing PostgreSQL and Redis. */
export async function startCluster(databaseUrl: string, port = 0) {
  const database = createDatabase(databaseUrl);
  await migrate(database);
  await database.pool.end();

  const redis = await startProxy(() => [REDIS_PORT]);
  const env = {
    DATABASE_URL: databaseUrl,
    REDIS_URL: `redis://127.0.0.1:${redis.port}`,
  };
  const replicas = [new Replica(env), new Replica(env)] as const;
  await Promise.all(replicas.map((replica) => replica.start()));
  const balancer = await startProxy(
    () => replicas.filter(({ alive }) => alive).map((replica) => replica.port),
    port
  );

  return {
    replicas,
    redis,
    port: balancer.port,
    async close() {
      await Promise.all(replicas.map((replica) => replica.kill()));
      await Promise.all([balancer.close(), redis.close()]);
    },
  };
}
