import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { json, route } from "@/lib/http";
import { localizeAll, requestLanguage } from "@/lib/i18n";

/** GET /api/v1/cities — cities offered for Panchang. */
export const GET = route(async (req) => {
  const db = await getDb();
  const { cities } = schema;
  const rows = await db.select().from(cities).orderBy(asc(cities.sortOrder), asc(cities.name));
  return json({ data: localizeAll(rows, requestLanguage(req)) });
});
