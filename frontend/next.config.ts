import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  // Keep the dev badge off the sidebar's bottom-left "Behind the scenes" toggle
  devIndicators: { position: "bottom-right" },
  turbopack: {
    // The repo root has a pnpm-workspace.yaml, so Turbopack would treat the whole repo as its root
    // and watch it: every write to temp/ (dev logs) or db/jsons/ triggered a recompile + reload.
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
