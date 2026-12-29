import type { IncomingMessage } from "node:http";

/**
 * Tells which network address a request came from. `header` is the one in which
 * the hosting provider's proxy reports it, if there is a proxy.
 */
export const createAddressReader =
  (header?: string) =>
  (request: IncomingMessage): string => {
    // Proxies append to a list, so earlier entries can be forged.
    const reported = header
      ? String(request.headers[header.toLowerCase()] ?? "")
          .split(",")
          .at(-1)
      : undefined;
    return reported?.trim() || request.socket.remoteAddress || "unknown";
  };
