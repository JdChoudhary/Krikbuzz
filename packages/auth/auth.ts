import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import {
  openAPI,
  admin as adminPlugin,
  bearer
} from "better-auth/plugins";

import db, { account, session, user, verification } from "@repo/database";
import { env } from "./env";

const trustedOrigins = env.AUTH_TRUSTED_ORIGINS
  ? env.AUTH_TRUSTED_ORIGINS.split(",").map((origin) => origin.trim())
  : undefined;

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    // New fans can sign in immediately with emailVerified: false; no mail provider is required.
    requireEmailVerification: false,
    autoSignIn: true,
  },
  socialProviders:
    env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_OAUTH_CLIENT_ID,
            clientSecret: env.GOOGLE_OAUTH_CLIENT_SECRET,
          },
        }
      : undefined,
  // Generate the schema server-side only. The API serves it behind its admin gate.
  disabledPaths: ["/reference", "/open-api/generate-schema"],
  plugins: [
    bearer(),
    openAPI({ disableDefaultReference: true }),
    adminPlugin({
      defaultRole: "fan",
      adminRoles: ["admin"],
    }),
  ],
});

export type Auth = typeof auth;
