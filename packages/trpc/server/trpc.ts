import { initTRPC, TRPCError } from "@trpc/server";
import { OpenApiMeta } from "trpc-to-openapi";
import { auth } from "@repo/auth";

import { createContext } from "./context";

export const tRPCContext = initTRPC
  .meta<OpenApiMeta>()
  .context<typeof createContext>()
  .create({});

export const router = tRPCContext.router;

export const publicProcedure = tRPCContext.procedure;

/** Resolves the Better Auth session from the request headers (cookie or bearer token). */
export const protectedProcedure: typeof tRPCContext.procedure = publicProcedure.use(
  async (options) => {
    const { ctx } = options;
    const headers = new Headers();
    for (const [key, value] of Object.entries(ctx.req.headers)) {
      if (value !== undefined) {
        headers.set(key, Array.isArray(value) ? value.join(", ") : value);
      }
    }
    const session = await auth.api.getSession({ headers });
    if (!session) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
    }
    return options.next({
      ctx: {
        ...ctx,
        user: {
          id: session.user.id,
          role: (session.user as { role?: string | null }).role ?? "fan",
          email: session.user.email,
          name: session.user.name,
          impersonatedBy: session.session.impersonatedBy,
        },
      },
    });
  },
);

export const adminProcedure: typeof tRPCContext.procedure = protectedProcedure.use(
  async (options) => {
    const { ctx } = options;
    const role = ctx.user?.role;
    if (role !== "admin") {
      throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
    }
    return options.next();
  },
);
