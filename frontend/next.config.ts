import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The prep API (server/, Express) runs from pages/api. Keep these as plain Node packages instead
  // of bundling them: swagger-ui-express serves files from swagger-ui-dist's folder at runtime.
  // Swagger UI (/api/docs/) needs its trailing slash for relative asset paths; Next's default
  // slash-stripping redirect would bounce against swagger-ui-express's redirect forever.
  skipTrailingSlashRedirect: true,
  serverExternalPackages: ["express", "swagger-ui-express", "swagger-ui-dist", "pino", "pino-http", "helmet", "cors", "pg"],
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
