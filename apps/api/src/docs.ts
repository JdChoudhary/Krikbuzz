import type { Express, RequestHandler } from "express";
import { apiReference } from "@scalar/express-api-reference";
import { generateOpenApiDocument } from "trpc-to-openapi";
import { auth } from "@repo/auth";
import { isAdmin, resolveSessionUser, serverRouter } from "@repo/trpc/server";
import { env } from "./env";

const requireAdmin: RequestHandler = async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  const user = await resolveSessionUser({ req, res });
  if (!user) return res.status(401).json({ error: "Not authenticated" });
  if (!isAdmin(user)) return res.status(403).json({ error: "Admin access required" });
  next();
};

function credentials(signup: boolean) {
  return {
    post: {
      tags: ["Authentication"],
      summary: signup ? "Register a fan" : "Sign in with email and password",
      operationId: signup ? "krikbuzzSignup" : "krikbuzzLogin",
      security: [],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: signup ? ["email", "password", "name"] : ["email", "password"],
              properties: {
                email: { type: "string", format: "email" },
                password: { type: "string", format: "password", writeOnly: true },
                ...(signup ? { name: { type: "string" } } : {}),
              },
            },
          },
        },
      },
      responses: {
        [signup ? "201" : "200"]: {
          description: "Use the session token as a bearer token.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["token", "user"],
                properties: {
                  token: { type: "string" },
                  user: { $ref: "#/components/schemas/User" },
                },
              },
            },
          },
        },
        "400": { description: "Missing or invalid credentials" },
        ...(signup ? {} : { "401": { description: "Invalid email or password" } }),
      },
    },
  };
}

async function buildDocument() {
  const api = generateOpenApiDocument(serverRouter, {
    title: "Krikbuzz OpenAPI",
    version: "1.0.0",
    baseUrl: env.BASE_URL.replace(/\/$/, "") + "/api",
  });
  const native = await auth.api.generateOpenAPISchema();
  const paths = Object.fromEntries(
    Object.entries(native.paths).map(([path, methods]) => {
      const operations = Object.fromEntries(
        Object.entries(methods).map(([method, operation]) => [
          method,
          {
            ...operation,
            tags: [path.startsWith("/admin/") ? "Better Auth Admin" : "Better Auth"],
            ...(["/sign-up/email", "/sign-in/email", "/sign-in/social"].includes(path)
              ? { security: [] }
              : {}),
          },
        ]),
      );
      return ["/auth" + path, operations];
    }),
  );
  return {
    ...api,
    openapi: native.openapi,
    paths: {
      ...api.paths,
      ...paths,
      "/auth/signup": credentials(true),
      "/auth/login": credentials(false),
    },
    components: {
      ...api.components,
      schemas: { ...api.components?.schemas, ...native.components.schemas },
      securitySchemes: {
        ...api.components?.securitySchemes,
        bearerAuth: native.components.securitySchemes.bearerAuth,
      },
    },
  };
}

export function mountDocs(app: Express) {
  let document: Awaited<ReturnType<typeof buildDocument>> | undefined;
  app.get(
    ["/openapi.json", "/api/auth/open-api/generate-schema"],
    requireAdmin,
    async (_req, res) => {
      document ??= await buildDocument();
      res.json(document);
    },
  );
  app.get(["/docs", "/api/auth/reference"], requireAdmin, async (req, res) => {
    document ??= await buildDocument();
    // Inline the schema so bearer-authenticated clients need no second authenticated fetch.
    return apiReference({ content: document })(req, res);
  });
}
