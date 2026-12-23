import express from "express";
import { logger } from "@repo/logger";
import cors from "cors";
import { auth } from "@repo/auth";
import { APIError } from "better-auth/api";
import { toNodeHandler } from "better-auth/node";

import * as trpcExpress from "@trpc/server/adapters/express";
import { generateOpenApiDocument, createOpenApiExpressMiddleware } from "trpc-to-openapi";
import { apiReference } from "@scalar/express-api-reference";

import { serverRouter, createContext } from "@repo/trpc/server";

import { env } from "./env";

export const app = express();
const openApiDocument = generateOpenApiDocument(serverRouter, {
  title: "Krikbuzz OpenAPI",
  version: "1.0.0",
  baseUrl: env.BASE_URL.concat("/api"),
});

if (env.NODE_ENV !== "prod") {
  const allowedOrigins = new Set(
    (process.env.AUTH_TRUSTED_ORIGINS ?? "http://localhost:3000")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        callback(null, !origin || allowedOrigins.has(origin));
      },
      credentials: true,
    }),
  );
}

// Custom auth routes first, so they win over the Better Auth catch-all.
// They must run before the global JSON parser because the catch-all needs the raw body.
const jsonParser = express.json();
app.post("/api/auth/signup", jsonParser, async (req, res) => {
  try {
    const { email, password, name } = req.body ?? {};
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof name !== "string"
    ) {
      return res.status(400).json({ error: "email, password and name are required" });
    }

    const result = await auth.api.signUpEmail({
      body: { email, password, name },
    });

    // Token can be null if autoSignIn is off or email verification is required.
    let token = "token" in result ? result.token : null;
    let user = result.user;
    if (!token) {
      const login = await auth.api.signInEmail({ body: { email, password } });
      token = login.token;
      user = login.user;
    }

    return res.status(201).json({ token, user });
  } catch (e) {
    return handleError(e, res);
  }
});

app.post("/api/auth/login", jsonParser, async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ error: "email and password are required" });
    }

    const result = await auth.api.signInEmail({ body: { email, password } });
    return res.json({ token: result.token, user: result.user });
  } catch (e) {
    return handleError(e, res);
  }
});

function handleError(e: unknown, res: express.Response) {
  if (e instanceof APIError) {
    return res.status(Number(e.statusCode)).json({ error: e.message });
  }
  console.error(e);
  return res.status(500).json({ error: "Internal server error" });
}

// Everything else under /api/auth (session, sign-out, etc.). Express 5 wildcard.
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());
app.use(
  (err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    const e = err as { type?: string; status?: number };

    if (e?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Malformed JSON body" });
    }
    if (e?.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body too large" });
    }
    if (res.headersSent) return next(err);

    console.error(err);
    return res.status(500).json({ error: "Internal server error" });
  },
);

app.get("/", (req, res) => {
  return res.json({ message: "Krikbuzz is up and running..." });
});

app.get("/health", (req, res) => {
  return res.json({ message: "Krikbuzz server is healthy", healthy: true });
});

logger.debug(`openapi.json: ${env.BASE_URL}/openapi.json`);
app.get("/openapi.json", (req, res) => {
  return res.json(openApiDocument);
});

logger.debug(`docs: ${env.BASE_URL}/docs`);
app.use("/docs", apiReference({ url: "/openapi.json" }));

app.use(
  "/api",
  (req, _res, next) => {
    // trpc-to-openapi requires a content type even for POSTs with only path parameters.
    if (
      req.method === "POST" &&
      req.headers["transfer-encoding"] === undefined &&
      (req.headers["content-length"] ?? "0") === "0"
    ) {
      req.headers["content-type"] ??= "application/json";
    }
    next();
  },
  createOpenApiExpressMiddleware({
    router: serverRouter,
    createContext,
  }),
);

app.use(
  "/trpc",
  trpcExpress.createExpressMiddleware({
    router: serverRouter,
    createContext,
  }),
);

export default app;
