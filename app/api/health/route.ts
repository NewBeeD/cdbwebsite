import { connection } from "next/server";
import { healthPayload } from "@/lib/health";

// Render health check (healthCheckPath: /api/health). Always answered at request time.
export async function GET() {
  await connection();
  return Response.json(healthPayload(), {
    headers: { "Cache-Control": "no-store" },
  });
}
