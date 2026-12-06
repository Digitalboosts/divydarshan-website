import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { json, route } from "@/lib/http";

export const dynamic = "force-dynamic";

/** GET /api/v1/health — is the API up and can it reach the database? */
export const GET = route(async () => {
  const db = await getDb();
  const started = Date.now();
  await db.execute(sql`select 1`);
  return json({ ok: true, database: { ok: true, latencyMs: Date.now() - started } });
});
