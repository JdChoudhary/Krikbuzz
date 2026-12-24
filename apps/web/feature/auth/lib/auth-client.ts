import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

const rawBaseUrl =
  process.env.NEXT_PUBLIC_AUTH_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8000";

// The API URL may include the tRPC path; Better Auth lives at the origin.
const baseURL = rawBaseUrl.replace(/\/(?:api\/)?trpc\/?$/, "").replace(/\/$/, "");

export { baseURL as authApiBaseUrl };

export const authClient = createAuthClient({
  baseURL,
  plugins: [adminClient()],
});
