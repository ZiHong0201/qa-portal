import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // YH Ideal's page started out at /yhideal; links already handed out still
  // arrive. Temporary (307), so browsers do not remember it for good.
  redirects: async () => [
    { source: "/yhideal", destination: "/yhidealacademy", permanent: false },
    { source: "/yhideal/:path*", destination: "/yhidealacademy/:path*", permanent: false },
  ],
  experimental: {
    serverActions: {
      // Exam paper import allows files up to 30MB; leave headroom for
      // multipart/form-data overhead (boundaries, part headers, other fields).
      bodySizeLimit: "35mb",
    },
  },
};

export default nextConfig;
