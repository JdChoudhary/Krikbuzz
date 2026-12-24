import type { Duplex } from "node:stream";
import { z } from "zod";

// Count pending upgrades as well as active tunnels, including connections behind a proxy.
export function createAdmission(env: Record<string, string | undefined> = process.env) {
  const integer = z.coerce.number().int().positive();
  const limit = integer.default(10000).parse(env.REALTIME_MAX_CONNECTIONS);
  const rate = integer.default(250).parse(env.REALTIME_JOINS_PER_SECOND);
  let active = 0;
  let tokens = rate;
  let previous = performance.now();
  return (socket: Duplex) => {
    const now = performance.now();
    tokens = Math.min(rate, tokens + ((now - previous) * rate) / 1000);
    previous = now;
    if (active >= limit || tokens < 1) {
      socket.once("error", () => socket.destroy());
      socket.end(
        "HTTP/1.1 429 Too Many Requests\r\nRetry-After: 1\r\nConnection: close\r\n\r\n",
        () => socket.destroy(),
      );
      return false;
    }
    tokens--;
    active++;
    socket.once("close", () => {
      active--;
    });
    return true;
  };
}
