import type { User } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { TEST_SCHEMA } from "./test-database";

/**
 * Empties every table in the test schema. Raw SQL isn't scoped by the client's schema
 * option, so table names are qualified explicitly, which also guarantees this can only
 * ever touch the test schema.
 */
export async function resetDatabase(): Promise<void> {
  await db.$executeRawUnsafe(
    `TRUNCATE "${TEST_SCHEMA}"."users", "${TEST_SCHEMA}"."verification_tokens" CASCADE`,
  );
}

let userSequence = 0;

export async function createTestUser(
  overrides: Partial<Pick<User, "name" | "email" | "currency">> = {},
): Promise<User> {
  userSequence += 1;
  return db.user.create({
    data: {
      name: `Test User ${userSequence}`,
      email: `test-user-${userSequence}@example.com`,
      ...overrides,
    },
  });
}
