import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { Request as ExpressRequest, Response as ExpressResponse } from "express";

export interface TRPCCtxUser {
  id: string;
  role: string;
  email: string;
  name: string;
  impersonatedBy: string | null | undefined;
}

export interface TRPCContext {
  req: ExpressRequest;
  res: ExpressResponse;
  user?: TRPCCtxUser;
}

export async function createContext({ req, res }: CreateExpressContextOptions): Promise<TRPCContext> {
  return { req, res };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
