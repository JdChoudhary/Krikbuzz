import { TRPCError } from "@trpc/server";
import { ServiceError } from "@repo/services";

export function toTRPCError(error: unknown): never {
  if (!(error instanceof ServiceError)) throw error;
  const codes: Record<number, TRPCError["code"]> = {
    400: "BAD_REQUEST",
    404: "NOT_FOUND",
    409: "CONFLICT",
    422: "UNPROCESSABLE_CONTENT",
    429: "TOO_MANY_REQUESTS",
    503: "SERVICE_UNAVAILABLE",
  };
  const code = codes[error.statusCode] ?? "INTERNAL_SERVER_ERROR";
  throw new TRPCError({ code, message: error.message, cause: error });
}
