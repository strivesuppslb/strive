import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/commerce", "@repo/dashboard", "@repo/platform"],
  serverExternalPackages: ["sharp"],
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
