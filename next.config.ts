import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The share-as-image route draws text with these fonts.
  outputFileTracingIncludes: { "/api/poems/[id]/image": ["./assets/fonts/*.ttf"] },
  experimental: {
    serverActions: { bodySizeLimit: "5mb" },
  },
};

export default nextConfig;
