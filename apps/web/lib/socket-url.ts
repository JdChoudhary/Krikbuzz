import { env } from "~/env.js";
export function socketUrl() {
  const defaultOrigin =
    window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
      ? window.location.protocol + "//" + window.location.hostname + ":8000"
      : window.location.origin;
  const url = new URL(
    env.NEXT_PUBLIC_WS_URL || "/ws",
    new URL(env.NEXT_PUBLIC_API_URL || defaultOrigin, window.location.href),
  );
  url.protocol = url.protocol === "https:" || url.protocol === "wss:" ? "wss:" : "ws:";
  return url;
}
