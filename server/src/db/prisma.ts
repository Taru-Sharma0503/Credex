import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

/**
 * One Prisma client per process. Render runs a long-lived Node server, so a
 * regular TCP pool (via the `pg` adapter) suits Neon's pooled connection string.
 */
export function createPrisma(databaseUrl: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
}
