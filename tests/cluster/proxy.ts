import net from "node:net";

import type { AddressInfo } from "node:net";

/**
 * Forwards TCP connections to the first target that accepts, starting with a
 * different one each time. Stands in for a load balancer, and can cut a
 * dependency off without stopping it.
 */
export async function startProxy(targets: () => number[], port = 0) {
  const connections = new Set<net.Socket>();
  let next = 0;
  let open = true;

  const track = (socket: net.Socket) => {
    connections.add(socket);
    socket.on("close", () => connections.delete(socket));
    socket.on("error", () => undefined);
    socket.setNoDelay(true);
    return socket;
  };

  const server = net.createServer((client) => {
    track(client);
    if (!open) return client.destroy();
    const ports = targets();
    const first = next++;
    const attempt = (tried: number) => {
      if (tried >= ports.length) return client.destroy();
      const upstream = track(
        net.connect(ports[(first + tried) % ports.length]!, "127.0.0.1")
      );
      const retry = () => attempt(tried + 1);
      upstream.once("error", retry);
      upstream.once("connect", () => {
        upstream.off("error", retry);
        client.pipe(upstream).pipe(client);
        client.on("close", () => upstream.destroy());
        upstream.on("close", () => client.destroy());
      });
    };
    attempt(0);
  });
  await new Promise<void>((resolve) => server.listen(port, resolve));

  const drop = () => connections.forEach((socket) => socket.destroy());
  return {
    port: (server.address() as AddressInfo).port,
    /** Ends every connection and refuses new ones. */
    cut() {
      open = false;
      drop();
    },
    restore() {
      open = true;
    },
    async close() {
      const closed = new Promise((resolve) => server.close(resolve));
      drop();
      await closed;
    },
  };
}
