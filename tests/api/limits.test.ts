import { afterAll, afterEach, beforeAll, expect, it } from "vitest";

import { startServer } from "@/api/server.ts";
import { deliver } from "@/app/lib/deliver.ts";

import { Device } from "./device.ts";
import { createTestDatabase, newToken, Room } from "./harness.ts";

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let server: Awaited<ReturnType<typeof startServer>>;
const devices: Device[] = [];
const connect = (token: string, address = "party") => {
  const device = new Device(server.port, token, {
    "X-Forwarded-For": `${newToken()}, ${address}`,
  });
  devices.push(device);
  return device;
};

beforeAll(async () => {
  test = await createTestDatabase();
  server = await startServer(test.database, {
    port: 0,
    clientIpHeader: "X-Forwarded-For",
    connectionsPerAddress: 15,
  });
});
afterEach(() => devices.splice(0).forEach(({ socket }) => socket.disconnect()));
afterAll(async () => {
  await server?.close();
  await test?.drop();
});

it("ignores a flood of commands, delays its sender and nobody else", async () => {
  const room = await Room.open(test.database);
  const [guestToken] = [...room.tokens.values()];
  const [host, guest] = [connect(room.host), connect(guestToken!)];
  await Promise.all([host, guest].map((device) => device.until(() => true)));

  let answers = 0;
  for (let i = 0; i < 300; i++) {
    void guest.command(room, { type: "fishbowl.flood" }).then(
      () => answers++,
      () => undefined
    );
  }
  const configure = {
    type: "fishbowl.configure",
    expectedVersion: 1,
    settings: {},
  };
  expect(await host.command(room, configure)).toMatchObject({
    status: "accepted",
  });
  // The flood may fall into two periods, but no more.
  await expect.poll(() => answers).toBeGreaterThanOrEqual(60);
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(answers).toBeLessThanOrEqual(120);

  // A website repeats a command without an answer, so nothing gets lost.
  const answer = await deliver(
    () => guest.socket,
    room.envelope("submit", { slot: 0, expectedRevision: 0, text: "x" })
  );
  expect(answer).toMatchObject({ code: "FORBIDDEN" });
});

it("closes the oldest of too many connections of one device", async () => {
  const room = await Room.open(test.database);
  const tabs: Device[] = [];
  for (let i = 0; i < 11; i++) {
    const tab = connect(room.host);
    await tab.until(() => true);
    tabs.push(tab);
  }
  await expect.poll(() => tabs[0]!.socket.connected).toBe(false);
  expect(tabs.slice(1).every(({ socket }) => socket.connected)).toBe(true);
});

it("limits the connections of one address until some are closed", async () => {
  const room = await Room.open(test.database);
  const tokens = [room.host, ...room.tokens.values()];
  const crowd = Array.from({ length: 15 }, (_, i) =>
    connect(tokens[i % tokens.length]!, "crowd")
  );
  await Promise.all(crowd.map((device) => device.until(() => true)));

  const refused = connect(room.host, "crowd");
  await expect.poll(() => refused.ended).toBeDefined();
  expect(refused.latest).toBeUndefined();
  await connect(room.host, "elsewhere").until(() => true);

  crowd[0]!.socket.disconnect();
  await expect
    .poll(async () => {
      const again = connect(room.host, "crowd");
      await expect
        .poll(() => again.latest !== undefined || again.ended !== undefined)
        .toBe(true);
      return again.latest !== undefined;
    })
    .toBe(true);
});
