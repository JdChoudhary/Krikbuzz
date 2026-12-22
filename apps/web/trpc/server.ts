import type { ServerRouter } from "@repo/trpc/client";
import { createTRPCProxyClient } from "@repo/trpc/client";
import { createTRPCHttpBatchClientClient } from "~/trpc/create-client";

// Server Components cannot fetch a relative URL, so call the API server directly.
const serverUrl = `${(process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "")}/trpc`;

export const api = createTRPCProxyClient<ServerRouter>({
  links: [createTRPCHttpBatchClientClient({ url: serverUrl })],
});

export const apiStreaming = createTRPCProxyClient<ServerRouter>({
  links: [createTRPCHttpBatchClientClient({ url: serverUrl, enableStreaming: true })],
});
