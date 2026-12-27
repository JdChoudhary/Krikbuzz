import path from "node:path";

import type { NextConfig } from "next";

const apiOrigin = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000")
  .replace(/\/(?:api\/)?trpc\/?$/, "")
  .replace(/\/$/, "");

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/trpc", "@repo/realtime"],
  turbopack: {
    root: path.join(__dirname, "../.."),
  },
  async rewrites() {
    return [
      {
        source: "/api/health",
        destination: `${apiOrigin}/api/health`,
      },
      {
        source: "/api/matches/:path*",
        destination: `${apiOrigin}/api/matches/:path*`,
      },
      {
        source: "/api/auth/:path*",
        destination: `${apiOrigin}/api/auth/:path*`,
      },
      {
        source: "/api/trpc/:path*",
        destination: `${apiOrigin}/trpc/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600" }],
      },
    ];
  },
};

export default nextConfig;
