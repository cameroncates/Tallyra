import { connection } from "next/server";
import { db } from "@/server/db";

export async function GET() {
  await connection();

  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", database: "connected" });
  } catch {
    return Response.json(
      { status: "error", database: "unreachable" },
      { status: 503 },
    );
  }
}
