import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Charger .env.local (Next.js) puis .env (fallback)
config({ path: ".env.local" });
config();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
