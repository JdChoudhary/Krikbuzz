import path from "node:path";

import type { NextConfig } from "next";

const apiOrigin = (process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/trpc", "@repo/realtime"],
  turbopack: {
    root: path.join(__dirname, "../.."),
  },
  async rewrites() {
    return [
      {
        source: "/api/trpc/:path*",
        destination: `${apiOrigin}/trpc/:path*`,
      },
    ];
  },
};

export default nextConfig;
