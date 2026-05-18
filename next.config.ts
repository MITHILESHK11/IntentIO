import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Disable experimental React Compiler to prevent extreme CPU/RAM overhead
  reactCompiler: false,

  // Speed up compilation and avoid memory overhead by ignoring type checks during build
  typescript: {
    ignoreBuildErrors: true,
  },

  // Disable source map generation to prevent Windows Node out-of-memory crashes
  productionBrowserSourceMaps: false,
};

export default nextConfig;
