/**
 * Integration tests run against the real Postgres, but in their own schema so they
 * can never read or wipe development data. The schema is created by the same
 * migrations as `public`.
 */
export const TEST_SCHEMA = "tallyra_test";

/** The given connection string, pointed at the test schema. */
export function toTestDatabaseUrl(
  connectionString: string | undefined,
): string {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL and DIRECT_URL must be set (in .env) to run integration tests",
    );
  }

  const url = new URL(connectionString);
  url.searchParams.set("schema", TEST_SCHEMA);
  return url.toString();
}
