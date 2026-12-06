import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { json, route } from "@/lib/http";
import { localizeAll, requestLanguage } from "@/lib/i18n";

/** GET /api/v1/deities — all deities (for filters and the Gyan section). */
export const GET = route(async (req) => {
  const db = await getDb();
  const rows = await db.select().from(schema.deities).orderBy(asc(schema.deities.sortOrder), asc(schema.deities.name));
  return json({ data: localizeAll(rows, requestLanguage(req)) });
});
