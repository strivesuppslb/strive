import os from "node:os";
import type { NextConfig } from "next";

function localLanHosts() {
  const hosts = new Set<string>(["localhost", "127.0.0.1", "192.168.1.110", "*.local"]);
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && !entry.internal) {
        hosts.add(entry.address);
      }
    }
  }
  return [...hosts];
}

const nextConfig: NextConfig = {
  allowedDevOrigins: localLanHosts(),
  transpilePackages: ["@repo/commerce", "@repo/dashboard", "@repo/platform"],
  serverExternalPackages: ["sharp"],
  experimental: {
    turbopackFileSystemCacheForBuild: false,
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
