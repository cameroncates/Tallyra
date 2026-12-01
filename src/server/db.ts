import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Postgres schema named by the connection string's `schema` parameter (Prisma's convention),
 * e.g. the isolated `tallyra_test` schema used by integration tests. Defaults to `public`.
 */
function schemaFromConnectionString(
  connectionString: string,
): string | undefined {
  return new URL(connectionString).searchParams.get("schema") ?? undefined;
}

const createPrismaClient = () => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  return new PrismaClient({
    adapter: new PrismaPg(
      { connectionString },
      { schema: schemaFromConnectionString(connectionString) },
    ),
  });
};

// Reuse one client across hot reloads in development to avoid exhausting connections.
const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof createPrismaClient>;
};

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
