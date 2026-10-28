import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Relative paths resolve from backend/ (where every script runs)
    url: process.env["DATABASE_URL"] ?? "file:../db/app.db",
  },
});
