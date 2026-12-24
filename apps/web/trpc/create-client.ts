import { httpLink, httpBatchStreamLink } from "@repo/trpc/client";
import { env } from "~/env.js";

interface CreateTRPCHttpBatchClientClientOpts {
  enableStreaming?: boolean;
  url?: string;
}

export const createTRPCHttpBatchClientClient = (opts?: CreateTRPCHttpBatchClientClientOpts) => {
  const c = opts?.enableStreaming ? httpBatchStreamLink : httpLink;
  const api = env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  const endpoint = api && /^https?:\/\//.test(api)
    ? api.replace(/\/(?:api\/)?trpc$/, "") + "/trpc"
    : api || "/api/trpc";
  return c({
    // Same-origin by default: next.config.ts rewrites /api/trpc to the API server.
    url: opts?.url ?? endpoint,
    fetch(url, options) {
      return fetch(url, {
        ...options,
        credentials: "include",
      });
    },
  });
};
