import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hugging Face answers CORS preflights without allow-credentials, so API calls go through this site instead.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "https://saumilihaldar-lysn.hf.space/:path*",
      },
    ];
  },
};

export default nextConfig;
