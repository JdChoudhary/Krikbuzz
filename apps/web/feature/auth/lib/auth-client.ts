import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  // The browser must receive and send its session cookie on the frontend host.
  baseURL: typeof window === "undefined" ? undefined : window.location.origin,
  plugins: [adminClient()],
});
