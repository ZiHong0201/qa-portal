import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // YH Ideal's page started out at /yhideal; links already handed out still
  // arrive. Temporary (307), so browsers do not remember it for good.
  redirects: async () => [
    { source: "/yhideal", destination: "/yhidealacademy", permanent: false },
    { source: "/yhideal/:path*", destination: "/yhidealacademy/:path*", permanent: false },
  ],
  // Every page's metadata goes in <head>, for every browser. Left to stream,
  // a page whose brand takes a moment to look up (the account page, where a
  // new student sets their password) put its <link rel="manifest"> in <body>,
  // and Chrome reads the manifest from <head> only: on Android the page then
  // had no app name or icon to install.
  htmlLimitedBots: /.*/,
  experimental: {
    serverActions: {
      // Vercel refuses anything over about 4.5 MB whatever is set here, so
      // bigger files go from the browser straight to Blob storage.
      bodySizeLimit: "5mb",
    },
  },
};

export default nextConfig;
