import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "prisma/config";

// Prisma doesn't read .env files itself, so load the repo's root .env when there is one.
// Variables already set in the shell (or by Render) win over the file.
const envFile = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

// DATABASE_URL is only needed for migrations; `prisma generate` works without it,
// so CI can type-check the server with no database.
const url = process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  ...(url ? { datasource: { url } } : {}),
});
