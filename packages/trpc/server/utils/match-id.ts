import { TRPCError } from "@trpc/server";

// The OpenAPI adapter supplies URL-encoded path segments. Native tRPC inputs
// are already decoded and may contain a literal percent sign.
export function decodeMatchId(baseUrl: string, id: string) {
  if (baseUrl.toLowerCase() !== "/api") return id;
  try {
    return decodeURIComponent(id);
  } catch {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid match ID encoding" });
  }
}
