import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { toTestDatabaseUrl } from "./test-database";

/** Brings the test schema up to date with the migrations once, before any test file runs. */
export default function setup(): void {
  execFileSync(
    process.execPath,
    [resolve("node_modules/prisma/build/index.js"), "migrate", "deploy"],
    {
      env: {
        ...process.env,
        DIRECT_URL: toTestDatabaseUrl(process.env.DIRECT_URL),
      },
      stdio: "inherit",
    },
  );
}
