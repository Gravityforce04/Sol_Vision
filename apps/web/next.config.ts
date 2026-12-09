import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@cvae/shared", "ink-web"],
  turbopack: {
    resolveAlias: {
      ink: "ink-web",
    },
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...(config.resolve.alias ?? {}),
      ink: "ink-web",
    };
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js", ".jsx"],
      ".mjs": [".mts", ".mjs"],
      ".cjs": [".cts", ".cjs"],
    };
    return config;
  },
};

export default nextConfig;
