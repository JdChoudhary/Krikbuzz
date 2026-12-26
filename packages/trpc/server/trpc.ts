import { initTRPC, TRPCError } from "@trpc/server";
import { OpenApiMeta } from "trpc-to-openapi";
import { auth, isAPIError } from "@repo/auth";

import { createContext, type TRPCCtxUser, type TRPCContext } from "./context";
import { formatError } from "./utils/errors";

export const tRPCContext = initTRPC
  .meta<OpenApiMeta>()
  .context<typeof createContext>()
  .create({ errorFormatter: formatError });

export const router = tRPCContext.router;

export const publicProcedure = tRPCContext.procedure;

/** Resolves the Better Auth session from the request headers (cookie or bearer token). */
export async function resolveSessionUser(ctx: TRPCContext): Promise<TRPCCtxUser | null> {
  const headers = new Headers();
  for (const [key, value] of Object.entries(ctx.req.headers)) {
    if (value !== undefined) {
      headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    }
  }
  const result = await auth.api
    .getSession({ headers, returnHeaders: true })
    .catch((error: unknown) => {
      if (isAPIError(error) && error.statusCode === 401) return null;
      throw error;
    });
  for (const cookie of result?.headers.getSetCookie() ?? []) {
    ctx.res.append("Set-Cookie", cookie);
  }
  const session = result?.response;
  if (!session) return null;
  return {
    id: session.user.id,
    role: session.user.role ?? "fan",
    email: session.user.email,
    name: session.user.name,
    impersonatedBy: session.session.impersonatedBy,
  };
}

/** Resolves a session when present, but also allows signed-out callers. */
export const optionalAuthProcedure = publicProcedure.use(async (options) => {
  const user = await resolveSessionUser(options.ctx);
  if (!user) return options.next();
  return options.next({ ctx: { user } });
});

export const protectedProcedure = publicProcedure.use(async (options) => {
  const user = await resolveSessionUser(options.ctx);
  if (!user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  }
  return options.next({ ctx: { user } });
});

export function isAdmin(user: TRPCCtxUser) {
  return user.role.split(",").includes("admin");
}

export const adminProcedure = protectedProcedure.use(
  async (options) => {
    const { ctx } = options;
    if (!isAdmin(ctx.user)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
    }
    return options.next();
  },
);
