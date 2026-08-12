import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@mtg/db", "@mtg/scryfall-client", "@mtg/queue", "@mtg/events"],
  output: "standalone",
};

export default nextConfig;
