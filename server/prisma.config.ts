import { defineConfig } from "prisma/config";

// DATABASE_URL is only needed for migrations; `prisma generate` works without it,
// so CI can type-check the server with no database.
const url = process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  ...(url ? { datasource: { url } } : {}),
});
