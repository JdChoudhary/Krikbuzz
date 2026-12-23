import { TRPCError } from "@trpc/server";
import { ServiceError } from "@repo/services";

export function toTRPCError(error: unknown): never {
  if (!(error instanceof ServiceError)) throw error;
  const code =
    error.statusCode === 404
      ? "NOT_FOUND"
      : error.statusCode === 409
        ? "CONFLICT"
        : error.statusCode === 400
          ? "BAD_REQUEST"
          : "INTERNAL_SERVER_ERROR";
  throw new TRPCError({ code, message: error.message, cause: error });
}
