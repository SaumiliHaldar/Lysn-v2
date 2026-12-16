import type { NextConfig } from "next";

const backendUrl = process.env.BACKEND_URL;

const nextConfig: NextConfig = {
  // Hugging Face answers CORS preflights without allow-credentials, so API calls go through this site instead.
  async rewrites() {
    return backendUrl
      ? [{ source: "/api/:path*", destination: `${backendUrl}/:path*` }]
      : [];
  },
};

export default nextConfig;
